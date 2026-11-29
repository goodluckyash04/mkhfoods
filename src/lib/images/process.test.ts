import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  detectAllowedImageType,
  processUploadedImage,
} from "@/lib/images/process";

describe("detectAllowedImageType", () => {
  it("rejects SVG, plain text, and empty buffers", () => {
    expect(detectAllowedImageType(Buffer.alloc(0))).toBeNull();
    expect(
      detectAllowedImageType(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>")),
    ).toBeNull();
    expect(
      detectAllowedImageType(Buffer.from("this is just a text file")),
    ).toBeNull();
  });

  it("detects JPEG, PNG, and WebP magic bytes", () => {
    expect(
      detectAllowedImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])),
    ).toBe("jpeg");
    expect(
      detectAllowedImageType(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]),
      ),
    ).toBe("png");
    expect(
      detectAllowedImageType(Buffer.from("RIFF1234WEBP")),
    ).toBe("webp");
  });
});

describe("processUploadedImage", () => {
  it("processes a valid PNG into WebP full, thumb, blurDataUrl, and version hash", async () => {
    const png = await sharp({
      create: {
        width: 1600,
        height: 800,
        channels: 4,
        background: { r: 102, g: 126, b: 234, alpha: 0.8 },
      },
    })
      .png()
      .toBuffer();

    const result = await processUploadedImage(png);
    expect(result.contentType).toBe("image/webp");
    expect(result.width).toBe(1200);
    expect(result.height).toBe(600);
    expect(result.fullBytes).toBeLessThanOrEqual(200 * 1024);
    expect(result.thumbBytes).toBeLessThanOrEqual(60 * 1024);
    expect(result.blurDataUrl).toMatch(/^data:image\/webp;base64,/);
    expect(result.version).toMatch(/^[a-f0-9]{12}$/);
  });

  it("rejects a fake .jpg containing plain text", async () => {
    await expect(
      processUploadedImage(Buffer.from("not really an image")),
    ).rejects.toThrow(/Unsupported image format/i);
  });
});
