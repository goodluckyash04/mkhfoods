"use server";

import { and, asc, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { tags } from "@/db/schema";
import { getAdminSession } from "@/lib/admin-auth";
import { revalidateCatalog } from "@/lib/catalog/revalidate";
import { slugify, uniqueSlug } from "@/lib/slug";
import { TAG_ICON_OPTIONS } from "@/lib/tag-icons";

export type TagActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

const tagNameSchema = z
  .string()
  .trim()
  .min(1, "Tag name is required.")
  .max(40, "Tag name must be 40 characters or fewer.");

const tagIconSchema = z
  .string()
  .trim()
  .nullable()
  .optional()
  .refine(
    (val) => !val || (TAG_ICON_OPTIONS as string[]).includes(val),
    "Invalid icon selection.",
  );

const createTagSchema = z.object({
  name: tagNameSchema,
  icon: tagIconSchema,
});

const updateTagSchema = z.object({
  id: z.string().trim().min(1, "Tag ID is required."),
  name: tagNameSchema,
  icon: tagIconSchema,
});

const idSchema = z.object({
  id: z.string().trim().min(1, "Tag ID is required."),
});

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "23505"
  );
}

export async function createTagAction(input: {
  name: string;
  icon?: string | null;
}): Promise<TagActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = createTagSchema.safeParse(input);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "Invalid tag input.";
    return { ok: false, error: msg, fieldErrors: { name: msg } };
  }

  const { name } = parsed.data;
  const icon = parsed.data.icon || null;

  const [dup] = await db
    .select({ id: tags.id })
    .from(tags)
    .where(sql`lower(${tags.name}) = ${name.toLowerCase()}`)
    .limit(1);

  if (dup) {
    const msg = `A tag named "${name}" already exists.`;
    return { ok: false, error: msg, fieldErrors: { name: msg } };
  }

  const existingRows = await db
    .select({ sortOrder: tags.sortOrder, slug: tags.slug })
    .from(tags)
    .orderBy(asc(tags.sortOrder));

  const nextSortOrder =
    existingRows.length > 0
      ? Math.max(...existingRows.map((r) => r.sortOrder)) + 1
      : 0;
  const slug = uniqueSlug(
    slugify(name),
    existingRows.map((r) => r.slug),
  );

  try {
    await db.insert(tags).values({
      name,
      slug,
      icon,
      sortOrder: nextSortOrder,
      isArchived: false,
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      const msg = `A tag named "${name}" already exists.`;
      return { ok: false, error: msg, fieldErrors: { name: msg } };
    }
    return { ok: false, error: "Failed to create tag." };
  }

  revalidatePath("/admin/tags");
  revalidateCatalog();
  return { ok: true, message: `Tag "${name}" created.` };
}

export async function updateTagAction(input: {
  id: string;
  name: string;
  icon?: string | null;
}): Promise<TagActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = updateTagSchema.safeParse(input);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "Invalid tag input.";
    return { ok: false, error: msg, fieldErrors: { name: msg } };
  }

  const { id, name } = parsed.data;
  const icon = parsed.data.icon || null;

  const [existing] = await db
    .select({ id: tags.id })
    .from(tags)
    .where(eq(tags.id, id))
    .limit(1);

  if (!existing) {
    return { ok: false, error: "Tag not found." };
  }

  const [dup] = await db
    .select({ id: tags.id })
    .from(tags)
    .where(and(ne(tags.id, id), sql`lower(${tags.name}) = ${name.toLowerCase()}`))
    .limit(1);

  if (dup) {
    const msg = `A tag named "${name}" already exists.`;
    return { ok: false, error: msg, fieldErrors: { name: msg } };
  }

  try {
    await db.update(tags).set({ name, icon }).where(eq(tags.id, id));
  } catch (err) {
    if (isUniqueViolation(err)) {
      const msg = `A tag named "${name}" already exists.`;
      return { ok: false, error: msg, fieldErrors: { name: msg } };
    }
    return { ok: false, error: "Failed to update tag." };
  }

  revalidatePath("/admin/tags");
  revalidateCatalog();
  return { ok: true, message: `Tag "${name}" updated.` };
}

export async function setTagArchivedAction(
  input: { id: string },
  archived: boolean,
): Promise<TagActionResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = idSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid tag ID." };
  }

  const [existing] = await db
    .select({ id: tags.id, name: tags.name })
    .from(tags)
    .where(eq(tags.id, parsed.data.id))
    .limit(1);

  if (!existing) {
    return { ok: false, error: "Tag not found." };
  }

  await db
    .update(tags)
    .set({ isArchived: archived })
    .where(eq(tags.id, existing.id));

  revalidatePath("/admin/tags");
  revalidateCatalog();
  return {
    ok: true,
    message: archived
      ? `Tag "${existing.name}" archived.`
      : `Tag "${existing.name}" restored.`,
  };
}
