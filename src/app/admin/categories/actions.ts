"use server";

import { and, asc, eq, isNull, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, withTransaction } from "@/db";
import { categories } from "@/db/schema";
import { getAdminSession } from "@/lib/admin-auth";
import { revalidateCatalog } from "@/lib/catalog/revalidate";
import { reindexOrder } from "@/lib/reindex";
import { slugify, uniqueSlug } from "@/lib/slug";

export type ActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

const categoryNameSchema = z
  .string()
  .trim()
  .min(1, "Name is required.")
  .max(60, "Name must be 60 characters or fewer.");

const createCategorySchema = z.object({
  name: categoryNameSchema,
  parentId: z.string().trim().min(1).nullable().optional(),
});

const renameCategorySchema = z.object({
  id: z.string().trim().min(1, "Category ID is required."),
  name: categoryNameSchema,
});

const idSchema = z.object({
  id: z.string().trim().min(1, "Category ID is required."),
});

const moveCategorySchema = z.object({
  id: z.string().trim().min(1, "Category ID is required."),
  direction: z.enum(["up", "down"]),
});

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

export async function createCategoryAction(input: {
  name: string;
  parentId?: string | null;
}): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = createCategorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input.",
      fieldErrors: {
        name: parsed.error.issues[0]?.message ?? "Invalid name.",
      },
    };
  }

  const { name } = parsed.data;
  const parentId = parsed.data.parentId ?? null;

  if (parentId) {
    const [parent] = await db
      .select({ id: categories.id, parentId: categories.parentId })
      .from(categories)
      .where(eq(categories.id, parentId))
      .limit(1);

    if (!parent) {
      return { ok: false, error: "Parent category was not found." };
    }
    if (parent.parentId !== null) {
      return {
        ok: false,
        error: "Groups cannot have child groups (maximum depth is 1).",
      };
    }
  }

  const duplicateWhere = parentId
    ? and(
        eq(categories.parentId, parentId),
        sql`lower(${categories.name}) = ${name.toLowerCase()}`,
      )
    : and(
        isNull(categories.parentId),
        sql`lower(${categories.name}) = ${name.toLowerCase()}`,
      );

  const [existingDuplicate] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(duplicateWhere)
    .limit(1);

  if (existingDuplicate) {
    const msg = parentId
      ? `A group named "${name}" already exists in this category.`
      : `A category named "${name}" already exists.`;
    return { ok: false, error: msg, fieldErrors: { name: msg } };
  }

  const siblings = await db
    .select({ sortOrder: categories.sortOrder })
    .from(categories)
    .where(
      parentId ? eq(categories.parentId, parentId) : isNull(categories.parentId),
    );

  const nextSortOrder =
    siblings.length > 0
      ? Math.max(...siblings.map((s) => s.sortOrder)) + 1
      : 0;

  const existingSlugs = (
    await db.select({ slug: categories.slug }).from(categories)
  ).map((r) => r.slug);
  const slug = uniqueSlug(slugify(name), existingSlugs);

  try {
    await db.insert(categories).values({
      name,
      slug,
      parentId,
      sortOrder: nextSortOrder,
      isArchived: false,
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      const msg = parentId
        ? `A group named "${name}" already exists in this category.`
        : `A category named "${name}" already exists.`;
      return { ok: false, error: msg, fieldErrors: { name: msg } };
    }
    return { ok: false, error: "Failed to save category. Please try again." };
  }

  revalidatePath("/admin/categories");
  revalidateCatalog();
  return {
    ok: true,
    message: parentId ? `Group "${name}" created.` : `Category "${name}" created.`,
  };
}

