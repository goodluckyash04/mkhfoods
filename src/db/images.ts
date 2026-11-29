import { asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { productImages, products } from "@/db/schema";

/**
 * Metadata-only column selection for product_images.
 * Never selects fullData or thumbData bytea columns.
 */
export const PRODUCT_IMAGE_META_COLUMNS = {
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
};

export type ProductImageMeta = {
  id: string;
  productId: string;
  sortOrder: number;
  isPrimary: boolean;
  altText: string | null;
  contentType: string;
  width: number;
  height: number;
  fullBytes: number;
  thumbBytes: number;
  blurDataUrl: string;
  version: string;
  createdAt: Date;
};

export async function getProductImagesMeta(
  productId: string,
): Promise<ProductImageMeta[]> {
  return db
    .select(PRODUCT_IMAGE_META_COLUMNS)
    .from(productImages)
    .where(eq(productImages.productId, productId))
    .orderBy(asc(productImages.sortOrder), asc(productImages.createdAt));
}

export async function getPrimaryImagesMetaForProducts(
  productIds: string[],
): Promise<Map<string, ProductImageMeta>> {
  const map = new Map<string, ProductImageMeta>();
  if (productIds.length === 0) {
    return map;
  }

  const rows = await db
    .select(PRODUCT_IMAGE_META_COLUMNS)
    .from(productImages)
    .where(inArray(productImages.productId, productIds))
    .orderBy(asc(productImages.sortOrder), asc(productImages.createdAt));

  for (const row of rows) {
    const existing = map.get(row.productId);
    if (!existing || (row.isPrimary && !existing.isPrimary)) {
      map.set(row.productId, row);
    }
  }

  return map;
}

export async function countOrphanProductImages(): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(productImages)
    .leftJoin(products, eq(productImages.productId, products.id))
    .where(isNull(products.id));

  return row?.count ?? 0;
}
