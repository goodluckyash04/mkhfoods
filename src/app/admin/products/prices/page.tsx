import { Suspense } from "react";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { categories, productVariants } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { getRecentPriceBatches } from "@/app/admin/products/price-actions";
import { AdminContentSkeleton } from "@/components/AdminContentSkeleton";
import { BulkPricesClient } from "@/components/BulkPricesClient";

export const metadata = {
  title: "Bulk Price Update",
};

type PricesPageProps = {
  searchParams: Promise<{ ids?: string }>;
};

async function PricesContent({ searchParams }: PricesPageProps) {
  await requireAdmin();
  const { ids } = await searchParams;

  const selectedProductIds = ids
    ? ids
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 500)
    : [];

  const [allCategories, labelRows, batches] = await Promise.all([
    db
      .select()
      .from(categories)
      .orderBy(asc(categories.sortOrder), asc(categories.name)),
    db
      .selectDistinct({ label: productVariants.label })
      .from(productVariants)
      .orderBy(asc(productVariants.label)),
    getRecentPriceBatches(),
  ]);

  return (
    <BulkPricesClient
      selectedProductIds={selectedProductIds}
      categories={allCategories}
      variantLabels={labelRows.map((r) => r.label)}
      batches={batches.map((b) => ({
        id: b.id,
        createdAt: b.createdAt.toISOString(),
        description: b.description,
        scopeSummary: b.scopeSummary,
        undoneAt: b.undoneAt ? b.undoneAt.toISOString() : null,
      }))}
    />
  );
}

export default function AdminBulkPricesPage(props: PricesPageProps) {
  return (
    <Suspense fallback={<AdminContentSkeleton />}>
      <PricesContent searchParams={props.searchParams} />
    </Suspense>
  );
}
