"use server";

import { asc, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, withTransaction } from "@/db";
import {
  categories,
  productOptions,
  products,
  productTags,
  productVariants,
} from "@/db/schema";
import { getAdminSession } from "@/lib/admin-auth";
import { revalidateCatalog } from "@/lib/catalog/revalidate";
import { reindexOrder } from "@/lib/reindex";
import { slugify, uniqueSlug } from "@/lib/slug";
import {
  normalizeDecimalString,
  parseDecimalToMinorUnits,
} from "@/lib/variants";

export type ProductActionResult =
  | { ok: true; message: string; productId?: string }
  | { ok: false; error: string };

const idSchema = z.object({
  id: z.string().trim().min(1, "Product ID is required."),
});

export async function toggleProductPublishAction(input: {
  id: string;
}): Promise<ProductActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = idSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid product ID." };
  }

  const [product] = await db
    .select({
      id: products.id,
      name: products.name,
      status: products.status,
    })
    .from(products)
    .where(eq(products.id, parsed.data.id))
    .limit(1);

  if (!product) {
    return { ok: false, error: "Product not found." };
  }

  const nextStatus = product.status === "published" ? "draft" : "published";

  await db
    .update(products)
    .set({
      status: nextStatus,
      ...(nextStatus === "draft"
        ? { isFeatured: false, featuredOrder: null }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(products.id, product.id));

  revalidatePath("/admin/products");
  revalidatePath("/admin/featured");
  revalidateCatalog();
  return {
    ok: true,
    message:
      nextStatus === "published"
        ? `"${product.name}" published.`
        : `"${product.name}" moved to draft.`,
  };
}

export async function toggleProductAvailabilityAction(input: {
  id: string;
}): Promise<ProductActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = idSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid product ID." };
  }

  const [product] = await db
    .select({
      id: products.id,
      name: products.name,
      availability: products.availability,
    })
    .from(products)
    .where(eq(products.id, parsed.data.id))
    .limit(1);

  if (!product) {
    return { ok: false, error: "Product not found." };
  }

  const nextAvailability =
    product.availability === "sold_out" ? "available" : "sold_out";

  await db
    .update(products)
    .set({ availability: nextAvailability, updatedAt: new Date() })
    .where(eq(products.id, product.id));

  revalidatePath("/admin/products");
  revalidateCatalog();
  return {
    ok: true,
    message:
      nextAvailability === "sold_out"
        ? `"${product.name}" marked sold out.`
        : `"${product.name}" marked available.`,
  };
}

export async function setProductArchivedAction(
  input: { id: string },
  archived: boolean,
): Promise<ProductActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = idSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid product ID." };
  }

  const [product] = await db
    .select({ id: products.id, name: products.name })
    .from(products)
    .where(eq(products.id, parsed.data.id))
    .limit(1);

  if (!product) {
    return { ok: false, error: "Product not found." };
  }

  await db
    .update(products)
    .set({
      status: archived ? "archived" : "draft",
      ...(archived ? { isFeatured: false, featuredOrder: null } : {}),
      updatedAt: new Date(),
    })
    .where(eq(products.id, product.id));

  revalidatePath("/admin/products");
  revalidatePath("/admin/featured");
  revalidateCatalog();
  return {
    ok: true,
    message: archived
      ? `"${product.name}" archived.`
      : `"${product.name}" restored to draft.`,
  };
}

