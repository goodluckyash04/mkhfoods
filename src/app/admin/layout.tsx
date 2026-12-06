import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { AdminShell } from "@/components/AdminShell";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata: Metadata = {
  title: {
    default: "MKH Admin",
    template: "%s | MKH Admin",
  },
  manifest: "/admin-manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "MKH Admin",
  },
};

async function AdminLayoutShell({ children }: { children: ReactNode }) {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";

  return (
    <AdminShell userName={displayName} userImage={session.user?.image}>
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading admin...
        </div>
      }
    >
      <AdminLayoutShell>{children}</AdminLayoutShell>
    </Suspense>
  );
}
