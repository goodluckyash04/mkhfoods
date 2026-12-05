import fs from "node:fs";
import path from "node:path";
import Image from "next/image";
import Link from "next/link";
import { BrandName } from "@/components/BrandName";
import { Container } from "@/components/Container";
import { getPublicBusinessSettings } from "@/lib/catalog/queries";

function getHeaderLogoPath(): string | null {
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

type SiteHeaderProps = {
  businessName?: string;
  shortName?: string;
};

export async function SiteHeader({
  businessName,
  shortName,
}: SiteHeaderProps = {}) {
  const logoSrc = getHeaderLogoPath();
  const settings =
    businessName && shortName ? null : await getPublicBusinessSettings();
  const displayName = businessName ?? settings?.name ?? "Matangi Kitchen Hub";
  const displayShort = shortName ?? settings?.nameShort ?? "MKH";

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-md">
      <Container className="flex h-16 items-center justify-between gap-3">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
        >
          {logoSrc ? (
            <Image
              src={logoSrc}
              alt={displayName}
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
              {displayShort}
            </span>
          )}
          <BrandName
            name={displayName}
            className="truncate text-base sm:text-lg md:text-xl"
          />
        </Link>
      </Container>
    </header>
  );
}
