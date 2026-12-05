import type { Metadata } from "next";
import { CatalogClient } from "@/components/CatalogClient";
import { Container } from "@/components/Container";
import { PublicFooter } from "@/components/PublicFooter";
import { PublicNoticeBanner } from "@/components/PublicNoticeBanner";
import { SiteHeader } from "@/components/SiteHeader";
import { getBrandLogoPath } from "@/lib/brand-logo";
import {
  getPublicBusinessSettings,
  getPublicCatalog,
} from "@/lib/catalog/queries";
import { getSiteUrl } from "@/lib/site-url";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicBusinessSettings();
  const siteUrl = getSiteUrl();
  const title = settings.catalogTitle || "Catalog";
  const description = settings.metaDescription || settings.tagline;

  return {
    title,
    description,
    alternates: { canonical: `${siteUrl}/catalog` },
    openGraph: {
      title: `${title} | ${settings.name}`,
      description,
      url: `${siteUrl}/catalog`,
      type: "website",
    },
  };
}

export default async function CatalogPage() {
  const [settings, catalog] = await Promise.all([
    getPublicBusinessSettings(),
    getPublicCatalog(),
  ]);
  const logoSrc = getBrandLogoPath();

  return (
    <div className="flex min-h-dvh flex-col">
      <PublicNoticeBanner
        enabled={settings.announcementEnabled}
        text={settings.announcementText}
        tone={settings.announcementTone}
        startsAt={settings.announcementStartsAt}
        endsAt={settings.announcementEndsAt}
      />
      <SiteHeader settings={settings} isCatalogPage />

      <main className="flex-1 pb-8 md:py-5 md:pb-10">
        <Container>
          <CatalogClient
            catalog={catalog}
            brand={{
              name: settings.name,
              shortName: settings.nameShort,
              logoSrc,
            }}
          />
        </Container>
      </main>

      <PublicFooter settings={settings} />
    </div>
  );
}
