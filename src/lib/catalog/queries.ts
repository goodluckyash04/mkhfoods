import { asc, eq, inArray } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import {
  businessSettings,
  categories,
  discountProducts,
  discounts,
  productImages,
  productOptions,
  products,
  productTags,
  productVariants,
  tags,
} from "@/db/schema";
import {
  DEFAULT_BUSINESS_SETTINGS,
  type PublicBusinessSettings,
} from "@/lib/business-hours";
import { CATALOG_CACHE_TAG } from "@/lib/catalog/revalidate";
import type { PricingDiscount } from "@/lib/pricing";

export type PublicImageMeta = {
  id: string;
  version: string;
  width: number;
  height: number;
  blurDataUrl: string;
  altText: string | null;
};

export type PublicTag = {
  slug: string;
  name: string;
  icon: string | null;
};

export type PublicVariant = {
  label: string;
  price: string;
  unit: string;
  packSize: string | null;
  minOrderQty: string;
  isDefault: boolean;
  isAvailable: boolean;
};

export type PublicProductOption = {
  id: string;
  label: string;
  extraPrice: string;
  pricingMode: "per_unit" | "flat";
  isAvailable: boolean;
};

export type PublicCatalogProduct = {
  slug: string;
  name: string;
  nameGu: string | null;
  nameHi: string | null;
  description: string;
  badge: "none" | "bestseller" | "must_try" | "new";
  availability: "available" | "sold_out" | "seasonal";
  categorySlug: string;
  categoryName: string;
  groupSlug: string | null;
  groupName: string | null;
  tags: PublicTag[];
  variants: PublicVariant[];
  options: PublicProductOption[];
  discounts: PricingDiscount[];
  primaryImage: PublicImageMeta | null;
  recommendedOrder: number;
  isFeatured?: boolean;
  featuredOrder?: number | null;
  createdAtMs?: number;
};

export type PublicCategorySection = {
  slug: string;
  name: string;
  groups: Array<{ slug: string; name: string }>;
};

export type PublicCatalogData = {
  categories: PublicCategorySection[];
  products: PublicCatalogProduct[];
  tags: PublicTag[];
};

export type PublicProductDetail = {
  slug: string;
  name: string;
  nameGu: string | null;
  nameHi: string | null;
  description: string;
  badge: "none" | "bestseller" | "must_try" | "new";
  availability: "available" | "sold_out" | "seasonal";
  categorySlug: string;
  categoryName: string;
  groupSlug: string | null;
  groupName: string | null;
  ingredients: string;
  allergens: string | null;
  nutritionalInfo: string | null;
  isPerishable: boolean;
  shelfLifeDays: number | null;
  tags: PublicTag[];
  variants: PublicVariant[];
  options: PublicProductOption[];
  discounts: PricingDiscount[];
  images: Array<PublicImageMeta & { isPrimary: boolean }>;
  relatedProducts: PublicCatalogProduct[];
};

export async function getPublicBusinessSettings(): Promise<PublicBusinessSettings> {
  "use cache";
  cacheTag(CATALOG_CACHE_TAG);

  const [row] = await db
    .select()
    .from(businessSettings)
    .where(eq(businessSettings.id, "default"))
    .limit(1);

  if (!row) {
    return DEFAULT_BUSINESS_SETTINGS;
  }

  return {
    name: row.name,
    nameShort: row.nameShort,
    tagline: row.tagline,
    addressLine1: row.addressLine1,
    addressLine2: row.addressLine2,
    area: row.area,
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    phonePrimary: row.phonePrimary,
    phoneSecondary: row.phoneSecondary,
    whatsappNumber: row.whatsappNumber,
    email: row.email,
    mapsUrl: row.mapsUrl,
    instagramUrl: row.instagramUrl,
    facebookUrl: row.facebookUrl,
    openingHours: row.openingHours,
    timezone: row.timezone,
    deliveryAreas: row.deliveryAreas,
    minOrderAmount: row.minOrderAmount,
    acceptingEnquiries: row.acceptingEnquiries,
    whatsappGreeting: row.whatsappGreeting,
    catalogTitle: row.catalogTitle,
    metaDescription: row.metaDescription,
    announcementEnabled: row.announcementEnabled,
    announcementText: row.announcementText,
    announcementTone: row.announcementTone,
    announcementStartsAt: row.announcementStartsAt
      ? row.announcementStartsAt.toISOString()
      : null,
    announcementEndsAt: row.announcementEndsAt
      ? row.announcementEndsAt.toISOString()
      : null,
  };
}

