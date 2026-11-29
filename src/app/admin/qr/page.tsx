import { Suspense } from "react";
import { getOrCreateAdminSettings } from "@/app/admin/settings/actions";
import { AdminQrClient } from "@/components/AdminQrClient";
import { AdminShell } from "@/components/AdminShell";
import { requireAdmin } from "@/lib/admin-auth";
import { getSiteUrl } from "@/lib/site-url";

export const metadata = {
  title: "QR Code",
};

async function AdminQrContent() {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";
  const settings = await getOrCreateAdminSettings();
  const catalogUrl = `${getSiteUrl()}/catalog`;

  return (
    <AdminShell userName={displayName} userImage={session.user?.image}>
      <AdminQrClient
        catalogUrl={catalogUrl}
        businessName={settings.name}
        tagline={settings.tagline}
        phonePrimary={settings.phonePrimary}
        whatsappNumber={settings.whatsappNumber}
      />
    </AdminShell>
  );
}

export default function AdminQrPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading QR code generator...
        </div>
      }
    >
      <AdminQrContent />
    </Suspense>
  );
}
