"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  deleteDiscountAction,
  duplicateDiscountAction,
  toggleDiscountEnabledAction,
} from "@/app/admin/discounts/actions";
import type {
  AdminDiscountListItem,
  AdminDiscountStatus,
} from "@/app/admin/discounts/queries";

type DiscountsListClientProps = {
  items: AdminDiscountListItem[];
  timezone: string;
};

type TabKey = AdminDiscountStatus | "all";

function formatWindowDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function DiscountsListClient({
  items,
  timezone,
}: DiscountsListClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("active");
  const [confirmDelete, setConfirmDelete] =
    useState<AdminDiscountListItem | null>(null);
  const [isPending, startTransition] = useTransition();

  const counts = {
    active: items.filter((i) => i.status === "active").length,
    scheduled: items.filter((i) => i.status === "scheduled").length,
    expired: items.filter((i) => i.status === "expired").length,
    all: items.length,
  };

  const filtered =
    tab === "all" ? items : items.filter((item) => item.status === tab);

  function handleToggleEnabled(item: AdminDiscountListItem) {
    startTransition(async () => {
      const res = await toggleDiscountEnabledAction({
        id: item.id,
        isEnabled: !item.isEnabled,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  function handleDuplicate(item: AdminDiscountListItem) {
    startTransition(async () => {
      const res = await duplicateDiscountAction({ id: item.id });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  function executeDelete(item: AdminDiscountListItem) {
    startTransition(async () => {
      const res = await deleteDiscountAction({ id: item.id });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setConfirmDelete(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Discounts &amp; Offers
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Schedule percent or flat offers. Window times use{" "}
            <span className="font-medium text-foreground">{timezone}</span>.
          </p>
        </div>
        <Link
          href="/admin/discounts/new"
          className="brand-gradient-bg inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
        >
          <Plus className="h-4 w-4" />
          New Discount
        </Link>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(
          [
            { key: "active", label: "Active" },
            { key: "scheduled", label: "Scheduled" },
            { key: "expired", label: "Expired" },
            { key: "all", label: "All" },
          ] as const
        ).map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                active
                  ? "brand-gradient-bg text-white shadow-xs"
                  : "border border-border bg-surface text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label} ({counts[t.key]})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
          <p className="text-sm font-medium text-foreground">
            No {tab === "all" ? "" : tab} discounts found.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Create a discount to highlight seasonal or festival offers on the
            catalog.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const valueLabel =
              item.type === "percent"
                ? `${item.value.replace(/\.00$/, "")}% OFF`
                : `₹${item.value.replace(/\.00$/, "")} OFF`;

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-4 shadow-xs sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/discounts/${item.id}/edit`}
                      className="text-base font-semibold text-foreground hover:text-brand-to"
                    >
                      {item.name}
                    </Link>
                    <span className="rounded-md bg-brand-to/10 px-2 py-0.5 text-xs font-bold text-brand-to">
                      {valueLabel}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase ${
                        item.status === "active"
                          ? "bg-emerald-50 text-emerald-700"
                          : item.status === "scheduled"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-surface-muted text-muted-foreground"
                      }`}
                    >
                      {item.status}
                    </span>
                    {!item.isEnabled && (
                      <span className="rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                        Disabled
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground">
                    Scope: <strong className="text-foreground">{item.scopeSummary}</strong> ·{" "}
                    Variants:{" "}
                    <strong className="text-foreground">
                      {item.variantScope === "label"
                        ? item.variantLabel
                        : item.variantScope}
                    </strong>{" "}
                    · Affected products:{" "}
                    <strong className="text-foreground">{item.affectedCount}</strong>
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {formatWindowDate(item.startsAt, timezone)} →{" "}
                    {item.endsAt
                      ? formatWindowDate(item.endsAt, timezone)
                      : "No end date"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.isEnabled}
                    aria-label={`Toggle ${item.name}`}
                    disabled={isPending}
                    onClick={() => handleToggleEnabled(item)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-50 ${
                      item.isEnabled ? "bg-emerald-600" : "bg-border"
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition ${
                        item.isEnabled ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>

                  <Link
                    href={`/admin/discounts/${item.id}/edit`}
                    aria-label={`Edit ${item.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                  >
                    <Pencil className="h-4 w-4" />
                  </Link>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDuplicate(item)}
                    aria-label={`Duplicate ${item.name}`}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground disabled:opacity-50"
                  >
                    <Copy className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      if (item.status === "active" && item.isEnabled) {
                        setConfirmDelete(item);
                      } else {
                        executeDelete(item);
                      }
                    }}
                    aria-label={`Delete ${item.name}`}
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-muted-foreground hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 shadow-lg">
            <h2 className="text-lg font-semibold text-foreground">
              Delete active discount?
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              &ldquo;{confirmDelete.name}&rdquo; is currently active on the
              public catalog. Deleting it will immediately restore regular
              prices.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setConfirmDelete(null)}
                className="cursor-pointer rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => executeDelete(confirmDelete)}
                className="cursor-pointer rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {isPending ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
