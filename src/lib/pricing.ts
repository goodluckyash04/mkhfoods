import { parseDecimalToMinorUnits } from "@/lib/variants";

function formatMinorUnits(paise: number): string {
  const safe = Math.max(0, Math.round(paise));
  const whole = Math.floor(safe / 100);
  const frac = safe % 100;
  return `${whole}.${String(frac).padStart(2, "0")}`;
}

export type PricingDiscount = {
  id: string;
  name: string;
  type: "percent" | "flat";
  value: string;
  scopeType: "products" | "category" | "all";
  categoryId?: string | null;
  categoryIsGroup?: boolean;
  categorySlug?: string | null;
  productIds?: readonly string[];
  productSlugs?: readonly string[];
  variantScope: "all" | "default" | "label";
  variantLabel?: string | null;
  startsAt: string | Date;
  endsAt?: string | Date | null;
  isEnabled: boolean;
};

export type PricingProductRef = {
  id?: string;
  slug?: string;
  categoryId?: string | null;
  groupId?: string | null;
  categorySlug?: string | null;
  groupSlug?: string | null;
};

export type PricingVariantRef = {
  label: string;
  price: string;
  isDefault: boolean;
};

export type EffectivePriceResult = {
  original: string;
  final: string;
  savedAmount: string;
  savedPercent: number;
  label: string;
  endsAt: string | null;
  originalPaise: number;
  finalPaise: number;
  savedPaise: number;
  isClamped: boolean;
};

const MIN_DISCOUNTED_PAISE = 100; // ₹1.00

function toMs(val: string | Date | null | undefined): number | null {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  const ms = d.getTime();
  return Number.isFinite(ms) ? ms : null;
}

function discountSpecificity(d: PricingDiscount): number {
  if (d.scopeType === "products") return 4;
  if (d.scopeType === "category") return d.categoryIsGroup ? 3 : 2;
  return 1;
}

function matchesProductScope(
  discount: PricingDiscount,
  product: PricingProductRef,
): boolean {
  if (discount.scopeType === "all") return true;

  if (discount.scopeType === "products") {
    if (product.id && discount.productIds?.includes(product.id)) return true;
    if (product.slug && discount.productSlugs?.includes(product.slug)) {
      return true;
    }
    return false;
  }

  if (discount.scopeType === "category") {
    if (
      discount.categoryId &&
      (product.categoryId === discount.categoryId ||
        product.groupId === discount.categoryId)
    ) {
      return true;
    }
    if (
      discount.categorySlug &&
      (product.categorySlug === discount.categorySlug ||
        product.groupSlug === discount.categorySlug)
    ) {
      return true;
    }
    return false;
  }

  return false;
}

function matchesVariantScope(
  discount: PricingDiscount,
  variant: PricingVariantRef,
): boolean {
  if (discount.variantScope === "all") return true;
  if (discount.variantScope === "default") return variant.isDefault;
  if (discount.variantScope === "label") {
    if (!discount.variantLabel) return false;
    return (
      variant.label.trim().toLowerCase() ===
      discount.variantLabel.trim().toLowerCase()
    );
  }
  return false;
}

export function effectivePrice(
  variant: Pick<PricingVariantRef, "price">,
  discount: PricingDiscount,
): EffectivePriceResult {
  const originalPaise = parseDecimalToMinorUnits(variant.price) ?? 0;
  const minAllowed = Math.min(originalPaise, MIN_DISCOUNTED_PAISE);
  let rawFinalPaise = originalPaise;
  let label = "";

  if (discount.type === "percent") {
    const pctBasisPoints = parseDecimalToMinorUnits(discount.value) ?? 0;
    const discountPaise = Math.round((originalPaise * pctBasisPoints) / 10000);
    rawFinalPaise = originalPaise - discountPaise;
    const cleanPct = discount.value.replace(/\.00$/, "");
    label = `${cleanPct}% OFF`;
  } else {
    const flatPaise = parseDecimalToMinorUnits(discount.value) ?? 0;
    rawFinalPaise = originalPaise - flatPaise;
    const cleanFlat = discount.value.replace(/\.00$/, "");
    label = `₹${cleanFlat} OFF`;
  }

  const isClamped = rawFinalPaise < minAllowed && originalPaise > minAllowed;
  const finalPaise = Math.max(minAllowed, rawFinalPaise);
  const savedPaise = Math.max(0, originalPaise - finalPaise);
  const savedPercent =
    originalPaise > 0 ? Math.round((savedPaise * 100) / originalPaise) : 0;

  const endsMs = toMs(discount.endsAt);

  return {
    original: formatMinorUnits(originalPaise),
    final: formatMinorUnits(finalPaise),
    savedAmount: formatMinorUnits(savedPaise),
    savedPercent,
    label,
    endsAt: endsMs !== null ? new Date(endsMs).toISOString() : null,
    originalPaise,
    finalPaise,
    savedPaise,
    isClamped,
  };
}

