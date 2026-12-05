"use client";

import { useState } from "react";
import Link from "next/link";
import { Minus, Plus } from "lucide-react";
import { useEnquiryBasket } from "@/components/EnquiryBasketContext";
import { ProductImage } from "@/components/ProductImage";
import { formatINR, computeLine, formatQty, optionLabel, stepFor } from "@/lib/catalog/basket";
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
  const isSeasonal = product.availability === "seasonal";
  const detailHref = backQueryString
    ? `/catalog/${product.slug}?from=${encodeURIComponent(backQueryString)}`
    : `/catalog/${product.slug}`;

  const secondaryNames = [product.nameGu, product.nameHi]
    .filter((n): n is string => Boolean(n && n.trim()))
    .join(" · ");

  const minOrderNum = activeVariant
    ? Number.parseFloat(activeVariant.minOrderQty)
    : 1;

  const isList = viewMode === "list";

  return (
    <article
      className={`group flex overflow-hidden rounded-2xl border border-border bg-surface shadow-xs transition-shadow hover:shadow-md ${
        isList ? "flex-col sm:flex-row" : "flex-col"
      }`}
    >
      {/* Thumbnail */}
      <Link
        href={detailHref}
        className={`relative block overflow-hidden bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from ${
          isList
            ? "aspect-4/3 w-full shrink-0 sm:w-52 md:w-60"
            : "aspect-4/3 w-full"
        }`}
      >
        <ProductImage
          image={product.primaryImage}
          productName={product.name}
          size="thumb"
          priority={priority}
          width={400}
          height={300}
          className={`h-full w-full object-cover text-3xl transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none ${
            isSoldOut ? "opacity-65 grayscale-[30%]" : ""
          }`}
        />

        {product.badge !== "none" && (
          <span className="brand-gradient-bg absolute top-2 left-2 rounded-lg px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white shadow-sm sm:top-2.5 sm:left-2.5 sm:px-2.5 sm:py-1 sm:text-[11px]">
            {BADGE_LABELS[product.badge]}
          </span>
        )}

        {discountPrice && !isSoldOut && (
          <span className="absolute top-2 right-2 rounded-lg bg-emerald-600 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-sm sm:top-2.5 sm:right-2.5 sm:px-2.5 sm:py-1 sm:text-[11px]">
            {discountPrice.label}
          </span>
        )}

        {isSoldOut && (
          <div className="absolute inset-0 flex items-center justify-center bg-foreground/45">
            <span className="rounded-xl bg-surface px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-foreground shadow-sm">
              Sold out
            </span>
          </div>
        )}

        {!isSoldOut && isSeasonal && (
          <span className="absolute right-2.5 bottom-2.5 rounded-lg bg-surface/95 px-2 py-0.5 text-[11px] font-semibold text-brand-to shadow-xs">
            Seasonal
          </span>
        )}
      </Link>

      {/* Content */}
      <div className="flex flex-1 flex-col justify-between gap-3 p-3 sm:p-4">
        <div className="space-y-2">
          <div>
            <Link
              href={detailHref}
              className="block text-base font-semibold leading-snug text-foreground hover:text-brand-to focus-visible:outline-none focus-visible:underline"
            >
              {product.name}
            </Link>
            {secondaryNames && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {secondaryNames}
              </p>
            )}
          </div>

          {product.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {product.tags.map((tag) => {
                const Icon = getTagIcon(tag.icon);
                return (
                  <span
                    key={tag.slug}
                    className="inline-flex items-center gap-1 rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-foreground"
                  >
                    <Icon className="h-3 w-3 text-brand-to" aria-hidden="true" />
                    {tag.name}
                  </span>
                );
              })}
            </div>
          )}

          {product.description && (
            <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {product.description}
            </p>
          )}
        </div>

        {/* Variant Switcher & Price */}
        <div className="space-y-2.5 border-t border-border/70 pt-3">
          {product.variants.length > 1 && (
            <div
              role="group"
              aria-label={`Variants for ${product.name}`}
              className="flex flex-wrap gap-1.5"
            >
              {product.variants.map((v) => {
                const active = activeVariant?.label === v.label;
                return (
                  <button
                    key={v.label}
                    type="button"
                    onClick={() => setSelectedLabel(v.label)}
                    aria-pressed={active}
                    className={
                      active
                        ? "brand-gradient-bg min-h-[36px] cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:min-h-[32px]"
                        : "min-h-[36px] cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:min-h-[32px]"
                    }
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
          )}

          {availableOptions.length > 0 && activeVariant && (
            <div
              role="group"
              aria-label={`Add-on options for ${product.name}`}
              className="flex flex-wrap gap-1.5"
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
                    className={
                      selected
                        ? "min-h-[36px] cursor-pointer rounded-lg border border-brand-to bg-brand-to/10 px-2.5 py-1 text-[11px] font-semibold text-brand-to focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from disabled:opacity-50 sm:min-h-[32px]"
                        : "min-h-[36px] cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from disabled:opacity-50 sm:min-h-[32px]"
                    }
                  >
                    {optionLabel(opt, activeVariant.unit)}
                  </button>
                );
              })}
            </div>
          )}

          {activeVariant && (
            <div className="space-y-0.5">
              <div className="flex items-baseline justify-between gap-2">
                {(() => {
                  const { min } = stepFor(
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
                        sum +
                        Math.round((Number.parseFloat(o.extraPrice) || 0) * 100),
                      0,
                    );

                  return (
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      {origCalc && !isSoldOut && (
                        <span className="text-xs font-medium text-muted-foreground line-through">
                          {formatINR(origCalc.unitPaise)}
                        </span>
                      )}
                      <span
                        className={
                          isSoldOut
                            ? "text-base font-semibold text-muted-foreground line-through"
                            : "text-base font-bold text-foreground sm:text-lg"
                        }
                      >
                        {formatINR(lineCalc.unitPaise)}{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          / {activeVariant.unit}
                        </span>
                      </span>
                      {flatSum > 0 && (
                        <span className="text-[11px] font-medium text-brand-to">
                          +{formatINR(flatSum)} flat
                        </span>
                      )}
                    </div>
                  );
                })()}

                {Number.isFinite(minOrderNum) && minOrderNum > 1 && (
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Min {activeVariant.minOrderQty.replace(/\.00$/, "")}
                  </span>
                )}
              </div>

              {activeDiscount && !isSoldOut && (
                <p className="text-[11px] font-medium text-emerald-700">
                  {activeDiscount.name}
                  {discountCountdown ? ` · ${discountCountdown}` : ""}
                </p>
              )}
            </div>
          )}

          {canAdd && activeVariant && basket && (
            <div className="pt-1">
              {(() => {
                const { min, step } = stepFor(
                  activeVariant.minOrderQty,
                  activeVariant.unit,
                );
                if (qtyInBasket <= 0) {
                  return (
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
                      className="inline-flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-brand-to/40 bg-brand-from/10 px-3 py-2 text-xs font-semibold text-brand-to transition-colors hover:bg-brand-to hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add
                    </button>
                  );
                }
                return (
                  <div className="flex items-center justify-between rounded-xl border border-brand-to/60 bg-brand-from/10 px-1.5 py-1">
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
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-brand-to transition-colors hover:bg-brand-to/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="text-xs font-bold text-brand-to">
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
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-brand-to transition-colors hover:bg-brand-to/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
