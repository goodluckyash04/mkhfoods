import {
  and,
  asc,
  desc,
  eq,
  ilike,
  inArray,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { db } from "@/db";
import {
  getPrimaryImagesMetaForProducts,
  type ProductImageMeta,
} from "@/db/images";
import {
  categories,
  priceHistory,
  productImages,
  productOptions,
  products,
  productTags,
  productVariants,
  tags,
} from "@/db/schema";
import {
  DEFAULT_PRODUCT_SORT,
  type ProductSortKey,
} from "@/lib/admin-product-sort";

export type ProductStatusFilter = "published" | "draft" | "archived" | "all";
export type ProductAvailabilityFilter =
  | "all"
  | "available"
  | "sold_out"
  | "seasonal";
export type ProductSort = ProductSortKey;

export type ProductsQueryParams = {
  status: ProductStatusFilter;
  q: string;
  categoryId: string;
  tagId: string;
  availability: ProductAvailabilityFilter;
  missingPhoto: boolean;
  missingDescription: boolean;
  sort: ProductSort;
  page: number;
};

export type ProductListItem = {
  id: string;
  name: string;
  slug: string;
  status: "draft" | "published" | "archived";
  availability: "available" | "sold_out" | "seasonal";
  badge: "none" | "bestseller" | "must_try" | "new";
  isFeatured: boolean;
  categoryName: string;
  parentCategoryName: string | null;
  defaultPrice: string | null;
  defaultUnit: string | null;
  variantCount: number;
  updatedAt: string;
  tags: Array<{ id: string; name: string; icon: string | null }>;
  primaryImage: ProductImageMeta | null;
};

export type StatusCounts = {
  published: number;
  draft: number;
  archived: number;
  all: number;
};

const PAGE_SIZE = 20;

export async function getAdminProductsList(params: ProductsQueryParams) {
  const allCategories = await db
    .select()
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.name));

  const allTags = await db
    .select()
    .from(tags)
    .orderBy(asc(tags.sortOrder), asc(tags.name));

  const categoryMap = new Map(allCategories.map((c) => [c.id, c]));

  const baseConditions: SQL[] = [];

  if (params.q.trim()) {
    const pattern = `%${params.q.trim()}%`;
    baseConditions.push(
      or(
        ilike(products.name, pattern),
        ilike(products.nameGu, pattern),
        ilike(products.nameHi, pattern),
        ilike(products.description, pattern),
      )!,
    );
  }

  if (params.categoryId) {
    const childIds = allCategories
      .filter((c) => c.parentId === params.categoryId)
      .map((c) => c.id);
    const ids = [params.categoryId, ...childIds];
    baseConditions.push(inArray(products.categoryId, ids));
  }

  if (params.tagId) {
    baseConditions.push(
      sql`EXISTS (
        SELECT 1 FROM ${productTags}
        WHERE ${productTags.productId} = ${products.id}
          AND ${productTags.tagId} = ${params.tagId}
      )`,
    );
  }

  if (params.availability !== "all") {
    baseConditions.push(eq(products.availability, params.availability));
  }

  const baseWhere =
    baseConditions.length > 0 ? and(...baseConditions) : undefined;

  const statusCountsRows = await db
    .select({
      status: products.status,
      count: sql<number>`count(*)::int`,
    })
    .from(products)
    .where(baseWhere)
    .groupBy(products.status);

  const counts: StatusCounts = {
    published: 0,
    draft: 0,
    archived: 0,
    all: 0,
  };
  for (const row of statusCountsRows) {
    counts[row.status] = row.count;
    counts.all += row.count;
  }

  const listConditions = [...baseConditions];
  if (params.status !== "all") {
    listConditions.push(eq(products.status, params.status));
  }

  const statusScopedWhere =
    listConditions.length > 0 ? and(...listConditions) : undefined;

  const [missingCountsRow] = await db
    .select({
      missingPhoto: sql<number>`count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM ${productImages} WHERE ${productImages.productId} = ${products.id}))::int`,
      missingDescription: sql<number>`count(*) FILTER (WHERE length(trim(${products.description})) = 0)::int`,
    })
    .from(products)
    .where(statusScopedWhere);

  const missingCounts = {
    missingPhoto: missingCountsRow?.missingPhoto ?? 0,
    missingDescription: missingCountsRow?.missingDescription ?? 0,
  };

  if (params.missingPhoto) {
    listConditions.push(
      sql`NOT EXISTS (SELECT 1 FROM ${productImages} WHERE ${productImages.productId} = ${products.id})`,
    );
  }
  if (params.missingDescription) {
    listConditions.push(sql`length(trim(${products.description})) = 0`);
  }

  const listWhere =
    listConditions.length > 0 ? and(...listConditions) : undefined;

  const matchingRows = await db
    .select({ id: products.id })
    .from(products)
    .where(listWhere)
    .orderBy(desc(products.createdAt), asc(products.name))
    .limit(500);

  const matchingIds = matchingRows.map((r) => r.id);
  const totalMatching =
    params.missingPhoto || params.missingDescription
      ? matchingIds.length === 500
        ? Number(
            (
              await db
                .select({ count: sql<number>`count(*)::int` })
                .from(products)
                .where(listWhere)
            )[0]?.count ?? 500,
          )
        : matchingIds.length
      : params.status === "all"
        ? counts.all
        : counts[params.status];
  const totalPages = Math.max(1, Math.ceil(totalMatching / PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, params.page), totalPages);
  const offset = (currentPage - 1) * PAGE_SIZE;

  const orderClause = (() => {
    switch (params.sort) {
      case "name_asc":
        return [asc(sql`lower(${products.name})`), asc(products.id)];
      case "name_desc":
        return [desc(sql`lower(${products.name})`), desc(products.id)];
      case "category_asc":
        return [
          asc(sql`lower(COALESCE(${categories.name}, ''))`),
          asc(sql`lower(${products.name})`),
          asc(products.id),
        ];
      case "category_desc":
        return [
          desc(sql`lower(COALESCE(${categories.name}, ''))`),
          asc(sql`lower(${products.name})`),
          asc(products.id),
        ];
      case "price_asc":
        return [
          asc(sql`COALESCE(${productVariants.price}, 9999999)`),
          asc(sql`lower(${products.name})`),
          asc(products.id),
        ];
      case "price_desc":
        return [
          desc(sql`COALESCE(${productVariants.price}, -1)`),
          asc(sql`lower(${products.name})`),
          asc(products.id),
        ];
      case "status_asc":
        return [
          asc(sql`${products.status}::text`),
          asc(sql`lower(${products.name})`),
          asc(products.id),
        ];
      case "status_desc":
        return [
          desc(sql`${products.status}::text`),
          asc(sql`lower(${products.name})`),
          asc(products.id),
        ];
      case "availability_asc":
        return [
          asc(sql`${products.availability}::text`),
          asc(sql`lower(${products.name})`),
          asc(products.id),
        ];
      case "availability_desc":
        return [
          desc(sql`${products.availability}::text`),
          asc(sql`lower(${products.name})`),
          asc(products.id),
        ];
      case "updated_asc":
        return [asc(products.updatedAt), asc(products.id)];
      case "updated_desc":
        return [desc(products.updatedAt), desc(products.id)];
      case DEFAULT_PRODUCT_SORT:
      default:
        return [
          asc(products.sortOrder),
          asc(sql`lower(${products.name})`),
          asc(products.id),
        ];
    }
  })();

  const productRows = await db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      status: products.status,
      availability: products.availability,
      badge: products.badge,
      isFeatured: products.isFeatured,
      categoryId: products.categoryId,
      updatedAt: products.updatedAt,
      defaultPrice: productVariants.price,
      defaultUnit: productVariants.unit,
    })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .leftJoin(
      productVariants,
      and(
        eq(productVariants.productId, products.id),
        eq(productVariants.isDefault, true),
      ),
    )
    .where(listWhere)
    .orderBy(...orderClause)
    .limit(PAGE_SIZE)
    .offset(offset);

  const productIds = productRows.map((p) => p.id);

  const [variantCountsRows, tagJoinRows, primaryImageMap] =
    productIds.length > 0
      ? await Promise.all([
          db
            .select({
              productId: productVariants.productId,
              count: sql<number>`count(*)::int`,
            })
            .from(productVariants)
            .where(inArray(productVariants.productId, productIds))
            .groupBy(productVariants.productId),
          db
            .select({
              productId: productTags.productId,
              tagId: tags.id,
              tagName: tags.name,
              tagIcon: tags.icon,
            })
            .from(productTags)
            .innerJoin(tags, eq(productTags.tagId, tags.id))
            .where(inArray(productTags.productId, productIds))
            .orderBy(asc(tags.sortOrder), asc(tags.name)),
          getPrimaryImagesMetaForProducts(productIds),
        ])
      : [[], [], new Map<string, ProductImageMeta>()];

  const variantCountMap = new Map<string, number>();
  for (const row of variantCountsRows) {
    variantCountMap.set(row.productId, row.count);
  }

  const productTagsMap = new Map<
    string,
    Array<{ id: string; name: string; icon: string | null }>
  >();
  for (const row of tagJoinRows) {
    const list = productTagsMap.get(row.productId) ?? [];
    list.push({ id: row.tagId, name: row.tagName, icon: row.tagIcon });
    productTagsMap.set(row.productId, list);
  }

  const items: ProductListItem[] = productRows.map((row) => {
    const cat = categoryMap.get(row.categoryId);
    const parent =
      cat?.parentId ? categoryMap.get(cat.parentId) ?? null : null;

    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      status: row.status,
      availability: row.availability,
      badge: row.badge,
      isFeatured: row.isFeatured,
      categoryName: cat?.name ?? "Uncategorized",
      parentCategoryName: parent?.name ?? null,
      defaultPrice: row.defaultPrice,
      defaultUnit: row.defaultUnit,
      variantCount: variantCountMap.get(row.id) ?? 0,
      updatedAt: row.updatedAt.toISOString(),
      tags: productTagsMap.get(row.id) ?? [],
      primaryImage: primaryImageMap.get(row.id) ?? null,
    };
  });

  return {
    items,
    counts,
    missingCounts,
    matchingIds,
    totalMatching,
    totalPages,
    currentPage,
    categories: allCategories,
    tags: allTags,
  };
}

