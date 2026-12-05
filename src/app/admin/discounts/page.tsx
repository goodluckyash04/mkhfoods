import { Suspense } from "react";
import { getAdminDiscountsList } from "@/app/admin/discounts/queries";
import { AdminContentSkeleton } from "@/components/AdminContentSkeleton";
import { DiscountsListClient } from "@/components/DiscountsListClient";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata = {
  title: "Discounts",
};

async function DiscountsContent() {
  await requireAdmin();
  const data = await getAdminDiscountsList();

  return <DiscountsListClient items={data.items} timezone={data.timezone} />;
}

export default function AdminDiscountsPage() {
  return (
    <Suspense fallback={<AdminContentSkeleton />}>
      <DiscountsContent />
    </Suspense>
  );
}
