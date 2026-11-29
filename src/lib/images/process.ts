import crypto from "node:crypto";
import sharp from "sharp";
import { computeTargetSize } from "@/lib/images/helpers";

export const MAX_INPUT_BYTES = 8 * 1024 * 1024; // 8 MB
export const MAX_INPUT_PIXELS = 50_000_000; // 50 MP
export const FULL_MAX_SIDE = 1200;
export const FULL_MAX_BYTES = 200 * 1024; // 200 KB
export const THUMB_MAX_SIDE = 400;
export const THUMB_MAX_BYTES = 60 * 1024; // 60 KB

export type ProcessedImage = {
  fullData: Buffer;
  thumbData: Buffer;
  contentType: "image/webp";
  width: number;
  height: number;
  fullBytes: number;
  thumbBytes: number;
  blurDataUrl: string;
  version: string;
};

/**
 * Verifies real image format purely from magic bytes (JPEG, PNG, WebP only).
 * Rejects SVG, GIF, HEIC, text, or any other payload regardless of filename/MIME.
 */
export function detectAllowedImageType(
  buf: Buffer,
): "jpeg" | "png" | "webp" | null {
  if (buf.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }

  return null;
}

async function encodeAdaptiveWebp(
  rotatedBuffer: Buffer,
  targetWidth: number,
  targetHeight: number,
  maxBytes: number,
  qualities: number[],
): Promise<Buffer> {
  let lastBuffer: Buffer | null = null;

  for (const quality of qualities) {
    const out = await sharp(rotatedBuffer)
      .resize(targetWidth, targetHeight, {
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality, effort: 4 })
      .toBuffer();

    lastBuffer = out;
    if (out.byteLength <= maxBytes) {
      return out;
    }
  }

  return lastBuffer!;
}

export async function processUploadedImage(
  input: Buffer,
): Promise<ProcessedImage> {
  if (input.byteLength === 0) {
    throw new Error("Image file is empty.");
  }
  if (input.byteLength > MAX_INPUT_BYTES) {
    throw new Error("Image exceeds the 8 MB upload limit.");
  }

  const magicType = detectAllowedImageType(input);
  if (!magicType) {
    throw new Error(
      "Unsupported image format. Only JPEG, PNG, and WebP images are allowed.",
    );
  }

  const probe = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS });
  const meta = await probe.metadata();

  if (
    !meta.format ||
    !["jpeg", "png", "webp"].includes(meta.format) ||
    !meta.width ||
    !meta.height
  ) {
    throw new Error("Could not read valid JPEG, PNG, or WebP image metadata.");
  }

  if (meta.width * meta.height > MAX_INPUT_PIXELS) {
    throw new Error("Image exceeds the 50 megapixel limit.");
  }

  // Auto-rotate from EXIF and strip ALL metadata (no .withMetadata() call).
  const { data: rotatedBuffer, info: rotatedInfo } = await sharp(input, {
    limitInputPixels: MAX_INPUT_PIXELS,
  })
    .rotate()
    .toBuffer({ resolveWithObject: true });

  const fullSize = computeTargetSize(
    rotatedInfo.width,
    rotatedInfo.height,
    FULL_MAX_SIDE,
  );
  const thumbSize = computeTargetSize(
    rotatedInfo.width,
    rotatedInfo.height,
    THUMB_MAX_SIDE,
  );

  const [fullData, thumbData, blurBuf] = await Promise.all([
    encodeAdaptiveWebp(
      rotatedBuffer,
      fullSize.width,
      fullSize.height,
      FULL_MAX_BYTES,
      [84, 76, 68, 58, 48, 38],
    ),
    encodeAdaptiveWebp(
      rotatedBuffer,
      thumbSize.width,
      thumbSize.height,
      THUMB_MAX_BYTES,
      [80, 70, 60, 50, 40],
    ),
    sharp(rotatedBuffer)
      .resize(16, 16, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 40 })
      .toBuffer(),
  ]);

  const blurDataUrl = `data:image/webp;base64,${blurBuf.toString("base64")}`;
  const version = crypto
    .createHash("sha256")
    .update(fullData)
    .digest("hex")
    .slice(0, 12);

  return {
    fullData,
    thumbData,
    contentType: "image/webp",
    width: fullSize.width,
    height: fullSize.height,
    fullBytes: fullData.byteLength,
    thumbBytes: thumbData.byteLength,
    blurDataUrl,
    version,
  };
}
