"use server";

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, withTransaction } from "@/db";
import {
  categories,
  priceChangeBatches,
  priceHistory,
  products,
  productVariants,
} from "@/db/schema";
import { getAdminSession } from "@/lib/admin-auth";
import { revalidateCatalog } from "@/lib/catalog/revalidate";
import {
  applyChange,
  computePriceDiff,
  isBatchUndoEligible,
  isPriceInBounds,
  roundTo,
} from "@/lib/prices";
import { parseDecimalToMinorUnits } from "@/lib/variants";

const bulkPriceInputSchema = z.object({
  scope: z.enum(["selected", "category", "all_published"]),
  productIds: z.array(z.string().trim().min(1)).max(500).default([]),
  categoryId: z.string().trim().optional(),
  variantScope: z.enum(["all", "default_only", "label"]),
  variantLabel: z.string().trim().max(60).optional(),
  mode: z.enum(["percent", "flat", "exact"]),
  value: z.string().trim().min(1, "Value is required."),
  rounding: z.enum(["none", "1", "5", "10"]),
});

export type BulkPriceInput = z.infer<typeof bulkPriceInputSchema>;

export type PricePreviewRow = {
  variantId: string;
  productId: string;
  productName: string;
  variantLabel: string;
  oldPrice: string;
  newPrice: string;
  diff: string;
  outOfBounds: boolean;
};

export type PreviewPriceResult =
  | {
      ok: true;
      rows: PricePreviewRow[];
      hasOutOfBounds: boolean;
      changedCount: number;
      scopeSummary: string;
    }
  | { ok: false; error: string };

export type ApplyPriceResult =
  | { ok: true; message: string; batchId: string; updatedCount: number }
  | { ok: false; error: string };

export type UndoPriceResult =
  | {
      ok: true;
      message: string;
      restoredCount: number;
      skipped: Array<{
        productName: string;
        variantLabel: string;
        expectedPrice: string;
        currentPrice: string;
      }>;
    }
  | { ok: false; error: string };

async function computePreviewRows(data: BulkPriceInput): Promise<{
  rows: PricePreviewRow[];
  hasOutOfBounds: boolean;
  scopeSummary: string;
}> {
  let targetProductIds: string[] = [];
  let scopeSummary = "";

  if (data.scope === "selected") {
    targetProductIds = Array.from(new Set(data.productIds));
    scopeSummary = `${targetProductIds.length} selected product(s)`;
  } else if (data.scope === "category") {
    if (!data.categoryId) {
      throw new Error("Please select a category or group.");
    }
    const allCats = await db.select().from(categories);
    const cat = allCats.find((c) => c.id === data.categoryId);
    if (!cat) {
      throw new Error("Selected category not found.");
    }
    const childIds = allCats
      .filter((c) => c.parentId === cat.id)
      .map((c) => c.id);
    const catIds = [cat.id, ...childIds];
    const prodRows = await db
      .select({ id: products.id })
      .from(products)
      .where(inArray(products.categoryId, catIds));
    targetProductIds = prodRows.map((p) => p.id);
    scopeSummary = `Category: ${cat.name}`;
  } else {
    const prodRows = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.status, "published"));
    targetProductIds = prodRows.map((p) => p.id);
    scopeSummary = "All published products";
  }

  if (targetProductIds.length === 0) {
    return { rows: [], hasOutOfBounds: false, scopeSummary };
  }

  const variantConditions = [
    inArray(productVariants.productId, targetProductIds),
  ];
  if (data.variantScope === "default_only") {
    variantConditions.push(eq(productVariants.isDefault, true));
  } else if (data.variantScope === "label") {
    if (!data.variantLabel) {
      throw new Error("Please enter a variant label.");
    }
    variantConditions.push(
      sql`lower(${productVariants.label}) = ${data.variantLabel.toLowerCase()}`,
    );
  }

  const variantRows = await db
    .select({
      variantId: productVariants.id,
      productId: productVariants.productId,
      productName: products.name,
      variantLabel: productVariants.label,
      oldPrice: productVariants.price,
    })
    .from(productVariants)
    .innerJoin(products, eq(productVariants.productId, products.id))
    .where(and(...variantConditions))
    .orderBy(asc(products.name), asc(productVariants.sortOrder));

  let hasOutOfBounds = false;
  const rows: PricePreviewRow[] = [];

  for (const v of variantRows) {
    const changed = applyChange(v.oldPrice, data.mode, data.value);
    if (changed === null) {
      throw new Error("Invalid price change value.");
    }
    const rounded = roundTo(changed, data.rounding);
    const outOfBounds = !isPriceInBounds(rounded);
    if (outOfBounds) {
      hasOutOfBounds = true;
    }

    rows.push({
      variantId: v.variantId,
      productId: v.productId,
      productName: v.productName,
      variantLabel: v.variantLabel,
      oldPrice: v.oldPrice,
      newPrice: rounded,
      diff: computePriceDiff(v.oldPrice, rounded),
      outOfBounds,
    });
  }

  return { rows, hasOutOfBounds, scopeSummary };
}

export async function previewBulkPriceUpdateAction(
  input: BulkPriceInput,
): Promise<PreviewPriceResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = bulkPriceInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid price update options.",
    };
  }

  try {
    const { rows, hasOutOfBounds, scopeSummary } = await computePreviewRows(
      parsed.data,
    );
    const changedCount = rows.filter(
      (r) =>
        parseDecimalToMinorUnits(r.oldPrice) !==
        parseDecimalToMinorUnits(r.newPrice),
    ).length;

    return {
      ok: true,
      rows,
      hasOutOfBounds,
      changedCount,
      scopeSummary,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to compute preview.",
    };
  }
}

