import { asc, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  businessSettings,
  categories,
  discountProducts,
  discounts,
  products,
  productVariants,
} from "@/db/schema";
import type { PricingDiscount } from "@/lib/pricing";

export type AdminDiscountStatus = "active" | "scheduled" | "expired";

export type AdminDiscountListItem = {
  id: string;
  name: string;
  type: "percent" | "flat";
  value: string;
  scopeType: "products" | "category" | "all";
  scopeSummary: string;
  variantScope: "all" | "default" | "label";
  variantLabel: string | null;
  startsAt: string;
  endsAt: string | null;
  isEnabled: boolean;
  status: AdminDiscountStatus;
  affectedCount: number;
};

export type DiscountFormProductOption = {
  id: string;
  name: string;
  status: "draft" | "published" | "archived";
  categoryId: string;
  parentCategoryId: string | null;
  categoryName: string;
  variants: Array<{
    label: string;
    price: string;
    isDefault: boolean;
  }>;
};

export type DiscountFormCategoryOption = {
  id: string;
  name: string;
  parentId: string | null;
  isArchived: boolean;
};

function computeDiscountStatus(
  startsAt: Date,
  endsAt: Date | null,
  now: Date,
): AdminDiscountStatus {
  if (now.getTime() < startsAt.getTime()) return "scheduled";
  if (endsAt && now.getTime() > endsAt.getTime()) return "expired";
  return "active";
}

async function getSettingsTimezone(): Promise<string> {
  const [row] = await db
    .select({ timezone: businessSettings.timezone })
    .from(businessSettings)
    .where(eq(businessSettings.id, "default"))
    .limit(1);
  return row?.timezone || "Asia/Kolkata";
}

export async function getAdminDiscountsList(): Promise<{
  items: AdminDiscountListItem[];
  timezone: string;
}> {
  const [discountRows, linkRows, catRows, prodRows, timezone] =
    await Promise.all([
      db.select().from(discounts).orderBy(desc(discounts.createdAt)),
      db.select().from(discountProducts),
      db
        .select({
          id: categories.id,
          name: categories.name,
          parentId: categories.parentId,
        })
        .from(categories),
      db
        .select({
          id: products.id,
          categoryId: products.categoryId,
          status: products.status,
        })
        .from(products)
        .where(ne(products.status, "archived")),
      getSettingsTimezone(),
    ]);

  const catMap = new Map(catRows.map((c) => [c.id, c]));
  const prodIdsByDiscount = new Map<string, Set<string>>();
  for (const l of linkRows) {
    const set = prodIdsByDiscount.get(l.discountId) ?? new Set<string>();
    set.add(l.productId);
    prodIdsByDiscount.set(l.discountId, set);
  }

  const now = new Date();
  const items: AdminDiscountListItem[] = discountRows.map((d) => {
    const status = computeDiscountStatus(d.startsAt, d.endsAt, now);
    let scopeSummary = "All products";
    let affectedCount = prodRows.length;

    if (d.scopeType === "products") {
      const set = prodIdsByDiscount.get(d.id) ?? new Set<string>();
      affectedCount = prodRows.filter((p) => set.has(p.id)).length;
      scopeSummary = `${affectedCount} selected product${affectedCount === 1 ? "" : "s"}`;
    } else if (d.scopeType === "category" && d.categoryId) {
      const cat = catMap.get(d.categoryId);
      scopeSummary = cat ? cat.name : "Category";
      const childIds = new Set(
        catRows.filter((c) => c.parentId === d.categoryId).map((c) => c.id),
      );
      affectedCount = prodRows.filter(
        (p) => p.categoryId === d.categoryId || childIds.has(p.categoryId),
      ).length;
    }

    return {
      id: d.id,
      name: d.name,
      type: d.type,
      value: d.value,
      scopeType: d.scopeType,
      scopeSummary,
      variantScope: d.variantScope,
      variantLabel: d.variantLabel,
      startsAt: d.startsAt.toISOString(),
      endsAt: d.endsAt ? d.endsAt.toISOString() : null,
      isEnabled: d.isEnabled,
      status,
      affectedCount,
    };
  });

  return { items, timezone };
}

