import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const TRANSPARENT_LOGO = path.join(ROOT, "public", "brand", "transparent_logo.png");
const FULL_LOGO = path.join(ROOT, "public", "brand", "full_logo.png");
const ICON_OUT = path.join(ROOT, "src", "app", "icon.png");
const APPLE_ICON_OUT = path.join(ROOT, "src", "app", "apple-icon.png");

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

      if (dist > radius + 0.5) {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
        continue;
      }

      const t = (x + y) / (width + height - 2);
      const alpha = dist > radius - 0.5 ? Math.round((radius + 0.5 - dist) * 255) : 255;

      raw[px] = Math.round(from[0] + (to[0] - from[0]) * t);
      raw[px + 1] = Math.round(from[1] + (to[1] - from[1]) * t);
      raw[px + 2] = Math.round(from[2] + (to[2] - from[2]) * t);
      raw[px + 3] = Math.max(0, Math.min(255, alpha));
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function resizeWithWindowsDrawing(srcPath, destPath, size) {
  const script = `
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile('${srcPath.replace(/'/g, "''")}')
$bmp = New-Object System.Drawing.Bitmap(${size}, ${size})
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.Clear([System.Drawing.Color]::Transparent)
$ratio = [Math]::Min(${size} / $src.Width, ${size} / $src.Height)
$w = [int][Math]::Round($src.Width * $ratio)
$h = [int][Math]::Round($src.Height * $ratio)
$x = [int][Math]::Floor((${size} - $w) / 2)
$y = [int][Math]::Floor((${size} - $h) / 2)
$g.DrawImage($src, $x, $y, $w, $h)
$bmp.Save('${destPath.replace(/'/g, "''")}', [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose()
$bmp.Dispose()
$src.Dispose()
`;
  execFileSync("powershell", ["-NoProfile", "-Command", script], { stdio: "inherit" });
}

const sourceLogo = fs.existsSync(TRANSPARENT_LOGO)
  ? TRANSPARENT_LOGO
  : fs.existsSync(FULL_LOGO)
    ? FULL_LOGO
    : null;

if (sourceLogo && process.platform === "win32") {
  resizeWithWindowsDrawing(sourceLogo, ICON_OUT, 64);
  resizeWithWindowsDrawing(sourceLogo, APPLE_ICON_OUT, 180);
  console.log(`Generated icons from ${path.relative(ROOT, sourceLogo)}`);
} else {
  fs.writeFileSync(ICON_OUT, createBrandGradientPng(64));
  fs.writeFileSync(APPLE_ICON_OUT, createBrandGradientPng(180));
  console.log("Generated default brand gradient icons (no logo file in public/brand yet).");
}
