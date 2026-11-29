import { Suspense } from "react";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { categories, productVariants } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { getRecentPriceBatches } from "@/app/admin/products/price-actions";
import { AdminShell } from "@/components/AdminShell";
import { BulkPricesClient } from "@/components/BulkPricesClient";

export const metadata = {
  title: "Bulk Price Update",
};

type PricesPageProps = {
  searchParams: Promise<{ ids?: string }>;
};

async function PricesContent({ searchParams }: PricesPageProps) {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";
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
    <AdminShell userName={displayName} userImage={session.user?.image}>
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
    </AdminShell>
  );
}

export default function AdminBulkPricesPage(props: PricesPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading bulk price editor...
        </div>
      }
    >
      <PricesContent searchParams={props.searchParams} />
    </Suspense>
  );
}
