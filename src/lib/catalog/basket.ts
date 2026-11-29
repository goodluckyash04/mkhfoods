import type {
  PublicCatalogProduct,
  PublicProductOption,
} from "@/lib/catalog/queries";
import {
  activeDiscountFor,
  effectivePrice,
  type PricingDiscount,
} from "@/lib/pricing";
import { parseDecimalToMinorUnits } from "@/lib/variants";

export type BasketItem = {
  productId: string; // product.slug
  variantId: string; // variant.label
  qty: number;
  optionIds?: string[];
  lastBasePaise?: number;
  lastDiscountId?: string | null;
};

export type ReconciledLine = {
  productId: string;
  variantId: string;
  productName: string;
  variantLabel: string;
  unit: string;
  minOrderQty: string;
  qty: number;
  unitPrice: string;
  unitPaise: number;
  linePaise: number;
  lineFormatted: string;
  originalLinePaise: number;
  originalLineFormatted: string;
  savedLinePaise: number;
  discountLabel: string | null;
  discountPercent: number;
  optionIds: string[];
  options: PublicProductOption[];
  unavailable: boolean;
  unavailableReason?: string;
};

export type ReconcileResult = {
  lines: ReconciledLine[];
  activeLines: ReconciledLine[];
  totalPaise: number;
  totalFormatted: string;
  totalSavedPaise: number;
  totalSavedFormatted: string;
  changes: string[];
  validBasketItems: BasketItem[];
};

export type CustomerEnquiryInfo = {
  name?: string;
  deliveryDate?: string;
  notes?: string;
};

export const WHATSAPP_URL_MAX_LENGTH = 1800;

export function normalizeOptionIds(optionIds?: readonly string[]): string[] {
  if (!optionIds || optionIds.length === 0) return [];
  return Array.from(new Set(optionIds.filter(Boolean))).sort();
}

export function basketLineKey(
  productId: string,
  variantId: string,
  optionIds?: readonly string[],
): string {
  const norm = normalizeOptionIds(optionIds);
  return `${productId}::${variantId}::${norm.join(",")}`;
}

export function optionLabel(
  option: Pick<PublicProductOption, "label" | "extraPrice" | "pricingMode">,
  unit: string,
): string {
  const paise = parseDecimalToMinorUnits(option.extraPrice) ?? 0;
  const priceText = formatINR(paise);
  return option.pricingMode === "per_unit"
    ? `${option.label} +${priceText}/${unit}`
    : `${option.label} +${priceText}`;
}

/**
 * Formats integer paise with Indian grouping (₹1,23,456.50).
 */
export function formatINR(paise: number): string {
  const safe = Math.round(paise);
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  const wholeFormatted = whole.toLocaleString("en-IN");
  return frac === 0
    ? `${sign}₹${wholeFormatted}`
    : `${sign}₹${wholeFormatted}.${String(frac).padStart(2, "0")}`;
}

/**
 * Computes line total in integer paise without floating-point arithmetic.
 * Discount applies to the variant base price only; options are never discounted.
 */
export function computeLine(
  price: string,
  qty: number,
  options: readonly Pick<
    PublicProductOption,
    "extraPrice" | "pricingMode"
  >[] = [],
  discount: PricingDiscount | null = null,
): {
  unitPaise: number;
  linePaise: number;
  lineFormatted: string;
  originalLinePaise: number;
  originalLineFormatted: string;
  savedLinePaise: number;
  discountLabel: string | null;
  discountPercent: number;
} {
  const eff = discount ? effectivePrice({ price }, discount) : null;
  const baseOriginalPaise =
    eff?.originalPaise ?? (parseDecimalToMinorUnits(price) ?? 0);
  const baseFinalPaise = eff?.finalPaise ?? baseOriginalPaise;

  let perUnitExtraPaise = 0;
  let flatExtraPaise = 0;

  for (const opt of options) {
    const extra = parseDecimalToMinorUnits(opt.extraPrice) ?? 0;
    if (opt.pricingMode === "per_unit") {
      perUnitExtraPaise += extra;
    } else {
      flatExtraPaise += extra;
    }
  }

  const unitPaise = baseFinalPaise + perUnitExtraPaise;
  const originalUnitPaise = baseOriginalPaise + perUnitExtraPaise;
  const qtyHundredths = Math.max(0, Math.round(qty * 100));

  const linePaise =
    Math.round((unitPaise * qtyHundredths) / 100) + flatExtraPaise;
  const originalLinePaise =
    Math.round((originalUnitPaise * qtyHundredths) / 100) + flatExtraPaise;
  const savedLinePaise = Math.max(0, originalLinePaise - linePaise);

  return {
    unitPaise,
    linePaise,
    lineFormatted: formatINR(linePaise),
    originalLinePaise,
    originalLineFormatted: formatINR(originalLinePaise),
    savedLinePaise,
    discountLabel: eff ? eff.label : null,
    discountPercent: eff ? eff.savedPercent : 0,
  };
}

