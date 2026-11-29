/** @jest-environment node */

import type { NextRequest } from "next/server";
import { POST } from "./route";

const fetchMock = jest.fn();
const ORIGINAL_URL = process.env.AUTH0_ISSUER_BASE_URL;
const ORIGINAL_ID = process.env.AUTH0_CLIENT_ID;

function jsonRequest(body: unknown) {
  return new Request("https://example.test/api/auth/forgot-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as NextRequest;
}

const SUCCESS = {
  success: true,
  message: "If this email exists, a password reset link has been sent.",
};

beforeEach(() => {
  jest.clearAllMocks();
  global.fetch = fetchMock as unknown as typeof fetch;
  process.env.AUTH0_ISSUER_BASE_URL = "https://auth.example.test";
  process.env.AUTH0_CLIENT_ID = "client-123";
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  if (ORIGINAL_URL === undefined) delete process.env.AUTH0_ISSUER_BASE_URL;
  else process.env.AUTH0_ISSUER_BASE_URL = ORIGINAL_URL;
  if (ORIGINAL_ID === undefined) delete process.env.AUTH0_CLIENT_ID;
  else process.env.AUTH0_CLIENT_ID = ORIGINAL_ID;
  jest.restoreAllMocks();
});

describe("POST /api/auth/forgot-password", () => {
  it("returns the generic message without calling Auth0 when email is missing", async () => {
    const res = await POST(jsonRequest({}));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(SUCCESS);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks Auth0 to send a reset link", async () => {
    fetchMock.mockResolvedValue({ status: 200, text: () => Promise.resolve("OK") });
    const res = await POST(jsonRequest({ email: "user@example.test" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(SUCCESS);

    const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://auth.example.test/dbconnections/change_password");
    expect(JSON.parse(options.body as string)).toEqual({
      client_id: "client-123",
      email: "user@example.test",
      connection: "Username-Password-Authentication",
    });
  });

  it("still returns success when Auth0 rejects the request", async () => {
    fetchMock.mockResolvedValue({ status: 404, text: () => Promise.resolve("no user") });
    const res = await POST(jsonRequest({ email: "nobody@example.test" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(SUCCESS);
  });

  it("still returns success on a network failure", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    const res = await POST(jsonRequest({ email: "user@example.test" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(SUCCESS);
    expect(console.error).toHaveBeenCalled();
  });

  it("never echoes the submitted address", async () => {
    fetchMock.mockResolvedValue({ status: 200, text: () => Promise.resolve("OK") });
    const res = await POST(jsonRequest({ email: "secret@example.test" }));
    expect(await res.text()).not.toContain("secret@example.test");
  });
});
