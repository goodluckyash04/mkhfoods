"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { discountProducts, discounts } from "@/db/schema";
import { getAdminSession } from "@/lib/admin-auth";
import { revalidateCatalog } from "@/lib/catalog/revalidate";
import {
  normalizeDecimalString,
  parseDecimalToMinorUnits,
} from "@/lib/variants";

const saveDiscountSchema = z
  .object({
    id: z.string().trim().optional(),
    name: z
      .string()
      .trim()
      .min(1, "Discount name is required.")
      .max(60, "Discount name must be 60 characters or fewer."),
    type: z.enum(["percent", "flat"]),
    value: z.string().trim().min(1, "Discount value is required."),
    scopeType: z.enum(["products", "category", "all"]),
    categoryId: z.string().trim().nullable().optional(),
    productIds: z.array(z.string().trim().min(1)).default([]),
    variantScope: z.enum(["all", "default", "label"]).default("all"),
    variantLabel: z.string().trim().max(60).nullable().optional(),
    startsAt: z.string().trim().min(1, "Start date/time is required."),
    endsAt: z.string().trim().nullable().optional(),
    isEnabled: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    const minor = parseDecimalToMinorUnits(data.value);
    if (minor === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["value"],
        message: "Enter a valid number.",
      });
      return;
    }

    if (data.type === "percent") {
      if (minor < 100 || minor > 9000) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["value"],
          message: "Percentage must be between 1% and 90%.",
        });
      }
    } else if (minor <= 0 || minor > 9999999) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["value"],
        message: "Flat discount must be greater than ₹0.",
      });
    }

    if (data.scopeType === "products" && data.productIds.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["productIds"],
        message: "Select at least one product.",
      });
    }

    if (data.scopeType === "category" && !data.categoryId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["categoryId"],
        message: "Select a category or group.",
      });
    }

    if (data.variantScope === "label" && !data.variantLabel?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["variantLabel"],
        message: "Enter a variant label (e.g. Jain).",
      });
    }

    const startDate = new Date(data.startsAt);
    if (Number.isNaN(startDate.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["startsAt"],
        message: "Invalid start date/time.",
      });
    }

    if (data.endsAt) {
      const endDate = new Date(data.endsAt);
      if (Number.isNaN(endDate.getTime())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["endsAt"],
          message: "Invalid end date/time.",
        });
      } else if (
        !Number.isNaN(startDate.getTime()) &&
        endDate.getTime() <= startDate.getTime()
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["endsAt"],
          message: "End date/time must be after start date/time.",
        });
      }
    }
  });

export type SaveDiscountInput = z.input<typeof saveDiscountSchema>;

export async function saveDiscountAction(
  input: SaveDiscountInput,
): Promise<{ ok: true; id: string; message: string } | { ok: false; error: string }> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = saveDiscountSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid discount settings.",
    };
  }

  const data = parsed.data;
  const normalizedValue = normalizeDecimalString(data.value) ?? data.value;
  const startsAt = new Date(data.startsAt);
  const endsAt = data.endsAt ? new Date(data.endsAt) : null;

  let discountId = data.id;

  if (discountId) {
    const [updated] = await db
      .update(discounts)
      .set({
        name: data.name,
        type: data.type,
        value: normalizedValue,
        scopeType: data.scopeType,
        categoryId: data.scopeType === "category" ? data.categoryId : null,
        variantScope: data.variantScope,
        variantLabel:
          data.variantScope === "label"
            ? (data.variantLabel?.trim() ?? null)
            : null,
        startsAt,
        endsAt,
        isEnabled: data.isEnabled,
      })
      .where(eq(discounts.id, discountId))
      .returning({ id: discounts.id });

    if (!updated) {
      return { ok: false, error: "Discount not found." };
    }

    await db
      .delete(discountProducts)
      .where(eq(discountProducts.discountId, discountId));
  } else {
    const [inserted] = await db
      .insert(discounts)
      .values({
        name: data.name,
        type: data.type,
        value: normalizedValue,
        scopeType: data.scopeType,
        categoryId: data.scopeType === "category" ? data.categoryId : null,
        variantScope: data.variantScope,
        variantLabel:
          data.variantScope === "label"
            ? (data.variantLabel?.trim() ?? null)
            : null,
        startsAt,
        endsAt,
        isEnabled: data.isEnabled,
      })
      .returning({ id: discounts.id });

    discountId = inserted.id;
  }

  if (data.scopeType === "products" && data.productIds.length > 0) {
    const uniqueIds = Array.from(new Set(data.productIds));
    await db.insert(discountProducts).values(
      uniqueIds.map((productId) => ({
        discountId: discountId!,
        productId,
      })),
    );
  }

  revalidatePath("/admin/discounts");
  revalidateCatalog();

  return {
    ok: true,
    id: discountId,
    message: data.id
      ? `Discount "${data.name}" updated.`
      : `Discount "${data.name}" created.`,
  };
}

export async function toggleDiscountEnabledAction(input: {
  id: string;
  isEnabled: boolean;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = z
    .object({ id: z.string().trim().min(1), isEnabled: z.boolean() })
    .safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid request." };
  }

  const [updated] = await db
    .update(discounts)
    .set({ isEnabled: parsed.data.isEnabled })
    .where(eq(discounts.id, parsed.data.id))
    .returning({ name: discounts.name });

  if (!updated) {
    return { ok: false, error: "Discount not found." };
  }

  revalidatePath("/admin/discounts");
  revalidateCatalog();
  return {
    ok: true,
    message: `"${updated.name}" ${parsed.data.isEnabled ? "enabled" : "disabled"}.`,
  };
}

export async function duplicateDiscountAction(input: {
  id: string;
}): Promise<{ ok: true; id: string; message: string } | { ok: false; error: string }> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const [source] = await db
    .select()
    .from(discounts)
    .where(eq(discounts.id, input.id))
    .limit(1);

  if (!source) {
    return { ok: false, error: "Discount not found." };
  }

  const links = await db
    .select({ productId: discountProducts.productId })
    .from(discountProducts)
    .where(eq(discountProducts.discountId, source.id));

  const copyName = `${source.name.slice(0, 52)} (Copy)`;
  const [inserted] = await db
    .insert(discounts)
    .values({
      name: copyName,
      type: source.type,
      value: source.value,
      scopeType: source.scopeType,
      categoryId: source.categoryId,
      variantScope: source.variantScope,
      variantLabel: source.variantLabel,
      startsAt: source.startsAt,
      endsAt: source.endsAt,
      isEnabled: false,
    })
    .returning({ id: discounts.id });

  if (links.length > 0) {
    await db.insert(discountProducts).values(
      links.map((l) => ({
        discountId: inserted.id,
        productId: l.productId,
      })),
    );
  }

  revalidatePath("/admin/discounts");
  revalidateCatalog();
  return {
    ok: true,
    id: inserted.id,
    message: `Duplicated as "${copyName}" (disabled).`,
  };
}

export async function deleteDiscountAction(input: {
  id: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const [deleted] = await db
    .delete(discounts)
    .where(eq(discounts.id, input.id))
    .returning({ name: discounts.name });

  if (!deleted) {
    return { ok: false, error: "Discount not found." };
  }

  revalidatePath("/admin/discounts");
  revalidateCatalog();
  return { ok: true, message: `Deleted "${deleted.name}".` };
}
