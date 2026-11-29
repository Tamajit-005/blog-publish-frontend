/** @jest-environment node */

import { POST } from "./route";

const fetchMock = jest.fn();
const ORIGINAL_KEY = process.env.GEMINI_API_KEY;
const ORIGINAL_MODEL = process.env.GEMINI_MODEL_ID;

function jsonRequest(body: unknown) {
  return new Request("https://example.test/api/ai/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function geminiResponse(text: string) {
  return {
    ok: true,
    json: () =>
      Promise.resolve({ candidates: [{ content: { parts: [{ text }] } }] }),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = fetchMock as unknown as typeof fetch;
  process.env.GEMINI_API_KEY = "test-key";
  process.env.GEMINI_MODEL_ID = "gemini-2.5-flash";
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  if (ORIGINAL_KEY === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = ORIGINAL_KEY;
  if (ORIGINAL_MODEL === undefined) delete process.env.GEMINI_MODEL_ID;
  else process.env.GEMINI_MODEL_ID = ORIGINAL_MODEL;
  jest.restoreAllMocks();
});

describe("POST /api/ai/generate", () => {
  it.each([
    ["an unknown field", { field: "slug", topic: "gardening" }],
    ["a missing field", { topic: "gardening" }],
    ["an empty topic", { field: "title", topic: "   " }],
    ["a non-string topic", { field: "title", topic: 42 }],
  ])("returns 400 for %s", async (_label, body) => {
    const res = await POST(jsonRequest(body));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/field and a short topic/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 400 for malformed JSON", async () => {
    const res = await POST(
      new Request("https://example.test/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "not-json",
      }),
    );
    expect(res.status).toBe(500);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["key", () => delete process.env.GEMINI_API_KEY],
    ["model", () => delete process.env.GEMINI_MODEL_ID],
  ])("returns 503 without calling Gemini when the env %s is missing", async (_label, remove) => {
    remove();
    const res = await POST(jsonRequest({ field: "title", topic: "x" }));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/not configured/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns cleaned text and keeps the key out of the URL", async () => {
    fetchMock.mockResolvedValue(geminiResponse('```markdown\n"My Title"\n```'));
    const res = await POST(jsonRequest({ field: "title", topic: "gardening" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ text: "My Title" });

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("gemini-2.5-flash:generateContent");
    expect(url).not.toContain("test-key");
    const headers = options.headers as Record<string, string>;
    expect(headers["x-goog-api-key"]).toBe("test-key");
  });

  it("sends a field-specific instruction and the topic", async () => {
    fetchMock.mockResolvedValue(geminiResponse("ok"));
    await POST(jsonRequest({ field: "body", topic: "composting" }));
    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(options.body as string) as {
      contents: { parts: { text: string }[] }[];
      generationConfig: { maxOutputTokens: number };
    };
    expect(body.contents[0].parts[0].text).toContain("GitHub-Flavored Markdown");
    expect(body.contents[0].parts[0].text).toContain("Topic: composting");
    expect(body.generationConfig.maxOutputTokens).toBe(4096);
  });

  it("truncates a very long topic and strips a models/ prefix", async () => {
    process.env.GEMINI_MODEL_ID = "models/gemini-2.5-flash";
    fetchMock.mockResolvedValue(geminiResponse("ok"));
    await POST(jsonRequest({ field: "description", topic: "a".repeat(5000) }));
    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("gemini-2.5-flash:generateContent");
    expect(url).not.toContain("models%2F");
    const body = JSON.parse((options.body as string)) as {
      contents: { parts: { text: string }[] }[];
    };
    const prompt = body.contents[0].parts[0].text;
    expect(prompt).toContain("a".repeat(2000));
    expect(prompt).not.toContain("a".repeat(2001));
  });

  it("returns 502 when Gemini responds with an HTTP error", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 429, text: () => Promise.resolve("quota") });
    const res = await POST(jsonRequest({ field: "title", topic: "x" }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/request failed/i);
    expect(console.error).toHaveBeenCalledWith(
      "Gemini request failed:",
      429,
      expect.any(String),
    );
  });

  it("returns 502 when Gemini sends no usable text", async () => {
    fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ candidates: [] }) });
    const res = await POST(jsonRequest({ field: "title", topic: "x" }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toMatch(/empty response/i);
  });

  it("returns 500 on a network failure", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    const res = await POST(jsonRequest({ field: "title", topic: "x" }));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/request failed/i);
  });
});