export async function renameCategoryAction(input: {
  id: string;
  name: string;
}): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = renameCategorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input.",
      fieldErrors: {
        name: parsed.error.issues[0]?.message ?? "Invalid name.",
      },
    };
  }

  const { id, name } = parsed.data;

  const [current] = await db
    .select({ id: categories.id, parentId: categories.parentId })
    .from(categories)
    .where(eq(categories.id, id))
    .limit(1);

  if (!current) {
    return { ok: false, error: "Category not found." };
  }

  const duplicateWhere = current.parentId
    ? and(
        eq(categories.parentId, current.parentId),
        ne(categories.id, id),
        sql`lower(${categories.name}) = ${name.toLowerCase()}`,
      )
    : and(
        isNull(categories.parentId),
        ne(categories.id, id),
        sql`lower(${categories.name}) = ${name.toLowerCase()}`,
      );

  const [dup] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(duplicateWhere)
    .limit(1);

  if (dup) {
    const msg = current.parentId
      ? `A group named "${name}" already exists in this category.`
      : `A category named "${name}" already exists.`;
    return { ok: false, error: msg, fieldErrors: { name: msg } };
  }

  try {
    await db.update(categories).set({ name }).where(eq(categories.id, id));
  } catch (err) {
    if (isUniqueViolation(err)) {
      const msg = `The name "${name}" is already in use.`;
      return { ok: false, error: msg, fieldErrors: { name: msg } };
    }
    return { ok: false, error: "Failed to rename category." };
  }

  revalidatePath("/admin/categories");
  revalidateCatalog();
  return { ok: true, message: `Renamed to "${name}".` };
}

export async function moveCategoryAction(input: {
  id: string;
  direction: "up" | "down";
}): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = moveCategorySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid reorder request." };
  }

  const { id, direction } = parsed.data;
  const [target] = await db
    .select({ id: categories.id, parentId: categories.parentId })
    .from(categories)
    .where(eq(categories.id, id))
    .limit(1);

  if (!target) {
    return { ok: false, error: "Category not found." };
  }

  const siblings = await db
    .select({ id: categories.id, sortOrder: categories.sortOrder })
    .from(categories)
    .where(
      target.parentId
        ? eq(categories.parentId, target.parentId)
        : isNull(categories.parentId),
    )
    .orderBy(asc(categories.sortOrder), asc(categories.createdAt));

  const idx = siblings.findIndex((s) => s.id === id);
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;

  if (idx === -1 || swapIdx < 0 || swapIdx >= siblings.length) {
    return { ok: false, error: "Cannot move further in that direction." };
  }

  const reordered = [...siblings];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(swapIdx, 0, moved);

  for (let i = 0; i < reordered.length; i += 1) {
    await db
      .update(categories)
      .set({ sortOrder: i })
      .where(eq(categories.id, reordered[i].id));
  }

  revalidatePath("/admin/categories");
  revalidateCatalog();
  return { ok: true, message: "Order updated." };
}

export async function setCategoryArchivedAction(
  input: { id: string },
  archived: boolean,
): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = idSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid category ID." };
  }

  const [existing] = await db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(eq(categories.id, parsed.data.id))
    .limit(1);

  if (!existing) {
    return { ok: false, error: "Category not found." };
  }

  await db
    .update(categories)
    .set({ isArchived: archived })
    .where(eq(categories.id, existing.id));

  revalidatePath("/admin/categories");
  revalidateCatalog();
  return {
    ok: true,
    message: archived
      ? `"${existing.name}" archived.`
      : `"${existing.name}" restored.`,
  };
}

const reorderCategoriesSchema = z.object({
  parentId: z.string().trim().min(1).nullable(),
  orderedIds: z.array(z.string().trim().min(1)).min(1),
});

export async function reorderCategoriesAction(input: {
  parentId: string | null;
  orderedIds: string[];
}): Promise<ActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = reorderCategoriesSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid reorder request." };
  }

  const { parentId, orderedIds } = parsed.data;

  try {
    await withTransaction(async (tx) => {
      const siblings = await tx
        .select({ id: categories.id })
        .from(categories)
        .where(
          parentId
            ? eq(categories.parentId, parentId)
            : isNull(categories.parentId),
        )
        .orderBy(asc(categories.sortOrder), asc(categories.createdAt));

      const reindexed = reindexOrder(siblings, orderedIds);
      for (const item of reindexed) {
        await tx
          .update(categories)
          .set({ sortOrder: item.sortOrder })
          .where(eq(categories.id, item.id));
      }
    });
  } catch {
    return { ok: false, error: "Failed to save category order." };
  }

  revalidatePath("/admin/categories");
  revalidateCatalog();
  return { ok: true, message: "Category order saved." };
}
