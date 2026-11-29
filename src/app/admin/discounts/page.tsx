import { Suspense } from "react";
import { getAdminDiscountsList } from "@/app/admin/discounts/queries";
import { AdminShell } from "@/components/AdminShell";
import { DiscountsListClient } from "@/components/DiscountsListClient";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata = {
  title: "Discounts",
};

async function DiscountsContent() {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";
  const data = await getAdminDiscountsList();

  return (
    <AdminShell userName={displayName} userImage={session.user?.image}>
      <DiscountsListClient items={data.items} timezone={data.timezone} />
    </AdminShell>
  );
}

export default function AdminDiscountsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading discounts...
        </div>
      }
    >
      <DiscountsContent />
    </Suspense>
  );
}
