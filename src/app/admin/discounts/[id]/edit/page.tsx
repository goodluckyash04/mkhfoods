import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getDiscountFormData } from "@/app/admin/discounts/queries";
import { AdminContentSkeleton } from "@/components/AdminContentSkeleton";
import { DiscountFormClient } from "@/components/DiscountFormClient";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata = {
  title: "Edit Discount",
};

type EditDiscountPageProps = {
  params: Promise<{ id: string }>;
};

async function EditDiscountContent({ params }: EditDiscountPageProps) {
  await requireAdmin();
  const { id } = await params;

  const data = await getDiscountFormData(id);
  if (!data.initialDiscount) {
    notFound();
  }

  return (
    <DiscountFormClient
      timezone={data.timezone}
      defaultNowIso={new Date().toISOString()}
      categories={data.categories}
      products={data.products}
      existingDiscounts={data.existingDiscounts}
      initialDiscount={data.initialDiscount}
    />
  );
}

export default function EditDiscountPage(props: EditDiscountPageProps) {
  return (
    <Suspense fallback={<AdminContentSkeleton />}>
      <EditDiscountContent params={props.params} />
    </Suspense>
  );
}
