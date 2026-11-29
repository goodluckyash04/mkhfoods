"use server";

import { and, eq, inArray, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import {
  categories,
  priceHistory,
  productOptions,
  products,
  productTags,
  productVariants,
} from "@/db/schema";
import { getAdminSession } from "@/lib/admin-auth";
import { revalidateCatalog } from "@/lib/catalog/revalidate";
import { slugify, uniqueSlug } from "@/lib/slug";
import {
  normalizeDecimalString,
  parseDecimalToMinorUnits,
  validateVariants,
  variantUnitSchema,
} from "@/lib/variants";

export type SaveProductResult =
  | { ok: true; message: string; productId: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

const variantInputSchema = z.object({
  id: z.string().trim().optional(),
  label: z.string().trim().min(1, "Label is required.").max(60),
  price: z.string().trim().min(1, "Price is required."),
  unit: variantUnitSchema,
  packSize: z.string().trim().nullable().optional(),
  minOrderQty: z.string().trim().optional(),
  isDefault: z.boolean(),
  isAvailable: z.boolean().default(true),
});

const optionInputSchema = z.object({
  id: z.string().trim().optional(),
  label: z.string().trim().min(1, "Option label is required.").max(60),
  extraPrice: z.string().trim().min(1, "Extra price is required."),
  pricingMode: z.enum(["per_unit", "flat"]).default("per_unit"),
  isAvailable: z.boolean().default(true),
});

const saveProductSchema = z
  .object({
    id: z.string().trim().optional(),
    name: z
      .string()
      .trim()
      .min(1, "Product name is required.")
      .max(120, "Product name must be 120 characters or fewer."),
    slug: z.string().trim().max(140).optional(),
    slugCustomized: z.boolean().default(false),
    description: z
      .string()
      .trim()
      .max(1000, "Description must be 1000 characters or fewer.")
      .default(""),
    categoryId: z.string().trim().min(1, "Category is required."),
    badge: z.enum(["none", "bestseller", "must_try", "new"]).default("none"),
    status: z.enum(["draft", "published", "archived"]).default("draft"),
    availability: z
      .enum(["available", "sold_out", "seasonal"])
      .default("available"),
    ingredients: z
      .string()
      .trim()
      .max(1000, "Ingredients must be 1000 characters or fewer.")
      .default(""),
    allergens: z.string().trim().max(500).nullable().optional(),
    nutritionalInfo: z
      .string()
      .trim()
      .max(2000, "Nutritional info must be 2000 characters or fewer.")
      .nullable()
      .optional(),
    isPerishable: z.boolean().default(false),
    shelfLifeDays: z.number().int().positive().nullable().optional(),
    nameGu: z.string().trim().max(120).nullable().optional(),
    nameHi: z.string().trim().max(120).nullable().optional(),
    isFeatured: z.boolean().default(false),
    tagIds: z.array(z.string().trim().min(1)).default([]),
    variants: z.array(variantInputSchema).min(1, "At least one variant is required."),
    options: z.array(optionInputSchema).default([]),
  })
  .superRefine((data, ctx) => {
    const seenOptions = new Set<string>();
    data.options.forEach((opt, idx) => {
      const key = opt.label.trim().toLowerCase();
      if (key) {
        if (seenOptions.has(key)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["options", idx, "label"],
            message: "Duplicate option label.",
          });
        }
        seenOptions.add(key);
      }
      const minor = parseDecimalToMinorUnits(opt.extraPrice);
      if (minor === null || minor < 0 || minor > 9999999) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["options", idx, "extraPrice"],
          message: "Extra price must be between 0 and 99,999.99.",
        });
      }
    });
    if (
      data.isPerishable &&
      (data.shelfLifeDays === null ||
        data.shelfLifeDays === undefined ||
        data.shelfLifeDays <= 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["shelfLifeDays"],
        message: "Shelf life (days) is required when perishable is enabled.",
      });
    }
  });

export type SaveProductInput = z.input<typeof saveProductSchema>;

