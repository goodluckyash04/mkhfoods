"use server";

import { and, eq, inArray, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { withTransaction } from "@/db";
import { categories, products, productTags, tags } from "@/db/schema";
import { getAdminSession } from "@/lib/admin-auth";
import { revalidateCatalog } from "@/lib/catalog/revalidate";

export type BulkActionResult =
  | { ok: true; message: string; updatedCount: number }
  | { ok: false; error: string };

const bulkIdsSchema = z
  .array(z.string().trim().min(1))
  .min(1, "Select at least one product.")
  .max(500, "Maximum 500 products per bulk action.");

const bulkActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("publish"), ids: bulkIdsSchema }),
  z.object({ type: z.literal("unpublish"), ids: bulkIdsSchema }),
  z.object({ type: z.literal("archive"), ids: bulkIdsSchema }),
  z.object({ type: z.literal("restore"), ids: bulkIdsSchema }),
  z.object({ type: z.literal("feature"), ids: bulkIdsSchema }),
  z.object({ type: z.literal("unfeature"), ids: bulkIdsSchema }),
  z.object({
    type: z.literal("availability"),
    ids: bulkIdsSchema,
    availability: z.enum(["available", "sold_out", "seasonal"]),
  }),
  z.object({
    type: z.literal("move_category"),
    ids: bulkIdsSchema,
    categoryId: z.string().trim().min(1, "Target category is required."),
  }),
  z.object({
    type: z.literal("add_tag"),
    ids: bulkIdsSchema,
    tagId: z.string().trim().min(1, "Tag is required."),
  }),
  z.object({
    type: z.literal("remove_tag"),
    ids: bulkIdsSchema,
    tagId: z.string().trim().min(1, "Tag is required."),
  }),
]);

export type BulkProductActionInput = z.infer<typeof bulkActionSchema>;

