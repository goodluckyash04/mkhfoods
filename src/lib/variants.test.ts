import { describe, expect, it } from "vitest";
import {
  normalizeDecimalString,
  parseDecimalToMinorUnits,
  validateVariants,
  type VariantInput,
} from "@/lib/variants";

const baseVariant: VariantInput = {
  label: "Regular",
  price: "120.00",
  unit: "packet",
  minOrderQty: "1",
  isDefault: true,
  isAvailable: true,
};

describe("decimal money helpers", () => {
  it("parses valid decimal strings into integer minor units", () => {
    expect(parseDecimalToMinorUnits("120.50")).toBe(12050);
    expect(parseDecimalToMinorUnits("99999.99")).toBe(9999999);
    expect(parseDecimalToMinorUnits("0.01")).toBe(1);
    expect(parseDecimalToMinorUnits("12.345")).toBeNull();
    expect(parseDecimalToMinorUnits("-5")).toBeNull();
  });

  it("normalizes decimal strings to 2 decimal places", () => {
    expect(normalizeDecimalString("120")).toBe("120.00");
    expect(normalizeDecimalString("120.5")).toBe("120.50");
  });
});

describe("validateVariants", () => {
  it("accepts a valid single default variant", () => {
    expect(validateVariants([baseVariant])).toEqual({ valid: true });
  });

  it("rejects an empty variant list", () => {
    const res = validateVariants([]);
    expect(res.valid).toBe(false);
  });

  it("rejects when zero or multiple defaults are set", () => {
    expect(
      validateVariants([{ ...baseVariant, isDefault: false }]).valid,
    ).toBe(false);

    expect(
      validateVariants([
        baseVariant,
        { ...baseVariant, label: "Jain", isDefault: true },
      ]).valid,
    ).toBe(false);
  });

  it("rejects duplicate labels case-insensitively", () => {
    const res = validateVariants([
      baseVariant,
      { ...baseVariant, label: "  regular ", isDefault: false },
    ]);
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.rowErrors[1]).toMatch(/Duplicate/i);
    }
  });

  it("enforces price > 0 and <= 99999.99", () => {
    expect(
      validateVariants([{ ...baseVariant, price: "0" }]).valid,
    ).toBe(false);
    expect(
      validateVariants([{ ...baseVariant, price: "100000.00" }]).valid,
    ).toBe(false);
    expect(
      validateVariants([{ ...baseVariant, price: "99999.99" }]).valid,
    ).toBe(true);
  });

  it("rejects non-positive minOrderQty or packSize", () => {
    expect(
      validateVariants([{ ...baseVariant, minOrderQty: "0" }]).valid,
    ).toBe(false);
    expect(
      validateVariants([{ ...baseVariant, packSize: "0" }]).valid,
    ).toBe(false);
  });
});
