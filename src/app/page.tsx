import type { Metadata } from "next";
import { Container } from "@/components/Container";
import { EnquiryBasketProvider } from "@/components/EnquiryBasketContext";
import { HomeSectionsClient } from "@/components/HomeSectionsClient";
import { PublicFooter } from "@/components/PublicFooter";
import { PublicNoticeBanner } from "@/components/PublicNoticeBanner";
import { SiteHeader } from "@/components/SiteHeader";
import {
  getPublicBusinessSettings,
  getPublicCatalog,
} from "@/lib/catalog/queries";
import { getSiteUrl } from "@/lib/site-url";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicBusinessSettings();
  const siteUrl = getSiteUrl();
  const description = settings.metaDescription || settings.tagline;

  return {
    title: settings.name,
    description,
    alternates: { canonical: `${siteUrl}/` },
    openGraph: {
      title: settings.name,
      description,
      url: `${siteUrl}/`,
      type: "website",
    },
  };
}

export default async function HomePage() {
  const [settings, catalog] = await Promise.all([
    getPublicBusinessSettings(),
    getPublicCatalog(),
  ]);

  const siteUrl = getSiteUrl();
  const catalogUrl = `${siteUrl}/catalog`;

  return (
    <EnquiryBasketProvider
      products={catalog.products}
      settings={settings}
      catalogUrl={catalogUrl}
    >
      <div className="flex min-h-dvh flex-col">
        <PublicNoticeBanner
          enabled={settings.announcementEnabled}
          text={settings.announcementText}
          tone={settings.announcementTone}
          startsAt={settings.announcementStartsAt}
          endsAt={settings.announcementEndsAt}
        />
        <SiteHeader settings={settings} />

        <main className="flex-1 py-4 sm:py-6 lg:py-8">
          <Container>
            <HomeSectionsClient catalog={catalog} settings={settings} />
          </Container>
        </main>

        <PublicFooter settings={settings} />
      </div>
    </EnquiryBasketProvider>
  );
}
