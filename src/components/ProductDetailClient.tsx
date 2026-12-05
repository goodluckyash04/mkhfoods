"use client";

import { useEffect, useState } from "react";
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
  const [priceInteracted, setPriceInteracted] = useState(false);
  const basket = useEnquiryBasket();
  const setHasMobileBottomBar = basket?.setHasMobileBottomBar;
  const acceptingEnquiries = basket?.acceptingEnquiries ?? false;

  const availableOptions = product.options.filter((o) => o.isAvailable);
  const selectedOptions = availableOptions.filter((o) =>
    selectedOptionIds.includes(o.id),
  );
  const toggleOption = (id: string) => {
    setPriceInteracted(true);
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

  useEffect(() => {
    if (!setHasMobileBottomBar || !acceptingEnquiries || !activeVariant) {
      return;
    }
    setHasMobileBottomBar(true);
    return () => setHasMobileBottomBar(false);
  }, [setHasMobileBottomBar, acceptingEnquiries, activeVariant]);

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

  const qtyInBasket =
    basket && activeVariant
      ? basket.getQty(product.slug, activeVariant.label, selectedOptionIds)
      : 0;

  const pricing = activeVariant
    ? (() => {
        const { min, step } = stepFor(
          activeVariant.minOrderQty,
          activeVariant.unit,
        );
        const displayQty = qtyInBasket > 0 ? qtyInBasket : min;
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
              sum + Math.round((Number.parseFloat(o.extraPrice) || 0) * 100),
            0,
          );
        return { min, step, lineCalc, origCalc, flatSum };
      })()
    : null;

  const canOrder = Boolean(
    basket?.acceptingEnquiries &&
      activeVariant &&
      !isSoldOut &&
      activeVariant.isAvailable,
  );

  function renderQtyStepper(compact = false) {
    if (!basket || !activeVariant || !pricing) return null;
    return (
      <div
        className={`inline-flex min-h-[44px] items-center rounded-xl border border-brand-to/60 bg-brand-from/10 px-1 ${
          compact ? "justify-between" : ""
        }`}
      >
        <button
          type="button"
          onClick={() => {
            const next = qtyInBasket - pricing.step;
            if (next < pricing.min) {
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
          className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-brand-to transition-colors hover:bg-brand-to/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="min-w-[4.5rem] px-2 text-center text-sm font-bold text-brand-to">
          {formatQty(qtyInBasket)} {activeVariant.unit}
        </span>
        <button
          type="button"
          onClick={() =>
            basket.updateQty(
              product.slug,
              activeVariant.label,
              qtyInBasket + pricing.step,
              selectedOptionIds,
            )
          }
          aria-label={`Increase ${product.name} quantity`}
          className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-brand-to transition-colors hover:bg-brand-to/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-10">
        {/* Back link */}
        <div>
          <Link
            href={backHref}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground shadow-2xs transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to catalog
          </Link>
        </div>

        {/* Main Product Grid */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Large Gallery */}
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
              className="relative aspect-4/3 w-full overflow-hidden rounded-2xl border border-border bg-surface-muted shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
            >
              <ProductImage
                image={activeImage}
                productName={product.name}
                size="full"
                priority
                width={activeImage?.width ?? 800}
                height={activeImage?.height ?? 600}
                className={`h-full w-full object-cover text-5xl ${
                  isSoldOut ? "opacity-60 grayscale-[35%]" : ""
                }`}
              />

              {/* Non-overlapping Badge & Offer Ribbons */}
              {(product.badge !== "none" || (discountPrice && !isSoldOut)) && (
                <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-start justify-between gap-2">
                  {product.badge !== "none" ? (
                    <span className="brand-gradient-bg rounded-lg px-3 py-1 text-xs font-semibold text-white shadow-sm">
                      {BADGE_LABELS[product.badge]}
                    </span>
                  ) : (
                    <span aria-hidden="true" />
                  )}
                  {discountPrice && !isSoldOut && (
                    <span className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
                      {discountPrice.label}
                    </span>
                  )}
                </div>
              )}

              {isSoldOut && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-foreground/45 backdrop-blur-[1px]">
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
                    className="absolute top-1/2 left-2.5 z-10 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-surface/90 text-foreground shadow-sm transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from motion-reduce:transition-none"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={nextImage}
                    aria-label="Next photo"
                    className="absolute top-1/2 right-2.5 z-10 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-surface/90 text-foreground shadow-sm transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from motion-reduce:transition-none"
                  >
                    <ChevronRight className="h-5 w-5" />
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
                      className={`h-16 w-20 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from motion-reduce:transition-none ${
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

          {/* Info, Price Block & Option Chips */}
          <div className="space-y-6 lg:col-span-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-to">
                {product.categoryName}
                {product.groupName ? ` · ${product.groupName}` : ""}
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {product.name}
              </h1>
              {secondaryNames && (
                <p className="text-sm text-muted-foreground sm:text-base">
                  {secondaryNames}
                </p>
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
                      className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-normal text-muted-foreground"
                    >
                      <Icon
                        className="h-3.5 w-3.5 text-muted-foreground/80"
                        aria-hidden="true"
                      />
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

            {/* Clear Price Block + Option Chips */}
            {product.variants.length > 0 && activeVariant && pricing && (
              <div className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-xs sm:p-5">
                {/* Clear Price Block */}
                <div className="space-y-1">
                  <div
                    key={
                      priceInteracted
                        ? `${activeVariant.label}-${selectedOptionIds.join(",")}`
                        : "initial"
                    }
                    className={`flex flex-wrap items-baseline gap-2.5 ${
                      priceInteracted ? "animate-price-pop" : ""
                    }`}
                  >
                    <span
                      className={
                        isSoldOut
                          ? "text-2xl font-bold text-muted-foreground line-through sm:text-3xl"
                          : "text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
                      }
                    >
                      {formatINR(pricing.lineCalc.unitPaise)}{" "}
                      <span className="text-sm font-normal text-muted-foreground">
                        / {activeVariant.unit}
                      </span>
                    </span>
                    {pricing.origCalc && !isSoldOut && (
                      <span className="text-base font-medium text-muted-foreground line-through">
                        {formatINR(pricing.origCalc.unitPaise)}
                      </span>
                    )}
                    {discountPrice && !isSoldOut && (
                      <span className="rounded-lg bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">
                        {discountPrice.label}
                      </span>
                    )}
                    {pricing.flatSum > 0 && (
                      <span className="text-xs font-semibold text-brand-to">
                        +{formatINR(pricing.flatSum)} flat
                      </span>
                    )}
                  </div>

                  {activeDiscount && !isSoldOut && (
                    <p className="text-xs font-medium text-emerald-700">
                      {activeDiscount.name}
                      {discountCountdown ? ` · ${discountCountdown}` : ""}
                    </p>
                  )}

                  {(activeVariant.packSize ||
                    (Number.isFinite(minOrderNum) && minOrderNum > 1) ||
                    !activeVariant.isAvailable) && (
                    <div className="flex flex-wrap gap-3 pt-1 text-xs text-muted-foreground">
                      {activeVariant.packSize && (
                        <span>
                          Pack size:{" "}
                          {activeVariant.packSize.replace(/\.00$/, "")}{" "}
                          {activeVariant.unit}
                        </span>
                      )}
                      {Number.isFinite(minOrderNum) && minOrderNum > 1 && (
                        <span>
                          Min order:{" "}
                          {activeVariant.minOrderQty.replace(/\.00$/, "")}
                        </span>
                      )}
                      {!activeVariant.isAvailable && (
                        <span className="font-semibold text-red-600">
                          Option unavailable
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Variant Option Chips */}
                {product.variants.length > 1 && (
                  <div className="space-y-2 border-t border-border/70 pt-3.5">
                    <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Style / Variant
                    </span>
                    <div
                      role="group"
                      aria-label="Product variants"
                      className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-border bg-surface-muted/80 p-1"
                    >
                      {product.variants.map((v, idx) => {
                        const active = idx === selectedVariantIdx;
                        return (
                          <button
                            key={v.label}
                            type="button"
                            onClick={() => {
                              setSelectedVariantIdx(idx);
                              setPriceInteracted(true);
                            }}
                            aria-pressed={active}
                            className={
                              active
                                ? "inline-flex min-h-[40px] cursor-pointer items-center rounded-lg bg-surface px-4 py-1.5 text-xs font-semibold text-foreground shadow-xs ring-1 ring-brand-to/40 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from motion-reduce:transition-none sm:text-sm"
                                : "inline-flex min-h-[40px] cursor-pointer items-center rounded-lg px-4 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:text-sm"
                            }
                          >
                            {v.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Add-on Option Chips */}
                {availableOptions.length > 0 && (
                  <div className="space-y-2 border-t border-border/70 pt-3.5">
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
                                ? "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-brand-to bg-brand-from/10 px-3.5 py-2 text-xs font-semibold text-brand-to focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from disabled:opacity-50"
                                : "inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from disabled:opacity-50"
                            }
                          >
                            {selected && (
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            {optionLabel(opt, activeVariant.unit)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Primary Add to Basket / Stepper CTA */}
                {basket?.acceptingEnquiries && (
                  <div className="border-t border-border/70 pt-3.5">
                    {!canOrder ? (
                      <button
                        type="button"
                        disabled
                        aria-disabled="true"
                        className="inline-flex min-h-[44px] w-full cursor-not-allowed items-center justify-center rounded-xl border border-border bg-surface-muted px-4 py-2.5 text-sm font-semibold text-muted-foreground sm:w-auto"
                      >
                        {isSoldOut ? "Sold out" : "Currently unavailable"}
                      </button>
                    ) : qtyInBasket <= 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          basket.addItem(
                            product.slug,
                            activeVariant.label,
                            pricing.min,
                            selectedOptionIds,
                          )
                        }
                        className="brand-gradient-bg inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from focus-visible:ring-offset-2 motion-reduce:transition-none sm:w-auto"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Add to enquiry basket
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-3">
                        {renderQtyStepper()}
                        <button
                          type="button"
                          onClick={basket.openDrawer}
                          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
                        >
                          <ShoppingBag
                            className="h-3.5 w-3.5 text-brand-to"
                            aria-hidden="true"
                          />
                          View basket
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Share Actions */}
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
              >
                <Share2 className="h-4 w-4 text-brand-to" aria-hidden="true" />
                Share
              </button>

              <button
                type="button"
                onClick={copyLink}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
              >
                {copied ? (
                  <Check
                    className="h-4 w-4 text-emerald-600"
                    aria-hidden="true"
                  />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                {copied ? "Copied" : "Copy link"}
              </button>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
              >
                <MessageCircle
                  className="h-4 w-4 text-emerald-600"
                  aria-hidden="true"
                />
                Share on WhatsApp
              </a>
            </div>

            {/* Food Details */}
            {(product.ingredients ||
              product.allergens ||
              product.nutritionalInfo ||
              product.isPerishable) && (
              <div className="space-y-3 rounded-2xl border border-border bg-surface p-4 text-sm shadow-xs sm:p-5">
                <h2 className="font-semibold text-foreground">
                  Product Details
                </h2>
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
                    <p className="mt-0.5 text-foreground">
                      {product.ingredients}
                    </p>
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
          <section className="space-y-4 border-t border-border/70 pt-8">
            <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
              You might also like
            </h2>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4 sm:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]">
              {product.relatedProducts.map((rel) => (
                <CatalogProductCard key={rel.slug} product={rel} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Sticky Add-to-Basket Bar on Mobile */}
      {basket?.acceptingEnquiries && activeVariant && pricing && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(0,0,0,0.06)] backdrop-blur-md md:hidden print:hidden">
          <div className="mx-auto flex items-center justify-between gap-3">
            <div className="min-w-0">
              {product.variants.length > 1 && (
                <p className="truncate text-[11px] font-medium text-muted-foreground">
                  {activeVariant.label}
                </p>
              )}
              <div
                key={
                  priceInteracted
                    ? `mobile-${activeVariant.label}-${selectedOptionIds.join(",")}`
                    : "mobile-initial"
                }
                className={`flex items-baseline gap-1.5 ${
                  priceInteracted ? "animate-price-pop" : ""
                }`}
              >
                <span
                  className={
                    isSoldOut
                      ? "text-base font-bold text-muted-foreground line-through"
                      : "text-base font-bold text-foreground"
                  }
                >
                  {formatINR(pricing.lineCalc.unitPaise)}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    / {activeVariant.unit}
                  </span>
                </span>
                {pricing.origCalc && !isSoldOut && (
                  <span className="text-xs text-muted-foreground line-through">
                    {formatINR(pricing.origCalc.unitPaise)}
                  </span>
                )}
              </div>
            </div>

            {!canOrder ? (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="inline-flex min-h-[44px] shrink-0 cursor-not-allowed items-center justify-center rounded-xl border border-border bg-surface-muted px-4 text-xs font-semibold text-muted-foreground"
              >
                {isSoldOut ? "Sold out" : "Unavailable"}
              </button>
            ) : qtyInBasket <= 0 ? (
              <button
                type="button"
                onClick={() =>
                  basket.addItem(
                    product.slug,
                    activeVariant.label,
                    pricing.min,
                    selectedOptionIds,
                  )
                }
                className="brand-gradient-bg inline-flex min-h-[44px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from focus-visible:ring-offset-2 motion-reduce:transition-none"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add
              </button>
            ) : (
              renderQtyStepper(true)
            )}
          </div>
        </div>
      )}
    </>
  );
}
