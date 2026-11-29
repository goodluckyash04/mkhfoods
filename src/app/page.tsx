import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { BrandName } from "@/components/BrandName";
import { Container } from "@/components/Container";
import { EnquiryBasketProvider } from "@/components/EnquiryBasketContext";
import { HomeSectionsClient } from "@/components/HomeSectionsClient";
import { OpenStatusBadge } from "@/components/OpenStatusBadge";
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
  const locationLabel = [settings.area, settings.city, settings.state]
    .filter(Boolean)
    .join(", ");
  const whatsappHref = settings.whatsappNumber
    ? `https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, "")}`
    : null;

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
        <SiteHeader
          businessName={settings.name}
          shortName={settings.nameShort}
        />

        <main className="flex-1 py-8 sm:py-10 lg:py-12">
          <Container className="space-y-12">
            {/* Hero */}
            <section className="rounded-3xl border border-border bg-surface p-6 shadow-sm sm:p-10 lg:p-12">
              <div className="max-w-3xl space-y-5">
                <div className="flex flex-wrap items-center gap-2.5">
                  {locationLabel && (
                    <span className="inline-flex items-center rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-brand-to sm:text-sm">
                      {locationLabel}
                    </span>
                  )}
                  <OpenStatusBadge
                    hours={settings.openingHours}
                    timezone={settings.timezone}
                  />
                </div>

                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                  <BrandName as="span" name={settings.name} />
                </h1>

                <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
                  {settings.tagline}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    href="/catalog"
                    className="brand-gradient-bg inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from focus-visible:ring-offset-2 sm:text-base"
                  >
                    View catalog
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  {whatsappHref && (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted sm:text-base"
                    >
                      <MessageCircle
                        className="h-4 w-4 text-emerald-600"
                        aria-hidden="true"
                      />
                      WhatsApp
                    </a>
                  )}
                </div>
              </div>
            </section>

            <HomeSectionsClient catalog={catalog} settings={settings} />
          </Container>
        </main>

        <PublicFooter settings={settings} categories={catalog.categories} />
      </div>
    </EnquiryBasketProvider>
  );
}
