import { Suspense } from "react";
import { getOrCreateAdminSettings } from "@/app/admin/settings/actions";
import { AdminContentSkeleton } from "@/components/AdminContentSkeleton";
import { AdminQrClient } from "@/components/AdminQrClient";
import { requireAdmin } from "@/lib/admin-auth";
import { getSiteUrl } from "@/lib/site-url";

export const metadata = {
  title: "QR Code",
};

async function AdminQrContent() {
  await requireAdmin();
  const settings = await getOrCreateAdminSettings();
  const catalogUrl = `${getSiteUrl()}/catalog`;

  return (
    <AdminQrClient
      catalogUrl={catalogUrl}
      businessName={settings.name}
      tagline={settings.tagline}
      phonePrimary={settings.phonePrimary}
      whatsappNumber={settings.whatsappNumber}
    />
  );
}

export default function AdminQrPage() {
  return (
    <Suspense fallback={<AdminContentSkeleton />}>
      <AdminQrContent />
    </Suspense>
  );
}
