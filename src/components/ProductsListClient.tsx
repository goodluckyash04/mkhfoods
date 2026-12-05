"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Ban,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileEdit,
  Globe,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/AdminPageHeader";
import {
  bulkAddOptionAction,
  duplicateProductAction,
  reorderProductsInCategoryAction,
  setProductArchivedAction,
  toggleProductAvailabilityAction,
  toggleProductFeaturedAction,
  toggleProductPublishAction,
} from "@/app/admin/products/actions";
import {
  bulkProductAction,
  type BulkProductActionInput,
} from "@/app/admin/products/bulk-actions";
import type {
  ProductAvailabilityFilter,
  ProductListItem,
  ProductSort,
  ProductStatusFilter,
  StatusCounts,
} from "@/app/admin/products/queries";
import { ProductImage } from "@/components/ProductImage";
import { ProductRowMenu } from "@/components/ProductRowMenu";
import { SortableItem } from "@/components/SortableItem";
import {
  getColumnAriaSort,
  nextColumnSort,
  SORT_DROPDOWN_OPTIONS,
  type SortColumn,
} from "@/lib/admin-product-sort";
import { moveItemById } from "@/lib/reindex";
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
  missingCounts: { missingPhoto: number; missingDescription: number };
  matchingIds: string[];
  totalMatching: number;
  totalPages: number;
  currentPage: number;
  activeStatus: ProductStatusFilter;
  activeQuery: string;
  activeCategoryId: string;
  activeTagId: string;
  activeAvailability: ProductAvailabilityFilter;
  activeMissingPhoto: boolean;
  activeMissingDescription: boolean;
  activeSort: ProductSort;
  categories: CategoryOption[];
  tags: TagOption[];
};

const BADGE_LABELS: Record<Exclude<ProductListItem["badge"], "none">, string> = {
  bestseller: "Bestseller",
  must_try: "Must Try",
  new: "New",
};

function StatusBadge({ status }: { status: ProductListItem["status"] }) {
  if (status === "published") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700">
        <Globe className="h-3 w-3" aria-hidden="true" />
        Published
      </span>
    );
  }
  if (status === "draft") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700">
        <FileEdit className="h-3 w-3" aria-hidden="true" />
        Draft
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-surface-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
      <Archive className="h-3 w-3" aria-hidden="true" />
      Archived
    </span>
  );
}

function AvailabilityBadge({
  availability,
}: {
  availability: ProductListItem["availability"];
}) {
  if (availability === "available") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Available
      </span>
    );
  }
  if (availability === "sold_out") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-1.5 py-0.5 text-[11px] font-medium text-red-700">
        <Ban className="h-3 w-3" aria-hidden="true" />
        Sold Out
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-surface-muted px-1.5 py-0.5 text-[11px] font-medium text-brand-to">
      <CalendarClock className="h-3 w-3" aria-hidden="true" />
      Seasonal
    </span>
  );
}