export function activeDiscountFor(
  variant: PricingVariantRef,
  product: PricingProductRef,
  discounts: readonly PricingDiscount[],
  now: Date = new Date(),
): PricingDiscount | null {
  const nowMs = now.getTime();
  let best: PricingDiscount | null = null;
  let bestSpec = -1;
  let bestSaved = -1;

  for (const d of discounts) {
    if (!d.isEnabled) continue;
    const startMs = toMs(d.startsAt);
    if (startMs === null || nowMs < startMs) continue;
    const endMs = toMs(d.endsAt);
    if (endMs !== null && nowMs > endMs) continue;
    if (!matchesProductScope(d, product)) continue;
    if (!matchesVariantScope(d, variant)) continue;

    const spec = discountSpecificity(d);
    const saved = effectivePrice(variant, d).savedPaise;
    if (saved <= 0) continue;

    if (spec > bestSpec || (spec === bestSpec && saved > bestSaved)) {
      best = d;
      bestSpec = spec;
      bestSaved = saved;
    }
  }

  return best;
}

export function formatDiscountCountdown(
  endsAt: string | Date | null | undefined,
  now: Date = new Date(),
  timeZone = "Asia/Kolkata",
): string | null {
  const endMs = toMs(endsAt);
  if (endMs === null) return null;
  const diffMs = endMs - now.getTime();
  if (diffMs <= 0) return null;

  const endDate = new Date(endMs);
  const dayKey = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);

  if (dayKey(endDate) === dayKey(now)) {
    const timeStr = new Intl.DateTimeFormat("en-IN", {
      timeZone,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
      .format(endDate)
      .replace(":00 ", " ")
      .toUpperCase();
    return `Ends today ${timeStr}`;
  }

  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (days === 1) return "Ends tomorrow";
  if (days <= 30) return `Ends in ${days} days`;

  return `Ends ${new Intl.DateTimeFormat("en-IN", {
    timeZone,
    day: "numeric",
    month: "short",
  }).format(endDate)}`;
}

/**
 * Formats a UTC Date as "YYYY-MM-DDTHH:mm" in the target IANA timezone.
 */
export function formatDateTimeInTz(
  date: Date,
  timeZone = "Asia/Kolkata",
): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

/**
 * Parses a "YYYY-MM-DDTHH:mm" string interpreted in the given IANA timezone
 * and returns the corresponding UTC Date.
 */
export function parseDateTimeInTz(
  localValue: string,
  timeZone = "Asia/Kolkata",
): Date | null {
  const match = localValue
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) return null;

  const [, y, m, d, hh, mm] = match;
  const utcGuess = Date.UTC(
    Number(y),
    Number(m) - 1,
    Number(d),
    Number(hh),
    Number(mm),
    0,
    0,
  );
  if (!Number.isFinite(utcGuess)) return null;

  // Compute timezone offset at utcGuess by formatting utcGuess in timeZone
  const formatted = formatDateTimeInTz(new Date(utcGuess), timeZone);
  const fMatch = formatted.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!fMatch) return new Date(utcGuess);

  const tzAsUtc = Date.UTC(
    Number(fMatch[1]),
    Number(fMatch[2]) - 1,
    Number(fMatch[3]),
    Number(fMatch[4]),
    Number(fMatch[5]),
    0,
    0,
  );
  const offsetMs = tzAsUtc - utcGuess;
  return new Date(utcGuess - offsetMs);
}