export async function applyBulkPriceUpdateAction(
  input: BulkPriceInput,
): Promise<ApplyPriceResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsed = bulkPriceInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid price update options.",
    };
  }

  const data = parsed.data;
  let preview;
  try {
    preview = await computePreviewRows(data);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to compute prices.",
    };
  }

  if (preview.hasOutOfBounds) {
    return {
      ok: false,
      error:
        "One or more resulting prices are below ₹0.01 or above ₹99,999.99. Adjust your change and preview again.",
    };
  }

  const changedRows = preview.rows.filter(
    (r) =>
      parseDecimalToMinorUnits(r.oldPrice) !==
      parseDecimalToMinorUnits(r.newPrice),
  );

  if (changedRows.length === 0) {
    return { ok: false, error: "No variant prices would change." };
  }

  const description =
    data.mode === "percent"
      ? `${data.value}%`
      : data.mode === "flat"
        ? `₹${data.value} flat`
        : `Set to ₹${data.value}`;

  const batchResult = await withTransaction(async (tx) => {
    const [batch] = await tx
      .insert(priceChangeBatches)
      .values({
        description: `${description}${data.rounding !== "none" ? ` (round ₹${data.rounding})` : ""}`,
        scopeSummary: `${preview.scopeSummary} · ${changedRows.length} variant(s)`,
      })
      .returning({ id: priceChangeBatches.id });

    for (const row of changedRows) {
      await tx
        .update(productVariants)
        .set({ price: row.newPrice })
        .where(eq(productVariants.id, row.variantId));

      await tx.insert(priceHistory).values({
        variantId: row.variantId,
        batchId: batch.id,
        oldPrice: row.oldPrice,
        newPrice: row.newPrice,
      });
    }

    return batch.id;
  });

  revalidatePath("/admin/products");
  revalidatePath("/admin/products/prices");
  revalidateCatalog();

  return {
    ok: true,
    batchId: batchResult,
    updatedCount: changedRows.length,
    message: `Updated ${changedRows.length} variant price(s).`,
  };
}

export async function undoPriceBatchAction(input: {
  batchId: string;
}): Promise<UndoPriceResult> {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false, error: "Unauthorized. Please sign in as admin." };
  }

  const parsedId = z.string().trim().min(1).safeParse(input.batchId);
  if (!parsedId.success) {
    return { ok: false, error: "Invalid batch ID." };
  }

  const [batch] = await db
    .select()
    .from(priceChangeBatches)
    .where(eq(priceChangeBatches.id, parsedId.data))
    .limit(1);

  if (!batch) {
    return { ok: false, error: "Price batch not found." };
  }

  if (!isBatchUndoEligible(batch)) {
    return {
      ok: false,
      error: batch.undoneAt
        ? "This batch has already been undone."
        : "Undo window (7 days) has expired for this batch.",
    };
  }

  const result = await withTransaction(async (tx) => {
    const entries = await tx
      .select({
        variantId: priceHistory.variantId,
        oldPrice: priceHistory.oldPrice,
        newPrice: priceHistory.newPrice,
        currentPrice: productVariants.price,
        variantLabel: productVariants.label,
        productName: products.name,
      })
      .from(priceHistory)
      .innerJoin(productVariants, eq(priceHistory.variantId, productVariants.id))
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(eq(priceHistory.batchId, batch.id));

    let restoredCount = 0;
    const skipped: Array<{
      productName: string;
      variantLabel: string;
      expectedPrice: string;
      currentPrice: string;
    }> = [];

    for (const entry of entries) {
      const currentPaise = parseDecimalToMinorUnits(entry.currentPrice);
      const batchNewPaise = parseDecimalToMinorUnits(entry.newPrice);

      if (currentPaise !== null && batchNewPaise !== null && currentPaise === batchNewPaise) {
        await tx
          .update(productVariants)
          .set({ price: entry.oldPrice })
          .where(eq(productVariants.id, entry.variantId));

        await tx.insert(priceHistory).values({
          variantId: entry.variantId,
          oldPrice: entry.currentPrice,
          newPrice: entry.oldPrice,
        });

        restoredCount += 1;
      } else {
        skipped.push({
          productName: entry.productName,
          variantLabel: entry.variantLabel,
          expectedPrice: entry.newPrice,
          currentPrice: entry.currentPrice,
        });
      }
    }

    await tx
      .update(priceChangeBatches)
      .set({ undoneAt: new Date() })
      .where(eq(priceChangeBatches.id, batch.id));

    return { restoredCount, skipped };
  });

  revalidatePath("/admin/products");
  revalidatePath("/admin/products/prices");
  revalidateCatalog();

  const skipMsg =
    result.skipped.length > 0
      ? ` (${result.skipped.length} edited since and skipped)`
      : "";

  return {
    ok: true,
    restoredCount: result.restoredCount,
    skipped: result.skipped,
    message: `Restored ${result.restoredCount} variant price(s)${skipMsg}.`,
  };
}

export async function getRecentPriceBatches() {
  return db
    .select()
    .from(priceChangeBatches)
    .orderBy(desc(priceChangeBatches.createdAt))
    .limit(20);
}
