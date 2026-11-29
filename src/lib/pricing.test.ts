import { describe, expect, it } from "vitest";
import {
  activeDiscountFor,
  effectivePrice,
  formatDateTimeInTz,
  parseDateTimeInTz,
  type PricingDiscount,
  type PricingProductRef,
  type PricingVariantRef,
} from "@/lib/pricing";

const PRODUCT: PricingProductRef = {
  id: "prod-1",
  slug: "punjabi-samosa",
  categoryId: "cat-snacks",
  groupId: "grp-samosas",
  categorySlug: "snacks",
  groupSlug: "samosas",
};

const REGULAR: PricingVariantRef = {
  label: "Regular",
  price: "240.00",
  isDefault: true,
};

const JAIN: PricingVariantRef = {
  label: "Jain",
  price: "250.00",
  isDefault: false,
};

const NOW = new Date("2026-11-29T12:00:00.000Z");

function makeDiscount(
  overrides: Partial<PricingDiscount>,
): PricingDiscount {
  return {
    id: "d-1",
    name: "Offer",
    type: "percent",
    value: "10",
    scopeType: "all",
    variantScope: "all",
    startsAt: "2026-11-29T00:00:00.000Z",
    endsAt: "2026-12-06T00:00:00.000Z",
    isEnabled: true,
    ...overrides,
  };
}

describe("effectivePrice", () => {
  it("computes percent with half-up rounding and flat discounts", () => {
    const pct = effectivePrice(
      { price: "240.00" },
      makeDiscount({ type: "percent", value: "10" }),
    );
    expect(pct.original).toBe("240.00");
    expect(pct.final).toBe("216.00");
    expect(pct.savedAmount).toBe("24.00");
    expect(pct.savedPercent).toBe(10);
    expect(pct.label).toBe("10% OFF");
    expect(pct.isClamped).toBe(false);

    // 15% off ₹33.33 = 4.9995 -> rounds half-up to ₹5.00 -> ₹28.33
    const rounded = effectivePrice(
      { price: "33.33" },
      makeDiscount({ type: "percent", value: "15" }),
    );
    expect(rounded.final).toBe("28.33");
    expect(rounded.savedAmount).toBe("5.00");

    const flat = effectivePrice(
      { price: "120.00" },
      makeDiscount({ type: "flat", value: "25" }),
    );
    expect(flat.final).toBe("95.00");
    expect(flat.label).toBe("₹25 OFF");
  });

  it("clamps discounted price to ₹1.00 minimum and flags isClamped", () => {
    const clamped = effectivePrice(
      { price: "15.00" },
      makeDiscount({ type: "flat", value: "20" }),
    );
    expect(clamped.final).toBe("1.00");
    expect(clamped.savedAmount).toBe("14.00");
    expect(clamped.isClamped).toBe(true);
  });
});

describe("activeDiscountFor", () => {
  it("respects specificity: products > group > top category > all", () => {
    const allDisc = makeDiscount({ id: "all", value: "30" });
    const catDisc = makeDiscount({
      id: "cat",
      scopeType: "category",
      categoryId: "cat-snacks",
      categoryIsGroup: false,
      value: "15",
    });
    const grpDisc = makeDiscount({
      id: "grp",
      scopeType: "category",
      categoryId: "grp-samosas",
      categoryIsGroup: true,
      value: "10",
    });
    const prodDisc = makeDiscount({
      id: "prod",
      scopeType: "products",
      productIds: ["prod-1"],
      value: "5",
    });

    expect(
      activeDiscountFor(REGULAR, PRODUCT, [allDisc, catDisc, grpDisc, prodDisc], NOW)
        ?.id,
    ).toBe("prod");
    expect(
      activeDiscountFor(REGULAR, PRODUCT, [allDisc, catDisc, grpDisc], NOW)?.id,
    ).toBe("grp");
    expect(
      activeDiscountFor(REGULAR, PRODUCT, [allDisc, catDisc], NOW)?.id,
    ).toBe("cat");
  });

  it("breaks specificity ties by larger saving", () => {
    const d10 = makeDiscount({ id: "d10", type: "percent", value: "10" }); // saves ₹24
    const d30flat = makeDiscount({ id: "d30", type: "flat", value: "30" }); // saves ₹30
    expect(activeDiscountFor(REGULAR, PRODUCT, [d10, d30flat], NOW)?.id).toBe(
      "d30",
    );
  });

  it("handles window boundaries (exact start/end), disabled, expired, and future", () => {
    const exactStart = makeDiscount({
      id: "start",
      startsAt: NOW.toISOString(),
    });
    const exactEnd = makeDiscount({
      id: "end",
      endsAt: NOW.toISOString(),
    });
    const disabled = makeDiscount({ id: "off", isEnabled: false });
    const expired = makeDiscount({
      id: "exp",
      endsAt: "2026-11-29T11:59:59.000Z",
    });
    const future = makeDiscount({
      id: "fut",
      startsAt: "2026-11-29T12:00:01.000Z",
    });

    expect(activeDiscountFor(REGULAR, PRODUCT, [exactStart], NOW)?.id).toBe(
      "start",
    );
    expect(activeDiscountFor(REGULAR, PRODUCT, [exactEnd], NOW)?.id).toBe(
      "end",
    );
    expect(
      activeDiscountFor(REGULAR, PRODUCT, [disabled, expired, future], NOW),
    ).toBeNull();
  });

  it("filters by variantScope (all, default, label)", () => {
    const jainOnly = makeDiscount({
      id: "jain",
      variantScope: "label",
      variantLabel: "jain",
    });
    const defaultOnly = makeDiscount({
      id: "def",
      variantScope: "default",
    });

    expect(activeDiscountFor(REGULAR, PRODUCT, [jainOnly], NOW)).toBeNull();
    expect(activeDiscountFor(JAIN, PRODUCT, [jainOnly], NOW)?.id).toBe("jain");
    expect(activeDiscountFor(JAIN, PRODUCT, [defaultOnly], NOW)).toBeNull();
    expect(activeDiscountFor(REGULAR, PRODUCT, [defaultOnly], NOW)?.id).toBe(
      "def",
    );
  });
});

describe("timezone helpers (Asia/Kolkata)", () => {
  it("round-trips IST local datetime to UTC and back", () => {
    const utc = parseDateTimeInTz("2026-11-29T18:30", "Asia/Kolkata");
    expect(utc?.toISOString()).toBe("2026-11-29T13:00:00.000Z");
    expect(formatDateTimeInTz(utc!, "Asia/Kolkata")).toBe("2026-11-29T18:30");
  });
});
