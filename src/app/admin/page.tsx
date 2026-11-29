import { Suspense } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  HardDrive,
  IndianRupee,
  Percent,
  Plus,
  Printer,
  QrCode,
  Settings,
} from "lucide-react";
import { getAdminDashboardData } from "@/app/admin/dashboard-queries";
import { AdminShell } from "@/components/AdminShell";
import { OpenStatusBadge } from "@/components/OpenStatusBadge";
import { ProductImage } from "@/components/ProductImage";
import { requireAdmin } from "@/lib/admin-auth";

export const metadata = {
  title: "Admin Dashboard",
};

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

async function AdminDashboardContent() {
  const session = await requireAdmin();
  const displayName = session.user?.name || session.user?.email || "Admin";
  const data = await getAdminDashboardData();
  const tz = data.settings.timezone || "Asia/Kolkata";

  const summaryCards = [
    {
      label: "Published",
      value: data.counts.published,
      href: "/admin/products?status=published",
    },
    {
      label: "Draft",
      value: data.counts.draft,
      href: "/admin/products?status=draft",
    },
    {
      label: "Archived",
      value: data.counts.archived,
      href: "/admin/products?status=archived",
    },
    {
      label: "Sold Out",
      value: data.counts.soldOut,
      href: "/admin/products?availability=sold_out",
    },
    {
      label: "Missing Photo",
      value: data.counts.missingPhoto,
      href: "/admin/products?missingPhoto=1&status=all",
      warn: data.counts.missingPhoto > 0,
    },
    {
      label: "Missing Description",
      value: data.counts.missingDescription,
      href: "/admin/products?missingDescription=1&status=all",
      warn: data.counts.missingDescription > 0,
    },
    {
      label: "Featured",
      value: data.counts.featured,
      href: "/admin/featured",
    },
    {
      label: "Categories / Tags",
      value: `${data.counts.categories} / ${data.counts.tags}`,
      href: "/admin/categories",
    },
  ];

  return (
    <AdminShell userName={displayName} userImage={session.user?.image}>
      <div className="space-y-6">
        {/* Header & Quick Actions */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-center sm:p-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Welcome, {displayName}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Overview of {data.settings.name}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/products/new"
              className="brand-gradient-bg inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              Add product
            </Link>
            <Link
              href="/admin/discounts/new"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-muted sm:text-sm"
            >
              <Percent className="h-4 w-4 text-brand-to" />
              Add discount
            </Link>
            <Link
              href="/catalog"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-muted sm:text-sm"
            >
              Open catalog
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/admin/qr"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-muted sm:text-sm"
            >
              <QrCode className="h-4 w-4 text-brand-to" />
              QR poster
            </Link>
            <Link
              href="/catalog/price-list"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-muted sm:text-sm"
            >
              <Printer className="h-4 w-4 text-brand-to" />
              Price list
            </Link>
            <Link
              href="/admin/products/prices"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-muted sm:text-sm"
            >
              <IndianRupee className="h-4 w-4 text-brand-to" />
              Update prices
            </Link>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {summaryCards.map((card) => (
            <Link
              key={card.label}
              href={card.href}
              className="group rounded-2xl border border-border bg-surface p-4 shadow-xs transition-all hover:border-brand-to/40 hover:shadow-sm"
            >
              <p className="text-xs font-medium text-muted-foreground group-hover:text-brand-to">
                {card.label}
              </p>
              <p
                className={`mt-1 text-2xl font-bold ${
                  card.warn ? "text-amber-700" : "text-foreground"
                }`}
              >
                {card.value}
              </p>
            </Link>
          ))}
        </div>

        {/* Active Discounts + Settings & Storage */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Discounts Summary */}
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-foreground">
                Active Discounts
              </h2>
              <Link
                href="/admin/discounts"
                className="text-xs font-semibold text-brand-to hover:underline"
              >
                {data.counts.activeDiscounts} active →
              </Link>
            </div>

            {data.endingSoon.length > 0 ? (
              <div className="mt-3 space-y-2">
                <p className="text-xs font-medium text-amber-800">
                  Ending within 3 days:
                </p>
                <ul className="space-y-1.5 text-xs">
                  {data.endingSoon.map((d) => (
                    <li
                      key={d.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-950"
                    >
                      <Link
                        href={`/admin/discounts/${d.id}/edit`}
                        className="font-semibold hover:underline"
                      >
                        {d.name}
                      </Link>
                      <span>{formatDateTime(d.endsAt, tz)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-3 text-xs text-muted-foreground">
                No active discounts ending in the next 3 days.
              </p>
            )}

            {data.nextScheduled && (
              <div className="mt-4 border-t border-border pt-3 text-xs">
                <span className="text-muted-foreground">Next scheduled: </span>
                <Link
                  href={`/admin/discounts/${data.nextScheduled.id}/edit`}
                  className="font-semibold text-foreground hover:text-brand-to hover:underline"
                >
                  {data.nextScheduled.name}
                </Link>{" "}
                <span className="text-muted-foreground">
                  ({formatDateTime(data.nextScheduled.startsAt, tz)})
                </span>
              </div>
            )}
          </div>

          {/* Storage Usage */}
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-base font-semibold text-foreground">
                <HardDrive className="h-4 w-4 text-brand-to" />
                Storage Usage
              </h2>
              <Link
                href="/admin/storage"
                className="text-xs font-semibold text-brand-to hover:underline"
              >
                Details →
              </Link>
            </div>

            <div className="mt-4 space-y-2">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-foreground">
                  {formatMb(data.storage.usedBytes)} used
                </span>
                <span className="text-muted-foreground">
                  of {data.storage.limitMb} MB ({data.storage.percentUsed}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className={`h-full rounded-full ${
                    data.storage.isWarning80
                      ? "bg-amber-500"
                      : "brand-gradient-bg"
                  }`}
                  style={{ width: `${data.storage.percentUsed}%` }}
                />
              </div>
              {data.storage.isWarning80 && (
                <p className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Storage is above 80% of your limit.
                </p>
              )}
            </div>
          </div>

          {/* Settings Status */}
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-base font-semibold text-foreground">
                <Settings className="h-4 w-4 text-brand-to" />
                Settings Status
              </h2>
              <Link
                href="/admin/settings"
                className="text-xs font-semibold text-brand-to hover:underline"
              >
                Edit →
              </Link>
            </div>

            <div className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Kitchen hours</span>
                <OpenStatusBadge
                  hours={data.settings.openingHours}
                  timezone={tz}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  Accepting enquiries
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold ${
                    data.settings.acceptingEnquiries
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {data.settings.acceptingEnquiries ? "On" : "Paused"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Notice banner</span>
                <span className="font-medium text-foreground">
                  {data.settings.announcementEnabled
                    ? data.settings.announcementEndsAt
                      ? `On (ends ${formatDateTime(
                          data.settings.announcementEndsAt,
                          tz,
                        )})`
                      : "On (no end date)"
                    : "Off"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Recently Edited & Recent Price Changes */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Recently Edited Products */}
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-foreground">
                Recently Edited Products
              </h2>
              <Link
                href="/admin/products"
                className="text-xs font-semibold text-brand-to hover:underline"
              >
                View all →
              </Link>
            </div>

            {data.recentProducts.length === 0 ? (
              <p className="mt-4 text-xs text-muted-foreground">
                No products yet.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {data.recentProducts.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <ProductImage
                        image={p.primaryImage}
                        productName={p.name}
                        size="thumb"
                        width={36}
                        height={36}
                        className="h-9 w-9 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0">
                        <Link
                          href={`/admin/products/${p.id}/edit`}
                          className="block truncate text-sm font-medium text-foreground hover:text-brand-to"
                        >
                          {p.name}
                        </Link>
                        <span className="text-[11px] uppercase text-muted-foreground">
                          {p.status}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatDateTime(p.updatedAt, tz)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Recent Price Changes */}
          <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-foreground">
                Recent Price Changes
              </h2>
              <Link
                href="/admin/products/prices"
                className="text-xs font-semibold text-brand-to hover:underline"
              >
                Bulk prices →
              </Link>
            </div>

            {data.recentPriceChanges.length === 0 ? (
              <p className="mt-4 text-xs text-muted-foreground">
                No price changes recorded yet.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {data.recentPriceChanges.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/admin/products/${c.productId}/edit`}
                        className="block truncate text-sm font-medium text-foreground hover:text-brand-to"
                      >
                        {c.productName}{" "}
                        <span className="font-normal text-muted-foreground">
                          ({c.variantLabel})
                        </span>
                      </Link>
                      <p className="text-muted-foreground">
                        ₹{c.oldPrice} →{" "}
                        <strong className="text-foreground">
                          ₹{c.newPrice}
                        </strong>{" "}
                        / {c.unit}
                      </p>
                    </div>
                    <span className="shrink-0 text-muted-foreground">
                      {formatDateTime(c.changedAt, tz)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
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
