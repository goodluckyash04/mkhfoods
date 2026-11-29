import { describe, expect, it } from "vitest";
import {
  buildWhatsAppMessage,
  computeLine,
  formatINR,
  optionLabel,
  reconcileBasket,
  stepFor,
  WHATSAPP_URL_MAX_LENGTH,
} from "@/lib/catalog/basket";
import type { PublicCatalogProduct } from "@/lib/catalog/queries";

const PRODUCTS: PublicCatalogProduct[] = [
  {
    slug: "punjabi-samosa",
    name: "Punjabi Samosa",
    nameGu: "પંજાબી સમોસા",
    nameHi: null,
    description: "",
    badge: "none",
    availability: "available",
    categorySlug: "snacks",
    categoryName: "Snacks",
    groupSlug: null,
    groupName: null,
    tags: [],
    variants: [
      {
        label: "Regular",
        price: "250.00",
        unit: "kg",
        packSize: null,
        minOrderQty: "0.50",
        isDefault: true,
        isAvailable: true,
      },
    ],
    options: [
      {
        id: "opt-fried",
        label: "Fried",
        extraPrice: "50.00",
        pricingMode: "per_unit",
        isAvailable: true,
      },
      {
        id: "opt-box",
        label: "Gift Box",
        extraPrice: "30.00",
        pricingMode: "flat",
        isAvailable: true,
      },
      {
        id: "opt-gone",
        label: "Discontinued",
        extraPrice: "20.00",
        pricingMode: "flat",
        isAvailable: false,
      },
    ],
    discounts: [],
    primaryImage: null,
    recommendedOrder: 0,
  },
  {
    slug: "methi-khakhra",
    name: "Methi Khakhra",
    nameGu: null,
    nameHi: null,
    description: "",
    badge: "none",
    availability: "sold_out",
    categorySlug: "snacks",
    categoryName: "Snacks",
    groupSlug: null,
    groupName: null,
    tags: [],
    variants: [
      {
        label: "Regular",
        price: "100.00",
        unit: "packet",
        packSize: null,
        minOrderQty: "1.00",
        isDefault: true,
        isAvailable: true,
      },
    ],
    options: [],
    discounts: [],
    primaryImage: null,
    recommendedOrder: 1,
  },
];

describe("formatINR & computeLine", () => {
  it("formats Indian grouping and computes decimal-safe line totals", () => {
    expect(formatINR(12345600)).toBe("₹1,23,456");
    expect(formatINR(12550)).toBe("₹125.50");
    expect(computeLine("250.00", 0.5)).toMatchObject({
      unitPaise: 25000,
      linePaise: 12500,
      lineFormatted: "₹125",
    });
  });
});

describe("stepFor", () => {
  it("uses minOrderQty when < 1, 0.5 for kg/l, and 1 otherwise", () => {
    expect(stepFor("0.25", "kg")).toEqual({ min: 0.25, step: 0.25 });
    expect(stepFor("1", "kg")).toEqual({ min: 1, step: 0.5 });
    expect(stepFor("1", "l")).toEqual({ min: 1, step: 0.5 });
    expect(stepFor("2", "piece")).toEqual({ min: 2, step: 1 });
  });
});

describe("reconcileBasket", () => {
  it("drops removed products, excludes sold-out items from active total, and refreshes prices", () => {
    const res = reconcileBasket(
      [
        { productId: "punjabi-samosa", variantId: "Regular", qty: 1.5 },
        { productId: "methi-khakhra", variantId: "Regular", qty: 2 },
        { productId: "deleted-item", variantId: "Regular", qty: 1 },
      ],
      PRODUCTS,
    );

    expect(res.lines).toHaveLength(2);
    expect(res.activeLines).toHaveLength(1);
    expect(res.totalFormatted).toBe("₹375");
    expect(res.changes.length).toBe(2);
  });
});

describe("buildWhatsAppMessage", () => {
  it("formats greeting, lines, Gujarati/special chars, and flags long URLs", () => {
    const { activeLines } = reconcileBasket(
      [{ productId: "punjabi-samosa", variantId: "Regular", qty: 0.5 }],
      PRODUCTS,
    );

    const msg = buildWhatsAppMessage(
      {
        whatsappGreeting: "Hello! Enquiry:",
        whatsappNumber: "919876543210",
      },
      activeLines,
      { name: "Yash & Co.", notes: "Extra chutney (તીખું)" },
      "https://example.com/catalog",
    );

    expect(msg.text).toContain("• Punjabi Samosa (Regular) × 0.5 kg — ₹125");
    expect(msg.text).toContain("Approximate total: ₹125");
    expect(msg.url).toContain("https://wa.me/919876543210?text=");
    expect(msg.tooLong).toBe(false);

    // Long basket exceeds 1800 chars
    const manyLines = Array.from({ length: 30 }, () => activeLines[0]);
    const longMsg = buildWhatsAppMessage(
      {
        whatsappGreeting: "Hello! Enquiry:",
        whatsappNumber: "919876543210",
      },
      manyLines,
      {},
      "https://example.com/catalog",
    );
    expect(longMsg.url.length).toBeGreaterThan(WHATSAPP_URL_MAX_LENGTH);
    expect(longMsg.tooLong).toBe(true);
  });
});