export async function getPublicCatalog(): Promise<PublicCatalogData> {
  "use cache";
  cacheTag(CATALOG_CACHE_TAG);
  cacheLife({ revalidate: 300 });

  const [
    allCategories,
    publishedProducts,
    activeTags,
    enabledDiscounts,
    discountProductRows,
  ] = await Promise.all([
    db
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
        parentId: categories.parentId,
        sortOrder: categories.sortOrder,
        isArchived: categories.isArchived,
      })
      .from(categories)
      .where(eq(categories.isArchived, false))
      .orderBy(asc(categories.sortOrder), asc(categories.name)),
    db
      .select({
        id: products.id,
        slug: products.slug,
        name: products.name,
        nameGu: products.nameGu,
        nameHi: products.nameHi,
        description: products.description,
        categoryId: products.categoryId,
        badge: products.badge,
        availability: products.availability,
        isFeatured: products.isFeatured,
        featuredOrder: products.featuredOrder,
        sortOrder: products.sortOrder,
        createdAt: products.createdAt,
      })
      .from(products)
      .where(eq(products.status, "published"))
      .orderBy(asc(products.sortOrder), asc(products.name)),
    db
      .select({
        id: tags.id,
        slug: tags.slug,
        name: tags.name,
        icon: tags.icon,
      })
      .from(tags)
      .where(eq(tags.isArchived, false))
      .orderBy(asc(tags.sortOrder), asc(tags.name)),
    db
      .select()
      .from(discounts)
      .where(eq(discounts.isEnabled, true)),
    db.select().from(discountProducts),
  ]);

  const categoryById = new Map(allCategories.map((c) => [c.id, c]));
  const topCategories = allCategories.filter((c) => c.parentId === null);
  const groupsByParent = new Map<string, typeof allCategories>();
  for (const cat of allCategories) {
    if (cat.parentId && categoryById.has(cat.parentId)) {
      const list = groupsByParent.get(cat.parentId) ?? [];
      list.push(cat);
      groupsByParent.set(cat.parentId, list);
    }
  }

  // Only keep products whose category (and parent if group) are non-archived
  const visibleProducts = publishedProducts.filter((p) => {
    const cat = categoryById.get(p.categoryId);
    if (!cat) return false;
    if (cat.parentId && !categoryById.has(cat.parentId)) return false;
    return true;
  });

  const productIds = visibleProducts.map((p) => p.id);

  const [variantRows, tagJoinRows, imageRows, optionRows] =
    productIds.length > 0
      ? await Promise.all([
          db
            .select({
              productId: productVariants.productId,
              label: productVariants.label,
              price: productVariants.price,
              unit: productVariants.unit,
              packSize: productVariants.packSize,
              minOrderQty: productVariants.minOrderQty,
              isDefault: productVariants.isDefault,
              isAvailable: productVariants.isAvailable,
            })
            .from(productVariants)
            .where(inArray(productVariants.productId, productIds))
            .orderBy(asc(productVariants.sortOrder)),
          db
            .select({
              productId: productTags.productId,
              slug: tags.slug,
              name: tags.name,
              icon: tags.icon,
            })
            .from(productTags)
            .innerJoin(tags, eq(productTags.tagId, tags.id))
            .where(inArray(productTags.productId, productIds))
            .orderBy(asc(tags.sortOrder), asc(tags.name)),
          db
            .select({
              id: productImages.id,
              productId: productImages.productId,
              isPrimary: productImages.isPrimary,
              version: productImages.version,
              width: productImages.width,
              height: productImages.height,
              blurDataUrl: productImages.blurDataUrl,
              altText: productImages.altText,
            })
            .from(productImages)
            .where(inArray(productImages.productId, productIds))
            .orderBy(asc(productImages.sortOrder), asc(productImages.createdAt)),
          db
            .select({
              id: productOptions.id,
              productId: productOptions.productId,
              label: productOptions.label,
              extraPrice: productOptions.extraPrice,
              pricingMode: productOptions.pricingMode,
              isAvailable: productOptions.isAvailable,
            })
            .from(productOptions)
            .where(inArray(productOptions.productId, productIds))
            .orderBy(asc(productOptions.sortOrder)),
        ])
      : [[], [], [], []];

  const activeTagSlugs = new Set(activeTags.map((t) => t.slug));

  const optionsByProduct = new Map<string, PublicProductOption[]>();
  for (const o of optionRows) {
    const list = optionsByProduct.get(o.productId) ?? [];
    list.push({
      id: o.id,
      label: o.label,
      extraPrice: o.extraPrice,
      pricingMode: o.pricingMode,
      isAvailable: o.isAvailable,
    });
    optionsByProduct.set(o.productId, list);
  }

  const variantsByProduct = new Map<string, PublicVariant[]>();
  for (const v of variantRows) {
    const list = variantsByProduct.get(v.productId) ?? [];
    list.push({
      label: v.label,
      price: v.price,
      unit: v.unit,
      packSize: v.packSize,
      minOrderQty: v.minOrderQty,
      isDefault: v.isDefault,
      isAvailable: v.isAvailable,
    });
    variantsByProduct.set(v.productId, list);
  }

  const tagsByProduct = new Map<string, PublicTag[]>();
  for (const t of tagJoinRows) {
    if (!activeTagSlugs.has(t.slug)) continue;
    const list = tagsByProduct.get(t.productId) ?? [];
    list.push({ slug: t.slug, name: t.name, icon: t.icon });
    tagsByProduct.set(t.productId, list);
  }

  const primaryImageByProduct = new Map<string, PublicImageMeta>();
  for (const img of imageRows) {
    const existing = primaryImageByProduct.get(img.productId);
    if (!existing || img.isPrimary) {
      primaryImageByProduct.set(img.productId, {
        id: img.id,
        version: img.version,
        width: img.width,
        height: img.height,
        blurDataUrl: img.blurDataUrl,
        altText: img.altText,
      });
    }
  }

  // Sort products by category sortOrder -> group sortOrder -> product sortOrder
  const catOrderMap = new Map<string, number>();
  let orderCounter = 0;
  for (const cat of topCategories) {
    catOrderMap.set(cat.id, orderCounter++);
    const groups = groupsByParent.get(cat.id) ?? [];
    for (const grp of groups) {
      catOrderMap.set(grp.id, orderCounter++);
    }
  }

  const sortedVisible = [...visibleProducts].sort((a, b) => {
    const catOrdA = catOrderMap.get(a.categoryId) ?? 9999;
    const catOrdB = catOrderMap.get(b.categoryId) ?? 9999;
    if (catOrdA !== catOrdB) return catOrdA - catOrdB;
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name);
  });

  const nowMs = Date.now();
  const thirtyDaysFromNowMs = nowMs + 30 * 24 * 60 * 60 * 1000;
  const prodSlugById = new Map(visibleProducts.map((p) => [p.id, p.slug]));
  const slugsByDiscount = new Map<string, string[]>();
  for (const dp of discountProductRows) {
    const pSlug = prodSlugById.get(dp.productId);
    if (!pSlug) continue;
    const list = slugsByDiscount.get(dp.discountId) ?? [];
    list.push(pSlug);
    slugsByDiscount.set(dp.discountId, list);
  }

  const publicDiscounts: PricingDiscount[] = enabledDiscounts
    .filter((d) => {
      if (d.startsAt.getTime() > thirtyDaysFromNowMs) return false;
      if (d.endsAt && d.endsAt.getTime() < nowMs) return false;
      return true;
    })
    .map((d) => {
      const targetCat = d.categoryId ? categoryById.get(d.categoryId) : null;
      return {
        id: d.id,
        name: d.name,
        type: d.type,
        value: d.value,
        scopeType: d.scopeType,
        categorySlug: targetCat?.slug ?? null,
        categoryIsGroup: Boolean(targetCat?.parentId),
        productSlugs:
          d.scopeType === "products" ? (slugsByDiscount.get(d.id) ?? []) : [],
        variantScope: d.variantScope,
        variantLabel: d.variantLabel,
        startsAt: d.startsAt.toISOString(),
        endsAt: d.endsAt ? d.endsAt.toISOString() : null,
        isEnabled: d.isEnabled,
      };
    });

  const publicProducts: PublicCatalogProduct[] = sortedVisible.map((p, idx) => {
    const cat = categoryById.get(p.categoryId)!;
    const parent = cat.parentId ? categoryById.get(cat.parentId)! : null;
    const categorySlug = parent ? parent.slug : cat.slug;
    const groupSlug = parent ? cat.slug : null;
    const applicableDiscounts = publicDiscounts.filter((d) => {
      if (d.scopeType === "all") return true;
      if (d.scopeType === "products") {
        return Boolean(d.productSlugs?.includes(p.slug));
      }
      if (d.scopeType === "category") {
        return (
          d.categorySlug === categorySlug ||
          Boolean(groupSlug && d.categorySlug === groupSlug)
        );
      }
      return false;
    });

    return {
      slug: p.slug,
      name: p.name,
      nameGu: p.nameGu,
      nameHi: p.nameHi,
      description: p.description,
      badge: p.badge,
      availability: p.availability,
      categorySlug,
      categoryName: parent ? parent.name : cat.name,
      groupSlug,
      groupName: parent ? cat.name : null,
      tags: tagsByProduct.get(p.id) ?? [],
      variants: variantsByProduct.get(p.id) ?? [],
      options: optionsByProduct.get(p.id) ?? [],
      discounts: applicableDiscounts,
      primaryImage: primaryImageByProduct.get(p.id) ?? null,
      recommendedOrder: idx,
      isFeatured: p.isFeatured,
      featuredOrder: p.featuredOrder,
      createdAtMs: p.createdAt.getTime(),
    };
  });

  // Only include categories that have at least one published product
  const activeCatSlugs = new Set(publicProducts.map((p) => p.categorySlug));
  const activeGroupSlugs = new Set(
    publicProducts.map((p) => p.groupSlug).filter(Boolean) as string[],
  );

  const sections: PublicCategorySection[] = topCategories
    .filter((c) => activeCatSlugs.has(c.slug))
    .map((c) => ({
      slug: c.slug,
      name: c.name,
      groups: (groupsByParent.get(c.id) ?? [])
        .filter((g) => activeGroupSlugs.has(g.slug))
        .map((g) => ({ slug: g.slug, name: g.name })),
    }));

  return {
    categories: sections,
    products: publicProducts,
    tags: activeTags.map((t) => ({ slug: t.slug, name: t.name, icon: t.icon })),
  };
}

