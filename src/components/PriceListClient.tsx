"use client";

import { useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Printer } from "lucide-react";
import type { PublicBusinessSettings } from "@/lib/business-hours";
import { formatRupeeDisplay } from "@/lib/catalog/filters";
import type {
  PublicCatalogData,
  PublicCatalogProduct,
} from "@/lib/catalog/queries";

type PriceListClientProps = {
  catalog: PublicCatalogData;
  settings: PublicBusinessSettings;
  catalogUrl: string;
};

type CategorySection = {
  slug: string;
  name: string;
  directProducts: PublicCatalogProduct[];
  groups: {
    name: string;
    products: PublicCatalogProduct[];
  }[];
};

export function PriceListClient({
  catalog,
  settings,
  catalogUrl,
}: PriceListClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const selectedCategory = searchParams.get("category") ?? "";
  const hideSoldOut = searchParams.get("hideSoldOut") === "1";

  const updateParams = (nextCategory: string, nextHideSoldOut: boolean) => {
    const params = new URLSearchParams();
    if (nextCategory) params.set("category", nextCategory);
    if (nextHideSoldOut) params.set("hideSoldOut", "1");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const sections = useMemo<CategorySection[]>(() => {
    const filteredProducts = catalog.products.filter((product) => {
      if (selectedCategory && product.categorySlug !== selectedCategory) {
        return false;
      }
      if (hideSoldOut && product.availability === "sold_out") {
        return false;
      }
      return true;
    });

    const result: CategorySection[] = [];

    for (const category of catalog.categories) {
      if (selectedCategory && category.slug !== selectedCategory) {
        continue;
      }
      const catProducts = filteredProducts.filter(
        (p) => p.categorySlug === category.slug,
      );
      if (catProducts.length === 0) continue;

      const directProducts = catProducts.filter((p) => p.groupName === null);
      const groups: { name: string; products: PublicCatalogProduct[] }[] = [];

      for (const group of category.groups) {
        const groupProducts = catProducts.filter(
          (p) => p.groupName === group.name,
        );
        if (groupProducts.length > 0) {
          groups.push({ name: group.name, products: groupProducts });
        }
      }

      result.push({
        slug: category.slug,
        name: category.name,
        directProducts,
        groups,
      });
    }

    return result;
  }, [catalog, selectedCategory, hideSoldOut]);

  const addressLine = [
    settings.area,
    settings.city,
    settings.state,
    settings.pincode,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-6">
      {/* Screen-only Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs print:hidden">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/catalog"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to catalog
          </Link>

          <select
            aria-label="Filter by category"
            value={selectedCategory}
            onChange={(e) => updateParams(e.target.value, hideSoldOut)}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground focus:border-brand-to focus:outline-none sm:text-sm"
          >
            <option value="">All categories</option>
            {catalog.categories.map((cat) => (
              <option key={cat.slug} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-foreground sm:text-sm">
            <input
              type="checkbox"
              checked={hideSoldOut}
              onChange={(e) => updateParams(selectedCategory, e.target.checked)}
              className="h-4 w-4 rounded border-border accent-brand-to"
            />
            Hide sold out
          </label>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="brand-gradient-bg inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print / Save PDF
        </button>
      </div>

      {/* Printable A4 Sheet */}
      <div className="rounded-2xl border border-border bg-white p-5 text-[#231f33] shadow-xs sm:p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none">
        {/* Sheet Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#231f33]/15 pb-4">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/transperent_logo.png"
              alt={settings.name}
              className="h-12 w-12 object-contain"
            />
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[#231f33] sm:text-2xl">
                {settings.name}
              </h1>
              {settings.tagline && (
                <p className="text-xs text-[#5c5770] sm:text-sm">
                  {settings.tagline}
                </p>
              )}
              {addressLine && (
                <p className="mt-0.5 text-xs text-[#5c5770]">{addressLine}</p>
              )}
            </div>
          </div>

          <div className="text-left text-xs text-[#5c5770] sm:text-right">
            <p className="font-semibold uppercase tracking-wider text-[#764ba2]">
              Price List
            </p>
            {settings.phonePrimary && <p>Call: +{settings.phonePrimary}</p>}
            {settings.whatsappNumber && (
              <p>WhatsApp: +{settings.whatsappNumber}</p>
            )}
          </div>
        </header>

        {/* Sections */}
        {sections.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#5c5770]">
            No products match the selected filters.
          </div>
        ) : (
          <div className="mt-6 space-y-7 print:mt-4 print:space-y-5">
            {sections.map((section) => (
              <section key={section.slug} className="space-y-3">
                <h2 className="break-after-avoid border-b border-[#e5e1f0] pb-1 text-base font-bold uppercase tracking-wide text-[#764ba2] sm:text-lg print:text-sm">
                  {section.name}
                </h2>

                {section.directProducts.length > 0 && (
                  <ProductTable products={section.directProducts} />
                )}

                {section.groups.map((group) => (
                  <div key={group.name} className="space-y-2 pt-1">
                    <h3 className="break-after-avoid text-xs font-bold uppercase tracking-wide text-[#5c5770] sm:text-sm print:text-xs">
                      {group.name}
                    </h3>
                    <ProductTable products={group.products} />
                  </div>
                ))}
              </section>
            ))}
          </div>
        )}

        <footer className="mt-8 border-t border-[#e5e1f0] pt-3 text-[11px] text-[#5c5770] print:mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>Prices are approximate and confirmed on WhatsApp.</span>
            <span>Live catalog: {catalogUrl}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}

function ProductTable({ products }: { products: PublicCatalogProduct[] }) {
  return (
    <div className="divide-y divide-[#e5e1f0]">
      {products.map((product) => {
        const isSoldOut = product.availability === "sold_out";
        const isSeasonal = product.availability === "seasonal";
        const altNames = [product.nameGu, product.nameHi]
          .filter(Boolean)
          .join(" · ");

        return (
          <div
            key={product.slug}
            className="print-avoid-break flex flex-col justify-between gap-2 py-2.5 sm:flex-row sm:items-baseline print:flex-row print:py-1.5"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <span
                  className={`text-sm font-semibold print:text-xs ${
                    isSoldOut
                      ? "text-[#5c5770] line-through"
                      : "text-[#231f33]"
                  }`}
                >
                  {product.name}
                </span>
                {altNames && (
                  <span className="text-xs text-[#5c5770] print:text-[10px]">
                    ({altNames})
                  </span>
                )}
                {isSoldOut && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                    Sold out
                  </span>
                )}
                {isSeasonal && (
                  <span className="rounded bg-[#f3f1f8] px-1.5 py-0.5 text-[10px] font-medium text-[#5c5770]">
                    Seasonal
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 sm:justify-end print:justify-end">
              {product.variants.map((variant) => {
                const minNum = Number.parseFloat(variant.minOrderQty);
                const showMin = Number.isFinite(minNum) && minNum > 1;
                return (
                  <div
                    key={variant.label}
                    className={`text-xs sm:text-sm print:text-xs ${
                      isSoldOut || !variant.isAvailable
                        ? "text-[#5c5770] line-through"
                        : "text-[#231f33]"
                    }`}
                  >
                    {product.variants.length > 1 && (
                      <span className="mr-1 text-[#5c5770]">
                        {variant.label}:
                      </span>
                    )}
                    <span className="font-bold">
                      {formatRupeeDisplay(variant.price)}
                    </span>
                    <span className="text-[#5c5770]"> / {variant.unit}</span>
                    {showMin && (
                      <span className="ml-1 text-[10px] text-[#5c5770]">
                        (Min {variant.minOrderQty.replace(/\.00$/, "")})
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
