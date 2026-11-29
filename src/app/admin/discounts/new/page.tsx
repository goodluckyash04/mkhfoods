import { Suspense } from "react";
import { getDiscountFormData } from "@/app/admin/discounts/queries";
import { AdminShell } from "@/components/AdminShell";
import { DiscountFormClient } from "@/components/DiscountFormClient";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata = {
  title: "New Discount",
};

type NewDiscountPageProps = {
  searchParams: Promise<{ productIds?: string }>;
};

async function NewDiscountContent({ searchParams }: NewDiscountPageProps) {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";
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
    <AdminShell userName={displayName} userImage={session.user?.image}>
      <DiscountFormClient
        timezone={data.timezone}
        defaultNowIso={defaultNowIso}
        categories={data.categories}
        products={data.products}
        existingDiscounts={data.existingDiscounts}
        initialDiscount={null}
        preselectedProductIds={preselectedProductIds}
      />
    </AdminShell>
  );
}

export default function NewDiscountPage(props: NewDiscountPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading discount form...
        </div>
      }
    >
      <NewDiscountContent searchParams={props.searchParams} />
    </Suspense>
  );
}
