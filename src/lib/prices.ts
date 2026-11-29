import { parseDecimalToMinorUnits } from "@/lib/variants";

export type PriceChangeMode = "percent" | "flat" | "exact";
export type PriceRoundingStep = "none" | "1" | "5" | "10";

export const MIN_PRICE_PAISE = 1; // ₹0.01
export const MAX_PRICE_PAISE = 9_999_999; // ₹99,999.99
export const UNDO_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const SIGNED_DECIMAL_RE = /^([+-])?(\d+)(?:\.(\d{1,2}))?$/;

/**
 * Parses a signed decimal string into integer minor units (1/100ths).
 * Never uses floating-point arithmetic.
 */
export function parseSignedMinorUnits(value: string): number | null {
  const trimmed = value.trim();
  const match = SIGNED_DECIMAL_RE.exec(trimmed);
  if (!match) return null;

  const sign = match[1] === "-" ? -1 : 1;
  const whole = Number.parseInt(match[2], 10);
  const frac = Number.parseInt((match[3] ?? "").padEnd(2, "0"), 10);

  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(frac)) {
    return null;
  }

  return sign * (whole * 100 + frac);
}

export function formatPaiseToDecimal(paise: number): string {
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(paise));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${sign}${whole}.${frac}`;
}

function roundHalfUpDivide(numerator: number, denominator: number): number {
  const sign = numerator < 0 ? -1 : 1;
  const absNum = Math.abs(numerator);
  return sign * Math.floor((2 * absNum + denominator) / (2 * denominator));
}

export function isPriceInBounds(price: string): boolean {
  const paise = parseDecimalToMinorUnits(price);
  return paise !== null && paise >= MIN_PRICE_PAISE && paise <= MAX_PRICE_PAISE;
}

/**
 * Applies a percentage (+/-), flat (+/-), or exact price change to a decimal price string.
 * Uses integer paise math only (never JS float arithmetic).
 */
export function applyChange(
  price: string,
  mode: PriceChangeMode,
  value: string,
): string | null {
  const basePaise = parseDecimalToMinorUnits(price);
  if (basePaise === null) return null;

  if (mode === "exact") {
    const exactPaise = parseDecimalToMinorUnits(value);
    if (exactPaise === null) return null;
    return formatPaiseToDecimal(exactPaise);
  }

  if (mode === "flat") {
    const deltaPaise = parseSignedMinorUnits(value);
    if (deltaPaise === null) return null;
    return formatPaiseToDecimal(basePaise + deltaPaise);
  }

  // percent: value scaled by 100 (e.g. 10.5% -> 1050), so delta = basePaise * pctScaled / 10000
  const pctScaled = parseSignedMinorUnits(value);
  if (pctScaled === null) return null;
  const deltaPaise = roundHalfUpDivide(basePaise * pctScaled, 10_000);
  return formatPaiseToDecimal(basePaise + deltaPaise);
}

/**
 * Rounds a decimal price string half-up to the nearest ₹1, ₹5, or ₹10 (or "none").
 */
export function roundTo(price: string, step: PriceRoundingStep): string {
  const paise = parseSignedMinorUnits(price);
  if (paise === null) return price;

  if (step === "none") {
    return formatPaiseToDecimal(paise);
  }

  const stepPaise = Number.parseInt(step, 10) * 100;
  const rounded = roundHalfUpDivide(paise, stepPaise) * stepPaise;
  return formatPaiseToDecimal(rounded);
}

export function computePriceDiff(oldPrice: string, newPrice: string): string {
  const oldPaise = parseSignedMinorUnits(oldPrice) ?? 0;
  const newPaise = parseSignedMinorUnits(newPrice) ?? 0;
  const diff = newPaise - oldPaise;
  const formatted = formatPaiseToDecimal(Math.abs(diff));
  if (diff > 0) return `+${formatted}`;
  if (diff < 0) return `-${formatted}`;
  return "0.00";
}

export function isBatchUndoEligible(
  batch: { createdAt: Date; undoneAt: Date | null },
  now: Date = new Date(),
): boolean {
  if (batch.undoneAt !== null) {
    return false;
  }
  const ageMs = now.getTime() - batch.createdAt.getTime();
  return ageMs >= 0 && ageMs <= UNDO_WINDOW_MS;
}
