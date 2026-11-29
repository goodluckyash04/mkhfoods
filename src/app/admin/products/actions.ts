"use server";

import { asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { products, productTags, productVariants } from "@/db/schema";
import { getAdminSession } from "@/lib/admin-auth";
import { slugify, uniqueSlug } from "@/lib/slug";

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
    .set({ status: nextStatus, updatedAt: new Date() })
    .where(eq(products.id, product.id));

  revalidatePath("/admin/products");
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
      updatedAt: new Date(),
    })
    .where(eq(products.id, product.id));

  revalidatePath("/admin/products");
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

  const [sourceVariants, sourceTags, existingSlugs] = await Promise.all([
    db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, source.id))
      .orderBy(asc(productVariants.sortOrder)),
    db
      .select({ tagId: productTags.tagId })
      .from(productTags)
      .where(eq(productTags.productId, source.id)),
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

  revalidatePath("/admin/products");
  return {
    ok: true,
    message: `Duplicated as "${copyName}".`,
    productId: inserted.id,
  };
}