export async function getProductBySlug(
  slug: string,
): Promise<PublicProductDetail | null> {
  "use cache";
  cacheTag(CATALOG_CACHE_TAG);
  cacheLife({ revalidate: 300 });

  const [product] = await db
    .select({
      id: products.id,
      slug: products.slug,
      name: products.name,
      nameGu: products.nameGu,
      nameHi: products.nameHi,
      description: products.description,
      categoryId: products.categoryId,
      badge: products.badge,
      status: products.status,
      availability: products.availability,
      ingredients: products.ingredients,
      allergens: products.allergens,
      nutritionalInfo: products.nutritionalInfo,
      isPerishable: products.isPerishable,
      shelfLifeDays: products.shelfLifeDays,
    })
    .from(products)
    .where(eq(products.slug, slug))
    .limit(1);

  if (!product || product.status !== "published") {
    return null;
  }

  const [cat] = await db
    .select({
      id: categories.id,
      slug: categories.slug,
      name: categories.name,
      parentId: categories.parentId,
      isArchived: categories.isArchived,
    })
    .from(categories)
    .where(eq(categories.id, product.categoryId))
    .limit(1);

  if (!cat || cat.isArchived) {
    return null;
  }

  let parent: { slug: string; name: string; isArchived: boolean } | null = null;
  if (cat.parentId) {
    const [pRow] = await db
      .select({
        slug: categories.slug,
        name: categories.name,
        isArchived: categories.isArchived,
      })
      .from(categories)
      .where(eq(categories.id, cat.parentId))
      .limit(1);
    if (!pRow || pRow.isArchived) {
      return null;
    }
    parent = pRow;
  }

  const [variantRows, tagRows, imageRows, optionRows, catalog] =
    await Promise.all([
      db
        .select({
          label: productVariants.label,
          price: productVariants.price,
          unit: productVariants.unit,
          packSize: productVariants.packSize,
          minOrderQty: productVariants.minOrderQty,
          isDefault: productVariants.isDefault,
          isAvailable: productVariants.isAvailable,
        })
        .from(productVariants)
        .where(eq(productVariants.productId, product.id))
        .orderBy(asc(productVariants.sortOrder)),
      db
        .select({
          slug: tags.slug,
          name: tags.name,
          icon: tags.icon,
          isArchived: tags.isArchived,
        })
        .from(productTags)
        .innerJoin(tags, eq(productTags.tagId, tags.id))
        .where(eq(productTags.productId, product.id))
        .orderBy(asc(tags.sortOrder), asc(tags.name)),
      db
        .select({
          id: productImages.id,
          version: productImages.version,
          width: productImages.width,
          height: productImages.height,
          blurDataUrl: productImages.blurDataUrl,
          altText: productImages.altText,
          isPrimary: productImages.isPrimary,
        })
        .from(productImages)
        .where(eq(productImages.productId, product.id))
        .orderBy(asc(productImages.sortOrder), asc(productImages.createdAt)),
      db
        .select({
          id: productOptions.id,
          label: productOptions.label,
          extraPrice: productOptions.extraPrice,
          pricingMode: productOptions.pricingMode,
          isAvailable: productOptions.isAvailable,
        })
        .from(productOptions)
        .where(eq(productOptions.productId, product.id))
        .orderBy(asc(productOptions.sortOrder)),
      getPublicCatalog(),
    ]);

  const categorySlug = parent ? parent.slug : cat.slug;
  const groupSlug = parent ? cat.slug : null;

  const sameGroup = catalog.products.filter(
    (p) => p.slug !== product.slug && groupSlug && p.groupSlug === groupSlug,
  );
  const sameCategory = catalog.products.filter(
    (p) =>
      p.slug !== product.slug &&
      p.categorySlug === categorySlug &&
      (!groupSlug || p.groupSlug !== groupSlug),
  );
  const relatedProducts = [...sameGroup, ...sameCategory].slice(0, 4);

  return {
    slug: product.slug,
    name: product.name,
    nameGu: product.nameGu,
    nameHi: product.nameHi,
    description: product.description,
    badge: product.badge,
    availability: product.availability,
    categorySlug,
    categoryName: parent ? parent.name : cat.name,
    groupSlug,
    groupName: parent ? cat.name : null,
    ingredients: product.ingredients,
    allergens: product.allergens,
    nutritionalInfo: product.nutritionalInfo,
    isPerishable: product.isPerishable,
    shelfLifeDays: product.shelfLifeDays,
    tags: tagRows
      .filter((t) => !t.isArchived)
      .map((t) => ({ slug: t.slug, name: t.name, icon: t.icon })),
    variants: variantRows,
    options: optionRows,
    discounts:
      catalog.products.find((p) => p.slug === product.slug)?.discounts ?? [],
    images: imageRows,
    relatedProducts,
  };
}
