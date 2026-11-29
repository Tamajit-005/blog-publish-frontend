import {
  AI_MAX_LENGTH,
  appendAiBody,
  cleanGeminiText,
} from "./geminiText";

const gemini = (text: string) => ({
  candidates: [{ content: { parts: [{ text }] } }],
});

describe("cleanGeminiText", () => {
  it("strips a fenced, quoted title", () => {
    expect(cleanGeminiText(gemini('```html\n"Hello"\n```'), "title")).toBe("Hello");
  });

  it("strips a bare fence and caps a description at 300", () => {
    const long = "a".repeat(AI_MAX_LENGTH.description + 50);
    const result = cleanGeminiText(gemini("```\n" + long + "\n```"), "description");
    expect(result).toHaveLength(AI_MAX_LENGTH.description);
    expect(result).not.toContain("`");
  });

  it("caps a title at 100 characters", () => {
    expect(cleanGeminiText(gemini("t".repeat(200)), "title")).toHaveLength(
      AI_MAX_LENGTH.title,
    );
  });

  it("keeps a leading quote in the body and caps it at 10000", () => {
    const text = `"Quoted opening"\n\n${"x".repeat(AI_MAX_LENGTH.body)}`;
    const result = cleanGeminiText(gemini(text), "body");
    expect(result.startsWith('"Quoted opening"')).toBe(true);
    expect(result).toHaveLength(AI_MAX_LENGTH.body);
  });

  it("strips straight and curly quotes from short fields only", () => {
    expect(cleanGeminiText(gemini("“Hello world”"), "description")).toBe("Hello world");
    expect(cleanGeminiText(gemini("'Hello world'"), "title")).toBe("Hello world");
  });

  it("joins multiple response parts", () => {
    const data = {
      candidates: [{ content: { parts: [{ text: "Hello " }, { text: "world" }] } }],
    };
    expect(cleanGeminiText(data, "title")).toBe("Hello world");
  });

  it.each([
    ["no candidates", {}],
    ["empty candidates", { candidates: [] }],
    ["non-string parts", { candidates: [{ content: { parts: [{ text: 42 }] } }] }],
    ["no parts", { candidates: [{ content: {} }] }],
  ])("returns an empty string for %s", (_label, value) => {
    expect(cleanGeminiText(value, "body")).toBe("");
  });
});

describe("appendAiBody", () => {
  it("sets the body when it is empty", () => {
    expect(appendAiBody("", "Draft")).toBe("Draft");
    expect(appendAiBody("  \n ", "Draft")).toBe("Draft");
  });

  it("keeps existing content and separates the addition", () => {
    expect(appendAiBody("Intro", "Draft")).toBe("Intro\n\nDraft");
  });

  it("truncates the addition to fit 10000 characters", () => {
    const current = "a".repeat(9000);
    const result = appendAiBody(current, "b".repeat(AI_MAX_LENGTH.body));
    expect(result).toHaveLength(AI_MAX_LENGTH.body);
    expect(result.startsWith(current)).toBe(true);
    expect(result.endsWith("b")).toBe(true);
  });

  it("never shortens existing content", () => {
    const full = "a".repeat(AI_MAX_LENGTH.body);
    expect(appendAiBody(full, "more")).toBe(full);
    const over = "a".repeat(AI_MAX_LENGTH.body + 100);
    expect(appendAiBody(over, "more")).toBe(over);
  });
});
