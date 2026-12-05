import { SiteHeaderBar } from "@/components/SiteHeaderBar";
import type { PublicBusinessSettings } from "@/lib/business-hours";
import { getBrandLogoPath } from "@/lib/brand-logo";
import { getPublicBusinessSettings } from "@/lib/catalog/queries";

type SiteHeaderProps = {
  settings?: PublicBusinessSettings;
  businessName?: string;
  shortName?: string;
  showPublicControls?: boolean;
  isCatalogPage?: boolean;
};

export async function SiteHeader({
  settings,
  businessName,
  shortName,
  showPublicControls = true,
  isCatalogPage = false,
}: SiteHeaderProps = {}) {
  const logoSrc = getBrandLogoPath();
  const resolved = settings ?? (await getPublicBusinessSettings());
  const displayName = businessName ?? resolved.name;
  const displayShort = shortName ?? resolved.nameShort;

  return (
    <SiteHeaderBar
      logoSrc={logoSrc}
      displayName={displayName}
      displayShort={displayShort}
      openingHours={resolved.openingHours}
      timezone={resolved.timezone}
      showPublicControls={showPublicControls}
      isCatalogPage={isCatalogPage}
    />
  );
}
