"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { getProductImagesMeta, type ProductImageMeta } from "@/db/images";
import { productImages, products } from "@/db/schema";
import { getAdminSession } from "@/lib/admin-auth";
import { revalidateCatalog } from "@/lib/catalog/revalidate";
import {
  canAddImage,
  checkStorageBudget,
  getStorageLimitsBytes,
  MAX_IMAGES_PER_PRODUCT,
  nextPrimaryAfterDelete,
} from "@/lib/images/helpers";
import { processUploadedImage } from "@/lib/images/process";

export type ImageActionResult =
  | { ok: true; message: string; image?: ProductImageMeta }
  | { ok: false; error: string };

const idSchema = z.string().trim().min(1);
const altTextSchema = z
  .string()
  .trim()
  .max(200, "Alt text must be 200 characters or fewer.");

export async function uploadProductImage(
  productId: string,
  formData: FormData,
): Promise<ImageActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsedProductId = idSchema.safeParse(productId);
  if (!parsedProductId.success) {
    return { ok: false, error: "Invalid product ID." };
  }

  const [product] = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, parsedProductId.data))
    .limit(1);

  if (!product) {
    return { ok: false, error: "Product not found." };
  }

  const existing = await getProductImagesMeta(product.id);
  if (!canAddImage(existing.length, MAX_IMAGES_PER_PRODUCT)) {
    return {
      ok: false,
      error: `Maximum ${MAX_IMAGES_PER_PRODUCT} images allowed per product.`,
    };
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return { ok: false, error: "No image file provided." };
  }

  const rawAlt = formData.get("altText");
  const altParsed = altTextSchema.safeParse(
    typeof rawAlt === "string" ? rawAlt : "",
  );
  if (!altParsed.success) {
    return {
      ok: false,
      error: altParsed.error.issues[0]?.message ?? "Invalid alt text.",
    };
  }

  let processed;
  try {
    const arrayBuffer = await file.arrayBuffer();
    processed = await processUploadedImage(Buffer.from(arrayBuffer));
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to process image.",
    };
  }

  // Check Neon DB storage budget
  const [sizeRow] = await db.execute<{ size_bytes: string | number }>(
    sql`SELECT pg_database_size(current_database())::bigint AS size_bytes`,
  ).then((r) => r.rows);

  const usedBytes = Number(sizeRow?.size_bytes ?? 0);
  const { limitBytes, reserveBytes } = getStorageLimitsBytes();
  const newBytes = processed.fullBytes + processed.thumbBytes;
  const budget = checkStorageBudget(usedBytes, newBytes, limitBytes, reserveBytes);

  if (!budget.allowed) {
    return {
      ok: false,
      error:
        "Database storage budget reached. Delete unused images or increase DB_STORAGE_LIMIT_MB.",
    };
  }

  const nextSortOrder =
    existing.length > 0
      ? Math.max(...existing.map((img) => img.sortOrder)) + 1
      : 0;
  const isPrimary = existing.length === 0;

  const [inserted] = await db
    .insert(productImages)
    .values({
      productId: product.id,
      sortOrder: nextSortOrder,
      isPrimary,
      altText: altParsed.data || null,
      fullData: processed.fullData,
      thumbData: processed.thumbData,
      contentType: processed.contentType,
      width: processed.width,
      height: processed.height,
      fullBytes: processed.fullBytes,
      thumbBytes: processed.thumbBytes,
      blurDataUrl: processed.blurDataUrl,
      version: processed.version,
    })
    .returning({
      id: productImages.id,
      productId: productImages.productId,
      sortOrder: productImages.sortOrder,
      isPrimary: productImages.isPrimary,
      altText: productImages.altText,
      contentType: productImages.contentType,
      width: productImages.width,
      height: productImages.height,
      fullBytes: productImages.fullBytes,
      thumbBytes: productImages.thumbBytes,
      blurDataUrl: productImages.blurDataUrl,
      version: productImages.version,
      createdAt: productImages.createdAt,
    });

  revalidatePath(`/admin/products/${product.id}/edit`);
  revalidatePath("/admin/products");
  revalidateCatalog();

  return {
    ok: true,
    message: "Photo uploaded.",
    image: inserted,
  };
}