export async function saveProductAction(
  input: SaveProductInput,
): Promise<SaveProductResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = saveProductSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      if (key && !fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Please check the form fields.",
      fieldErrors,
    };
  }

  const data = parsed.data;
  const variantValidation = validateVariants(data.variants);
  if (!variantValidation.valid) {
    const fieldErrors: Record<string, string> = {
      variants: variantValidation.error,
    };
    for (const [idx, msg] of Object.entries(variantValidation.rowErrors)) {
      fieldErrors[`variants.${idx}`] = msg;
    }
    return {
      ok: false,
      error: variantValidation.error,
      fieldErrors,
    };
  }

  const [categoryRow] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, data.categoryId))
    .limit(1);

  if (!categoryRow) {
    return {
      ok: false,
      error: "Selected category does not exist.",
      fieldErrors: { categoryId: "Selected category does not exist." },
    };
  }

  const existingSlugsQuery = data.id
    ? db
        .select({ slug: products.slug })
        .from(products)
        .where(ne(products.id, data.id))
    : db.select({ slug: products.slug }).from(products);
  const existingSlugs = (await existingSlugsQuery).map((r) => r.slug);

  let finalSlug: string;
  if (data.slugCustomized && data.slug && data.slug.trim().length > 0) {
    const candidate = slugify(data.slug);
    if (existingSlugs.some((s) => s.toLowerCase() === candidate.toLowerCase())) {
      return {
        ok: false,
        error: `Slug "${candidate}" is already in use.`,
        fieldErrors: { slug: `Slug "${candidate}" is already in use.` },
      };
    }
    finalSlug = candidate;
  } else {
    finalSlug = uniqueSlug(slugify(data.name), existingSlugs);
  }

  const nextFeatured = data.status === "published" ? data.isFeatured : false;
  let nextFeaturedOrder: number | null = null;
  if (nextFeatured) {
    if (data.id) {
      const [cur] = await db
        .select({
          isFeatured: products.isFeatured,
          featuredOrder: products.featuredOrder,
        })
        .from(products)
        .where(eq(products.id, data.id))
        .limit(1);
      if (cur?.isFeatured && cur.featuredOrder !== null) {
        nextFeaturedOrder = cur.featuredOrder;
      }
    }
    if (nextFeaturedOrder === null) {
      const existingFeatured = await db
        .select({ featuredOrder: products.featuredOrder })
        .from(products)
        .where(eq(products.isFeatured, true));
      nextFeaturedOrder =
        existingFeatured.reduce(
          (max, r) => Math.max(max, r.featuredOrder ?? -1),
          -1,
        ) + 1;
    }
  }

  const productPayload = {
    name: data.name,
    slug: finalSlug,
    description: data.description,
    categoryId: data.categoryId,
    badge: data.badge,
    status: data.status,
    availability: data.availability,
    ingredients: data.ingredients,
    allergens: data.allergens || null,
    nutritionalInfo: data.nutritionalInfo || null,
    isPerishable: data.isPerishable,
    shelfLifeDays: data.isPerishable ? data.shelfLifeDays ?? null : null,
    nameGu: data.nameGu || null,
    nameHi: data.nameHi || null,
    isFeatured: nextFeatured,
    featuredOrder: nextFeaturedOrder,
    updatedAt: new Date(),
  };

  let productId = data.id;

  if (!productId) {
    const [inserted] = await db
      .insert(products)
      .values(productPayload)
      .returning({ id: products.id });
    productId = inserted.id;
  } else {
    const [existingProduct] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);

    if (!existingProduct) {
      return { ok: false, error: "Product not found." };
    }

    await db
      .update(products)
      .set(productPayload)
      .where(eq(products.id, productId));
  }

  // Sync tags
  await db.delete(productTags).where(eq(productTags.productId, productId));
  const uniqueTagIds = Array.from(new Set(data.tagIds));
  if (uniqueTagIds.length > 0) {
    await db
      .insert(productTags)
      .values(uniqueTagIds.map((tagId) => ({ productId, tagId })));
  }

  // Sync variants & record price_history on actual price changes
  const existingVariants = await db
    .select()
    .from(productVariants)
    .where(eq(productVariants.productId, productId));

  const existingVariantMap = new Map(existingVariants.map((v) => [v.id, v]));
  const keptVariantIds = new Set(
    data.variants
      .map((v) => v.id)
      .filter((id): id is string => Boolean(id && existingVariantMap.has(id))),
  );

  // 1. Delete removed variants
  const toDeleteIds = existingVariants
    .filter((v) => !keptVariantIds.has(v.id))
    .map((v) => v.id);
  if (toDeleteIds.length > 0) {
    await db
      .delete(productVariants)
      .where(
        and(
          eq(productVariants.productId, productId),
          inArray(productVariants.id, toDeleteIds),
        ),
      );
  }

  // 2. Clear isDefault on remaining existing variants to avoid transient unique conflict
  if (keptVariantIds.size > 0) {
    await db
      .update(productVariants)
      .set({ isDefault: false })
      .where(eq(productVariants.productId, productId));
  }

  // 3. Upsert variants in order and track price_history
  for (let index = 0; index < data.variants.length; index += 1) {
    const v = data.variants[index];
    const normalizedPrice = normalizeDecimalString(v.price) ?? v.price.trim();
    const normalizedMinOrder = v.minOrderQty?.trim()
      ? normalizeDecimalString(v.minOrderQty) ?? "1.00"
      : "1.00";
    const normalizedPackSize =
      v.packSize && v.packSize.trim() !== ""
        ? normalizeDecimalString(v.packSize)
        : null;

    if (v.id && existingVariantMap.has(v.id)) {
      const prev = existingVariantMap.get(v.id)!;
      const oldPaise = parseDecimalToMinorUnits(prev.price);
      const newPaise = parseDecimalToMinorUnits(normalizedPrice);

      await db
        .update(productVariants)
        .set({
          label: v.label.trim(),
          price: normalizedPrice,
          unit: v.unit,
          packSize: normalizedPackSize,
          minOrderQty: normalizedMinOrder,
          isDefault: v.isDefault,
          isAvailable: v.isAvailable,
          sortOrder: index,
        })
        .where(eq(productVariants.id, v.id));

      if (oldPaise !== null && newPaise !== null && oldPaise !== newPaise) {
        await db.insert(priceHistory).values({
          variantId: v.id,
          oldPrice: prev.price,
          newPrice: normalizedPrice,
        });
      }
    } else {
      await db.insert(productVariants).values({
        productId,
        label: v.label.trim(),
        price: normalizedPrice,
        unit: v.unit,
        packSize: normalizedPackSize,
        minOrderQty: normalizedMinOrder,
        isDefault: v.isDefault,
        isAvailable: v.isAvailable,
        sortOrder: index,
      });
    }
  }

  // 4. Sync product_options
  const existingOptions = await db
    .select({ id: productOptions.id })
    .from(productOptions)
    .where(eq(productOptions.productId, productId));
  const existingOptionIds = new Set(existingOptions.map((o) => o.id));
  const keptOptionIds = new Set(
    data.options
      .map((o) => o.id)
      .filter((id): id is string => Boolean(id && existingOptionIds.has(id))),
  );
  const removedOptionIds = existingOptions
    .map((o) => o.id)
    .filter((id) => !keptOptionIds.has(id));
  if (removedOptionIds.length > 0) {
    await db
      .delete(productOptions)
      .where(
        and(
          eq(productOptions.productId, productId),
          inArray(productOptions.id, removedOptionIds),
        ),
      );
  }
  for (let index = 0; index < data.options.length; index += 1) {
    const opt = data.options[index];
    const normalizedExtra =
      normalizeDecimalString(opt.extraPrice) ?? "0.00";
    if (opt.id && existingOptionIds.has(opt.id)) {
      await db
        .update(productOptions)
        .set({
          label: opt.label.trim(),
          extraPrice: normalizedExtra,
          pricingMode: opt.pricingMode,
          isAvailable: opt.isAvailable,
          sortOrder: index,
        })
        .where(eq(productOptions.id, opt.id));
    } else {
      await db.insert(productOptions).values({
        productId,
        label: opt.label.trim(),
        extraPrice: normalizedExtra,
        pricingMode: opt.pricingMode,
        isAvailable: opt.isAvailable,
        sortOrder: index,
      });
    }
  }

  revalidatePath("/admin/products");
  revalidatePath(`/admin/products/${productId}/edit`);
  revalidateCatalog();

  return {
    ok: true,
    message:
      data.id
        ? `"${data.name}" updated.`
        : data.status === "published"
          ? `"${data.name}" published.`
          : `"${data.name}" saved as draft.`,
    productId,
  };
}
