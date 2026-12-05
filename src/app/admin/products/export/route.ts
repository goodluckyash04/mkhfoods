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
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import {
  categories,
  productImages,
  products,
  productTags,
  productVariants,
  tags,
} from "@/db/schema";
import { isAdminEmail } from "@/lib/auth-utils";
import { parseProductSort } from "@/lib/admin-product-sort";
import { buildCsvRow, UTF8_BOM } from "@/lib/csv";

const CSV_HEADERS = [
  "product_slug",
  "name",
  "name_gu",
  "name_hi",
  "category",
  "group",
  "status",
  "availability",
  "badge",
  "tags",
  "description",
  "ingredients",
  "allergens",
  "nutritional_info",
  "is_perishable",
  "shelf_life_days",
  "variant_label",
  "price",
  "unit",
  "pack_size",
  "min_order_qty",
  "variant_default",
  "variant_available",
] as const;

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || !isAdminEmail(session.user.email)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") ?? "all";
  const q = searchParams.get("q") ?? "";
  const categoryId = searchParams.get("category") ?? "";
  const tagId = searchParams.get("tag") ?? "";
  const availability = searchParams.get("availability") ?? "all";
  const missingPhoto = searchParams.get("missingPhoto") === "1";
  const missingDescription = searchParams.get("missingDescription") === "1";
  const sort = parseProductSort(searchParams.get("sort"));

  const allCategories = await db
    .select({
      id: categories.id,
      name: categories.name,
      parentId: categories.parentId,
    })
    .from(categories);
  const categoryMap = new Map(allCategories.map((c) => [c.id, c]));

  const conditions: SQL[] = [];

  if (status === "published" || status === "draft" || status === "archived") {
    conditions.push(eq(products.status, status));
  }

  if (q.trim()) {
    const pattern = `%${q.trim()}%`;
    conditions.push(
      or(
        ilike(products.name, pattern),
        ilike(products.nameGu, pattern),
        ilike(products.nameHi, pattern),
        ilike(products.description, pattern),
      )!,
    );
  }

  if (categoryId) {
    const childIds = allCategories
      .filter((c) => c.parentId === categoryId)
      .map((c) => c.id);
    conditions.push(inArray(products.categoryId, [categoryId, ...childIds]));
  }

  if (tagId) {
    conditions.push(
      sql`EXISTS (
        SELECT 1 FROM ${productTags}
        WHERE ${productTags.productId} = ${products.id}
          AND ${productTags.tagId} = ${tagId}
      )`,
    );
  }

  if (
    availability === "available" ||
    availability === "sold_out" ||
    availability === "seasonal"
  ) {
    conditions.push(eq(products.availability, availability));
  }

  if (missingPhoto) {
    conditions.push(
      sql`NOT EXISTS (SELECT 1 FROM ${productImages} WHERE ${productImages.productId} = ${products.id})`,
    );
  }

  if (missingDescription) {
    conditions.push(sql`length(trim(${products.description})) = 0`);
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const orderClause = (() => {
    switch (sort) {
      case "name_asc":
        return [asc(sql`lower(${products.name})`)];
      case "name_desc":
        return [desc(sql`lower(${products.name})`)];
      case "status_asc":
        return [asc(sql`${products.status}::text`), asc(products.name)];
      case "status_desc":
        return [desc(sql`${products.status}::text`), asc(products.name)];
      case "availability_asc":
        return [asc(sql`${products.availability}::text`), asc(products.name)];
      case "availability_desc":
        return [desc(sql`${products.availability}::text`), asc(products.name)];
      case "updated_asc":
        return [asc(products.updatedAt)];
      case "updated_desc":
        return [desc(products.updatedAt)];
      default:
        return [asc(products.sortOrder), asc(products.name)];
    }
  })();

  const productRows = await db
    .select({
      id: products.id,
      slug: products.slug,
      name: products.name,
      nameGu: products.nameGu,
      nameHi: products.nameHi,
      categoryId: products.categoryId,
      status: products.status,
      availability: products.availability,
      badge: products.badge,
      description: products.description,
      ingredients: products.ingredients,
      allergens: products.allergens,
      nutritionalInfo: products.nutritionalInfo,
      isPerishable: products.isPerishable,
      shelfLifeDays: products.shelfLifeDays,
    })
    .from(products)
    .where(whereClause)
    .orderBy(...orderClause);

  const productIds = productRows.map((p) => p.id);

  const [variantRows, tagJoinRows] =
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
              tagName: tags.name,
            })
            .from(productTags)
            .innerJoin(tags, eq(productTags.tagId, tags.id))
            .where(inArray(productTags.productId, productIds))
            .orderBy(asc(tags.sortOrder), asc(tags.name)),
        ])
      : [[], []];

  const variantsByProduct = new Map<string, typeof variantRows>();
  for (const v of variantRows) {
    const list = variantsByProduct.get(v.productId) ?? [];
    list.push(v);
    variantsByProduct.set(v.productId, list);
  }

  const tagsByProduct = new Map<string, string[]>();
  for (const t of tagJoinRows) {
    const list = tagsByProduct.get(t.productId) ?? [];
    list.push(t.tagName);
    tagsByProduct.set(t.productId, list);
  }

  const lines: string[] = [buildCsvRow(CSV_HEADERS)];

  for (const p of productRows) {
    const cat = categoryMap.get(p.categoryId);
    const parent =
      cat?.parentId ? categoryMap.get(cat.parentId) ?? null : null;
    const categoryName = parent ? parent.name : (cat?.name ?? "");
    const groupName = parent ? (cat?.name ?? "") : "";
    const tagList = (tagsByProduct.get(p.id) ?? []).join("; ");
    const pVariants = variantsByProduct.get(p.id) ?? [];

    for (const v of pVariants) {
      lines.push(
        buildCsvRow([
          p.slug,
          p.name,
          p.nameGu ?? "",
          p.nameHi ?? "",
          categoryName,
          groupName,
          p.status,
          p.availability,
          p.badge,
          tagList,
          p.description,
          p.ingredients,
          p.allergens ?? "",
          p.nutritionalInfo ?? "",
          p.isPerishable,
          p.shelfLifeDays ?? "",
          v.label,
          v.price,
          v.unit,
          v.packSize ?? "",
          v.minOrderQty,
          v.isDefault,
          v.isAvailable,
        ]),
      );
    }
  }

  const dateStr = new Date().toISOString().slice(0, 10);
  const csvBody = `${UTF8_BOM}${lines.join("\r\n")}`;

  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mkh-products-${dateStr}.csv"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
