import { Suspense } from "react";
import type { Metadata } from "next";
import { Container } from "@/components/Container";
import { PriceListClient } from "@/components/PriceListClient";
import {
  getPublicBusinessSettings,
  getPublicCatalog,
} from "@/lib/catalog/queries";
import { getSiteUrl } from "@/lib/site-url";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicBusinessSettings();
  const siteUrl = getSiteUrl();

  return {
    title: "Price List",
    description: settings.metaDescription || settings.tagline,
    alternates: { canonical: `${siteUrl}/catalog/price-list` },
  };
}

async function PriceListContent() {
  const [catalog, settings] = await Promise.all([
    getPublicCatalog(),
    getPublicBusinessSettings(),
  ]);
  const catalogUrl = `${getSiteUrl()}/catalog`;

  return (
    <PriceListClient
      catalog={catalog}
      settings={settings}
      catalogUrl={catalogUrl}
    />
  );
}

export default function PriceListPage() {
  return (
    <main className="min-h-dvh py-6 sm:py-8 print:min-h-0 print:py-0">
      <Container className="max-w-4xl print:max-w-none print:px-0">
        <Suspense
          fallback={
            <div className="h-96 animate-pulse rounded-2xl border border-border bg-surface" />
          }
        >
          <PriceListContent />
        </Suspense>
      </Container>
    </main>
  );
}
