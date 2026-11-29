/** @jest-environment node */

jest.mock("@/lib/adminAuth", () => ({ checkUserAuth: jest.fn() }));
jest.mock("@/lib/mongoose", () => jest.fn());
jest.mock("@/models/Blog", () => ({ findOne: jest.fn(), create: jest.fn() }));
jest.mock("@/lib/email", () => ({ sendBlogEmail: jest.fn() }));
jest.mock("@/lib/optimizeImage", () => ({
  convertToBase64WebP: jest.fn((value: unknown) => Promise.resolve(value)),
}));

import type { NextRequest } from "next/server";
import { checkUserAuth } from "@/lib/adminAuth";
import Blog from "@/models/Blog";
import { sendBlogEmail } from "@/lib/email";
import { POST } from "./route";

const authMock = jest.mocked(checkUserAuth);
const findOneMock = jest.mocked(Blog.findOne);
const createMock = jest.mocked(Blog.create);
const emailMock = jest.mocked(sendBlogEmail);

const valid = {
  title: "A long enough blog title",
  slug: "My-Post",
  content: "x".repeat(120),
  description: "A description that is long enough",
  categories: ["tech", "food"],
  coverImage: "data:image/png;name=cover.png;base64,AAA",
};

function request(body: unknown) {
  return new Request("https://example.test/api/blogs/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as NextRequest;
}

beforeEach(() => {
  jest.clearAllMocks();
  authMock.mockResolvedValue({
    authorized: true,
    user: { auth0Id: "auth0|1", username: "writer", email: "w@example.test" },
  } as never);
  findOneMock.mockResolvedValue(null);
  createMock.mockResolvedValue({
    _id: { toString: () => "blog-1" },
    title: valid.title,
    slug: "my-post",
    description: valid.description,
    status: "pending",
    createdAt: new Date("2026-01-01"),
  } as never);
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

describe("POST /api/blogs/create", () => {
  it("returns 401 for guests without touching the database", async () => {
    authMock.mockResolvedValue({ authorized: false, status: 401 } as never);
    const res = await POST(request(valid));
    expect(res.status).toBe(401);
    expect(findOneMock).not.toHaveBeenCalled();
  });

  it.each([
    ["missing fields", { ...valid, description: "" }],
    ["too many categories", { ...valid, categories: ["a", "b", "c", "d"] }],
    ["a short title", { ...valid, title: "short" }],
    ["short content", { ...valid, content: "too short" }],
    ["a short description", { ...valid, description: "short" }],
    ["a long description", { ...valid, description: "a".repeat(301) }],
    ["a bad colour", { ...valid, cardColor: "teal" }],
    ["non-array inline images", { ...valid, inlineImages: {} }],
    ["too many inline images", { ...valid, inlineImages: Array(21).fill({ id: "1", placeholder: "![image-1]", base64: "data:image/png;base64,AAA" }) }],
    ["an inline image without a data URI", { ...valid, inlineImages: [{ id: "1", placeholder: "![image-1]", base64: "http://x.dev/a.png" }] }],
  ])("returns 400 for %s", async (_label, body) => {
    const res = await POST(request(body));
    expect(res.status).toBe(400);
    expect(createMock).not.toHaveBeenCalled();
  });

  it("rejects a slug that is already taken", async () => {
    findOneMock.mockResolvedValue({ _id: "existing" } as never);
    const res = await POST(request(valid));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/slug is already taken/i);
    expect(createMock).not.toHaveBeenCalled();
  });

  it("normalises the slug, creates a pending blog and sends email", async () => {
    const res = await POST(request(valid));
    expect(res.status).toBe(200);
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({ slug: "my-post", status: "pending" }),
    );
    expect(emailMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: "blog_submitted", authorName: "writer" }),
    );
    expect((await res.json()).blog).toMatchObject({ status: "pending" });
  });
});
