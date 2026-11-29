import { computeTargetSize } from "@/lib/images/helpers";

const MAX_CLIENT_LONG_SIDE = 1600;
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024; // 3 MB

function isHeicOrHeif(file: File): boolean {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return (
    type === "image/heic" ||
    type === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Compresses an image in the browser using createImageBitmap + canvas:
 * - Downscales to max 1600px on the long side
 * - Re-encodes as WebP (quality 0.8), falling back to JPEG if WebP is unsupported
 * - Rejects HEIC/HEIF if browser cannot decode it ("Please convert to JPG/PNG")
 * - Rejects if result exceeds 3 MB
 */
export async function compressImageForUpload(file: File): Promise<File> {
  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty.`);
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    if (isHeicOrHeif(file)) {
      throw new Error(`"${file.name}": Please convert to JPG/PNG.`);
    }
    throw new Error(
      `"${file.name}" is not a valid image. Please upload JPEG, PNG, or WebP.`,
    );
  }

  try {
    const target = computeTargetSize(
      bitmap.width,
      bitmap.height,
      MAX_CLIENT_LONG_SIDE,
    );

    const canvas = document.createElement("canvas");
    canvas.width = target.width;
    canvas.height = target.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Unable to initialize canvas for image compression.");
    }

    ctx.drawImage(bitmap, 0, 0, target.width, target.height);

    let blob = await canvasToBlob(canvas, "image/webp", 0.8);
    let ext = "webp";
    let outType = "image/webp";

    if (!blob || blob.type !== "image/webp") {
      blob = await canvasToBlob(canvas, "image/jpeg", 0.8);
      ext = "jpg";
      outType = "image/jpeg";
    }

    if (!blob) {
      throw new Error(`Failed to compress "${file.name}".`);
    }

    if (blob.size > MAX_UPLOAD_BYTES) {
      throw new Error(
        `"${file.name}" is still over 3 MB after compression. Please choose a smaller image.`,
      );
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${baseName}.${ext}`, { type: outType });
  } finally {
    bitmap.close();
  }
}