/**
 * Determines minimum quantity and increment step for a variant.
 * - Uses minOrderQty as step when minOrderQty < 1
 * - Uses 0.5 for kg or l
 * - Uses 1 otherwise
 */
export function stepFor(
  minOrderQty: string | number,
  unit: string,
): { min: number; step: number } {
  const parsed =
    typeof minOrderQty === "number"
      ? minOrderQty
      : Number.parseFloat(minOrderQty);
  const min = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;

  if (min < 1) {
    return { min, step: min };
  }
  if (unit === "kg" || unit === "l") {
    return { min, step: 0.5 };
  }
  return { min, step: 1 };
}

export function formatQty(qty: number): string {
  const rounded = Math.round(qty * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

export function reconcileBasket(
  basket: readonly BasketItem[],
  catalogProducts: readonly PublicCatalogProduct[],
  now: Date = new Date(),
): ReconcileResult {
  const productMap = new Map(catalogProducts.map((p) => [p.slug, p]));
  const lines: ReconciledLine[] = [];
  const changes: string[] = [];
  const validBasketItems: BasketItem[] = [];

  for (const item of basket) {
    const product = productMap.get(item.productId);
    if (!product) {
      changes.push(`Removed "${item.productId}" (no longer available).`);
      continue;
    }

    const variant = product.variants.find(
      (v) => v.label.toLowerCase() === item.variantId.toLowerCase(),
    );
    if (!variant) {
      changes.push(
        `Removed "${product.name} (${item.variantId})" (option no longer available).`,
      );
      continue;
    }

    const optionMap = new Map(product.options.map((o) => [o.id, o]));
    const requestedOptionIds = normalizeOptionIds(item.optionIds);
    const validOptions: PublicProductOption[] = [];
    let droppedOptionCount = 0;

    for (const optId of requestedOptionIds) {
      const foundOpt = optionMap.get(optId);
      if (!foundOpt || !foundOpt.isAvailable) {
        droppedOptionCount += 1;
      } else {
        validOptions.push(foundOpt);
      }
    }

    if (droppedOptionCount > 0) {
      changes.push(
        `Removed ${droppedOptionCount} unavailable option${droppedOptionCount === 1 ? "" : "s"} from "${product.name} (${variant.label})".`,
      );
    }

    const validOptionIds = validOptions.map((o) => o.id).sort();

    const { min } = stepFor(variant.minOrderQty, variant.unit);
    const clampedQty = Math.max(min, Math.round(item.qty * 100) / 100);
    if (clampedQty !== Math.round(item.qty * 100) / 100) {
      changes.push(
        `Adjusted "${product.name} (${variant.label})" to minimum order (${formatQty(min)}).`,
      );
    }

    const activeDisc =
      product.discounts && product.discounts.length > 0
        ? activeDiscountFor(variant, product, product.discounts, now)
        : null;
    const effBasePaise = activeDisc
      ? effectivePrice({ price: variant.price }, activeDisc).finalPaise
      : (parseDecimalToMinorUnits(variant.price) ?? 0);

    if (
      item.lastBasePaise !== undefined &&
      item.lastBasePaise !== effBasePaise
    ) {
      if (item.lastDiscountId && !activeDisc) {
        changes.push(
          `Offer ended on "${product.name} (${variant.label})", price is now ${formatINR(effBasePaise)}.`,
        );
      } else {
        changes.push(
          `Price updated on "${product.name} (${variant.label})" to ${formatINR(effBasePaise)}.`,
        );
      }
    }

    const isUnavailable =
      product.availability === "sold_out" || !variant.isAvailable;
    if (isUnavailable) {
      changes.push(
        `"${product.name} (${variant.label})" is currently sold out and excluded from the enquiry.`,
      );
    }

    const lineCalc = computeLine(
      variant.price,
      clampedQty,
      validOptions,
      activeDisc,
    );

    lines.push({
      productId: product.slug,
      variantId: variant.label,
      productName: product.name,
      variantLabel: variant.label,
      unit: variant.unit,
      minOrderQty: variant.minOrderQty,
      qty: clampedQty,
      unitPrice: variant.price,
      unitPaise: lineCalc.unitPaise,
      linePaise: lineCalc.linePaise,
      lineFormatted: lineCalc.lineFormatted,
      originalLinePaise: lineCalc.originalLinePaise,
      originalLineFormatted: lineCalc.originalLineFormatted,
      savedLinePaise: lineCalc.savedLinePaise,
      discountLabel: lineCalc.discountLabel,
      discountPercent: lineCalc.discountPercent,
      optionIds: validOptionIds,
      options: validOptions,
      unavailable: isUnavailable,
      unavailableReason: isUnavailable ? "Sold out" : undefined,
    });

    validBasketItems.push({
      productId: product.slug,
      variantId: variant.label,
      qty: clampedQty,
      ...(validOptionIds.length > 0 ? { optionIds: validOptionIds } : {}),
      lastBasePaise: effBasePaise,
      lastDiscountId: activeDisc?.id ?? null,
    });
  }

  const activeLines = lines.filter((l) => !l.unavailable);
  const totalPaise = activeLines.reduce((sum, l) => sum + l.linePaise, 0);
  const totalSavedPaise = activeLines.reduce(
    (sum, l) => sum + l.savedLinePaise,
    0,
  );

  return {
    lines,
    activeLines,
    totalPaise,
    totalFormatted: formatINR(totalPaise),
    totalSavedPaise,
    totalSavedFormatted: formatINR(totalSavedPaise),
    changes,
    validBasketItems,
  };
}

export function buildWhatsAppMessage(
  settings: { whatsappGreeting: string; whatsappNumber: string },
  lines: readonly ReconciledLine[],
  customer: CustomerEnquiryInfo,
  catalogUrl: string,
): { text: string; url: string; tooLong: boolean } {
  const active = lines.filter((l) => !l.unavailable);
  const totalPaise = active.reduce((sum, l) => sum + l.linePaise, 0);
  const totalSavedPaise = active.reduce((sum, l) => sum + l.savedLinePaise, 0);

  const parts: string[] = [settings.whatsappGreeting.trim(), ""];

  for (const line of active) {
    const optsSuffix =
      line.options.length > 0
        ? `, ${line.options.map((o) => optionLabel(o, line.unit)).join(", ")}`
        : "";
    const discountSuffix =
      line.discountLabel && line.savedLinePaise > 0
        ? ` (${line.discountLabel.toLowerCase()}, was ${line.originalLineFormatted})`
        : "";
    parts.push(
      `• ${line.productName} (${line.variantLabel}${optsSuffix}) × ${formatQty(line.qty)} ${line.unit} — ${line.lineFormatted}${discountSuffix}`,
    );
  }

  parts.push("");
  if (totalSavedPaise > 0) {
    parts.push(
      `Approximate total: ${formatINR(totalPaise)} (you save ${formatINR(totalSavedPaise)}, final price confirmed on WhatsApp)`,
    );
  } else {
    parts.push(
      `Approximate total: ${formatINR(totalPaise)} (final price confirmed on WhatsApp)`,
    );
  }

  if (customer.name?.trim()) {
    parts.push(`Name: ${customer.name.trim()}`);
  }
  if (customer.deliveryDate?.trim()) {
    parts.push(`Preferred date: ${customer.deliveryDate.trim()}`);
  }
  if (customer.notes?.trim()) {
    parts.push(`Notes: ${customer.notes.trim().slice(0, 300)}`);
  }

  parts.push("");
  parts.push(`Catalog: ${catalogUrl}`);

  const text = parts.join("\n");
  const url = `https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent(
    text,
  )}`;

  return {
    text,
    url,
    tooLong: url.length > WHATSAPP_URL_MAX_LENGTH,
  };
}
