import fs from "node:fs";
import path from "node:path";

export function getBrandLogoPath(): string | null {
  const brandDir = path.join(process.cwd(), "public", "brand");
  if (fs.existsSync(path.join(brandDir, "transparent_logo.png"))) {
    return "/brand/transparent_logo.png";
  }
  if (fs.existsSync(path.join(brandDir, "transperent_logo.png"))) {
    return "/brand/transperent_logo.png";
  }
  if (fs.existsSync(path.join(brandDir, "full_logo.png"))) {
    return "/brand/full_logo.png";
  }
  return null;
}
