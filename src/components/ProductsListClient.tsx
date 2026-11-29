"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  Ban,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  EyeOff,
  FileEdit,
  Globe,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  duplicateProductAction,
  setProductArchivedAction,
  toggleProductAvailabilityAction,
  toggleProductPublishAction,
} from "@/app/admin/products/actions";
import type {
  ProductAvailabilityFilter,
  ProductListItem,
  ProductSort,
  ProductStatusFilter,
  StatusCounts,
} from "@/app/admin/products/queries";
import { getTagIcon } from "@/lib/tag-icons";

type CategoryOption = {
  id: string;
  name: string;
  parentId: string | null;
  isArchived: boolean;
};

type TagOption = {
  id: string;
  name: string;
  isArchived: boolean;
};

type ProductsListClientProps = {
  items: ProductListItem[];
  counts: StatusCounts;
  totalMatching: number;
  totalPages: number;
  currentPage: number;
  activeStatus: ProductStatusFilter;
  activeQuery: string;
  activeCategoryId: string;
  activeTagId: string;
  activeAvailability: ProductAvailabilityFilter;
  activeSort: ProductSort;
  categories: CategoryOption[];
  tags: TagOption[];
};

const BADGE_LABELS: Record<Exclude<ProductListItem["badge"], "none">, string> = {
  bestseller: "Bestseller",
  must_try: "Must Try",
  new: "New",
};

