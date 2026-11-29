import { Suspense } from "react";
import { getOrCreateAdminSettings } from "@/app/admin/settings/actions";
import { AdminShell } from "@/components/AdminShell";
import { BusinessSettingsForm } from "@/components/BusinessSettingsForm";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata = {
  title: "Settings",
};

async function SettingsContent() {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";
  const settings = await getOrCreateAdminSettings();

  return (
    <AdminShell userName={displayName} userImage={session.user?.image}>
      <BusinessSettingsForm initialSettings={settings} />
    </AdminShell>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading settings...
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