export async function getProductFormOptions() {
  const [allCategories, allTags, existingProductNames] = await Promise.all([
    db
      .select()
      .from(categories)
      .orderBy(asc(categories.sortOrder), asc(categories.name)),
    db
      .select()
      .from(tags)
      .orderBy(asc(tags.sortOrder), asc(tags.name)),
    db
      .select({
        id: products.id,
        name: products.name,
        categoryId: products.categoryId,
      })
      .from(products),
  ]);

  return {
    categories: allCategories,
    tags: allTags,
    existingProductNames,
  };
}

export async function getProductForEdit(productId: string) {
  const [product] = await db
    .select()
    .from(products)
    .where(eq(products.id, productId))
    .limit(1);

  if (!product) {
    return null;
  }

  const [variants, tagLinks, options] = await Promise.all([
    db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, product.id))
      .orderBy(asc(productVariants.sortOrder)),
    db
      .select({ tagId: productTags.tagId })
      .from(productTags)
      .where(eq(productTags.productId, product.id)),
    db
      .select()
      .from(productOptions)
      .where(eq(productOptions.productId, product.id))
      .orderBy(asc(productOptions.sortOrder)),
  ]);

  const variantIds = variants.map((v) => v.id);
  const historyRows =
    variantIds.length > 0
      ? await db
          .select()
          .from(priceHistory)
          .where(inArray(priceHistory.variantId, variantIds))
          .orderBy(desc(priceHistory.changedAt))
      : [];

  const historyByVariant = new Map<
    string,
    Array<{ id: string; oldPrice: string; newPrice: string; changedAt: string }>
  >();
  for (const h of historyRows) {
    const list = historyByVariant.get(h.variantId) ?? [];
    list.push({
      id: h.id,
      oldPrice: h.oldPrice,
      newPrice: h.newPrice,
      changedAt: h.changedAt.toISOString(),
    });
    historyByVariant.set(h.variantId, list);
  }

  return {
    product,
    tagIds: tagLinks.map((t) => t.tagId),
    variants: variants.map((v) => ({
      id: v.id,
      label: v.label,
      price: v.price,
      unit: v.unit,
      packSize: v.packSize,
      minOrderQty: v.minOrderQty,
      isDefault: v.isDefault,
      isAvailable: v.isAvailable,
      priceHistory: historyByVariant.get(v.id) ?? [],
    })),
    options: options.map((o) => ({
      id: o.id,
      label: o.label,
      extraPrice: o.extraPrice,
      pricingMode: o.pricingMode,
      isAvailable: o.isAvailable,
    })),
  };
}
