import type { PublicCatalogProduct, PublicVariant } from "@/lib/catalog/queries";
import { activeDiscountFor, effectivePrice } from "@/lib/pricing";
import { parseDecimalToMinorUnits } from "@/lib/variants";

export type CatalogSort =
  | "recommended"
  | "price_asc"
  | "price_desc"
  | "name"
  | "discount";

export type CatalogFilters = {
  q: string;
  tags: string[];
  variantLabel: string;
  minPrice: string;
  maxPrice: string;
  hideSoldOut: boolean;
  onOffer?: boolean;
  sort: CatalogSort;
};

export const DEFAULT_CATALOG_FILTERS: CatalogFilters = {
  q: "",
  tags: [],
  variantLabel: "",
  minPrice: "",
  maxPrice: "",
  hideSoldOut: false,
  onOffer: false,
  sort: "recommended",
};

export type DisplayPriceInfo = {
  label: string;
  price: string;
  unit: string;
  packSize: string | null;
  minOrderQty: string;
  isAvailable: boolean;
  paise: number;
};

export function formatRupeeDisplay(price: string): string {
  const paise = parseDecimalToMinorUnits(price);
  if (paise === null) return `₹${price}`;
  const whole = Math.floor(paise / 100);
  const frac = paise % 100;
  return frac === 0
    ? `₹${whole.toLocaleString("en-IN")}`
    : `₹${whole.toLocaleString("en-IN")}.${String(frac).padStart(2, "0")}`;
}

export function pickDisplayPrice(
  product: Pick<PublicCatalogProduct, "variants">,
  selectedLabel?: string | null,
): DisplayPriceInfo | null {
  if (!product.variants || product.variants.length === 0) {
    return null;
  }

  let chosen: PublicVariant | undefined;
  if (selectedLabel && selectedLabel.trim()) {
    const target = selectedLabel.trim().toLowerCase();
    chosen = product.variants.find((v) => v.label.toLowerCase() === target);
  }
  if (!chosen) {
    chosen =
      product.variants.find((v) => v.isDefault) ?? product.variants[0];
  }

  const paise = parseDecimalToMinorUnits(chosen.price) ?? 0;

  return {
    label: chosen.label,
    price: chosen.price,
    unit: chosen.unit,
    packSize: chosen.packSize,
    minOrderQty: chosen.minOrderQty,
    isAvailable: chosen.isAvailable,
    paise,
  };
}

function getEffectiveDisplayInfo(
  product: PublicCatalogProduct,
  selectedVariantLabel?: string,
  now: Date = new Date(),
): { paise: number; savedPercent: number; savedPaise: number } | null {
  const display = pickDisplayPrice(product, selectedVariantLabel);
  if (!display) return null;
  const disc =
    product.discounts && product.discounts.length > 0
      ? activeDiscountFor(
          {
            label: display.label,
            price: display.price,
            isDefault:
              product.variants.find((v) => v.label === display.label)
                ?.isDefault ?? true,
          },
          product,
          product.discounts,
          now,
        )
      : null;

  if (!disc) {
    return { paise: display.paise, savedPercent: 0, savedPaise: 0 };
  }
  const eff = effectivePrice({ price: display.price }, disc);
  return {
    paise: eff.finalPaise,
    savedPercent: eff.savedPercent,
    savedPaise: eff.savedPaise,
  };
}

export function filterProducts(
  products: readonly PublicCatalogProduct[],
  filters: CatalogFilters,
  now: Date = new Date(),
): PublicCatalogProduct[] {
  const q = filters.q.trim().toLowerCase();
  const requiredTags = filters.tags.map((t) => t.toLowerCase());
  const variantLabel = filters.variantLabel.trim().toLowerCase();
  const minPaise = filters.minPrice.trim()
    ? parseDecimalToMinorUnits(filters.minPrice)
    : null;
  const maxPaise = filters.maxPrice.trim()
    ? parseDecimalToMinorUnits(filters.maxPrice)
    : null;

  return products.filter((product) => {
    if (filters.hideSoldOut && product.availability === "sold_out") {
      return false;
    }

    if (q) {
      const haystack = [
        product.name,
        product.nameGu ?? "",
        product.nameHi ?? "",
        product.description,
        product.categoryName,
        product.groupName ?? "",
        ...product.tags.map((t) => t.name),
      ]
        .join(" ")
        .toLowerCase();

      if (!haystack.includes(q)) {
        return false;
      }
    }

    if (requiredTags.length > 0) {
      const productTagSlugs = new Set(
        product.tags.map((t) => t.slug.toLowerCase()),
      );
      if (!requiredTags.every((slug) => productTagSlugs.has(slug))) {
        return false;
      }
    }

    if (variantLabel) {
      const hasVariant = product.variants.some(
        (v) => v.label.toLowerCase() === variantLabel,
      );
      if (!hasVariant) {
        return false;
      }
    }

    if (filters.onOffer) {
      const hasActiveOffer = product.variants.some((v) => {
        if (variantLabel && v.label.toLowerCase() !== variantLabel) return false;
        return Boolean(
          product.discounts &&
            activeDiscountFor(v, product, product.discounts, now),
        );
      });
      if (!hasActiveOffer) {
        return false;
      }
    }

    if (minPaise !== null || maxPaise !== null) {
      const eff = getEffectiveDisplayInfo(product, filters.variantLabel, now);
      if (!eff) return false;
      if (minPaise !== null && eff.paise < minPaise) return false;
      if (maxPaise !== null && eff.paise > maxPaise) return false;
    }

    return true;
  });
}

