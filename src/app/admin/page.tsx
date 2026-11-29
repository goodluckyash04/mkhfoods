import { Suspense } from "react";
import { requireAdmin } from "@/lib/admin-auth";
import { AdminShell } from "@/components/AdminShell";

export const metadata = {
  title: "Admin Dashboard",
};

async function AdminDashboardContent() {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";

  return (
    <AdminShell userName={displayName} userImage={session.user?.image}>
      <section className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Welcome, {displayName}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">
          Your admin workspace is ready. Modules for Products, Categories, and
          Settings will appear here in upcoming phases.
        </p>
      </section>
    </AdminShell>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading admin dashboard...
        </div>
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}
