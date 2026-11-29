import { describe, expect, it } from "vitest";
import {
  DEFAULT_CATALOG_FILTERS,
  filterProducts,
  formatRupeeDisplay,
  parseCatalogSearchParams,
  pickDisplayPrice,
  serializeCatalogSearchParams,
  sortProducts,
} from "@/lib/catalog/filters";
import type { PublicCatalogProduct } from "@/lib/catalog/queries";

const SAMPLE_PRODUCTS: PublicCatalogProduct[] = [
  {
    slug: "punjabi-samosa",
    name: "Punjabi Samosa",
    nameGu: "પંજાબી સમોસા",
    nameHi: "पंजाबी समोसा",
    description: "Crispy potato and green peas samosa.",
    badge: "bestseller",
    availability: "available",
    categorySlug: "snacks",
    categoryName: "Snacks",
    groupSlug: "samosas",
    groupName: "Samosas",
    tags: [{ slug: "ready-to-cook", name: "Ready to Cook", icon: "Flame" }],
    variants: [
      {
        label: "Regular",
        price: "120.00",
        unit: "packet",
        packSize: "6",
        minOrderQty: "1",
        isDefault: true,
        isAvailable: true,
      },
      {
        label: "Jain",
        price: "130.00",
        unit: "packet",
        packSize: "6",
        minOrderQty: "1",
        isDefault: false,
        isAvailable: true,
      },
    ],
    options: [],
    discounts: [],
    primaryImage: null,
    recommendedOrder: 0,
  },
  {
    slug: "methi-khakhra",
    name: "Methi Khakhra",
    nameGu: "મેથી ખાખરા",
    nameHi: null,
    description: "Roasted whole-wheat crispy flatbread.",
    badge: "none",
    availability: "sold_out",
    categorySlug: "snacks",
    categoryName: "Snacks",
    groupSlug: null,
    groupName: null,
    tags: [
      { slug: "ready-to-eat", name: "Ready to Eat", icon: "Utensils" },
      { slug: "not-fried", name: "Not Fried", icon: "Sparkles" },
    ],
    variants: [
      {
        label: "250 g",
        price: "90.00",
        unit: "packet",
        packSize: "250",
        minOrderQty: "2",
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

describe("pickDisplayPrice & formatRupeeDisplay", () => {
  it("picks selected variant or falls back to default", () => {
    expect(pickDisplayPrice(SAMPLE_PRODUCTS[0], "jain")?.price).toBe("130.00");
    expect(pickDisplayPrice(SAMPLE_PRODUCTS[0])?.label).toBe("Regular");
    expect(formatRupeeDisplay("120.00")).toBe("₹120");
    expect(formatRupeeDisplay("120.50")).toBe("₹120.50");
  });
});

describe("filterProducts", () => {
  it("matches Gujarati text, tags, variant label, price range, and hideSoldOut", () => {
    expect(
      filterProducts(SAMPLE_PRODUCTS, {
        ...DEFAULT_CATALOG_FILTERS,
        q: "સમોસા",
      }).map((p) => p.slug),
    ).toEqual(["punjabi-samosa"]);

    expect(
      filterProducts(SAMPLE_PRODUCTS, {
        ...DEFAULT_CATALOG_FILTERS,
        tags: ["not-fried"],
      }).map((p) => p.slug),
    ).toEqual(["methi-khakhra"]);

    expect(
      filterProducts(SAMPLE_PRODUCTS, {
        ...DEFAULT_CATALOG_FILTERS,
        variantLabel: "Jain",
        minPrice: "125",
      }).map((p) => p.slug),
    ).toEqual(["punjabi-samosa"]);

    expect(
      filterProducts(SAMPLE_PRODUCTS, {
        ...DEFAULT_CATALOG_FILTERS,
        hideSoldOut: true,
      }).map((p) => p.slug),
    ).toEqual(["punjabi-samosa"]);
  });
});

describe("sortProducts", () => {
  it("sorts by recommended, price_asc, price_desc, and name", () => {
    expect(
      sortProducts(SAMPLE_PRODUCTS, "price_asc").map((p) => p.slug),
    ).toEqual(["methi-khakhra", "punjabi-samosa"]);
    expect(
      sortProducts(SAMPLE_PRODUCTS, "price_desc").map((p) => p.slug),
    ).toEqual(["punjabi-samosa", "methi-khakhra"]);
    expect(sortProducts(SAMPLE_PRODUCTS, "name").map((p) => p.slug)).toEqual([
      "methi-khakhra",
      "punjabi-samosa",
    ]);
  });
});

describe("URL query parse/serialize", () => {
  it("round-trips catalog filters cleanly and omits defaults", () => {
    expect(serializeCatalogSearchParams(DEFAULT_CATALOG_FILTERS)).toBe("");

    const custom = {
      q: "samosa",
      tags: ["ready-to-cook", "not-fried"],
      variantLabel: "Jain",
      minPrice: "50",
      maxPrice: "200",
      hideSoldOut: true,
      onOffer: true,
      sort: "price_asc" as const,
    };
    const qs = serializeCatalogSearchParams(custom);
    expect(parseCatalogSearchParams(new URLSearchParams(qs))).toEqual(custom);
  });
});
