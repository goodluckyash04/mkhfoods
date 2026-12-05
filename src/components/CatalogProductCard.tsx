"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Minus, Plus } from "lucide-react";
import { useEnquiryBasket } from "@/components/EnquiryBasketContext";
import { ProductImage } from "@/components/ProductImage";
import {
  computeLine,
  formatINR,
  formatQty,
  optionLabel,
  stepFor,
} from "@/lib/catalog/basket";
import { pickDisplayPrice } from "@/lib/catalog/filters";
import type { PublicCatalogProduct } from "@/lib/catalog/queries";
import {
  activeDiscountFor,
  effectivePrice,
  formatDiscountCountdown,
} from "@/lib/pricing";
import { getTagIcon } from "@/lib/tag-icons";
import { useNow } from "@/lib/use-now";

type CatalogProductCardProps = {
  product: PublicCatalogProduct;
  priority?: boolean;
  preferredVariantLabel?: string;
  backQueryString?: string;
  viewMode?: "grid" | "list";
};

const BADGE_LABELS: Record<
  Exclude<PublicCatalogProduct["badge"], "none">,
  string
> = {
  bestseller: "Best Seller",
  must_try: "Must Try",
  new: "New",
};

export function CatalogProductCard({
  product,
  priority = false,
  preferredVariantLabel,
  backQueryString = "",
  viewMode = "grid",
}: CatalogProductCardProps) {
  const defaultVariant = pickDisplayPrice(product, preferredVariantLabel);
  const [selectedLabel, setSelectedLabel] = useState<string>(
    defaultVariant?.label ?? "",
  );
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [priceInteracted, setPriceInteracted] = useState(false);

  const activeVariant = pickDisplayPrice(
    product,
    preferredVariantLabel || selectedLabel,
  );
  const now = useNow();
  const activeDiscount =
    now && activeVariant && product.discounts?.length
      ? activeDiscountFor(
          {
            label: activeVariant.label,
            price: activeVariant.price,
            isDefault:
              product.variants.find((v) => v.label === activeVariant.label)
                ?.isDefault ?? true,
          },
          product,
          product.discounts,
          now,
        )
      : null;
  const discountPrice =
    activeVariant && activeDiscount
      ? effectivePrice({ price: activeVariant.price }, activeDiscount)
      : null;
  const discountCountdown =
    now && activeDiscount?.endsAt
      ? formatDiscountCountdown(activeDiscount.endsAt, now)
      : null;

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

  const isSoldOut = product.availability === "sold_out";
  const basket = useEnquiryBasket();
  const qtyInBasket =
    basket && activeVariant
      ? basket.getQty(product.slug, activeVariant.label, selectedOptionIds)
      : 0;
  const canAdd = Boolean(
    basket?.acceptingEnquiries &&
      activeVariant &&
      !isSoldOut &&
      activeVariant.isAvailable,
  );
  const showDisabledSoldOutBtn = Boolean(
    basket?.acceptingEnquiries &&
      (isSoldOut || (activeVariant && !activeVariant.isAvailable)),
  );
  const isSeasonal = product.availability === "seasonal";
  const detailHref = backQueryString
    ? `/catalog/${product.slug}?from=${encodeURIComponent(backQueryString)}`
    : `/catalog/${product.slug}`;

  const secondaryNames = [product.nameGu, product.nameHi]
    .filter((n): n is string => Boolean(n && n.trim()))
    .join(" · ");

  const isList = viewMode === "list";
  const hasMultipleVariants = product.variants.length > 1;
  const hasOptions = availableOptions.length > 0 && Boolean(activeVariant);

  const visibleTags = product.tags.slice(0, 2);
  const extraTagCount = Math.max(0, product.tags.length - 2);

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
        return { min, step, lineCalc, origCalc };
      })()
    : null;

  function renderCompactAddControl() {
    if (!activeVariant || !basket || !pricing) return null;
    if (!canAdd && !showDisabledSoldOutBtn) return null;

    if (showDisabledSoldOutBtn) {
      return (
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="inline-flex h-8.5 shrink-0 cursor-not-allowed items-center justify-center rounded-full border border-border bg-surface-muted px-3 text-xs font-medium text-muted-foreground sm:h-9"
        >
          {isSoldOut ? "Sold out" : "Unavailable"}
        </button>
      );
    }

    if (qtyInBasket <= 0) {
      return (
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
          className="relative inline-flex h-[34px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-full border border-brand-to/40 bg-brand-from/10 px-3 text-xs font-semibold text-brand-to transition-colors hover:bg-brand-to hover:text-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from motion-reduce:transform-none motion-reduce:transition-none after:absolute after:-inset-x-1 after:-inset-y-1 after:content-[''] md:h-9 md:after:hidden"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add</span>
        </button>
      );
    }

    return (
      <div className="inline-flex h-[34px] shrink-0 items-center gap-0.5 rounded-full border border-brand-to/60 bg-brand-from/10 px-1 md:h-9">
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
          className="relative inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-brand-to transition-colors hover:bg-brand-to/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from after:absolute after:-inset-1.5 after:content-[''] md:after:hidden"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[1.75rem] px-0.5 text-center text-xs font-semibold whitespace-nowrap text-brand-to">
          {formatQty(qtyInBasket)}
          <span className="hidden sm:inline"> {activeVariant.unit}</span>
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
          className="relative inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-brand-to transition-colors hover:bg-brand-to/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from after:absolute after:-inset-1.5 after:content-[''] md:after:hidden"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <article
      className={`group flex h-full w-full min-w-0 rounded-2xl border border-border bg-surface shadow-xs transition-shadow duration-200 hover:shadow-md motion-reduce:transition-none ${
        isList ? "flex-row items-center gap-3 p-2.5 sm:gap-4 sm:p-3" : "max-w-[280px] flex-col"
      } ${isSoldOut ? "opacity-80" : ""}`}
    >
      {/* 4:3 rounded-xl image */}
      <Link
        href={detailHref}
        className={`relative block overflow-hidden rounded-xl bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from focus-visible:ring-offset-2 ${
          isList
            ? "h-16 w-16 shrink-0 sm:h-[72px] sm:w-[72px]"
            : "mx-2 mt-2 aspect-4/3"
        }`}
      >
        <ProductImage
          image={product.primaryImage}
          productName={product.name}
          size="thumb"
          priority={priority}
          width={320}
          height={240}
          className={`h-full w-full object-cover text-2xl transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none ${
            isSoldOut ? "opacity-55 grayscale-[35%]" : ""
          }`}
        />

        {/* Small non-overlapping ribbons (11-12px) */}
        {!isList && (product.badge !== "none" || (discountPrice && !isSoldOut)) && (
          <div className="pointer-events-none absolute inset-x-1.5 top-1.5 z-10 flex flex-wrap items-start justify-between gap-1">
            {product.badge !== "none" ? (
              <span className="brand-gradient-bg max-w-full truncate rounded-md px-1.5 py-0.5 text-[11px] font-semibold leading-tight text-white shadow-xs">
                {BADGE_LABELS[product.badge]}
              </span>
            ) : (
              <span aria-hidden="true" />
            )}

            {discountPrice && !isSoldOut && (
              <span className="max-w-full truncate rounded-md bg-emerald-600 px-1.5 py-0.5 text-[11px] font-semibold leading-tight text-white shadow-xs">
                {discountPrice.label}
              </span>
            )}
          </div>
        )}

        {isSoldOut && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-foreground/45">
            {!isList && (
              <span className="rounded-lg bg-surface px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-foreground shadow-xs">
                Sold out
              </span>
            )}
          </div>
        )}

        {!isList && !isSoldOut && isSeasonal && (
          <span className="pointer-events-none absolute bottom-1.5 left-1.5 z-10 rounded-md bg-surface/95 px-1.5 py-0.5 text-[11px] font-medium leading-tight text-brand-to shadow-xs">
            Seasonal
          </span>
        )}
      </Link>

      {/* Content in exact hierarchy: name, local name, description, tag chips, variants/options, price row */}
      <div
        className={`flex min-w-0 flex-1 flex-col ${
          isList ? "gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4" : "justify-between gap-2 p-2.5 sm:p-3"
        }`}
      >
        <div className="min-w-0 space-y-1">
          {/* 1. Name (15px medium, max 2 lines) */}
          <Link
            href={detailHref}
            className="line-clamp-2 text-[15px] font-medium leading-snug text-foreground transition-colors hover:text-brand-to focus-visible:outline-none focus-visible:underline"
          >
            {product.name}
          </Link>

          {/* 2. Local-language name (12px muted, only if present) */}
          {secondaryNames && (
            <p className="line-clamp-1 text-xs leading-snug text-muted-foreground">
              {secondaryNames}
            </p>
          )}

          {/* 3. Description (13px muted, clamped 2 lines, shown when present) */}
          {product.description && (
            <p
              className={`text-[13px] leading-snug text-muted-foreground ${
                isList ? "line-clamp-1" : "line-clamp-2"
              }`}
            >
              {product.description}
            </p>
          )}

          {/* 4. Tag chips (soft borderless metadata pills, max 2 + "+N") */}
          {!isList && visibleTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              {visibleTags.map((tag) => {
                const Icon = getTagIcon(tag.icon);
                return (
                  <span
                    key={tag.slug}
                    className="inline-flex items-center gap-1 rounded-full bg-surface-muted/90 px-2 py-0.5 text-[11px] font-normal leading-tight text-muted-foreground"
                  >
                    <Icon
                      className="h-3 w-3 shrink-0 text-muted-foreground/80"
                      aria-hidden="true"
                    />
                    <span className="truncate">{tag.name}</span>
                  </span>
                );
              })}
              {extraTagCount > 0 && (
                <span
                  title={product.tags
                    .slice(2)
                    .map((t) => t.name)
                    .join(", ")}
                  className="inline-flex items-center rounded-full bg-surface-muted/90 px-2 py-0.5 text-[11px] font-normal leading-tight text-muted-foreground"
                >
                  +{extraTagCount}
                </span>
              )}
            </div>
          )}

          {/* Variant unified segmented switcher ONLY when > 1 variant */}
          {hasMultipleVariants && (
            <div className="pt-1">
              <div
                role="group"
                aria-label={`Variants for ${product.name}`}
                className="inline-flex max-w-full flex-wrap items-center gap-0.5 rounded-lg border border-border bg-surface-muted/80 p-0.5"
              >
                {product.variants.map((v) => {
                  const active = activeVariant?.label === v.label;
                  return (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => {
                        setSelectedLabel(v.label);
                        setPriceInteracted(true);
                      }}
                      aria-pressed={active}
                      className={`relative inline-flex cursor-pointer items-center rounded-md px-2.5 py-1 text-[11px] leading-tight transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from motion-reduce:transition-none after:absolute after:inset-x-0 after:-inset-y-2 after:content-[''] md:after:hidden ${
                        active
                          ? "bg-surface font-semibold text-foreground shadow-xs ring-1 ring-brand-to/40"
                          : "font-medium text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Extra-price add-on option chips ONLY when options exist */}
          {hasOptions && activeVariant && (
            <div
              role="group"
              aria-label={`Options for ${product.name}`}
              className="flex flex-wrap items-center gap-1 pt-0.5"
            >
              {availableOptions.map((opt) => {
                const selected = selectedOptionIds.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isSoldOut}
                    onClick={() => toggleOption(opt.id)}
                    aria-pressed={selected}
                    className={`relative inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from disabled:cursor-not-allowed disabled:opacity-50 after:absolute after:inset-x-0 after:-inset-y-2 after:content-[''] md:after:hidden ${
                      selected
                        ? "border border-brand-to bg-brand-from/10 font-semibold text-brand-to"
                        : "border border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                    }`}
                  >
                    {selected && (
                      <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">
                      {optionLabel(opt, activeVariant.unit)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 5. Price Row + Right-aligned compact pill Add / Stepper */}
        {activeVariant && pricing && (
          <div
            className={`flex items-center justify-between gap-2 ${
              isList ? "shrink-0 sm:gap-3" : "mt-auto border-t border-border/60 pt-2"
            }`}
          >
            <div
              key={
                priceInteracted
                  ? `${activeVariant.label}-${selectedOptionIds.join(",")}`
                  : "initial"
              }
              className={`min-w-0 ${priceInteracted ? "animate-price-pop" : ""}`}
            >
              <div className="flex flex-wrap items-baseline gap-x-1">
                <span
                  className={
                    isSoldOut
                      ? "text-base font-semibold text-muted-foreground line-through"
                      : "text-base font-semibold tracking-tight text-foreground"
                  }
                >
                  {formatINR(pricing.lineCalc.unitPaise)}
                </span>
                <span className="text-xs font-normal text-muted-foreground">
                  / {activeVariant.unit}
                </span>
                {pricing.origCalc && !isSoldOut && (
                  <span className="text-xs font-normal text-muted-foreground line-through">
                    {formatINR(pricing.origCalc.unitPaise)}
                  </span>
                )}
              </div>
              {activeDiscount && !isSoldOut && (
                <p className="truncate text-[11px] font-medium text-emerald-700">
                  {activeDiscount.name}
                  {discountCountdown ? ` · ${discountCountdown}` : ""}
                </p>
              )}
            </div>

            {renderCompactAddControl()}
          </div>
        )}
      </div>
    </article>
  );
}