export function sortProducts(
  products: readonly PublicCatalogProduct[],
  mode: CatalogSort,
  selectedVariantLabel?: string,
  now: Date = new Date(),
): PublicCatalogProduct[] {
  const copy = [...products];

  switch (mode) {
    case "price_asc":
      return copy.sort((a, b) => {
        const pa =
          getEffectiveDisplayInfo(a, selectedVariantLabel, now)?.paise ??
          Number.MAX_SAFE_INTEGER;
        const pb =
          getEffectiveDisplayInfo(b, selectedVariantLabel, now)?.paise ??
          Number.MAX_SAFE_INTEGER;
        if (pa !== pb) return pa - pb;
        return a.recommendedOrder - b.recommendedOrder;
      });
    case "price_desc":
      return copy.sort((a, b) => {
        const pa =
          getEffectiveDisplayInfo(a, selectedVariantLabel, now)?.paise ?? -1;
        const pb =
          getEffectiveDisplayInfo(b, selectedVariantLabel, now)?.paise ?? -1;
        if (pa !== pb) return pb - pa;
        return a.recommendedOrder - b.recommendedOrder;
      });
    case "discount":
      return copy.sort((a, b) => {
        const da = getEffectiveDisplayInfo(a, selectedVariantLabel, now);
        const db = getEffectiveDisplayInfo(b, selectedVariantLabel, now);
        const pctDiff = (db?.savedPercent ?? 0) - (da?.savedPercent ?? 0);
        if (pctDiff !== 0) return pctDiff;
        const amtDiff = (db?.savedPaise ?? 0) - (da?.savedPaise ?? 0);
        if (amtDiff !== 0) return amtDiff;
        return a.recommendedOrder - b.recommendedOrder;
      });
    case "name":
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case "recommended":
    default:
      return copy.sort((a, b) => a.recommendedOrder - b.recommendedOrder);
  }
}

export function parseCatalogSearchParams(
  params: URLSearchParams | Record<string, string | string[] | undefined>,
): CatalogFilters {
  const get = (key: string): string => {
    if (params instanceof URLSearchParams) {
      return params.get(key) ?? "";
    }
    const val = params[key];
    return Array.isArray(val) ? (val[0] ?? "") : (val ?? "");
  };

  const rawSort = get("sort");
  const sort: CatalogSort =
    rawSort === "price_asc" ||
    rawSort === "price_desc" ||
    rawSort === "name" ||
    rawSort === "discount" ||
    rawSort === "recommended"
      ? rawSort
      : "recommended";

  const rawTags = get("tags");
  const tags = rawTags
    ? rawTags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    : [];

  return {
    q: get("q"),
    tags,
    variantLabel: get("variant"),
    minPrice: get("min"),
    maxPrice: get("max"),
    hideSoldOut: get("inStock") === "1",
    onOffer: get("onOffer") === "1",
    sort,
  };
}

export function serializeCatalogSearchParams(filters: CatalogFilters): string {
  const sp = new URLSearchParams();
  if (filters.q.trim()) sp.set("q", filters.q.trim());
  if (filters.tags.length > 0) sp.set("tags", filters.tags.join(","));
  if (filters.variantLabel.trim()) sp.set("variant", filters.variantLabel.trim());
  if (filters.minPrice.trim()) sp.set("min", filters.minPrice.trim());
  if (filters.maxPrice.trim()) sp.set("max", filters.maxPrice.trim());
  if (filters.hideSoldOut) sp.set("inStock", "1");
  if (filters.onOffer) sp.set("onOffer", "1");
  if (filters.sort !== "recommended") sp.set("sort", filters.sort);
  return sp.toString();
}
