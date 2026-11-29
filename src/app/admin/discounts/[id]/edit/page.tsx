import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getDiscountFormData } from "@/app/admin/discounts/queries";
import { AdminShell } from "@/components/AdminShell";
import { DiscountFormClient } from "@/components/DiscountFormClient";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata = {
  title: "Edit Discount",
};

type EditDiscountPageProps = {
  params: Promise<{ id: string }>;
};

async function EditDiscountContent({ params }: EditDiscountPageProps) {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";
  const { id } = await params;

  const data = await getDiscountFormData(id);
  if (!data.initialDiscount) {
    notFound();
  }

  return (
    <AdminShell userName={displayName} userImage={session.user?.image}>
      <DiscountFormClient
        timezone={data.timezone}
        defaultNowIso={new Date().toISOString()}
        categories={data.categories}
        products={data.products}
        existingDiscounts={data.existingDiscounts}
        initialDiscount={data.initialDiscount}
      />
    </AdminShell>
  );
}

export default function EditDiscountPage(props: EditDiscountPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading discount...
        </div>
      }
    >
      <EditDiscountContent params={props.params} />
    </Suspense>
  );
}
