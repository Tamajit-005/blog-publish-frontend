/** @jest-environment node */

import { GET } from "./route";
import { sanityClient } from "@/lib/sanity";

jest.mock("@/lib/sanity", () => ({
  sanityClient: { fetch: jest.fn() },
}));

const fetchMock = sanityClient.fetch as jest.Mock;

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

describe("GET /api/sanity/post/[id]", () => {
  it("returns 400 without an id", async () => {
    const res = await GET({} as never, context(""));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Missing id");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns the post found by _id without a second query", async () => {
    fetchMock.mockResolvedValueOnce({ _id: "p1", title: "Post" });
    const res = await GET({} as never, context("p1"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ post: { _id: "p1", title: "Post" } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]).toEqual({ id: "p1" });
  });

  it("falls back to a slug lookup", async () => {
    fetchMock
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ _id: "p2", title: "By slug" });
    const res = await GET({} as never, context("my-slug"));
    expect(res.status).toBe(200);
    expect((await res.json()).post.title).toBe("By slug");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns 404 when neither lookup finds a post", async () => {
    fetchMock.mockResolvedValue(null);
    const res = await GET({} as never, context("missing"));
    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe("Not found");
  });

  it("returns 500 when Sanity throws", async () => {
    fetchMock.mockRejectedValue(new Error("down"));
    const res = await GET({} as never, context("p1"));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("Failed to fetch post");
    expect(console.error).toHaveBeenCalled();
  });
});
