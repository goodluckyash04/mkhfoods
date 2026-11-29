import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import sharp from "sharp";

const ROOT = process.cwd();
const CANDIDATES = [
  path.join(ROOT, "public", "brand", "transparent_logo.png"),
  path.join(ROOT, "public", "brand", "transperent_logo.png"),
  path.join(ROOT, "public", "brand", "full_logo.png"),
];
const ICON_OUT = path.join(ROOT, "src", "app", "icon.png");
const APPLE_ICON_OUT = path.join(ROOT, "src", "app", "apple-icon.png");
const FAVICON_OUT = path.join(ROOT, "src", "app", "favicon.ico");

function wrapPngAsIco(pngBuffer, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: 1 = icon
  header.writeUInt16LE(1, 4); // count: 1 image

  const entry = Buffer.alloc(16);
  entry[0] = size >= 256 ? 0 : size; // width
  entry[1] = size >= 256 ? 0 : size; // height
  entry[2] = 0; // color palette
  entry[3] = 0; // reserved
  entry.writeUInt16LE(1, 4); // color planes
  entry.writeUInt16LE(32, 6); // bits per pixel
  entry.writeUInt32LE(pngBuffer.length, 8); // size of image data
  entry.writeUInt32LE(6 + 16, 12); // offset of image data

  return Buffer.concat([header, entry, pngBuffer]);
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function createBrandGradientPng(size) {
  const width = size;
  const height = size;
  const radius = Math.round(size * 0.22);
  const raw = Buffer.alloc(height * (1 + width * 4));
  const from = [0x66, 0x7e, 0xea];
  const to = [0x76, 0x4b, 0xa2];

  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 4;
      const dx = Math.max(radius - x - 0.5, 0, x + 0.5 - (width - radius));
      const dy = Math.max(radius - y - 0.5, 0, y + 0.5 - (height - radius));
      const dist = Math.hypot(dx, dy);
      if (dist > radius + 0.5) continue;
      const t = (x + y) / (width + height - 2);
      const alpha =
        dist > radius - 0.5 ? Math.round((radius + 0.5 - dist) * 255) : 255;
      raw[px] = Math.round(from[0] + (to[0] - from[0]) * t);
      raw[px + 1] = Math.round(from[1] + (to[1] - from[1]) * t);
      raw[px + 2] = Math.round(from[2] + (to[2] - from[2]) * t);
      raw[px + 3] = Math.max(0, Math.min(255, alpha));
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = zlib.deflateSync(raw);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

async function main() {
  const sourceLogo = CANDIDATES.find((p) => fs.existsSync(p)) ?? null;

  if (sourceLogo) {
    const icon64 = await sharp(sourceLogo)
      .resize(64, 64, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    const icon32 = await sharp(sourceLogo)
      .resize(32, 32, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    const apple180 = await sharp(sourceLogo)
      .resize(180, 180, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 1 } })
      .png()
      .toBuffer();

    fs.writeFileSync(ICON_OUT, icon64);
    fs.writeFileSync(APPLE_ICON_OUT, apple180);
    fs.writeFileSync(FAVICON_OUT, wrapPngAsIco(icon32, 32));
    console.log(
      `Generated icon.png, apple-icon.png, and favicon.ico from ${path.relative(ROOT, sourceLogo)}`,
    );
  } else {
    const icon64 = createBrandGradientPng(64);
    const icon32 = createBrandGradientPng(32);
    const apple180 = createBrandGradientPng(180);
    fs.writeFileSync(ICON_OUT, icon64);
    fs.writeFileSync(APPLE_ICON_OUT, apple180);
    fs.writeFileSync(FAVICON_OUT, wrapPngAsIco(icon32, 32));
    console.log("Generated default brand gradient icons.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
