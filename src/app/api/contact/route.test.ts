/** @jest-environment node */

jest.mock("next/headers", () => ({ cookies: jest.fn() }));
jest.mock("iron-session", () => ({ getIronSession: jest.fn() }));
jest.mock("@/lib/email", () => ({ sendContactFormEmail: jest.fn() }));

import { cookies } from "next/headers";
import { getIronSession } from "iron-session";
import { sendContactFormEmail } from "@/lib/email";
import type { NextRequest } from "next/server";
import { POST } from "./route";

const cookiesMock = jest.mocked(cookies);
const getIronSessionMock = jest.mocked(getIronSession);
const sendContactFormEmailMock = jest.mocked(sendContactFormEmail);

function request(body: unknown) {
  return new Request("https://example.test/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as NextRequest;
}

function loggedIn() {
  getIronSessionMock.mockResolvedValue({
    isLoggedIn: true,
    user: { sub: "auth0|1", email: "reader@example.test", username: "reader" },
  } as never);
}

beforeEach(() => {
  jest.clearAllMocks();
  cookiesMock.mockResolvedValue({} as never);
  loggedIn();
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

describe("POST /api/contact", () => {
  it("rejects guests", async () => {
    getIronSessionMock.mockResolvedValue({ isLoggedIn: false } as never);
    const res = await POST(request({ name: "Ava", message: "Hello there" }));
    expect(res.status).toBe(401);
    expect(sendContactFormEmailMock).not.toHaveBeenCalled();
  });

  it.each([
    ["a missing name", { message: "Hello there" }],
    ["a missing message", { name: "Ava" }],
    ["a short name", { name: "A", message: "Hello there" }],
    ["a long name", { name: "a".repeat(101), message: "Hello there" }],
    ["a short message", { name: "Ava", message: "short" }],
    ["a long message", { name: "Ava", message: "a".repeat(5001) }],
  ])("returns 400 for %s", async (_label, body) => {
    const res = await POST(request(body));
    expect(res.status).toBe(400);
    expect(sendContactFormEmailMock).not.toHaveBeenCalled();
  });

  it("sends the trimmed message from the logged-in email", async () => {
    const res = await POST(request({ name: "  Ava  ", message: "  Hello there friend  " }));
    expect(res.status).toBe(200);
    expect(sendContactFormEmailMock).toHaveBeenCalledWith({
      name: "Ava",
      email: "reader@example.test",
      message: "Hello there friend",
    });
  });

  it("returns 500 when the email service fails", async () => {
    sendContactFormEmailMock.mockRejectedValue(new Error("resend down"));
    const res = await POST(request({ name: "Ava", message: "Hello there friend" }));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/failed to send/i);
  });
});
