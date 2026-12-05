import { asc, desc, eq, ne, sql } from "drizzle-orm";
import { getOrCreateAdminSettings } from "@/app/admin/settings/actions";
import { db } from "@/db";
import { getPrimaryImagesMetaForProducts } from "@/db/images";
import {
  categories,
  discounts,
  priceHistory,
  products,
  productVariants,
  tags,
} from "@/db/schema";
import { getStorageLimitsBytes } from "@/lib/images/helpers";

export async function getAdminDashboardData() {
  const [
    productStatsRows,
    missingPhotoRows,
    catCountRows,
    tagCountRows,
    enabledDiscounts,
    recentProducts,
    recentPriceChanges,
    dbSizeResult,
    settings,
  ] = await Promise.all([
    db
      .select({
        published: sql<number>`count(*) FILTER (WHERE ${products.status} = 'published')::int`,
        draft: sql<number>`count(*) FILTER (WHERE ${products.status} = 'draft')::int`,
        archived: sql<number>`count(*) FILTER (WHERE ${products.status} = 'archived')::int`,
        soldOut: sql<number>`count(*) FILTER (WHERE ${products.status} != 'archived' AND ${products.availability} = 'sold_out')::int`,
        featured: sql<number>`count(*) FILTER (WHERE ${products.status} = 'published' AND ${products.isFeatured} = true)::int`,
        missingDescription: sql<number>`count(*) FILTER (WHERE ${products.status} != 'archived' AND coalesce(trim(${products.description}), '') = '')::int`,
      })
      .from(products),
    db
      .select({
        count: sql<number>`count(*)::int`,
      })
      .from(products)
      .where(
        sql`${products.status} != 'archived' AND NOT EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = ${products.id})`,
      ),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(categories)
      .where(eq(categories.isArchived, false)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(tags)
      .where(eq(tags.isArchived, false)),
    db
      .select({
        id: discounts.id,
        name: discounts.name,
        type: discounts.type,
        value: discounts.value,
        startsAt: discounts.startsAt,
        endsAt: discounts.endsAt,
      })
      .from(discounts)
      .where(eq(discounts.isEnabled, true))
      .orderBy(asc(discounts.startsAt)),
    db
      .select({
        id: products.id,
        name: products.name,
        status: products.status,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .where(ne(products.status, "archived"))
      .orderBy(desc(products.updatedAt))
      .limit(8),
    db
      .select({
        id: priceHistory.id,
        oldPrice: priceHistory.oldPrice,
        newPrice: priceHistory.newPrice,
        changedAt: priceHistory.changedAt,
        variantLabel: productVariants.label,
        unit: productVariants.unit,
        productId: products.id,
        productName: products.name,
      })
      .from(priceHistory)
      .innerJoin(
        productVariants,
        eq(priceHistory.variantId, productVariants.id),
      )
      .innerJoin(products, eq(productVariants.productId, products.id))
      .orderBy(desc(priceHistory.changedAt))
      .limit(8),
    db.execute<{ size_bytes: string | number }>(
      sql`SELECT pg_database_size(current_database())::bigint AS size_bytes`,
    ),
    getOrCreateAdminSettings(),
  ]);

  const recentImagesMap = await getPrimaryImagesMetaForProducts(
    recentProducts.map((p) => p.id),
  );

  const now = new Date();
  const threeDaysFromNowMs = now.getTime() + 3 * 24 * 60 * 60 * 1000;

  const activeDiscounts = enabledDiscounts.filter(
    (d) =>
      d.startsAt.getTime() <= now.getTime() &&
      (!d.endsAt || d.endsAt.getTime() >= now.getTime()),
  );
  const endingSoon = activeDiscounts
    .filter((d) => d.endsAt && d.endsAt.getTime() <= threeDaysFromNowMs)
    .sort((a, b) => a.endsAt!.getTime() - b.endsAt!.getTime());
  const nextScheduled =
    enabledDiscounts.find((d) => d.startsAt.getTime() > now.getTime()) ?? null;

  const usedBytes = Number(dbSizeResult.rows[0]?.size_bytes ?? 0);
  const { limitBytes, limitMb } = getStorageLimitsBytes();
  const percentUsed = Math.min(
    100,
    Math.round((usedBytes / Math.max(1, limitBytes)) * 100),
  );

  const stats = productStatsRows[0] ?? {
    published: 0,
    draft: 0,
    archived: 0,
    soldOut: 0,
    featured: 0,
    missingDescription: 0,
  };

  return {
    counts: {
      published: stats.published,
      draft: stats.draft,
      archived: stats.archived,
      soldOut: stats.soldOut,
      featured: stats.featured,
      missingDescription: stats.missingDescription,
      missingPhoto: missingPhotoRows[0]?.count ?? 0,
      categories: catCountRows[0]?.count ?? 0,
      tags: tagCountRows[0]?.count ?? 0,
      activeDiscounts: activeDiscounts.length,
    },
    endingSoon: endingSoon.map((d) => ({
      id: d.id,
      name: d.name,
      endsAt: d.endsAt!.toISOString(),
    })),
    nextScheduled: nextScheduled
      ? {
          id: nextScheduled.id,
          name: nextScheduled.name,
          startsAt: nextScheduled.startsAt.toISOString(),
        }
      : null,
    recentProducts: recentProducts.map((p) => ({
      id: p.id,
      name: p.name,
      status: p.status,
      updatedAt: p.updatedAt.toISOString(),
      primaryImage: recentImagesMap.get(p.id) ?? null,
    })),
    recentPriceChanges: recentPriceChanges.map((c) => ({
      id: c.id,
      productId: c.productId,
      productName: c.productName,
      variantLabel: c.variantLabel,
      unit: c.unit,
      oldPrice: c.oldPrice,
      newPrice: c.newPrice,
      changedAt: c.changedAt.toISOString(),
    })),
    storage: {
      usedBytes,
      limitBytes,
      limitMb,
      percentUsed,
      isWarning80: percentUsed >= 80,
    },
    settings,
  };
}