export async function getDiscountFormData(discountId?: string) {
  const [catRows, prodRows, varRows, allDiscounts, allLinks, timezone] =
    await Promise.all([
      db
        .select({
          id: categories.id,
          name: categories.name,
          parentId: categories.parentId,
          isArchived: categories.isArchived,
        })
        .from(categories)
        .orderBy(asc(categories.sortOrder), asc(categories.name)),
      db
        .select({
          id: products.id,
          name: products.name,
          status: products.status,
          categoryId: products.categoryId,
        })
        .from(products)
        .where(ne(products.status, "archived"))
        .orderBy(asc(products.name)),
      db
        .select({
          productId: productVariants.productId,
          label: productVariants.label,
          price: productVariants.price,
          isDefault: productVariants.isDefault,
        })
        .from(productVariants)
        .orderBy(asc(productVariants.sortOrder)),
      db.select().from(discounts),
      db.select().from(discountProducts),
      getSettingsTimezone(),
    ]);

  const catMap = new Map(catRows.map((c) => [c.id, c]));
  const varsByProd = new Map<
    string,
    Array<{ label: string; price: string; isDefault: boolean }>
  >();
  for (const v of varRows) {
    const list = varsByProd.get(v.productId) ?? [];
    list.push({ label: v.label, price: v.price, isDefault: v.isDefault });
    varsByProd.set(v.productId, list);
  }

  const productOptions: DiscountFormProductOption[] = prodRows.map((p) => {
    const cat = catMap.get(p.categoryId);
    return {
      id: p.id,
      name: p.name,
      status: p.status,
      categoryId: p.categoryId,
      parentCategoryId: cat?.parentId ?? null,
      categoryName: cat?.name ?? "Uncategorized",
      variants: varsByProd.get(p.id) ?? [],
    };
  });

  const linksByDiscount = new Map<string, string[]>();
  for (const l of allLinks) {
    const list = linksByDiscount.get(l.discountId) ?? [];
    list.push(l.productId);
    linksByDiscount.set(l.discountId, list);
  }

  const targetRow = discountId
    ? allDiscounts.find((d) => d.id === discountId) ?? null
    : null;

  const existingDiscounts: PricingDiscount[] = allDiscounts
    .filter((d) => d.id !== discountId)
    .map((d) => {
      const cat = d.categoryId ? catMap.get(d.categoryId) : null;
      return {
        id: d.id,
        name: d.name,
        type: d.type,
        value: d.value,
        scopeType: d.scopeType,
        categoryId: d.categoryId,
        categoryIsGroup: Boolean(cat?.parentId),
        productIds: linksByDiscount.get(d.id) ?? [],
        variantScope: d.variantScope,
        variantLabel: d.variantLabel,
        startsAt: d.startsAt.toISOString(),
        endsAt: d.endsAt ? d.endsAt.toISOString() : null,
        isEnabled: d.isEnabled,
      };
    });

  return {
    timezone,
    categories: catRows,
    products: productOptions,
    existingDiscounts,
    initialDiscount: targetRow
      ? {
          id: targetRow.id,
          name: targetRow.name,
          type: targetRow.type,
          value: targetRow.value,
          scopeType: targetRow.scopeType,
          categoryId: targetRow.categoryId ?? "",
          productIds: linksByDiscount.get(targetRow.id) ?? [],
          variantScope: targetRow.variantScope,
          variantLabel: targetRow.variantLabel ?? "",
          startsAt: targetRow.startsAt.toISOString(),
          endsAt: targetRow.endsAt ? targetRow.endsAt.toISOString() : null,
          isEnabled: targetRow.isEnabled,
        }
      : null,
  };
}

export async function getProductAffectingDiscounts(productId: string) {
  const [prodRow] = await db
    .select({
      id: products.id,
      categoryId: products.categoryId,
    })
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);

  if (!prodRow) return [];

  const [catRow] = await db
    .select({ parentId: categories.parentId })
    .from(categories)
    .where(eq(categories.id, prodRow.categoryId))
    .limit(1);

  const [allDiscounts, allLinks] = await Promise.all([
    db.select().from(discounts).orderBy(desc(discounts.startsAt)),
    db
      .select()
      .from(discountProducts)
      .where(eq(discountProducts.productId, productId)),
  ]);

  const linkedIds = new Set(allLinks.map((l) => l.discountId));
  const now = new Date();

  return allDiscounts
    .filter((d) => {
      if (d.endsAt && d.endsAt.getTime() < now.getTime()) return false;
      if (d.scopeType === "all") return true;
      if (d.scopeType === "products") return linkedIds.has(d.id);
      if (d.scopeType === "category") {
        return (
          d.categoryId === prodRow.categoryId ||
          (catRow?.parentId && d.categoryId === catRow.parentId)
        );
      }
      return false;
    })
    .map((d) => ({
      id: d.id,
      name: d.name,
      type: d.type,
      value: d.value,
      isEnabled: d.isEnabled,
      startsAt: d.startsAt.toISOString(),
      endsAt: d.endsAt ? d.endsAt.toISOString() : null,
      status: computeDiscountStatus(d.startsAt, d.endsAt, now),
    }));
}
