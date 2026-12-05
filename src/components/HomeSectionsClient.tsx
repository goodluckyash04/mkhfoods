"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle, Sparkles, Tag as TagIcon } from "lucide-react";
import { CatalogProductCard } from "@/components/CatalogProductCard";
import { ProductImage } from "@/components/ProductImage";
import type { PublicBusinessSettings } from "@/lib/business-hours";
import { formatINR } from "@/lib/catalog/basket";
import { pickDisplayPrice } from "@/lib/catalog/filters";
import type {
  PublicCatalogData,
  PublicCatalogProduct,
  PublicImageMeta,
} from "@/lib/catalog/queries";
import {
  activeDiscountFor,
  effectivePrice,
  formatDiscountCountdown,
} from "@/lib/pricing";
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

/**
 * Compact public home layout:
 *   1. Compact hero highlight card (max ~280px on desktop, 40% left image; 16:9 stacked on mobile)
 *   2. Active Offers strip (compact catalog cards, only when offers are live)
 *   3. Recommended (scroll-snap row on mobile, 4-5 col grid on desktop, up to 8 compact cards)
 *   4. Categories grid (auto-fill minmax(180px, 1fr), ~120px height images; hidden when <= 1 category)
 *   5. Slim single-row "Explore the full menu" strip
 */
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

  const categoryTiles = useMemo(() => {
    const countMap = new Map<string, number>();
    const imageMap = new Map<string, PublicImageMeta | null>();

    for (const p of catalog.products) {
      countMap.set(p.categorySlug, (countMap.get(p.categorySlug) ?? 0) + 1);
      if (!imageMap.get(p.categorySlug) && p.primaryImage) {
        imageMap.set(p.categorySlug, p.primaryImage);
      }
    }

    return catalog.categories.map((cat) => ({
      slug: cat.slug,
      name: cat.name,
      count: countMap.get(cat.slug) ?? 0,
      image: imageMap.get(cat.slug) ?? null,
    }));
  }, [catalog.categories, catalog.products]);

  const heroProduct = offerProducts[0] ?? recommendedProducts[0] ?? null;
  const heroVariant = heroProduct ? pickDisplayPrice(heroProduct) : null;
  const heroDiscount =
    now && heroProduct && heroVariant && heroProduct.discounts?.length
      ? activeDiscountFor(
          {
            label: heroVariant.label,
            price: heroVariant.price,
            isDefault:
              heroProduct.variants.find((v) => v.label === heroVariant.label)
                ?.isDefault ?? true,
          },
          heroProduct,
          heroProduct.discounts,
          now,
        )
      : null;
  const heroDiscountPrice =
    heroVariant && heroDiscount
      ? effectivePrice({ price: heroVariant.price }, heroDiscount)
      : null;
  const heroCountdown =
    now && heroDiscount?.endsAt
      ? formatDiscountCountdown(heroDiscount.endsAt, now)
      : null;

  const whatsappHref = settings.whatsappNumber
    ? `https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, "")}`
    : null;

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* 1. Compact Hero Card (max ~280px on desktop, 40% left image; 16:9 stacked on mobile) */}
      <section aria-label="Featured highlight">
        {heroProduct ? (
          <div className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-sm md:h-[260px] md:max-h-[280px] md:flex-row">
            <Link
              href={`/catalog/${heroProduct.slug}`}
              className="group relative aspect-video w-full shrink-0 overflow-hidden bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from md:aspect-auto md:h-full md:w-[40%]"
            >
              <ProductImage
                image={heroProduct.primaryImage}
                productName={heroProduct.name}
                size="full"
                priority
                width={640}
                height={360}
                className="h-full w-full object-cover text-4xl transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
              />
              {heroDiscountPrice && (
                <span className="absolute top-2.5 right-2.5 rounded-md bg-emerald-600 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white shadow-xs">
                  {heroDiscountPrice.label}
                </span>
              )}
            </Link>

            <div className="flex min-w-0 flex-1 flex-col justify-center gap-2.5 p-4 md:px-6 md:py-5">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-to">
                  {heroDiscount
                    ? `${heroDiscount.name}${heroCountdown ? ` · ${heroCountdown}` : ""}`
                    : heroProduct.isFeatured
                      ? `Featured · ${heroProduct.categoryName}`
                      : heroProduct.categoryName}
                </p>

                <h1 className="line-clamp-1 text-lg font-bold tracking-tight text-foreground sm:text-xl md:text-2xl">
                  <Link
                    href={`/catalog/${heroProduct.slug}`}
                    className="hover:text-brand-to focus-visible:outline-none focus-visible:underline"
                  >
                    {heroProduct.name}
                  </Link>
                </h1>

                {heroProduct.description && (
                  <p className="line-clamp-1 text-xs text-muted-foreground sm:text-sm">
                    {heroProduct.description}
                  </p>
                )}
              </div>

              {heroVariant && (
                <div className="flex flex-wrap items-baseline gap-1.5">
                  <span className="text-lg font-semibold text-foreground sm:text-xl">
                    {formatINR(
                      Math.round(
                        Number.parseFloat(
                          heroDiscountPrice
                            ? heroDiscountPrice.final
                            : heroVariant.price,
                        ) * 100,
                      ),
                    )}
                  </span>
                  <span className="text-xs text-muted-foreground sm:text-sm">
                    / {heroVariant.unit}
                  </span>
                  {heroDiscountPrice && (
                    <span className="text-xs font-medium text-muted-foreground line-through sm:text-sm">
                      {formatINR(
                        Math.round(Number.parseFloat(heroVariant.price) * 100),
                      )}
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                <Link
                  href="/catalog"
                  className="brand-gradient-bg relative inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from focus-visible:ring-offset-2 sm:text-sm after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] md:after:hidden"
                >
                  <span>Browse catalog</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:text-sm after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] md:after:hidden"
                  >
                    <MessageCircle
                      className="h-3.5 w-3.5 text-emerald-600"
                      aria-hidden="true"
                    />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
              {settings.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/catalog"
                className="brand-gradient-bg inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95 sm:text-sm"
              >
                Browse catalog
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted sm:text-sm"
                >
                  <MessageCircle
                    className="h-3.5 w-3.5 text-emerald-600"
                    aria-hidden="true"
                  />
                  WhatsApp
                </a>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 2. Offers Strip (compact cards, shown only when offers are active) */}
      {offerProducts.length > 0 && (
        <section aria-labelledby="home-offers-heading" className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                <TagIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <h2
                id="home-offers-heading"
                className="text-[18px] font-semibold tracking-tight text-foreground"
              >
                Special Offers
              </h2>
            </div>
            <Link
              href="/catalog?onOffer=1"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-to hover:underline sm:text-sm"
            >
              See all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))]">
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

      {/* 3. Recommended — scroll-snap on mobile, 4-5 col desktop grid, up to 8 compact cards */}
      {recommendedProducts.length > 0 && (
        <section
          aria-labelledby="home-recommended-heading"
          className="space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-surface-muted text-brand-to">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <h2
                id="home-recommended-heading"
                className="text-[18px] font-semibold tracking-tight text-foreground"
              >
                Recommended
              </h2>
            </div>
            <Link
              href="/catalog"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-to hover:underline sm:text-sm"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="-mx-4 flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))] sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0">
            {recommendedProducts.map((product, idx) => (
              <div
                key={product.slug}
                className="flex w-[168px] shrink-0 snap-start sm:w-auto"
              >
                <CatalogProductCard
                  product={product}
                  priority={offerProducts.length === 0 && idx < 2}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Categories — compact ~120px image tiles; hidden when <= 1 category */}
      {categoryTiles.length > 1 && (
        <section
          aria-labelledby="home-categories-heading"
          className="space-y-3.5"
        >
          <h2
            id="home-categories-heading"
            className="text-[18px] font-semibold tracking-tight text-foreground"
          >
            Categories
          </h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))]">
            {categoryTiles.map((cat) => (
              <Link
                key={cat.slug}
                href={`/catalog#cat-${cat.slug}`}
                className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-xs transition-all hover:border-brand-to/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from motion-reduce:transition-none"
              >
                <div className="h-[120px] w-full overflow-hidden bg-surface-muted">
                  <ProductImage
                    image={cat.image}
                    productName={cat.name}
                    size="thumb"
                    width={320}
                    height={160}
                    className="h-full w-full object-cover text-2xl transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <span className="truncate text-sm font-medium text-foreground group-hover:text-brand-to">
                    {cat.name}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {cat.count}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 5. Slim single-row CTA */}
      <section
        aria-label="Open full catalog"
        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-2.5 shadow-2xs sm:px-5 sm:py-3"
      >
        <p className="text-sm font-medium text-foreground sm:text-base">
          Explore the full menu
        </p>
        <Link
          href="/catalog"
          className="brand-gradient-bg relative inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold text-white shadow-2xs transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:text-sm after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] md:after:hidden"
        >
          <span>Browse catalog</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
