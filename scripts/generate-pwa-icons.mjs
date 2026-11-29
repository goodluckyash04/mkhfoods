/**
 * Generates PWA icon PNGs into public/ from public/brand/full_logo.png.
 * Run once: node scripts/generate-pwa-icons.mjs
 */
import sharp from "sharp";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const src = join(root, "public", "brand", "full_logo.png");

const icons = [
  { size: 192, out: "icon-192.png" },
  { size: 512, out: "icon-512.png" },
  // maskable icon — add a 10% safe-zone padding on a white background
  { size: 512, out: "icon-512-maskable.png", maskable: true },
];

for (const { size, out, maskable } of icons) {
  let pipeline = sharp(src).resize(maskable ? Math.round(size * 0.8) : size, maskable ? Math.round(size * 0.8) : size, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } });

  if (maskable) {
    // Compose onto a solid white square with safe-zone padding
    const inner = await pipeline.png().toBuffer();
    pipeline = sharp({
      create: {
        width: size,
        height: size,
        channels: 4,
        background: { r: 102, g: 126, b: 234, alpha: 1 }, // brand purple
      },
    }).composite([{ input: inner, gravity: "center" }]);
  }

  await pipeline.png().toFile(join(root, "public", out));
  console.log(`✓ ${out} (${size}x${size}${maskable ? " maskable" : ""})`);
}

console.log("Done.");
