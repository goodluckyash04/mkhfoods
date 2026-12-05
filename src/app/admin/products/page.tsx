import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { parseProductSort } from "@/lib/admin-product-sort";
import { AdminContentSkeleton } from "@/components/AdminContentSkeleton";
import { ProductsListClient } from "@/components/ProductsListClient";
import {
  getAdminProductsList,
  type ProductAvailabilityFilter,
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

async function ProductsContent({ searchParams }: PageProps) {
  await requireAdmin();
  const raw = await searchParams;

  const status = parseStatus(raw.status);
  const q = raw.q ?? "";
  const categoryId = raw.category ?? "";
  const tagId = raw.tag ?? "";
  const availability = parseAvailability(raw.availability);
  const missingPhoto = raw.missingPhoto === "1";
  const missingDescription = raw.missingDescription === "1";
  const sort = parseProductSort(raw.sort);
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
  );
}

export default function AdminProductsPage(props: PageProps) {
  return (
    <Suspense fallback={<AdminContentSkeleton />}>
      <ProductsContent searchParams={props.searchParams} />
    </Suspense>
  );
}