function StatusIcon({ status }: { status: ProductListItem["status"] }) {
  if (status === "published") {
    return (
      <span
        title="Published"
        aria-label="Published"
        className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"
      >
        <Globe className="h-3.5 w-3.5" />
      </span>
    );
  }
  if (status === "draft") {
    return (
      <span
        title="Draft"
        aria-label="Draft"
        className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-700"
      >
        <FileEdit className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <span
      title="Archived"
      aria-label="Archived"
      className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-surface-muted text-muted-foreground"
    >
      <Archive className="h-3.5 w-3.5" />
    </span>
  );
}

function AvailabilityIcon({
  availability,
}: {
  availability: ProductListItem["availability"];
}) {
  if (availability === "available") {
    return (
      <span
        title="Available"
        aria-label="Available"
        className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
      </span>
    );
  }
  if (availability === "sold_out") {
    return (
      <span
        title="Sold Out"
        aria-label="Sold Out"
        className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-red-50 text-red-700"
      >
        <Ban className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <span
      title="Seasonal"
      aria-label="Seasonal"
      className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-surface-muted text-brand-to"
    >
      <CalendarClock className="h-3.5 w-3.5" />
    </span>
  );
}

export function ProductsListClient({
  items,
  counts,
  totalMatching,
  totalPages,
  currentPage,
  activeStatus,
  activeQuery,
  activeCategoryId,
  activeTagId,
  activeAvailability,
  activeSort,
  categories,
  tags,
}: ProductsListClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchInput, setSearchInput] = useState(activeQuery);
  const [isPending, startTransition] = useTransition();

  function updateParams(updates: Record<string, string | null>, resetPage = true) {
    const next = new URLSearchParams(searchParams.toString());
    if (resetPage) {
      next.delete("page");
    }
    for (const [key, val] of Object.entries(updates)) {
      if (val === null || val === "" || val === "all") {
        if (key === "status" && val === "all") {
          next.set("status", "all");
        } else {
          next.delete(key);
        }
      } else {
        next.set(key, val);
      }
    }
    const qs = next.toString();
    router.replace(qs ? `/admin/products?${qs}` : "/admin/products");
  }

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === activeQuery.trim()) return;
    const timer = setTimeout(() => {
      updateParams({ q: trimmed || null }, true);
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const topCategories = categories.filter((c) => !c.parentId && !c.isArchived);
  const groupsByParent = new Map<string, CategoryOption[]>();
  for (const cat of categories) {
    if (cat.parentId && !cat.isArchived) {
      const list = groupsByParent.get(cat.parentId) ?? [];
      list.push(cat);
      groupsByParent.set(cat.parentId, list);
    }
  }
  const activeTags = tags.filter((t) => !t.isArchived);

  function runQuickAction(
    fn: () => Promise<{ ok: boolean; message?: string; error?: string }>,
  ) {
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) {
        toast.error(res.error ?? "Action failed.");
        return;
      }
      toast.success(res.message ?? "Updated.");
    });
  }

  function renderQuickActions(item: ProductListItem) {
    const isPublished = item.status === "published";
    const isSoldOut = item.availability === "sold_out";
    const isArchived = item.status === "archived";

    return (
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={isPending}
          onClick={() =>
            runQuickAction(() => toggleProductPublishAction({ id: item.id }))
          }
          title={isPublished ? "Unpublish (move to draft)" : "Publish"}
          aria-label={isPublished ? `Unpublish ${item.name}` : `Publish ${item.name}`}
          className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
        >
          {isPublished ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Globe className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          disabled={isPending}
          onClick={() =>
            runQuickAction(() =>
              toggleProductAvailabilityAction({ id: item.id }),
            )
          }
          title={isSoldOut ? "Mark available" : "Mark sold out"}
          aria-label={
            isSoldOut
              ? `Mark ${item.name} available`
              : `Mark ${item.name} sold out`
          }
          className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
        >
          {isSoldOut ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <Ban className="h-4 w-4" />
          )}
        </button>

        <Link
          href={`/admin/products/${item.id}/edit`}
          title="Edit product"
          aria-label={`Edit ${item.name}`}
          className="inline-flex items-center justify-center rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          <Pencil className="h-4 w-4" />
        </Link>

        <button
          type="button"
          disabled={isPending}
          onClick={() =>
            runQuickAction(() => duplicateProductAction({ id: item.id }))
          }
          title="Duplicate product"
          aria-label={`Duplicate ${item.name}`}
          className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
        >
          <Copy className="h-4 w-4" />
        </button>

        <button
          type="button"
          disabled={isPending}
          onClick={() =>
            runQuickAction(() =>
              setProductArchivedAction({ id: item.id }, !isArchived),
            )
          }
          title={isArchived ? "Restore product" : "Archive product"}
          aria-label={
            isArchived ? `Restore ${item.name}` : `Archive ${item.name}`
          }
          className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
        >
          {isArchived ? (
            <RotateCcw className="h-4 w-4" />
          ) : (
            <Archive className="h-4 w-4" />
          )}
        </button>
      </div>
    );
  }

  const tabs: Array<{ key: ProductStatusFilter; label: string; count: number }> = [
    { key: "published", label: "Published", count: counts.published },
    { key: "draft", label: "Draft", count: counts.draft },
    { key: "archived", label: "Archived", count: counts.archived },
    { key: "all", label: "All", count: counts.all },
  ];

  const hasActiveFilters =
    Boolean(activeQuery) ||
    Boolean(activeCategoryId) ||
    Boolean(activeTagId) ||
    activeAvailability !== "all";

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Products
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your catalog items, pricing variants, and availability.
          </p>
        </div>

        <Link
          href="/admin/products/new"
          className="brand-gradient-bg inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
        >
          <Plus className="h-4 w-4" />
          Add product
        </Link>
      </div>

      {/* Status Tabs */}
      <div
        role="tablist"
        aria-label="Product status filter"
        className="flex flex-wrap gap-1.5 rounded-2xl border border-border bg-surface p-1.5"
      >
        {tabs.map((tab) => {
          const active = activeStatus === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => updateParams({ status: tab.key }, true)}
              className={
                active
                  ? "brand-gradient-bg inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold text-white shadow-sm sm:text-sm"
                  : "inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground sm:text-sm"
              }
            >
              <span>{tab.label}</span>
              <span
                className={
                  active
                    ? "rounded-md bg-white/20 px-1.5 py-0.5 text-[11px] font-semibold text-white"
                    : "rounded-md bg-surface-muted px-1.5 py-0.5 text-[11px] font-semibold text-muted-foreground"
                }
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search, Filters & Sort */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-surface p-3.5 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative sm:col-span-2 lg:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search name, Gujarati, Hindi, description..."
            aria-label="Search products"
            className="w-full rounded-xl border border-border bg-surface py-2 pr-8 pl-9 text-sm text-foreground outline-none transition-colors focus:border-brand-from"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <select
          value={activeCategoryId}
          onChange={(e) =>
            updateParams({ category: e.target.value || null }, true)
          }
          aria-label="Filter by category"
          className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand-from"
        >
          <option value="">All categories</option>
          {topCategories.map((cat) => {
            const groups = groupsByParent.get(cat.id) ?? [];
            if (groups.length === 0) {
              return (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              );
            }
            return (
              <optgroup key={cat.id} label={cat.name}>
                <option value={cat.id}>All {cat.name}</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>

        <select
          value={activeTagId}
          onChange={(e) => updateParams({ tag: e.target.value || null }, true)}
          aria-label="Filter by tag"
          className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand-from"
        >
          <option value="">All tags</option>
          {activeTags.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-1 lg:grid-cols-1 xl:grid-cols-2">
          <select
            value={activeAvailability}
            onChange={(e) =>
              updateParams({ availability: e.target.value }, true)
            }
            aria-label="Filter by availability"
            className="rounded-xl border border-border bg-surface px-2.5 py-2 text-sm text-foreground outline-none focus:border-brand-from"
          >
            <option value="all">Any stock</option>
            <option value="available">Available</option>
            <option value="sold_out">Sold out</option>
            <option value="seasonal">Seasonal</option>
          </select>

          <select
            value={activeSort}
            onChange={(e) => updateParams({ sort: e.target.value }, true)}
            aria-label="Sort products"
            className="rounded-xl border border-border bg-surface px-2.5 py-2 text-sm text-foreground outline-none focus:border-brand-from"
          >
            <option value="newest">Newest</option>
            <option value="name">Name (A–Z)</option>
            <option value="price_asc">Price (Low–High)</option>
            <option value="price_desc">Price (High–Low)</option>
          </select>
        </div>
      </div>

      {/* Empty State */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-sm sm:p-12">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-brand-to">
            <Package className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-foreground">
            No products found
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {hasActiveFilters
              ? "Try adjusting your search or filters."
              : `No products in "${activeStatus}" status yet.`}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  router.replace(`/admin/products?status=${activeStatus}`);
                }}
                className="cursor-pointer rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-muted"
              >
                Clear filters
              </button>
            )}
            <Link
              href="/admin/products/new"
              className="brand-gradient-bg inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm"
            >
              <Plus className="h-4 w-4" />
              Add product
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Table (>= 640px) */}
          <div className="hidden overflow-x-auto rounded-2xl border border-border bg-surface shadow-sm sm:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Tags</th>
                  <th className="px-4 py-3">State</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-muted/30">
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/products/${item.id}/edit`}
                          className="font-semibold text-foreground hover:text-brand-to"
                        >
                          {item.name}
                        </Link>
                        {item.badge !== "none" && (
                          <span className="rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-semibold text-brand-to">
                            {BADGE_LABELS[item.badge]}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">
                        {item.categoryName}
                      </div>
                      {item.parentCategoryName && (
                        <div className="text-xs text-muted-foreground">
                          {item.parentCategoryName}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-foreground">
                          {item.defaultPrice ? `₹${item.defaultPrice}` : "—"}
                        </span>
                        {item.variantCount > 1 && (
                          <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                            +{item.variantCount - 1} more
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {item.tags.map((t) => {
                          const Icon = getTagIcon(t.icon);
                          return (
                            <span
                              key={t.id}
                              className="inline-flex items-center gap-1 rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-foreground"
                            >
                              <Icon className="h-3 w-3 text-brand-to" />
                              {t.name}
                            </span>
                          );
                        })}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <StatusIcon status={item.status} />
                        <AvailabilityIcon availability={item.availability} />
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        {renderQuickActions(item)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards (< 640px) */}
          <div className="space-y-3 sm:hidden">
            {items.map((item) => (
              <div
                key={item.id}
                className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/admin/products/${item.id}/edit`}
                        className="truncate text-base font-semibold text-foreground"
                      >
                        {item.name}
                      </Link>
                      {item.badge !== "none" && (
                        <span className="rounded-md bg-surface-muted px-2 py-0.5 text-[10px] font-semibold text-brand-to">
                          {BADGE_LABELS[item.badge]}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs font-medium text-foreground">
                      {item.categoryName}
                    </div>
                    {item.parentCategoryName && (
                      <div className="text-[11px] text-muted-foreground">
                        {item.parentCategoryName}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <StatusIcon status={item.status} />
                    <AvailabilityIcon availability={item.availability} />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-foreground">
                      {item.defaultPrice ? `₹${item.defaultPrice}` : "—"}
                    </span>
                    {item.variantCount > 1 && (
                      <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                        +{item.variantCount - 1} more
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {item.tags.map((t) => {
                      const Icon = getTagIcon(t.icon);
                      return (
                        <span
                          key={t.id}
                          className="inline-flex items-center gap-1 rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-foreground"
                        >
                          <Icon className="h-3 w-3 text-brand-to" />
                          {t.name}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end border-t border-border pt-2">
                  {renderQuickActions(item)}
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-2xl border border-border bg-surface px-4 py-3 text-sm">
              <span className="text-xs text-muted-foreground sm:text-sm">
                Page {currentPage} of {totalPages} ({totalMatching} total)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() =>
                    updateParams({ page: String(currentPage - 1) }, false)
                  }
                  aria-label="Previous page"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() =>
                    updateParams({ page: String(currentPage + 1) }, false)
                  }
                  aria-label="Next page"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