export async function duplicateProductAction(input: {
  id: string;
}): Promise<ProductActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = idSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid product ID." };
  }

  const [source] = await db
    .select()
    .from(products)
    .where(eq(products.id, parsed.data.id))
    .limit(1);

  if (!source) {
    return { ok: false, error: "Product not found." };
  }

  const [sourceVariants, sourceTags, sourceOptions, existingSlugs] =
    await Promise.all([
      db
        .select()
        .from(productVariants)
        .where(eq(productVariants.productId, source.id))
        .orderBy(asc(productVariants.sortOrder)),
      db
        .select({ tagId: productTags.tagId })
        .from(productTags)
        .where(eq(productTags.productId, source.id)),
      db
        .select()
        .from(productOptions)
        .where(eq(productOptions.productId, source.id))
        .orderBy(asc(productOptions.sortOrder)),
      db.select({ slug: products.slug }).from(products),
    ]);

  const copyName = `${source.name} (copy)`;
  const copySlug = uniqueSlug(
    slugify(copyName),
    existingSlugs.map((r) => r.slug),
  );

  const [inserted] = await db
    .insert(products)
    .values({
      name: copyName,
      slug: copySlug,
      description: source.description,
      categoryId: source.categoryId,
      badge: source.badge,
      status: "draft",
      availability: source.availability,
      ingredients: source.ingredients,
      allergens: source.allergens,
      nutritionalInfo: source.nutritionalInfo,
      isPerishable: source.isPerishable,
      shelfLifeDays: source.shelfLifeDays,
      nameGu: source.nameGu,
      nameHi: source.nameHi,
      sortOrder: source.sortOrder,
    })
    .returning({ id: products.id });

  if (sourceTags.length > 0) {
    await db.insert(productTags).values(
      sourceTags.map((t) => ({
        productId: inserted.id,
        tagId: t.tagId,
      })),
    );
  }

  if (sourceVariants.length > 0) {
    await db.insert(productVariants).values(
      sourceVariants.map((v) => ({
        productId: inserted.id,
        label: v.label,
        price: v.price,
        unit: v.unit,
        packSize: v.packSize,
        minOrderQty: v.minOrderQty,
        isDefault: v.isDefault,
        isAvailable: v.isAvailable,
        sortOrder: v.sortOrder,
      })),
    );
  }

  if (sourceOptions.length > 0) {
    await db.insert(productOptions).values(
      sourceOptions.map((o) => ({
        productId: inserted.id,
        label: o.label,
        extraPrice: o.extraPrice,
        pricingMode: o.pricingMode,
        isAvailable: o.isAvailable,
        sortOrder: o.sortOrder,
      })),
    );
  }

  revalidatePath("/admin/products");
  revalidateCatalog();
  return {
    ok: true,
    message: `Duplicated as "${copyName}".`,
    productId: inserted.id,
  };
}

const reorderProductsSchema = z.object({
  categoryId: z.string().trim().min(1, "Category is required."),
  orderedIds: z.array(z.string().trim().min(1)).min(1),
});

export async function reorderProductsInCategoryAction(input: {
  categoryId: string;
  orderedIds: string[];
}): Promise<ProductActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = reorderProductsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid product reorder request." };
  }

  const { categoryId, orderedIds } = parsed.data;

  try {
    await withTransaction(async (tx) => {
      const childGroups = await tx
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.parentId, categoryId));
      const catIds = [categoryId, ...childGroups.map((g) => g.id)];

      const currentProducts = await tx
        .select({ id: products.id })
        .from(products)
        .where(inArray(products.categoryId, catIds))
        .orderBy(asc(products.sortOrder), asc(products.name));

      const reindexed = reindexOrder(currentProducts, orderedIds);
      for (const item of reindexed) {
        await tx
          .update(products)
          .set({ sortOrder: item.sortOrder, updatedAt: new Date() })
          .where(eq(products.id, item.id));
      }
    });
  } catch {
    return { ok: false, error: "Failed to save product order." };
  }

  revalidatePath("/admin/products");
  revalidateCatalog();
  return { ok: true, message: "Product order saved." };
}

const bulkAddOptionSchema = z.object({
  productIds: z.array(z.string().trim().min(1)).min(1).max(500),
  label: z
    .string()
    .trim()
    .min(1, "Option label is required.")
    .max(60, "Option label must be 60 characters or fewer."),
  extraPrice: z.string().trim().min(1, "Extra price is required."),
  pricingMode: z.enum(["per_unit", "flat"]).default("per_unit"),
});

export async function bulkAddOptionAction(input: {
  productIds: string[];
  label: string;
  extraPrice: string;
  pricingMode: "per_unit" | "flat";
}): Promise<
  | { ok: true; addedCount: number; skippedCount: number; message: string }
  | { ok: false; error: string }
> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = bulkAddOptionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid option input.",
    };
  }

  const minor = parseDecimalToMinorUnits(parsed.data.extraPrice);
  if (minor === null || minor < 0 || minor > 9999999) {
    return {
      ok: false,
      error: "Extra price must be between ₹0 and ₹99,999.99.",
    };
  }

  const normalizedPrice =
    normalizeDecimalString(parsed.data.extraPrice) ?? "0.00";
  const uniqueProductIds = Array.from(new Set(parsed.data.productIds));
  const labelLower = parsed.data.label.toLowerCase();

  const existingOptions = await db
    .select({
      productId: productOptions.productId,
      label: productOptions.label,
      sortOrder: productOptions.sortOrder,
    })
    .from(productOptions)
    .where(inArray(productOptions.productId, uniqueProductIds));

  const alreadyHasLabel = new Set<string>();
  const maxSortByProduct = new Map<string, number>();

  for (const row of existingOptions) {
    if (row.label.trim().toLowerCase() === labelLower) {
      alreadyHasLabel.add(row.productId);
    }
    const prevMax = maxSortByProduct.get(row.productId) ?? -1;
    if (row.sortOrder > prevMax) {
      maxSortByProduct.set(row.productId, row.sortOrder);
    }
  }

  const toInsert = uniqueProductIds.filter((id) => !alreadyHasLabel.has(id));
  const skippedCount = uniqueProductIds.length - toInsert.length;

  if (toInsert.length > 0) {
    await db.insert(productOptions).values(
      toInsert.map((productId) => ({
        productId,
        label: parsed.data.label,
        extraPrice: normalizedPrice,
        pricingMode: parsed.data.pricingMode,
        isAvailable: true,
        sortOrder: (maxSortByProduct.get(productId) ?? -1) + 1,
      })),
    );
  }

  revalidatePath("/admin/products");
  revalidateCatalog();

  const addedCount = toInsert.length;
  const message =
    skippedCount > 0
      ? `Added "${parsed.data.label}" to ${addedCount} product${addedCount === 1 ? "" : "s"} (${skippedCount} skipped — already had it).`
      : `Added "${parsed.data.label}" to ${addedCount} product${addedCount === 1 ? "" : "s"}.`;

  return { ok: true, addedCount, skippedCount, message };
}

export async function toggleProductFeaturedAction(input: {
  id: string;
}): Promise<ProductActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = idSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid product ID." };
  }

  const [product] = await db
    .select({
      id: products.id,
      name: products.name,
      status: products.status,
      isFeatured: products.isFeatured,
    })
    .from(products)
    .where(eq(products.id, parsed.data.id))
    .limit(1);

  if (!product) {
    return { ok: false, error: "Product not found." };
  }

  if (!product.isFeatured && product.status !== "published") {
    return {
      ok: false,
      error: "Only published products can be featured on the home page.",
    };
  }

  const nextFeatured = !product.isFeatured;
  let nextOrder: number | null = null;
  if (nextFeatured) {
    const existing = await db
      .select({ featuredOrder: products.featuredOrder })
      .from(products)
      .where(eq(products.isFeatured, true));
    nextOrder =
      existing.reduce((max, r) => Math.max(max, r.featuredOrder ?? -1), -1) +
      1;
  }

  await db
    .update(products)
    .set({
      isFeatured: nextFeatured,
      featuredOrder: nextOrder,
      updatedAt: new Date(),
    })
    .where(eq(products.id, product.id));

  revalidatePath("/admin/products");
  revalidatePath("/admin/featured");
  revalidateCatalog();

  return {
    ok: true,
    message: nextFeatured
      ? `"${product.name}" featured on home page.`
      : `"${product.name}" removed from featured.`,
  };
}

export async function reorderFeaturedProductsAction(input: {
  orderedIds: string[];
}): Promise<ProductActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = z
    .object({ orderedIds: z.array(z.string().trim().min(1)).min(1) })
    .safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid order." };
  }

  try {
    await withTransaction(async (tx) => {
      const current = await tx
        .select({ id: products.id })
        .from(products)
        .where(eq(products.isFeatured, true))
        .orderBy(asc(products.featuredOrder), asc(products.name));

      const reindexed = reindexOrder(current, parsed.data.orderedIds);
      for (const item of reindexed) {
        await tx
          .update(products)
          .set({ featuredOrder: item.sortOrder, updatedAt: new Date() })
          .where(eq(products.id, item.id));
      }
    });
  } catch {
    return { ok: false, error: "Failed to save featured order." };
  }

  revalidatePath("/admin/featured");
  revalidateCatalog();
  return { ok: true, message: "Featured order saved." };
}