export async function setPrimaryProductImageAction(input: {
  productId: string;
  imageId: string;
}): Promise<ImageActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const pId = idSchema.safeParse(input.productId);
  const iId = idSchema.safeParse(input.imageId);
  if (!pId.success || !iId.success) {
    return { ok: false, error: "Invalid ID." };
  }

  const existing = await getProductImagesMeta(pId.data);
  if (!existing.some((img) => img.id === iId.data)) {
    return { ok: false, error: "Image not found." };
  }

  await db
    .update(productImages)
    .set({ isPrimary: false })
    .where(eq(productImages.productId, pId.data));

  await db
    .update(productImages)
    .set({ isPrimary: true })
    .where(
      and(
        eq(productImages.productId, pId.data),
        eq(productImages.id, iId.data),
      ),
    );

  revalidatePath(`/admin/products/${pId.data}/edit`);
  revalidatePath("/admin/products");
  revalidateCatalog();
  return { ok: true, message: "Primary photo updated." };
}

export async function reorderProductImagesAction(input: {
  productId: string;
  orderedIds: string[];
}): Promise<ImageActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const pId = idSchema.safeParse(input.productId);
  const idsParsed = z.array(idSchema).safeParse(input.orderedIds);
  if (!pId.success || !idsParsed.success) {
    return { ok: false, error: "Invalid reorder payload." };
  }

  for (let i = 0; i < idsParsed.data.length; i += 1) {
    await db
      .update(productImages)
      .set({ sortOrder: i })
      .where(
        and(
          eq(productImages.productId, pId.data),
          eq(productImages.id, idsParsed.data[i]),
        ),
      );
  }

  revalidatePath(`/admin/products/${pId.data}/edit`);
  revalidateCatalog();
  return { ok: true, message: "Photo order updated." };
}

export async function updateProductImageAltTextAction(input: {
  productId: string;
  imageId: string;
  altText: string;
}): Promise<ImageActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const pId = idSchema.safeParse(input.productId);
  const iId = idSchema.safeParse(input.imageId);
  const altParsed = altTextSchema.safeParse(input.altText);

  if (!pId.success || !iId.success) {
    return { ok: false, error: "Invalid ID." };
  }
  if (!altParsed.success) {
    return {
      ok: false,
      error: altParsed.error.issues[0]?.message ?? "Invalid alt text.",
    };
  }

  await db
    .update(productImages)
    .set({ altText: altParsed.data || null })
    .where(
      and(
        eq(productImages.productId, pId.data),
        eq(productImages.id, iId.data),
      ),
    );

  revalidatePath(`/admin/products/${pId.data}/edit`);
  revalidateCatalog();
  return { ok: true, message: "Alt text saved." };
}

export async function deleteProductImageAction(input: {
  productId: string;
  imageId: string;
}): Promise<ImageActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const pId = idSchema.safeParse(input.productId);
  const iId = idSchema.safeParse(input.imageId);
  if (!pId.success || !iId.success) {
    return { ok: false, error: "Invalid ID." };
  }

  const existing = await getProductImagesMeta(pId.data);
  const nextPrimaryId = nextPrimaryAfterDelete(existing, iId.data);

  await db
    .delete(productImages)
    .where(
      and(
        eq(productImages.productId, pId.data),
        eq(productImages.id, iId.data),
      ),
    );

  if (nextPrimaryId) {
    await db
      .update(productImages)
      .set({ isPrimary: true })
      .where(
        and(
          eq(productImages.productId, pId.data),
          eq(productImages.id, nextPrimaryId),
        ),
      );
  }

  revalidatePath(`/admin/products/${pId.data}/edit`);
  revalidatePath("/admin/products");
  revalidateCatalog();
  return { ok: true, message: "Photo deleted." };
}
