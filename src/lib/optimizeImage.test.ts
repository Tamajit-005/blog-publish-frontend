jest.mock("sharp", () => jest.fn());

import sharp from "sharp";
import { convertToBase64WebP } from "./optimizeImage";

const sharpMock = jest.mocked(sharp);

function chain(result: Buffer) {
  const pipeline = {
    rotate: jest.fn().mockReturnThis(),
    resize: jest.fn().mockReturnThis(),
    webp: jest.fn().mockReturnThis(),
    toBuffer: jest.fn().mockResolvedValue(result),
  };
  sharpMock.mockReturnValue(pipeline as never);
  return pipeline;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

describe("convertToBase64WebP", () => {
  it("passes through missing and non-image values", async () => {
    await expect(convertToBase64WebP(undefined)).resolves.toBeUndefined();
    await expect(convertToBase64WebP("plain bytes")).resolves.toBe("plain bytes");
    expect(sharpMock).not.toHaveBeenCalled();
  });

  it("passes through a data URI with an empty base64 payload", async () => {
    await expect(convertToBase64WebP("data:image/png;base64,")).resolves.toBe(
      "data:image/png;base64,",
    );
    expect(sharpMock).not.toHaveBeenCalled();
  });

  it("converts a data URI to WebP", async () => {
    const pipeline = chain(Buffer.from("optimized"));
    const input = `data:image/png;base64,${Buffer.from("raw").toString("base64")}`;
    const result = await convertToBase64WebP(input);
    expect(result).toBe(`data:image/webp;base64,${Buffer.from("optimized").toString("base64")}`);
    expect(sharpMock).toHaveBeenCalledWith(Buffer.from("raw"));
    expect(pipeline.resize).toHaveBeenCalledWith({ width: 1200, withoutEnlargement: true });
    expect(pipeline.webp).toHaveBeenCalledWith(
      expect.objectContaining({ quality: 60, effort: 6 }),
    );
  });

  it("returns the original image when sharp fails", async () => {
    sharpMock.mockImplementation(() => {
      throw new Error("bad image");
    });
    const input = `data:image/png;base64,${Buffer.from("raw").toString("base64")}`;
    await expect(convertToBase64WebP(input)).resolves.toBe(input);
    expect(console.error).toHaveBeenCalled();
  });
});
