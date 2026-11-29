import { z } from "zod";

export const VARIANT_UNITS = [
  "kg",
  "g",
  "l",
  "ml",
  "piece",
  "dozen",
  "packet",
  "box",
  "bundle",
] as const;

export type VariantUnit = (typeof VARIANT_UNITS)[number];

export type VariantInput = {
  id?: string;
  label: string;
  price: string;
  unit: VariantUnit;
  packSize?: string | null;
  minOrderQty?: string;
  isDefault: boolean;
  isAvailable?: boolean;
};

export type VariantValidationResult =
  | { valid: true }
  | { valid: false; error: string; rowErrors: Record<number, string> };

const DECIMAL_RE = /^\d+(?:\.\d{1,2})?$/;

/**
 * Parses a decimal string into integer minor units (paise) without float arithmetic.
 * Returns null if the string is not a valid positive decimal with at most 2 decimal places.
 */
export function parseDecimalToMinorUnits(value: string): number | null {
  const trimmed = value.trim();
  if (!DECIMAL_RE.test(trimmed)) {
    return null;
  }
  const [wholePart, fracPart = ""] = trimmed.split(".");
  const whole = Number.parseInt(wholePart, 10);
  const frac = Number.parseInt(fracPart.padEnd(2, "0"), 10);
  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(frac)) {
    return null;
  }
  const total = whole * 100 + frac;
  return Number.isSafeInteger(total) ? total : null;
}

export function normalizeDecimalString(value: string): string | null {
  const minor = parseDecimalToMinorUnits(value);
  if (minor === null) return null;
  const whole = Math.floor(minor / 100);
  const frac = String(minor % 100).padStart(2, "0");
  return `${whole}.${frac}`;
}

export const variantUnitSchema = z.enum(VARIANT_UNITS);

/**
 * Validates product variants:
 * - At least one variant required
 * - Exactly one default variant
 * - Unique non-empty labels (case-insensitive)
 * - Price > 0 and <= 99999.99 (decimal-safe)
 * - minOrderQty > 0; packSize > 0 when provided
 */
export function validateVariants(
  variants: VariantInput[],
): VariantValidationResult {
  if (!Array.isArray(variants) || variants.length === 0) {
    return {
      valid: false,
      error: "At least one variant is required.",
      rowErrors: {},
    };
  }

  const rowErrors: Record<number, string> = {};
  const seenLabels = new Set<string>();
  let defaultCount = 0;

  variants.forEach((variant, index) => {
    const label = variant.label.trim();
    if (!label) {
      rowErrors[index] = "Variant label is required.";
      return;
    }

    const lowerLabel = label.toLowerCase();
    if (seenLabels.has(lowerLabel)) {
      rowErrors[index] = `Duplicate variant label "${label}".`;
      return;
    }
    seenLabels.add(lowerLabel);

    const pricePaise = parseDecimalToMinorUnits(variant.price);
    if (pricePaise === null || pricePaise <= 0 || pricePaise > 9_999_999) {
      rowErrors[index] = "Price must be between 0.01 and 99999.99.";
      return;
    }

    if (variant.minOrderQty !== undefined && variant.minOrderQty.trim() !== "") {
      const minQty = parseDecimalToMinorUnits(variant.minOrderQty);
      if (minQty === null || minQty <= 0) {
        rowErrors[index] = "Minimum order quantity must be greater than 0.";
        return;
      }
    }

    if (variant.packSize !== undefined && variant.packSize !== null && variant.packSize.trim() !== "") {
      const pack = parseDecimalToMinorUnits(variant.packSize);
      if (pack === null || pack <= 0) {
        rowErrors[index] = "Pack size must be greater than 0.";
        return;
      }
    }

    if (!variantUnitSchema.safeParse(variant.unit).success) {
      rowErrors[index] = "Invalid variant unit.";
      return;
    }

    if (variant.isDefault) {
      defaultCount += 1;
    }
  });

  if (Object.keys(rowErrors).length > 0) {
    const firstError = Object.values(rowErrors)[0];
    return {
      valid: false,
      error: firstError,
      rowErrors,
    };
  }

  if (defaultCount !== 1) {
    return {
      valid: false,
      error: "Exactly one variant must be marked as default.",
      rowErrors: {},
    };
  }

  return { valid: true };
}