export async function bulkProductAction(
  input: BulkProductActionInput,
): Promise<BulkActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = bulkActionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid bulk action request.",
    };
  }

  const data = parsed.data;
  const uniqueIds = Array.from(new Set(data.ids));
  const now = new Date();

  try {
    const result = await withTransaction(async (tx) => {
      switch (data.type) {
        case "publish": {
          // Archived products can never be published
          const updated = await tx
            .update(products)
            .set({ status: "published", updatedAt: now })
            .where(
              and(
                inArray(products.id, uniqueIds),
                ne(products.status, "archived"),
                ne(products.status, "published"),
              ),
            )
            .returning({ id: products.id });

          const archivedSelected = await tx
            .select({ id: products.id })
            .from(products)
            .where(
              and(
                inArray(products.id, uniqueIds),
                eq(products.status, "archived"),
              ),
            );

          if (updated.length === 0 && archivedSelected.length > 0) {
            return {
              ok: false as const,
              error: "Archived products cannot be published. Restore them first.",
            };
          }

          const skippedNote =
            archivedSelected.length > 0
              ? ` (${archivedSelected.length} archived skipped)`
              : "";
          return {
            ok: true as const,
            updatedCount: updated.length,
            message: `Published ${updated.length} product(s)${skippedNote}.`,
          };
        }

        case "unpublish": {
          const updated = await tx
            .update(products)
            .set({
              status: "draft",
              isFeatured: false,
              featuredOrder: null,
              updatedAt: now,
            })
            .where(
              and(
                inArray(products.id, uniqueIds),
                eq(products.status, "published"),
              ),
            )
            .returning({ id: products.id });

          return {
            ok: true as const,
            updatedCount: updated.length,
            message: `Moved ${updated.length} product(s) to draft.`,
          };
        }

        case "archive": {
          const updated = await tx
            .update(products)
            .set({
              status: "archived",
              isFeatured: false,
              featuredOrder: null,
              updatedAt: now,
            })
            .where(
              and(
                inArray(products.id, uniqueIds),
                ne(products.status, "archived"),
              ),
            )
            .returning({ id: products.id });

          return {
            ok: true as const,
            updatedCount: updated.length,
            message: `Archived ${updated.length} product(s).`,
          };
        }

        case "restore": {
          const updated = await tx
            .update(products)
            .set({ status: "draft", updatedAt: now })
            .where(
              and(
                inArray(products.id, uniqueIds),
                eq(products.status, "archived"),
              ),
            )
            .returning({ id: products.id });

          return {
            ok: true as const,
            updatedCount: updated.length,
            message: `Restored ${updated.length} product(s) to draft.`,
          };
        }

        case "availability": {
          const updated = await tx
            .update(products)
            .set({ availability: data.availability, updatedAt: now })
            .where(
              and(
                inArray(products.id, uniqueIds),
                ne(products.availability, data.availability),
              ),
            )
            .returning({ id: products.id });

          return {
            ok: true as const,
            updatedCount: updated.length,
            message: `Updated availability on ${updated.length} product(s).`,
          };
        }

        case "move_category": {
          const [cat] = await tx
            .select({ id: categories.id, name: categories.name })
            .from(categories)
            .where(eq(categories.id, data.categoryId))
            .limit(1);

          if (!cat) {
            return { ok: false as const, error: "Target category not found." };
          }

          const updated = await tx
            .update(products)
            .set({ categoryId: cat.id, updatedAt: now })
            .where(
              and(
                inArray(products.id, uniqueIds),
                ne(products.categoryId, cat.id),
              ),
            )
            .returning({ id: products.id });

          return {
            ok: true as const,
            updatedCount: updated.length,
            message: `Moved ${updated.length} product(s) to "${cat.name}".`,
          };
        }

        case "add_tag": {
          const [tag] = await tx
            .select({ id: tags.id, name: tags.name })
            .from(tags)
            .where(eq(tags.id, data.tagId))
            .limit(1);

          if (!tag) {
            return { ok: false as const, error: "Selected tag not found." };
          }

          const inserted = await tx
            .insert(productTags)
            .values(uniqueIds.map((productId) => ({ productId, tagId: tag.id })))
            .onConflictDoNothing()
            .returning({ productId: productTags.productId });

          return {
            ok: true as const,
            updatedCount: inserted.length,
            message: `Added "${tag.name}" to ${inserted.length} product(s).`,
          };
        }

        case "remove_tag": {
          const [tag] = await tx
            .select({ id: tags.id, name: tags.name })
            .from(tags)
            .where(eq(tags.id, data.tagId))
            .limit(1);

          if (!tag) {
            return { ok: false as const, error: "Selected tag not found." };
          }

          const deleted = await tx
            .delete(productTags)
            .where(
              and(
                inArray(productTags.productId, uniqueIds),
                eq(productTags.tagId, tag.id),
              ),
            )
            .returning({ productId: productTags.productId });

          return {
            ok: true as const,
            updatedCount: deleted.length,
            message: `Removed "${tag.name}" from ${deleted.length} product(s).`,
          };
        }

        case "feature": {
          const currentFeatured = await tx
            .select({ featuredOrder: products.featuredOrder })
            .from(products)
            .where(eq(products.isFeatured, true));
          let nextOrder =
            currentFeatured.reduce(
              (max, r) => Math.max(max, r.featuredOrder ?? -1),
              -1,
            ) + 1;

          const candidates = await tx
            .select({ id: products.id, status: products.status, isFeatured: products.isFeatured })
            .from(products)
            .where(inArray(products.id, uniqueIds));

          const eligibleIds = candidates
            .filter((p) => p.status === "published" && !p.isFeatured)
            .map((p) => p.id);
          const skippedNonPublished = candidates.filter(
            (p) => p.status !== "published",
          ).length;

          if (eligibleIds.length === 0 && skippedNonPublished > 0) {
            return {
              ok: false as const,
              error: "Only published products can be featured.",
            };
          }

          for (const id of eligibleIds) {
            await tx
              .update(products)
              .set({
                isFeatured: true,
                featuredOrder: nextOrder++,
                updatedAt: now,
              })
              .where(eq(products.id, id));
          }

          const skippedNote =
            skippedNonPublished > 0
              ? ` (${skippedNonPublished} unpublished/archived skipped)`
              : "";
          return {
            ok: true as const,
            updatedCount: eligibleIds.length,
            message: `Featured ${eligibleIds.length} product(s)${skippedNote}.`,
          };
        }

        case "unfeature": {
          const updated = await tx
            .update(products)
            .set({ isFeatured: false, featuredOrder: null, updatedAt: now })
            .where(
              and(
                inArray(products.id, uniqueIds),
                eq(products.isFeatured, true),
              ),
            )
            .returning({ id: products.id });

          return {
            ok: true as const,
            updatedCount: updated.length,
            message: `Removed featured status from ${updated.length} product(s).`,
          };
        }
      }
    });

    revalidatePath("/admin/products");
    revalidatePath("/admin/featured");
    revalidatePath("/admin/categories");
    revalidatePath("/admin/tags");
    revalidateCatalog();
    return result;
  } catch {
    return { ok: false, error: "Bulk action failed. No changes were saved." };
  }
}