export function ProductsListClient({
  items,
  counts,
  missingCounts,
  matchingIds,
  totalMatching,
  totalPages,
  currentPage,
  activeStatus,
  activeQuery,
  activeCategoryId,
  activeTagId,
  activeAvailability,
  activeMissingPhoto,
  activeMissingDescription,
  activeSort,
  categories,
  tags,
}: ProductsListClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const listQueryString = searchParams.toString();
  const returnToUrl = listQueryString
    ? `/admin/products?${listQueryString}`
    : "/admin/products";
  const editHref = (productId: string) =>
    `/admin/products/${productId}/edit?returnTo=${encodeURIComponent(returnToUrl)}`;
  const [searchInput, setSearchInput] = useState(activeQuery);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectAllMatching, setSelectAllMatching] = useState(false);
  const [bulkModal, setBulkModal] = useState<{
    type: BulkProductActionInput["type"] | "add_option";
    label: string;
  } | null>(null);
  const [bulkAvailability, setBulkAvailability] = useState<
    "available" | "sold_out" | "seasonal"
  >("available");
  const [bulkCategoryId, setBulkCategoryId] = useState("");
  const [bulkTagId, setBulkTagId] = useState("");
  const [bulkOptionLabel, setBulkOptionLabel] = useState("");
  const [bulkOptionPrice, setBulkOptionPrice] = useState("0");
  const [bulkOptionMode, setBulkOptionMode] = useState<"per_unit" | "flat">(
    "per_unit",
  );
  const [reorderItems, setReorderItems] = useState(items);
  const [prevItemsProp, setPrevItemsProp] = useState(items);
  if (items !== prevItemsProp) {
    setPrevItemsProp(items);
    setReorderItems(items);
  }
  const [isPending, startTransition] = useTransition();
  const [reorderOpen, setReorderOpen] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const mobileFilterButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileFilterSheetRef = useRef<HTMLDivElement | null>(null);

  const canReorder = Boolean(activeCategoryId) && activeSort === "order";
  const isReorderMode = canReorder && reorderOpen;
  const reorderDisabledReason =
    !activeCategoryId && activeSort !== "order"
      ? "Filter by one category or group and reset sort to Manual order to reorder."
      : !activeCategoryId
        ? "Filter by a single category or group to enable drag-and-drop reordering."
        : "Reset sort to Manual order (click active sort column again or pick Manual order) to reorder.";

  useEffect(() => {
    if (!mobileFilterOpen) return;
    const sheetEl = mobileFilterSheetRef.current;
    const focusables = sheetEl
      ? Array.from(
          sheetEl.querySelectorAll<HTMLElement>(
            'button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        )
      : [];
    focusables[0]?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileFilterOpen(false);
        mobileFilterButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileFilterOpen]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  function saveProductOrder(nextList: ProductListItem[], previousList: ProductListItem[]) {
    if (!activeCategoryId) return;
    setReorderItems(nextList);
    startTransition(async () => {
      const res = await reorderProductsInCategoryAction({
        categoryId: activeCategoryId,
        orderedIds: nextList.map((i) => i.id),
      });
      if (!res.ok) {
        setReorderItems(previousList);
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
    });
  }

  function handleProductDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const previous = reorderItems;
    const next = moveItemById(reorderItems, String(active.id), String(over.id));
    saveProductOrder(next, previous);
  }

  function handleProductMoveStep(index: number, direction: "up" | "down") {
    const targetIdx = direction === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= reorderItems.length) return;
    const previous = reorderItems;
    const next = moveItemById(
      reorderItems,
      reorderItems[index].id,
      reorderItems[targetIdx].id,
    );
    saveProductOrder(next, previous);
  }

  const pageIds = items.map((i) => i.id);
  const effectiveSelectedIds = selectAllMatching
    ? matchingIds
    : selectedIds.filter((id) => pageIds.includes(id));
  const allOnPageSelected =
    pageIds.length > 0 &&
    pageIds.every((id) => effectiveSelectedIds.includes(id));

  function toggleRowSelection(id: string) {
    setSelectAllMatching(false);
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function togglePageSelection() {
    setSelectAllMatching(false);
    if (allOnPageSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(pageIds);
    }
  }

  function clearSelection() {
    setSelectAllMatching(false);
    setSelectedIds([]);
  }

  function executeBulkAction() {
    if (!bulkModal || effectiveSelectedIds.length === 0) return;

    if (bulkModal.type === "add_option") {
      if (!bulkOptionLabel.trim()) {
        toast.error("Please enter an option label.");
        return;
      }
      startTransition(async () => {
        const res = await bulkAddOptionAction({
          productIds: effectiveSelectedIds,
          label: bulkOptionLabel.trim(),
          extraPrice: bulkOptionPrice || "0",
          pricingMode: bulkOptionMode,
        });
        if (!res.ok) {
          toast.error(res.error);
          return;
        }
        toast.success(res.message);
        setBulkModal(null);
        setBulkOptionLabel("");
        setBulkOptionPrice("0");
        setBulkOptionMode("per_unit");
        clearSelection();
        router.refresh();
      });
      return;
    }

    let payload: BulkProductActionInput;
    switch (bulkModal.type) {
      case "publish":
      case "unpublish":
      case "archive":
      case "restore":
      case "feature":
      case "unfeature":
        payload = { type: bulkModal.type, ids: effectiveSelectedIds };
        break;
      case "availability":
        payload = {
          type: "availability",
          ids: effectiveSelectedIds,
          availability: bulkAvailability,
        };
        break;
      case "move_category":
        if (!bulkCategoryId) {
          toast.error("Please select a target category or group.");
          return;
        }
        payload = {
          type: "move_category",
          ids: effectiveSelectedIds,
          categoryId: bulkCategoryId,
        };
        break;
      case "add_tag":
      case "remove_tag":
        if (!bulkTagId) {
          toast.error("Please select a tag.");
          return;
        }
        payload = {
          type: bulkModal.type,
          ids: effectiveSelectedIds,
          tagId: bulkTagId,
        };
        break;
    }

    startTransition(async () => {
      const res = await bulkProductAction(payload);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setBulkModal(null);
      clearSelection();
      router.refresh();
    });
  }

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

  function handleRowClick(
    event: React.MouseEvent<HTMLElement>,
    productId: string,
  ) {
    const target = event.target as HTMLElement | null;
    if (
      target?.closest(
        'a, button, input, select, textarea, label, [data-row-interactive="true"]',
      )
    ) {
      return;
    }
    router.push(editHref(productId));
  }

  function renderSortableHeader(label: string, column: SortColumn) {
    const ariaSort = getColumnAriaSort(activeSort, column);
    const nextSort = nextColumnSort(activeSort, column);
    return (
      <th aria-sort={ariaSort} className="px-4 py-3">
        <button
          type="button"
          onClick={() =>
            updateParams(
              { sort: nextSort === "order" ? null : nextSort },
              true,
            )
          }
          className={`inline-flex cursor-pointer items-center gap-1 rounded-md py-0.5 text-left text-xs font-semibold uppercase tracking-wide transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from ${
            ariaSort !== "none" ? "text-brand-to" : "text-muted-foreground"
          }`}
        >
          <span>{label}</span>
          {ariaSort === "ascending" ? (
            <ArrowUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : ariaSort === "descending" ? (
            <ArrowDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <ArrowUpDown
              className="h-3 w-3 shrink-0 opacity-45"
              aria-hidden="true"
            />
          )}
        </button>
      </th>
    );
  }

  function renderQuickActions(item: ProductListItem) {
    const isPublished = item.status === "published";
    const isArchived = item.status === "archived";

    return (
      <div className="flex items-center gap-1" data-row-interactive="true">
        <button
          type="button"
          disabled={isPending || (!isPublished && !item.isFeatured)}
          onClick={() =>
            runQuickAction(() => toggleProductFeaturedAction({ id: item.id }))
          }
          title={
            item.isFeatured
              ? "Remove from featured"
              : isPublished
                ? "Feature on home page"
                : "Publish to feature"
          }
          aria-label={
            item.isFeatured
              ? `Unfeature ${item.name}`
              : `Feature ${item.name}`
          }
          className={`inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40 sm:h-9 sm:w-9 sm:rounded-lg ${
            item.isFeatured
              ? "text-amber-500"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Star
            className="h-4 w-4"
            fill={item.isFeatured ? "currentColor" : "none"}
          />
        </button>

        <ProductRowMenu
          item={item}
          editHref={editHref(item.id)}
          isPending={isPending}
          onTogglePublish={() =>
            runQuickAction(() => toggleProductPublishAction({ id: item.id }))
          }
          onToggleAvailability={() =>
            runQuickAction(() =>
              toggleProductAvailabilityAction({ id: item.id }),
            )
          }
          onDuplicate={() =>
            runQuickAction(() => duplicateProductAction({ id: item.id }))
          }
          onToggleArchive={() =>
            runQuickAction(() =>
              setProductArchivedAction({ id: item.id }, !isArchived),
            )
          }
        />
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
    activeAvailability !== "all" ||
    activeMissingPhoto ||
    activeMissingDescription;

  const mobileFilterCount =
    (activeCategoryId ? 1 : 0) +
    (activeTagId ? 1 : 0) +
    (activeAvailability !== "all" ? 1 : 0) +
    (activeMissingPhoto ? 1 : 0) +
    (activeMissingDescription ? 1 : 0) +
    (activeSort !== "order" ? 1 : 0);

  function clearMobileFilters() {
    updateParams(
      {
        category: null,
        tag: null,
        availability: null,
        missingPhoto: null,
        missingDescription: null,
        sort: null,
      },
      true,
    );
  }

  function renderSearchField() {
    return (
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search name, Gujarati, Hindi..."
          aria-label="Search products"
          className="min-h-[44px] w-full rounded-xl border border-border bg-surface py-2 pr-8 pl-9 text-sm text-foreground outline-none transition-colors focus:border-brand-from sm:min-h-0"
        />
        {searchInput && (
          <button
            type="button"
            onClick={() => setSearchInput("")}
            aria-label="Clear search"
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  }

  function renderCategorySelect(fullWidth = false) {
    return (
      <select
        value={activeCategoryId}
        onChange={(e) =>
          updateParams({ category: e.target.value || null }, true)
        }
        aria-label="Filter by category"
        className={`rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand-from ${
          fullWidth ? "min-h-[44px] w-full" : ""
        }`.trim()}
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
    );
  }

  function renderTagSelect(fullWidth = false) {
    return (
      <select
        value={activeTagId}
        onChange={(e) => updateParams({ tag: e.target.value || null }, true)}
        aria-label="Filter by tag"
        className={`rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand-from ${
          fullWidth ? "min-h-[44px] w-full" : ""
        }`.trim()}
      >
        <option value="">All tags</option>
        {activeTags.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
    );
  }

  function renderAvailabilitySelect(fullWidth = false) {
    return (
      <select
        value={activeAvailability}
        onChange={(e) => updateParams({ availability: e.target.value }, true)}
        aria-label="Filter by availability"
        className={`rounded-xl border border-border bg-surface px-2.5 py-2 text-sm text-foreground outline-none focus:border-brand-from ${
          fullWidth ? "min-h-[44px] w-full px-3" : ""
        }`.trim()}
      >
        <option value="all">Any stock</option>
        <option value="available">Available</option>
        <option value="sold_out">Sold out</option>
        <option value="seasonal">Seasonal</option>
      </select>
    );
  }

  function renderSortSelect(fullWidth = false) {
    return (
      <select
        value={activeSort}
        onChange={(e) =>
          updateParams(
            { sort: e.target.value === "order" ? null : e.target.value },
            true,
          )
        }
        aria-label="Sort products"
        className={`rounded-xl border border-border bg-surface px-2.5 py-2 text-sm text-foreground outline-none focus:border-brand-from ${
          fullWidth ? "min-h-[44px] w-full px-3" : ""
        }`.trim()}
      >
        {SORT_DROPDOWN_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    );
  }

  function renderCompletenessButtons() {
    return (
      <>
        <button
          type="button"
          onClick={() =>
            updateParams(
              { missingPhoto: activeMissingPhoto ? null : "1" },
              true,
            )
          }
          aria-pressed={activeMissingPhoto}
          className={
            activeMissingPhoto
              ? "brand-gradient-bg inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white shadow-sm"
              : "inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-surface-muted hover:text-foreground"
          }
        >
          Missing photo ({missingCounts.missingPhoto})
        </button>

        <button
          type="button"
          onClick={() =>
            updateParams(
              { missingDescription: activeMissingDescription ? null : "1" },
              true,
            )
          }
          aria-pressed={activeMissingDescription}
          className={
            activeMissingDescription
              ? "brand-gradient-bg inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white shadow-sm"
              : "inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-surface-muted hover:text-foreground"
          }
        >
          Missing description ({missingCounts.missingDescription})
        </button>
      </>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <AdminPageHeader
        title="Products"
        description="Manage your catalog items, pricing variants, and availability."
        primaryAction={{
          label: "Add product",
          href: "/admin/products/new",
          icon: <Plus className="h-4 w-4" />,
        }}
        secondaryActions={
          <>
            <a
              href={
                searchParams.toString()
                  ? `/admin/products/export?${searchParams.toString()}`
                  : "/admin/products/export?status=published"
              }
              download
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted sm:text-sm"
            >
              <Download className="h-4 w-4 text-brand-to" aria-hidden="true" />
              Export CSV
            </a>
            <Link
              href="/admin/products/prices"
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted sm:text-sm"
            >
              Bulk prices
            </Link>
          </>
        }
      />

      {/* Status Tabs */}
      <div
        role="tablist"
        aria-label="Product status filter"
        className="flex flex-wrap gap-1 rounded-2xl border border-border bg-surface p-1 sm:gap-1.5 sm:p-1.5"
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
                  ? "brand-gradient-bg inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm"
                  : "inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground sm:gap-2 sm:px-3.5 sm:py-2 sm:text-sm"
              }
            >
              <span>{tab.label}</span>
              <span
                className={
                  active
                    ? "rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold text-white sm:text-[11px]"
                    : "rounded-md bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground sm:text-[11px]"
                }
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Mobile Compact Search + Filters Trigger (< 640px) */}
      <div className="space-y-2 sm:hidden">
        <div className="flex items-center gap-2">
          {renderSearchField()}
          <button
            ref={mobileFilterButtonRef}
            type="button"
            onClick={() => setMobileFilterOpen(true)}
            aria-expanded={mobileFilterOpen}
            aria-haspopup="dialog"
            className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-foreground shadow-xs hover:bg-surface-muted"
          >
            <SlidersHorizontal
              className="h-4 w-4 text-brand-to"
              aria-hidden="true"
            />
            <span>Filters</span>
            {mobileFilterCount > 0 && (
              <span className="brand-gradient-bg inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold text-white">
                {mobileFilterCount}
              </span>
            )}
          </button>
        </div>

        {(mobileFilterCount > 0 || isReorderMode) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {isReorderMode && (
              <button
                type="button"
                onClick={() => setReorderOpen(false)}
                className="brand-gradient-bg inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
                Done reordering
              </button>
            )}
            {mobileFilterCount > 0 && (
              <button
                type="button"
                onClick={clearMobileFilters}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                Clear {mobileFilterCount} filter
                {mobileFilterCount === 1 ? "" : "s"}
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Desktop Search & Filters (>= 640px) */}
      <div className="hidden gap-3 rounded-2xl border border-border bg-surface p-3.5 shadow-sm sm:grid sm:grid-cols-2 lg:grid-cols-5">
        <div className="sm:col-span-2 lg:col-span-2">{renderSearchField()}</div>
        {renderCategorySelect()}
        {renderTagSelect()}
        {renderAvailabilitySelect()}

        {/* Data completeness filter chips & Reorder mode toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2 lg:col-span-5">
          <div className="flex flex-wrap items-center gap-2">
            {renderCompletenessButtons()}

            {activeSort !== "order" && (
              <button
                type="button"
                onClick={() => updateParams({ sort: null }, true)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-brand-to/30 bg-surface-muted px-2.5 py-1.5 text-xs font-medium text-brand-to hover:bg-surface"
              >
                Reset to Manual order
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            className="group relative inline-flex"
            tabIndex={canReorder ? undefined : 0}
            aria-describedby={canReorder ? undefined : "reorder-disabled-tip"}
            title={canReorder ? undefined : reorderDisabledReason}
          >
            <button
              type="button"
              disabled={!canReorder}
              onClick={() => setReorderOpen((v) => !v)}
              className={
                isReorderMode
                  ? "brand-gradient-bg inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white shadow-sm"
                  : "inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
              }
            >
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              {isReorderMode ? "Done reordering" : "Reorder products"}
            </button>
            {!canReorder && (
              <span
                id="reorder-disabled-tip"
                role="tooltip"
                className="pointer-events-none absolute top-full right-0 z-30 mt-1.5 hidden w-64 rounded-xl border border-border bg-foreground px-3 py-2 text-[11px] font-medium text-white shadow-lg group-hover:block group-focus-within:block"
              >
                {reorderDisabledReason}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Sticky Bulk Action Bar */}
      {effectiveSelectedIds.length > 0 && (
        <div className="sticky top-16 z-20 space-y-2 rounded-2xl border border-brand-from/40 bg-surface p-3 shadow-md md:top-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="brand-gradient-bg rounded-lg px-2.5 py-1 text-xs font-semibold text-white">
                {effectiveSelectedIds.length} selected
              </span>
              {allOnPageSelected &&
                !selectAllMatching &&
                totalMatching > items.length && (
                  <button
                    type="button"
                    onClick={() => setSelectAllMatching(true)}
                    className="cursor-pointer text-xs font-semibold text-brand-to hover:underline"
                  >
                    Select all {Math.min(totalMatching, 500)} matching filters
                    {totalMatching > 500 ? " (cap 500)" : ""}
                  </button>
                )}
            </div>

            <button
              type="button"
              onClick={clearSelection}
              className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Clear selection
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() =>
                setBulkModal({ type: "publish", label: "Publish" })
              }
              className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Publish
            </button>
            <button
              type="button"
              onClick={() =>
                setBulkModal({ type: "unpublish", label: "Unpublish (Draft)" })
              }
              className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Unpublish
            </button>
            <button
              type="button"
              onClick={() =>
                setBulkModal({ type: "archive", label: "Archive" })
              }
              className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Archive
            </button>
            <button
              type="button"
              onClick={() =>
                setBulkModal({ type: "restore", label: "Restore to Draft" })
              }
              className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Restore
            </button>
            <button
              type="button"
              onClick={() =>
                setBulkModal({
                  type: "availability",
                  label: "Set Availability",
                })
              }
              className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Availability
            </button>
            <button
              type="button"
              onClick={() =>
                setBulkModal({
                  type: "move_category",
                  label: "Move to Category",
                })
              }
              className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Move category
            </button>
            <button
              type="button"
              onClick={() =>
                setBulkModal({ type: "add_tag", label: "Add Tag" })
              }
              className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Add tag
            </button>
            <button
              type="button"
              onClick={() =>
                setBulkModal({ type: "remove_tag", label: "Remove Tag" })
              }
              className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Remove tag
            </button>
            <button
              type="button"
              onClick={() =>
                setBulkModal({
                  type: "add_option",
                  label: "Add Option to Selected",
                })
              }
              className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Add option
            </button>
            <button
              type="button"
              onClick={() =>
                setBulkModal({
                  type: "feature",
                  label: "Feature Selected Products",
                })
              }
              className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Feature
            </button>
            <button
              type="button"
              onClick={() =>
                setBulkModal({
                  type: "unfeature",
                  label: "Unfeature Selected Products",
                })
              }
              className="cursor-pointer rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Unfeature
            </button>
            <button
              type="button"
              onClick={() =>
                router.push(
                  `/admin/discounts/new?productIds=${encodeURIComponent(
                    effectiveSelectedIds.join(","),
                  )}`,
                )
              }
              className="cursor-pointer rounded-lg border border-brand-to/40 bg-brand-to/10 px-2.5 py-1.5 text-xs font-semibold text-brand-to hover:bg-brand-to/20"
            >
              Apply discount
            </button>
            <Link
              href={`/admin/products/prices?ids=${encodeURIComponent(
                effectiveSelectedIds.join(","),
              )}`}
              className="brand-gradient-bg inline-flex items-center rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white"
            >
              Bulk prices
            </Link>
          </div>
        </div>
      )}

      {/* Reorder Mode View */}
      {isReorderMode && reorderItems.length > 0 ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleProductDragEnd}
        >
          <SortableContext
            items={reorderItems.map((i) => i.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2">
              {reorderItems.map((item, idx) => (
                <SortableItem
                  key={item.id}
                  id={item.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3 shadow-sm"
                >
                  {(dragHandle) => (
                    <>
                      <div className="flex min-w-0 items-center gap-2.5">
                        {dragHandle}
                        <ProductImage
                          image={item.primaryImage}
                          productName={item.name}
                          size="thumb"
                          priority={idx === 0}
                          width={40}
                          height={40}
                          className="h-10 w-10 shrink-0 rounded-xl object-cover text-sm"
                        />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-foreground">
                            {item.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {item.categoryName}
                            {item.defaultPrice ? ` · ₹${item.defaultPrice}` : ""}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          disabled={isPending || idx === 0}
                          onClick={() => handleProductMoveStep(idx, "up")}
                          title="Move up"
                          aria-label={`Move ${item.name} up`}
                          className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-surface-muted hover:text-foreground disabled:opacity-30"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={isPending || idx === reorderItems.length - 1}
                          onClick={() => handleProductMoveStep(idx, "down")}
                          title="Move down"
                          aria-label={`Move ${item.name} down`}
                          className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-surface-muted hover:text-foreground disabled:opacity-30"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                      </div>
                    </>
                  )}
                </SortableItem>
              ))}
            </div>
          </SortableContext>
        </DndContext>
      ) : items.length === 0 ? (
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
                  <th className="w-10 px-3 py-3">
                    <input
                      type="checkbox"
                      checked={allOnPageSelected}
                      onChange={togglePageSelection}
                      aria-label="Select all products on this page"
                      className="h-4 w-4 cursor-pointer accent-brand-to"
                    />
                  </th>
                  {renderSortableHeader("Name", "name")}
                  {renderSortableHeader("Category", "category")}
                  {renderSortableHeader("Price", "price")}
                  <th className="px-4 py-3">Tags</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item, idx) => (
                  <tr
                    key={item.id}
                    onClick={(e) => handleRowClick(e, item.id)}
                    className="cursor-pointer transition-colors hover:bg-surface-muted/40"
                  >
                    <td className="px-3 py-3" data-row-interactive="true">
                      <input
                        type="checkbox"
                        checked={effectiveSelectedIds.includes(item.id)}
                        onChange={() => toggleRowSelection(item.id)}
                        aria-label={`Select ${item.name}`}
                        className="h-4 w-4 cursor-pointer accent-brand-to"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <ProductImage
                          image={item.primaryImage}
                          productName={item.name}
                          size="thumb"
                          priority={idx === 0}
                          width={44}
                          height={44}
                          className="h-11 w-11 shrink-0 rounded-xl object-cover text-sm"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link
                              href={editHref(item.id)}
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
                          <div className="flex flex-wrap items-center gap-1.5">
                            <AvailabilityBadge availability={item.availability} />
                            {activeStatus === "all" && (
                              <StatusBadge status={item.status} />
                            )}
                          </div>
                        </div>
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

                    <td className="px-4 py-3" data-row-interactive="true">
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
            <div className="flex items-center justify-between rounded-xl border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={allOnPageSelected}
                  onChange={togglePageSelection}
                  className="h-4 w-4 accent-brand-to"
                />
                Select all on page
              </label>
              <span>{items.length} shown</span>
            </div>
            {items.map((item, idx) => (
              <div
                key={item.id}
                onClick={(e) => handleRowClick(e, item.id)}
                className="cursor-pointer space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-3">
                    <input
                      type="checkbox"
                      checked={effectiveSelectedIds.includes(item.id)}
                      onChange={() => toggleRowSelection(item.id)}
                      aria-label={`Select ${item.name}`}
                      className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-brand-to"
                    />
                    <ProductImage
                      image={item.primaryImage}
                      productName={item.name}
                      size="thumb"
                      priority={idx === 0}
                      width={48}
                      height={48}
                      className="h-12 w-12 shrink-0 rounded-xl object-cover text-base"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={editHref(item.id)}
                          className="truncate text-base font-semibold text-foreground hover:text-brand-to"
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
                        {item.parentCategoryName && (
                          <span className="font-normal text-muted-foreground">
                            {" "}· {item.parentCategoryName}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <AvailabilityBadge availability={item.availability} />
                        {activeStatus === "all" && (
                          <StatusBadge status={item.status} />
                        )}
                      </div>
                    </div>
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
                </div>

                {item.tags.length > 0 && (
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
                )}

                <div
                  className="flex justify-end border-t border-border pt-2"
                  data-row-interactive="true"
                >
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

      {/* Bulk Action Confirmation Modal */}
      {bulkModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bulk-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-lg">
            <h2
              id="bulk-modal-title"
              className="text-lg font-semibold text-foreground"
            >
              {bulkModal.label} ({effectiveSelectedIds.length} product
              {effectiveSelectedIds.length === 1 ? "" : "s"})
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {bulkModal.type === "publish"
                ? "Selected draft products will be published. Any archived products in the selection will be skipped."
                : "This change will be applied atomically to all selected products."}
            </p>

            {bulkModal.type === "availability" && (
              <div className="mt-4">
                <label className="block text-xs font-medium text-foreground">
                  Availability
                </label>
                <select
                  value={bulkAvailability}
                  onChange={(e) =>
                    setBulkAvailability(
                      e.target.value as "available" | "sold_out" | "seasonal",
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
                >
                  <option value="available">Available</option>
                  <option value="sold_out">Sold out</option>
                  <option value="seasonal">Seasonal</option>
                </select>
              </div>
            )}

            {bulkModal.type === "move_category" && (
              <div className="mt-4">
                <label className="block text-xs font-medium text-foreground">
                  Target Category / Group
                </label>
                <select
                  value={bulkCategoryId}
                  onChange={(e) => setBulkCategoryId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
                >
                  <option value="">Select category or group...</option>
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
                        <option value={cat.id}>{cat.name} (General)</option>
                        {groups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </div>
            )}

            {(bulkModal.type === "add_tag" ||
              bulkModal.type === "remove_tag") && (
              <div className="mt-4">
                <label className="block text-xs font-medium text-foreground">
                  Tag
                </label>
                <select
                  value={bulkTagId}
                  onChange={(e) => setBulkTagId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
                >
                  <option value="">Select tag...</option>
                  {activeTags.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {bulkModal.type === "add_option" && (
              <div className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-foreground">
                    Option Label *
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={bulkOptionLabel}
                    onChange={(e) => setBulkOptionLabel(e.target.value)}
                    placeholder="e.g. Fried, Gift Box"
                    className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-foreground">
                      Extra Price (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="99999.99"
                      value={bulkOptionPrice}
                      onChange={(e) => setBulkOptionPrice(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-foreground">
                      Pricing Mode
                    </label>
                    <select
                      value={bulkOptionMode}
                      onChange={(e) =>
                        setBulkOptionMode(
                          e.target.value as "per_unit" | "flat",
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
                    >
                      <option value="per_unit">Per kg / unit</option>
                      <option value="flat">Flat</option>
                    </select>
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Products that already have an option with this label will be
                  skipped.
                </p>
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setBulkModal(null)}
                className="cursor-pointer rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={executeBulkAction}
                className="brand-gradient-bg cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm disabled:opacity-60"
              >
                {isPending ? "Applying..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Filters & Sort Bottom Sheet (< 640px) */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-foreground/45 backdrop-blur-xs sm:hidden">
          <button
            type="button"
            aria-label="Close filters sheet"
            onClick={() => {
              setMobileFilterOpen(false);
              mobileFilterButtonRef.current?.focus();
            }}
            className="absolute inset-0 cursor-default"
          />
          <div
            ref={mobileFilterSheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="Filter and sort products"
            className="relative z-10 max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl border-t border-border bg-surface px-4 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between border-b border-border pb-2.5">
              <h2 className="text-base font-semibold text-foreground">
                Filters &amp; Sort
              </h2>
              <button
                type="button"
                onClick={() => {
                  setMobileFilterOpen(false);
                  mobileFilterButtonRef.current?.focus();
                }}
                aria-label="Close filters"
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Sort
                </span>
                {renderSortSelect(true)}
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Category
                </span>
                {renderCategorySelect(true)}
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Tag
                </span>
                {renderTagSelect(true)}
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Availability
                </span>
                {renderAvailabilitySelect(true)}
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Completeness
                </span>
                <div className="flex flex-wrap gap-2">
                  {renderCompletenessButtons()}
                </div>
              </div>

              <div className="border-t border-border pt-3">
                <button
                  type="button"
                  disabled={!canReorder}
                  onClick={() => {
                    setReorderOpen((v) => !v);
                    setMobileFilterOpen(false);
                  }}
                  className={
                    isReorderMode
                      ? "brand-gradient-bg flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white"
                      : "flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
                  }
                >
                  <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
                  {isReorderMode ? "Done reordering" : "Reorder products"}
                </button>
                {!canReorder && (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {reorderDisabledReason}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                {mobileFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={clearMobileFilters}
                    className="min-h-[44px] flex-1 cursor-pointer rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-muted"
                  >
                    Clear filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileFilterOpen(false);
                    mobileFilterButtonRef.current?.focus();
                  }}
                  className="brand-gradient-bg min-h-[44px] flex-1 cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
