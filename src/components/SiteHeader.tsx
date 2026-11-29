import fs from "node:fs";
import path from "node:path";
import Image from "next/image";
import Link from "next/link";
import { BRAND_NAME, BRAND_SHORT_NAME } from "@/lib/brand";
import { BrandName } from "@/components/BrandName";
import { Container } from "@/components/Container";

function getHeaderLogoPath(): string | null {
  const brandDir = path.join(process.cwd(), "public", "brand");
  if (fs.existsSync(path.join(brandDir, "transparent_logo.png"))) {
    return "/brand/transparent_logo.png";
  }
  if (fs.existsSync(path.join(brandDir, "full_logo.png"))) {
    return "/brand/full_logo.png";
  }
  return null;
}

export function SiteHeader() {
  const logoSrc = getHeaderLogoPath();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-md">
      <Container className="flex h-16 items-center justify-between gap-3">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from rounded-lg"
        >
          {logoSrc ? (
            <Image
              src={logoSrc}
              alt={BRAND_NAME}
              width={40}
              height={40}
              className="h-9 w-9 shrink-0 rounded-lg object-contain sm:h-10 sm:w-10"
              priority
            />
          ) : (
            <span
              aria-hidden="true"
              className="brand-gradient-bg flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold tracking-wider text-white shadow-sm sm:h-10 sm:w-10"
            >
              {BRAND_SHORT_NAME}
            </span>
          )}
          <BrandName className="truncate text-base sm:text-lg md:text-xl" />
        </Link>
      </Container>
    </header>
  );
}
