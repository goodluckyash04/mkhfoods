import { Suspense } from "react";
import { getOrCreateAdminSettings } from "@/app/admin/settings/actions";
import { AdminContentSkeleton } from "@/components/AdminContentSkeleton";
import { BusinessSettingsForm } from "@/components/BusinessSettingsForm";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata = {
  title: "Settings",
};

async function SettingsContent() {
  await requireAdmin();
  const settings = await getOrCreateAdminSettings();

  return <BusinessSettingsForm initialSettings={settings} />;
}

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<AdminContentSkeleton />}>
      <SettingsContent />
    </Suspense>
  );
}