describe("product options in basket & WhatsApp", () => {
  it("formats optionLabel and computes per_unit + flat option extras", () => {
    const fried = PRODUCTS[0].options[0];
    const box = PRODUCTS[0].options[1];
    expect(optionLabel(fried, "kg")).toBe("Fried +₹50/kg");
    expect(optionLabel(box, "kg")).toBe("Gift Box +₹30");

    // 250/kg + 50/kg = 300/kg * 2 kg = 600 + 30 flat = 630
    expect(computeLine("250.00", 2, [fried, box])).toMatchObject({
      unitPaise: 30000,
      linePaise: 63000,
      lineFormatted: "₹630",
    });
  });

  it("reconciles options, drops unavailable/missing options, and keeps distinct option lines separate", () => {
    const res = reconcileBasket(
      [
        {
          productId: "punjabi-samosa",
          variantId: "Regular",
          qty: 1,
          optionIds: ["opt-fried", "opt-gone", "opt-missing"],
        },
        {
          productId: "punjabi-samosa",
          variantId: "Regular",
          qty: 1,
          optionIds: ["opt-box"],
        },
      ],
      PRODUCTS,
    );

    expect(res.lines).toHaveLength(2);
    expect(res.lines[0].optionIds).toEqual(["opt-fried"]);
    expect(res.lines[0].lineFormatted).toBe("₹300");
    expect(res.lines[1].optionIds).toEqual(["opt-box"]);
    expect(res.lines[1].lineFormatted).toBe("₹280");
    expect(res.totalFormatted).toBe("₹580");
    expect(res.changes).toHaveLength(1);
    expect(res.changes[0]).toContain("unavailable option");

    const msg = buildWhatsAppMessage(
      {
        whatsappGreeting: "Hello!",
        whatsappNumber: "919876543210",
      },
      res.activeLines,
      {},
      "https://example.com/catalog",
    );
    expect(msg.text).toContain(
      "• Punjabi Samosa (Regular, Fried +₹50/kg) × 1 kg — ₹300",
    );
    expect(msg.text).toContain(
      "• Punjabi Samosa (Regular, Gift Box +₹30) × 1 kg — ₹280",
    );
  });
});

describe("discounts in basket & WhatsApp", () => {
  const OFFER_PRODUCTS: PublicCatalogProduct[] = [
    {
      ...PRODUCTS[0],
      variants: [
        {
          label: "Regular",
          price: "240.00",
          unit: "kg",
          packSize: null,
          minOrderQty: "1.00",
          isDefault: true,
          isAvailable: true,
        },
      ],
      discounts: [
        {
          id: "diwali",
          name: "Diwali Offer",
          type: "percent",
          value: "10",
          scopeType: "all",
          variantScope: "all",
          startsAt: "2026-11-29T00:00:00.000Z",
          endsAt: "2026-11-29T18:00:00.000Z",
          isEnabled: true,
        },
      ],
    },
  ];

  it("applies discount to base price only (options never discounted) and formats WhatsApp savings", () => {
    const fried = OFFER_PRODUCTS[0].options[0]; // +50/kg
    const disc = OFFER_PRODUCTS[0].discounts[0]; // 10% off 240 -> 216
    // (216 + 50) * 2 = 532; original (240 + 50) * 2 = 580; saved = 48
    const calc = computeLine("240.00", 2, [fried], disc);
    expect(calc.lineFormatted).toBe("₹532");
    expect(calc.originalLineFormatted).toBe("₹580");
    expect(calc.savedLinePaise).toBe(4800);

    const activeTime = new Date("2026-11-29T12:00:00.000Z");
    const rec = reconcileBasket(
      [{ productId: "punjabi-samosa", variantId: "Regular", qty: 2 }],
      OFFER_PRODUCTS,
      activeTime,
    );
    expect(rec.totalFormatted).toBe("₹432");
    expect(rec.totalSavedFormatted).toBe("₹48");

    const msg = buildWhatsAppMessage(
      { whatsappGreeting: "Hello!", whatsappNumber: "919876543210" },
      rec.activeLines,
      {},
      "https://example.com/catalog",
    );
    expect(msg.text).toContain(
      "• Punjabi Samosa (Regular) × 2 kg — ₹432 (10% off, was ₹480)",
    );
    expect(msg.text).toContain("you save ₹48");

    // Now offer expires mid-session
    const expiredTime = new Date("2026-11-29T18:05:00.000Z");
    const afterExpiry = reconcileBasket(
      rec.validBasketItems,
      OFFER_PRODUCTS,
      expiredTime,
    );
    expect(afterExpiry.totalFormatted).toBe("₹480");
    expect(afterExpiry.changes[0]).toContain("Offer ended");
    expect(afterExpiry.changes[0]).toContain("₹240");
  });
});
