import { Suspense, type ReactNode } from "react";
import { EnquiryBasketProvider } from "@/components/EnquiryBasketContext";
import {
  getPublicBusinessSettings,
  getPublicCatalog,
} from "@/lib/catalog/queries";
import { getSiteUrl } from "@/lib/site-url";

async function CatalogBasketShell({ children }: { children: ReactNode }) {
  const [catalog, settings] = await Promise.all([
    getPublicCatalog(),
    getPublicBusinessSettings(),
  ]);

  const catalogUrl = `${getSiteUrl()}/catalog`;

  return (
    <EnquiryBasketProvider
      products={catalog.products}
      settings={settings}
      catalogUrl={catalogUrl}
    >
      {children}
    </EnquiryBasketProvider>
  );
}

export default function CatalogLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<>{children}</>}>
      <CatalogBasketShell>{children}</CatalogBasketShell>
    </Suspense>
  );
}
