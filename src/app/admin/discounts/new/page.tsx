import { Suspense } from "react";
import { getDiscountFormData } from "@/app/admin/discounts/queries";
import { AdminContentSkeleton } from "@/components/AdminContentSkeleton";
import { DiscountFormClient } from "@/components/DiscountFormClient";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata = {
  title: "New Discount",
};

type NewDiscountPageProps = {
  searchParams: Promise<{ productIds?: string }>;
};

async function NewDiscountContent({ searchParams }: NewDiscountPageProps) {
  await requireAdmin();
  const { productIds } = await searchParams;
  const preselectedProductIds = productIds
    ? productIds
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const data = await getDiscountFormData();
  const defaultNowIso = new Date().toISOString();

  return (
    <DiscountFormClient
      timezone={data.timezone}
      defaultNowIso={defaultNowIso}
      categories={data.categories}
      products={data.products}
      existingDiscounts={data.existingDiscounts}
      initialDiscount={null}
      preselectedProductIds={preselectedProductIds}
    />
  );
}

export default function NewDiscountPage(props: NewDiscountPageProps) {
  return (
    <Suspense fallback={<AdminContentSkeleton />}>
      <NewDiscountContent searchParams={props.searchParams} />
    </Suspense>
  );
}
