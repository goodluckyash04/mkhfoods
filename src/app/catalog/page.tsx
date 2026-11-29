import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Printer } from "lucide-react";
import { CatalogClient } from "@/components/CatalogClient";
import { Container } from "@/components/Container";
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
  const location = [settings.area, settings.city].filter(Boolean).join(", ");

  return (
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

      {/* Compact Catalog Hero */}
      <div className="border-b border-border bg-surface-muted/40 py-4">
        <Container className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
                {settings.catalogTitle || "Our Catalog"}
              </h1>
              <OpenStatusBadge
                hours={settings.openingHours}
                timezone={settings.timezone}
              />
            </div>
            <p className="text-xs text-muted-foreground sm:text-sm">
              {settings.tagline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {location && (
              <span className="rounded-full bg-surface px-3 py-1 text-xs font-medium text-brand-to border border-border">
                {location}
              </span>
            )}
            <Link
              href="/catalog/price-list"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
            >
              <Printer
                className="h-3.5 w-3.5 text-brand-to"
                aria-hidden="true"
              />
              Price list
            </Link>
          </div>
        </Container>
      </div>

      <main className="flex-1 py-6 pb-24 sm:py-8 sm:pb-24">
        <Container>
          <Suspense
            fallback={
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-72 animate-pulse rounded-2xl border border-border bg-surface"
                  />
                ))}
              </div>
            }
          >
            <CatalogClient catalog={catalog} />
          </Suspense>
        </Container>
      </main>

      <PublicFooter settings={settings} categories={catalog.categories} />
    </div>
  );
}
