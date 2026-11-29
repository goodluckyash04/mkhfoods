import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { AdminShell } from "@/components/AdminShell";
import { ProductsListClient } from "@/components/ProductsListClient";
import {
  getAdminProductsList,
  type ProductAvailabilityFilter,
  type ProductSort,
  type ProductStatusFilter,
} from "@/app/admin/products/queries";

export const metadata = {
  title: "Products",
};

type PageProps = {
  searchParams: Promise<{
    status?: string;
    q?: string;
    category?: string;
    tag?: string;
    availability?: string;
    missingPhoto?: string;
    missingDescription?: string;
    sort?: string;
    page?: string;
  }>;
};

function parseStatus(val?: string): ProductStatusFilter {
  if (
    val === "published" ||
    val === "draft" ||
    val === "archived" ||
    val === "all"
  ) {
    return val;
  }
  return "published";
}

function parseAvailability(val?: string): ProductAvailabilityFilter {
  if (val === "available" || val === "sold_out" || val === "seasonal") {
    return val;
  }
  return "all";
}

function parseSort(val?: string): ProductSort {
  if (
    val === "newest" ||
    val === "name" ||
    val === "price_asc" ||
    val === "price_desc" ||
    val === "order"
  ) {
    return val;
  }
  return "newest";
}

async function ProductsContent({ searchParams }: PageProps) {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";
  const raw = await searchParams;

  const status = parseStatus(raw.status);
  const q = raw.q ?? "";
  const categoryId = raw.category ?? "";
  const tagId = raw.tag ?? "";
  const availability = parseAvailability(raw.availability);
  const missingPhoto = raw.missingPhoto === "1";
  const missingDescription = raw.missingDescription === "1";
  const sort = parseSort(raw.sort);
  const page = Math.max(1, Number.parseInt(raw.page ?? "1", 10) || 1);

  const data = await getAdminProductsList({
    status,
    q,
    categoryId,
    tagId,
    availability,
    missingPhoto,
    missingDescription,
    sort,
    page,
  });

  return (
    <AdminShell userName={displayName} userImage={session.user?.image}>
      <ProductsListClient
        items={data.items}
        counts={data.counts}
        missingCounts={data.missingCounts}
        matchingIds={data.matchingIds}
        totalMatching={data.totalMatching}
        totalPages={data.totalPages}
        currentPage={data.currentPage}
        activeStatus={status}
        activeQuery={q}
        activeCategoryId={categoryId}
        activeTagId={tagId}
        activeAvailability={availability}
        activeMissingPhoto={missingPhoto}
        activeMissingDescription={missingDescription}
        activeSort={sort}
        categories={data.categories}
        tags={data.tags}
      />
    </AdminShell>
  );
}

export default function AdminProductsPage(props: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading products...
        </div>
      }
    >
      <ProductsContent searchParams={props.searchParams} />
    </Suspense>
  );
}
