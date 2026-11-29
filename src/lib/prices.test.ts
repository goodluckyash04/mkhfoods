import { describe, expect, it } from "vitest";
import {
  applyChange,
  computePriceDiff,
  isBatchUndoEligible,
  isPriceInBounds,
  roundTo,
  UNDO_WINDOW_MS,
} from "@/lib/prices";

describe("applyChange", () => {
  it("applies percentage increases and decreases using decimal-safe math", () => {
    expect(applyChange("100.00", "percent", "10")).toBe("110.00");
    expect(applyChange("100.00", "percent", "-15")).toBe("85.00");
    expect(applyChange("99.00", "percent", "5")).toBe("103.95");
    // Half-up rounding check: 10.00 * 0.5% = 0.05
    expect(applyChange("10.00", "percent", "0.5")).toBe("10.05");
  });

  it("applies flat increases and decreases", () => {
    expect(applyChange("120.00", "flat", "15.50")).toBe("135.50");
    expect(applyChange("120.00", "flat", "-20")).toBe("100.00");
    expect(applyChange("10.00", "flat", "-15")).toBe("-5.00");
  });

  it("sets exact prices", () => {
    expect(applyChange("120.00", "exact", "149.99")).toBe("149.99");
  });
});

describe("roundTo", () => {
  it("rounds half-up to nearest ₹1, ₹5, and ₹10", () => {
    expect(roundTo("102.49", "1")).toBe("102.00");
    expect(roundTo("102.50", "1")).toBe("103.00");

    expect(roundTo("102.49", "5")).toBe("100.00");
    expect(roundTo("102.50", "5")).toBe("105.00");

    expect(roundTo("104.99", "10")).toBe("100.00");
    expect(roundTo("105.00", "10")).toBe("110.00");
    expect(roundTo("105.50", "none")).toBe("105.50");
  });
});

describe("isPriceInBounds & computePriceDiff", () => {
  it("validates ₹0.01 to ₹99,999.99 bounds", () => {
    expect(isPriceInBounds("0.01")).toBe(true);
    expect(isPriceInBounds("99999.99")).toBe(true);
    expect(isPriceInBounds("0.00")).toBe(false);
    expect(isPriceInBounds("-1.00")).toBe(false);
    expect(isPriceInBounds("100000.00")).toBe(false);
  });

  it("computes signed price differences", () => {
    expect(computePriceDiff("100.00", "115.50")).toBe("+15.50");
    expect(computePriceDiff("100.00", "85.00")).toBe("-15.00");
    expect(computePriceDiff("100.00", "100.00")).toBe("0.00");
  });
});

describe("isBatchUndoEligible", () => {
  const now = new Date("2026-11-29T12:00:00Z");

  it("allows undo within 7 days when not already undone", () => {
    const within = new Date(now.getTime() - UNDO_WINDOW_MS + 1000);
    expect(isBatchUndoEligible({ createdAt: within, undoneAt: null }, now)).toBe(
      true,
    );
  });

  it("rejects undo after 7 days or when already undone", () => {
    const expired = new Date(now.getTime() - UNDO_WINDOW_MS - 1000);
    expect(
      isBatchUndoEligible({ createdAt: expired, undoneAt: null }, now),
    ).toBe(false);
    expect(
      isBatchUndoEligible({ createdAt: now, undoneAt: now }, now),
    ).toBe(false);
  });
});
