"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  ArrowRight,
  MessageCircle,
  Phone,
  ShoppingBag,
  Sparkles,
  Tag as TagIcon,
} from "lucide-react";
import { CatalogProductCard } from "@/components/CatalogProductCard";
import type { PublicBusinessSettings } from "@/lib/business-hours";
import type {
  PublicCatalogData,
  PublicCatalogProduct,
} from "@/lib/catalog/queries";
import { activeDiscountFor } from "@/lib/pricing";
import { useNow } from "@/lib/use-now";

type HomeSectionsClientProps = {
  catalog: PublicCatalogData;
  settings: PublicBusinessSettings;
};

export function pickRecommendedProducts(
  products: readonly PublicCatalogProduct[],
): PublicCatalogProduct[] {
  const featured = products
    .filter((p) => p.isFeatured)
    .sort((a, b) => {
      const oa = a.featuredOrder ?? Number.MAX_SAFE_INTEGER;
      const ob = b.featuredOrder ?? Number.MAX_SAFE_INTEGER;
      if (oa !== ob) return oa - ob;
      return a.recommendedOrder - b.recommendedOrder;
    });

  if (featured.length > 0) {
    return featured.slice(0, 8);
  }

  // Fallback: Best Seller badge first, then newest published
  return [...products]
    .sort((a, b) => {
      const aBest = a.badge === "bestseller" ? 1 : 0;
      const bBest = b.badge === "bestseller" ? 1 : 0;
      if (aBest !== bBest) return bBest - aBest;
      const aTime = a.createdAtMs ?? 0;
      const bTime = b.createdAtMs ?? 0;
      if (aTime !== bTime) return bTime - aTime;
      return a.recommendedOrder - b.recommendedOrder;
    })
    .slice(0, 8);
}

export function HomeSectionsClient({
  catalog,
  settings,
}: HomeSectionsClientProps) {
  const now = useNow();

  const offerProducts = useMemo(() => {
    if (!now) return [];
    return catalog.products
      .filter((p) =>
        p.variants.some((v) =>
          Boolean(p.discounts && activeDiscountFor(v, p, p.discounts, now)),
        ),
      )
      .slice(0, 8);
  }, [catalog.products, now]);

  const recommendedProducts = useMemo(
    () => pickRecommendedProducts(catalog.products),
    [catalog.products],
  );

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of catalog.products) {
      map.set(p.categorySlug, (map.get(p.categorySlug) ?? 0) + 1);
    }
    return map;
  }, [catalog.products]);

  const whatsappHref = settings.whatsappNumber
    ? `https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, "")}`
    : null;
  const phoneHref = settings.phonePrimary
    ? `tel:+${settings.phonePrimary.replace(/[^\d]/g, "")}`
    : null;

  return (
    <div className="space-y-12">
      {/* Offers Strip (shown first when any offer is active) */}
      {offerProducts.length > 0 && (
        <section aria-labelledby="home-offers-heading" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <TagIcon className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2
                id="home-offers-heading"
                className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
              >
                Special Offers
              </h2>
            </div>
            <Link
              href="/catalog?onOffer=1"
              className="inline-flex items-center gap-1 text-sm font-semibold text-brand-to hover:underline"
            >
              See all offers
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            {offerProducts.map((product, idx) => (
              <CatalogProductCard
                key={product.slug}
                product={product}
                priority={idx < 2}
              />
            ))}
          </div>
        </section>
      )}

      {/* Recommended for You */}
      {recommendedProducts.length > 0 && (
        <section
          aria-labelledby="home-recommended-heading"
          className="space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-surface-muted text-brand-to">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2
                id="home-recommended-heading"
                className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
              >
                Recommended for you
              </h2>
            </div>
            <Link
              href="/catalog"
              className="inline-flex items-center gap-1 text-sm font-semibold text-brand-to hover:underline"
            >
              View all products
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            {recommendedProducts.map((product, idx) => (
              <CatalogProductCard
                key={product.slug}
                product={product}
                priority={offerProducts.length === 0 && idx < 2}
              />
            ))}
          </div>

          <div className="pt-2 text-center">
            <Link
              href="/catalog"
              className="brand-gradient-bg inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
            >
              View all products
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}

      {/* Category Tiles */}
      {catalog.categories.length > 0 && (
        <section
          aria-labelledby="home-categories-heading"
          className="space-y-4"
        >
          <h2
            id="home-categories-heading"
            className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
          >
            Browse by Category
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {catalog.categories.map((cat) => {
              const count = categoryCounts.get(cat.slug) ?? 0;
              return (
                <Link
                  key={cat.slug}
                  href={`/catalog#cat-${cat.slug}`}
                  className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-4 shadow-xs transition-all hover:border-brand-to/40 hover:shadow-md"
                >
                  <span className="text-base font-semibold text-foreground group-hover:text-brand-to">
                    {cat.name}
                  </span>
                  <span className="mt-2 text-xs text-muted-foreground">
                    {count} {count === 1 ? "item" : "items"}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* How to Order */}
      <section
        aria-labelledby="home-howto-heading"
        className="rounded-2xl border border-border bg-surface p-6 shadow-xs sm:p-8"
      >
        <h2
          id="home-howto-heading"
          className="text-lg font-bold tracking-tight text-foreground sm:text-xl"
        >
          How to Order
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-surface-muted/50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-to">
              1. Browse
            </p>
            <p className="mt-1 text-sm font-semibold text-foreground">
              Explore fresh kitchen items
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Pick Regular or Jain variants and optional add-ons.
            </p>
          </div>
          <div className="rounded-xl bg-surface-muted/50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-to">
              2. Add to Basket
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <ShoppingBag className="h-4 w-4 text-brand-to" aria-hidden="true" />
              Build your enquiry
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Adjust quantities in kg or pieces and add delivery notes.
            </p>
          </div>
          <div className="rounded-xl bg-surface-muted/50 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-to">
              3. Send on WhatsApp
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <MessageCircle
                className="h-4 w-4 text-emerald-600"
                aria-hidden="true"
              />
              Confirm directly with us
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              We confirm availability, final weight, and delivery slot on
              WhatsApp.
            </p>
          </div>
        </div>
      </section>

      {/* Contact Block */}
      <section
        aria-labelledby="home-contact-heading"
        className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-6 shadow-xs sm:flex-row sm:items-center sm:p-8"
      >
        <div className="space-y-1">
          <h2
            id="home-contact-heading"
            className="text-lg font-bold tracking-tight text-foreground"
          >
            Questions or bulk orders?
          </h2>
          <p className="text-sm text-muted-foreground">
            Reach out directly for custom party trays, festival hampers, or
            delivery queries.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              WhatsApp Us
            </a>
          )}
          {phoneHref && (
            <a
              href={phoneHref}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted"
            >
              <Phone className="h-4 w-4 text-brand-to" aria-hidden="true" />
              Call Now
            </a>
          )}
        </div>
      </section>
    </div>
  );
}
