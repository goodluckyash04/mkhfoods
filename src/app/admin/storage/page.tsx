import { Suspense } from "react";
import { sql } from "drizzle-orm";
import { AlertTriangle, Database, HardDrive, Image as ImageIcon } from "lucide-react";
import { db } from "@/db";
import { countOrphanProductImages } from "@/db/images";
import { productImages } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import {
  checkStorageBudget,
  getStorageLimitsBytes,
} from "@/lib/images/helpers";
import { AdminShell } from "@/components/AdminShell";

export const metadata = {
  title: "Storage",
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function StorageContent() {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";

  const [sizeResult, imageStatsRows, orphanCount] = await Promise.all([
    db.execute<{ size_bytes: string | number }>(
      sql`SELECT pg_database_size(current_database())::bigint AS size_bytes`,
    ),
    db
      .select({
        imageCount: sql<number>`count(*)::int`,
        imageBytes: sql<string | number>`COALESCE(sum(${productImages.fullBytes} + ${productImages.thumbBytes}), 0)::bigint`,
      })
      .from(productImages),
    countOrphanProductImages(),
  ]);

  const usedBytes = Number(sizeResult.rows[0]?.size_bytes ?? 0);
  const imageCount = imageStatsRows[0]?.imageCount ?? 0;
  const imageBytes = Number(imageStatsRows[0]?.imageBytes ?? 0);

  const { limitBytes, reserveBytes, limitMb, reserveMb } =
    getStorageLimitsBytes();
  const usableBytes = Math.max(1, limitBytes - reserveBytes);
  const budget = checkStorageBudget(usedBytes, 0, limitBytes, reserveBytes);
  const percentUsed = Math.min(
    100,
    Math.round((usedBytes / usableBytes) * 100),
  );
  const isWarning = percentUsed >= 80;

  return (
    <AdminShell userName={displayName} userImage={session.user?.image}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Database Storage
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Read-only Neon Postgres capacity meter and product image usage.
          </p>
        </div>

        {isWarning && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <strong>Storage warning ({percentUsed}% used):</strong> Database
              usage has exceeded 80% of the usable image budget. Consider
              removing unused images before uploading more.
            </div>
          </div>
        )}

        {/* Usage Progress Bar */}
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-foreground">
              Usable Image Budget ({percentUsed}% used)
            </span>
            <span className="text-xs text-muted-foreground">
              {formatBytes(usedBytes)} / {formatBytes(usableBytes)} usable
            </span>
          </div>
          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className={`h-full rounded-full transition-all ${
                isWarning ? "bg-amber-500" : "brand-gradient-bg"
              }`}
              style={{ width: `${percentUsed}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Total limit: {limitMb} MB · Reserved for catalog data: {reserveMb}{" "}
            MB · Available for images: {formatBytes(budget.availableBytes)}
          </p>
        </section>

        {/* Metrics Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Database className="h-4 w-4 text-brand-to" />
              Used DB Size
            </div>
            <p className="mt-2 text-2xl font-bold text-foreground">
              {formatBytes(usedBytes)}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <HardDrive className="h-4 w-4 text-brand-to" />
              Available for Images
            </div>
            <p className="mt-2 text-2xl font-bold text-foreground">
              {formatBytes(budget.availableBytes)}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <ImageIcon className="h-4 w-4 text-brand-to" />
              Stored Images
            </div>
            <p className="mt-2 text-2xl font-bold text-foreground">
              {imageCount}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Orphaned rows: {orphanCount}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <ImageIcon className="h-4 w-4 text-brand-to" />
              Total Image Bytes
            </div>
            <p className="mt-2 text-2xl font-bold text-foreground">
              {formatBytes(imageBytes)}
            </p>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}

export default function AdminStoragePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading storage metrics...
        </div>
      }
    >
      <StorageContent />
    </Suspense>
  );
}
