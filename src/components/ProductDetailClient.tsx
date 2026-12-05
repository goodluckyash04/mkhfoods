"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  ShoppingBag,
} from "lucide-react";
import { toast } from "sonner";
import { CatalogProductCard } from "@/components/CatalogProductCard";
import { useEnquiryBasket } from "@/components/EnquiryBasketContext";
import { ProductImage } from "@/components/ProductImage";
import {
  computeLine,
  formatINR,
  formatQty,
  optionLabel,
  stepFor,
} from "@/lib/catalog/basket";
import type { PublicProductDetail } from "@/lib/catalog/queries";
import {
  activeDiscountFor,
  effectivePrice,
  formatDiscountCountdown,
} from "@/lib/pricing";
import { getTagIcon } from "@/lib/tag-icons";
import { useNow } from "@/lib/use-now";

type ProductDetailClientProps = {
  product: PublicProductDetail;
  canonicalUrl: string;
  backHref: string;
};

const BADGE_LABELS: Record<
  Exclude<PublicProductDetail["badge"], "none">,
  string
> = {
  bestseller: "Best Seller",
  must_try: "Must Try",
  new: "New",
};

export function ProductDetailClient({
  product,
  canonicalUrl,
  backHref,
}: ProductDetailClientProps) {
  const defaultIdx = Math.max(
    0,
    product.variants.findIndex((v) => v.isDefault),
  );
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(defaultIdx);
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const basket = useEnquiryBasket();

  const availableOptions = product.options.filter((o) => o.isAvailable);
  const selectedOptions = availableOptions.filter((o) =>
    selectedOptionIds.includes(o.id),
  );
  const toggleOption = (id: string) => {
    setSelectedOptionIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const primaryImageIdx = Math.max(
    0,
    product.images.findIndex((i) => i.isPrimary),
  );
  const [activeImageIdx, setActiveImageIdx] = useState(primaryImageIdx);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const activeVariant =
    product.variants[selectedVariantIdx] ?? product.variants[0] ?? null;
  const now = useNow();
  const activeDiscount =
    now && activeVariant && product.discounts?.length
      ? activeDiscountFor(activeVariant, product, product.discounts, now)
      : null;
  const discountPrice =
    activeVariant && activeDiscount
      ? effectivePrice({ price: activeVariant.price }, activeDiscount)
      : null;
  const discountCountdown =
    now && activeDiscount?.endsAt
      ? formatDiscountCountdown(activeDiscount.endsAt, now)
      : null;
  const activeImage = product.images[activeImageIdx] ?? null;
  const isSoldOut = product.availability === "sold_out";
  const isSeasonal = product.availability === "seasonal";

  const secondaryNames = [product.nameGu, product.nameHi]
    .filter((n): n is string => Boolean(n && n.trim()))
    .join(" · ");

  function nextImage() {
    if (product.images.length <= 1) return;
    setActiveImageIdx((i) => (i + 1) % product.images.length);
  }

  function prevImage() {
    if (product.images.length <= 1) return;
    setActiveImageIdx(
      (i) => (i - 1 + product.images.length) % product.images.length,
    );
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(canonicalUrl);
      setCopied(true);
      toast.success("Link copied to clipboard!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link.");
    }
  }

  async function handleShare() {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: product.name,
          text: product.description || product.name,
          url: canonicalUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
      }
    }
    await copyLink();
  }

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `${product.name} — ${canonicalUrl}`,
  )}`;

  const minOrderNum = activeVariant
    ? Number.parseFloat(activeVariant.minOrderQty)
    : 1;

  return (
    <div className="space-y-10">
      {/* Back link */}
      <div>
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to catalog
        </Link>
      </div>

      {/* Main Product Grid */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Gallery */}
        <div className="space-y-3 lg:col-span-6">
          <div
            tabIndex={product.images.length > 1 ? 0 : undefined}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") nextImage();
              if (e.key === "ArrowLeft") prevImage();
            }}
            onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
            onTouchEnd={(e) => {
              if (touchStartX === null) return;
              const endX = e.changedTouches[0]?.clientX ?? touchStartX;
              const delta = endX - touchStartX;
              if (delta > 40) prevImage();
              if (delta < -40) nextImage();
              setTouchStartX(null);
            }}
            aria-label="Product photo gallery"
            className="relative aspect-4/3 w-full overflow-hidden rounded-2xl border border-border bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
          >
            <ProductImage
              image={activeImage}
              productName={product.name}
              size="full"
              priority
              width={activeImage?.width ?? 800}
              height={activeImage?.height ?? 600}
              className={`h-full w-full object-cover text-5xl ${
                isSoldOut ? "opacity-70 grayscale-[30%]" : ""
              }`}
            />

            {product.badge !== "none" && (
              <span className="brand-gradient-bg absolute top-3 left-3 rounded-lg px-3 py-1 text-xs font-semibold text-white shadow-sm">
                {BADGE_LABELS[product.badge]}
              </span>
            )}

            {isSoldOut && (
              <div className="absolute inset-0 flex items-center justify-center bg-foreground/45">
                <span className="rounded-xl bg-surface px-4 py-2 text-sm font-bold uppercase tracking-wider text-foreground shadow-sm">
                  Sold out
                </span>
              </div>
            )}

            {product.images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevImage}
                  aria-label="Previous photo"
                  className="absolute top-1/2 left-2.5 -translate-y-1/2 cursor-pointer rounded-full bg-surface/90 p-2 text-foreground shadow-sm hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={nextImage}
                  aria-label="Next photo"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-full bg-surface/90 p-2 text-foreground shadow-sm hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          {/* Thumbnails */}
          {product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {product.images.map((img, idx) => {
                const active = idx === activeImageIdx;
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`View photo ${idx + 1}`}
                    aria-pressed={active}
                    className={`h-16 w-20 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from ${
                      active
                        ? "border-brand-to shadow-xs"
                        : "border-transparent opacity-75 hover:opacity-100"
                    }`}
                  >
                    <ProductImage
                      image={img}
                      productName={product.name}
                      size="thumb"
                      width={160}
                      height={120}
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Info & Variants */}
        <div className="space-y-6 lg:col-span-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-brand-to sm:text-sm">
              {product.categoryName}
              {product.groupName ? ` · ${product.groupName}` : ""}
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {product.name}
            </h1>
            {secondaryNames && (
              <p className="text-sm text-muted-foreground">{secondaryNames}</p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {isSoldOut ? (
                <span className="rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                  Sold out
                </span>
              ) : isSeasonal ? (
                <span className="rounded-lg bg-surface-muted px-2.5 py-1 text-xs font-semibold text-brand-to">
                  Seasonal
                </span>
              ) : (
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                  Available
                </span>
              )}

              {product.tags.map((tag) => {
                const Icon = getTagIcon(tag.icon);
                return (
                  <span
                    key={tag.slug}
                    className="inline-flex items-center gap-1 rounded-lg bg-surface-muted px-2.5 py-1 text-xs font-medium text-foreground"
                  >
                    <Icon className="h-3.5 w-3.5 text-brand-to" aria-hidden="true" />
                    {tag.name}
                  </span>
                );
              })}
            </div>
          </div>

          {product.description && (
            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {product.description}
            </p>
          )}

          {/* Variant Selector & Price */}
          {product.variants.length > 0 && activeVariant && (
            <div className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-xs">
              <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Select option
              </span>
              <div
                role="group"
                aria-label="Product variants"
                className="flex flex-wrap gap-2"
              >
                {product.variants.map((v, idx) => {
                  const active = idx === selectedVariantIdx;
                  return (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => setSelectedVariantIdx(idx)}
                      aria-pressed={active}
                      className={
                        active
                          ? "brand-gradient-bg cursor-pointer rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:text-sm"
                          : "cursor-pointer rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:text-sm"
                      }
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>

              {availableOptions.length > 0 && (
                <div className="space-y-1.5 border-t border-border/70 pt-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Optional Add-ons
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {availableOptions.map((opt) => {
                      const selected = selectedOptionIds.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isSoldOut}
                          onClick={() => toggleOption(opt.id)}
                          aria-pressed={selected}
                          className={
                            selected
                              ? "cursor-pointer rounded-xl border border-brand-to bg-brand-to/10 px-3 py-1.5 text-xs font-semibold text-brand-to focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from disabled:opacity-50"
                              : "cursor-pointer rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from disabled:opacity-50"
                          }
                        >
                          {optionLabel(opt, activeVariant.unit)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border/70 pt-3">
                {(() => {
                  const { min } = stepFor(
                    activeVariant.minOrderQty,
                    activeVariant.unit,
                  );
                  const qtyInBasketNow = basket
                    ? basket.getQty(
                        product.slug,
                        activeVariant.label,
                        selectedOptionIds,
                      )
                    : 0;
                  const displayQty = qtyInBasketNow > 0 ? qtyInBasketNow : min;
                  const lineCalc = computeLine(
                    activeVariant.price,
                    displayQty,
                    selectedOptions,
                    activeDiscount,
                  );
                  const origCalc = activeDiscount
                    ? computeLine(
                        activeVariant.price,
                        displayQty,
                        selectedOptions,
                        null,
                      )
                    : null;
                  const flatSum = selectedOptions
                    .filter((o) => o.pricingMode === "flat")
                    .reduce(
                      (sum, o) =>
                        sum +
                        Math.round((Number.parseFloat(o.extraPrice) || 0) * 100),
                      0,
                    );

                  return (
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-baseline gap-2">
                        {origCalc && !isSoldOut && (
                          <span className="text-base font-medium text-muted-foreground line-through">
                            {formatINR(origCalc.unitPaise)}
                          </span>
                        )}
                        <span
                          className={
                            isSoldOut
                              ? "text-2xl font-bold text-muted-foreground line-through"
                              : "text-2xl font-bold text-foreground"
                          }
                        >
                          {formatINR(lineCalc.unitPaise)}{" "}
                          <span className="text-sm font-normal text-muted-foreground">
                            / {activeVariant.unit}
                          </span>
                        </span>
                        {discountPrice && !isSoldOut && (
                          <span className="rounded-lg bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">
                            {discountPrice.label}
                          </span>
                        )}
                        {flatSum > 0 && (
                          <span className="text-xs font-semibold text-brand-to">
                            +{formatINR(flatSum)} flat
                          </span>
                        )}
                      </div>
                      {activeDiscount && !isSoldOut && (
                        <p className="text-xs font-medium text-emerald-700">
                          {activeDiscount.name}
                          {discountCountdown ? ` · ${discountCountdown}` : ""}
                        </p>
                      )}
                    </div>
                  );
                })()}

                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  {activeVariant.packSize && (
                    <span>
                      Pack size: {activeVariant.packSize.replace(/\.00$/, "")}{" "}
                      {activeVariant.unit}
                    </span>
                  )}
                  {Number.isFinite(minOrderNum) && minOrderNum > 1 && (
                    <span>
                      Min order: {activeVariant.minOrderQty.replace(/\.00$/, "")}
                    </span>
                  )}
                  {!activeVariant.isAvailable && (
                    <span className="font-semibold text-red-600">
                      Option unavailable
                    </span>
                  )}
                </div>

                {(() => {
                  if (
                    !basket?.acceptingEnquiries ||
                    isSoldOut ||
                    !activeVariant.isAvailable
                  ) {
                    return null;
                  }
                  const qtyInBasket = basket.getQty(
                    product.slug,
                    activeVariant.label,
                    selectedOptionIds,
                  );
                  const { min, step } = stepFor(
                    activeVariant.minOrderQty,
                    activeVariant.unit,
                  );

                  if (qtyInBasket <= 0) {
                    return (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() =>
                            basket.addItem(
                              product.slug,
                              activeVariant.label,
                              min,
                              selectedOptionIds,
                            )
                          }
                          className="brand-gradient-bg inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:w-auto"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          Add to enquiry basket
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <div className="inline-flex items-center rounded-xl border border-brand-to/60 bg-brand-from/10 p-1">
                        <button
                          type="button"
                          onClick={() => {
                            const next = qtyInBasket - step;
                            if (next < min) {
                              basket.removeItem(
                                product.slug,
                                activeVariant.label,
                                selectedOptionIds,
                              );
                            } else {
                              basket.updateQty(
                                product.slug,
                                activeVariant.label,
                                next,
                                selectedOptionIds,
                              );
                            }
                          }}
                          aria-label={`Decrease ${product.name} quantity`}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-brand-to transition-colors hover:bg-brand-to/15"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="min-w-[4.5rem] px-3 text-center text-sm font-bold text-brand-to">
                          {formatQty(qtyInBasket)} {activeVariant.unit}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            basket.updateQty(
                              product.slug,
                              activeVariant.label,
                              qtyInBasket + step,
                              selectedOptionIds,
                            )
                          }
                          aria-label={`Increase ${product.name} quantity`}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-brand-to transition-colors hover:bg-brand-to/15"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={basket.openDrawer}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted"
                      >
                        <ShoppingBag className="h-3.5 w-3.5 text-brand-to" aria-hidden="true" />
                        View basket
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* Share Actions */}
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleShare}
              className="brand-gradient-bg inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              Share
            </button>

            <button
              type="button"
              onClick={copyLink}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
            >
              {copied ? (
                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copied ? "Copied" : "Copy link"}
            </button>

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
            >
              <MessageCircle className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              Share on WhatsApp
            </a>
          </div>

          {/* Food Details */}
          {(product.ingredients ||
            product.allergens ||
            product.nutritionalInfo ||
            product.isPerishable) && (
            <div className="space-y-3 rounded-2xl border border-border bg-surface p-4 text-sm shadow-xs">
              <h2 className="font-semibold text-foreground">Product Details</h2>
              {product.isPerishable && product.shelfLifeDays && (
                <p className="flex items-center gap-2 text-xs font-medium text-brand-to">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  Perishable · Best consumed within {product.shelfLifeDays}{" "}
                  {product.shelfLifeDays === 1 ? "day" : "days"}
                </p>
              )}
              {product.ingredients && (
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Ingredients
                  </span>
                  <p className="mt-0.5 text-foreground">{product.ingredients}</p>
                </div>
              )}
              {product.allergens && (
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Allergens
                  </span>
                  <p className="mt-0.5 text-foreground">{product.allergens}</p>
                </div>
              )}
              {product.nutritionalInfo && (
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Nutritional Info
                  </span>
                  <p className="mt-0.5 text-foreground">
                    {product.nutritionalInfo}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Related Products */}
      {product.relatedProducts.length > 0 && (
        <section className="space-y-4 border-t border-border pt-8">
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            You might also like
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {product.relatedProducts.map((rel) => (
              <CatalogProductCard key={rel.slug} product={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
