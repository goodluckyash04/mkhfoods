"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, Eye, Search } from "lucide-react";
import { toast } from "sonner";
import { saveDiscountAction } from "@/app/admin/discounts/actions";
import type {
  DiscountFormCategoryOption,
  DiscountFormProductOption,
} from "@/app/admin/discounts/queries";
import {
  activeDiscountFor,
  effectivePrice,
  formatDateTimeInTz,
  parseDateTimeInTz,
  type PricingDiscount,
} from "@/lib/pricing";

type InitialDiscount = {
  id: string;
  name: string;
  type: "percent" | "flat";
  value: string;
  scopeType: "products" | "category" | "all";
  categoryId: string;
  productIds: string[];
  variantScope: "all" | "default" | "label";
  variantLabel: string;
  startsAt: string;
  endsAt: string | null;
  isEnabled: boolean;
};

type DiscountFormClientProps = {
  timezone: string;
  defaultNowIso: string;
  categories: DiscountFormCategoryOption[];
  products: DiscountFormProductOption[];
  existingDiscounts: PricingDiscount[];
  initialDiscount: InitialDiscount | null;
  preselectedProductIds?: string[];
};

export function DiscountFormClient({
  timezone,
  defaultNowIso,
  categories,
  products,
  existingDiscounts,
  initialDiscount,
  preselectedProductIds = [],
}: DiscountFormClientProps) {
  const router = useRouter();
  const isEdit = Boolean(initialDiscount?.id);

  const [name, setName] = useState(initialDiscount?.name ?? "");
  const [type, setType] = useState<"percent" | "flat">(
    initialDiscount?.type ?? "percent",
  );
  const [value, setValue] = useState(
    initialDiscount?.value.replace(/\.00$/, "") ?? "10",
  );
  const [scopeType, setScopeType] = useState<"products" | "category" | "all">(
    initialDiscount?.scopeType ??
      (preselectedProductIds.length > 0 ? "products" : "category"),
  );
  const [categoryId, setCategoryId] = useState(
    initialDiscount?.categoryId ?? "",
  );
  const [productIds, setProductIds] = useState<string[]>(
    initialDiscount?.productIds ?? preselectedProductIds,
  );
  const [productSearch, setProductSearch] = useState("");
  const [variantScope, setVariantScope] = useState<"all" | "default" | "label">(
    initialDiscount?.variantScope ?? "all",
  );
  const [variantLabel, setVariantLabel] = useState(
    initialDiscount?.variantLabel ?? "",
  );
  const [startsAtLocal, setStartsAtLocal] = useState(() =>
    formatDateTimeInTz(
      new Date(initialDiscount?.startsAt ?? defaultNowIso),
      timezone,
    ),
  );
  const [endsAtLocal, setEndsAtLocal] = useState(() =>
    initialDiscount?.endsAt
      ? formatDateTimeInTz(new Date(initialDiscount.endsAt), timezone)
      : "",
  );
  const [isEnabled, setIsEnabled] = useState(
    initialDiscount?.isEnabled ?? true,
  );
  const [previewKey, setPreviewKey] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const visibleCategories = categories.filter((c) => !c.isArchived);
  const topCategories = visibleCategories.filter((c) => !c.parentId);
  const groupsByParent = new Map<string, DiscountFormCategoryOption[]>();
  for (const c of visibleCategories) {
    if (c.parentId) {
      const list = groupsByParent.get(c.parentId) ?? [];
      list.push(c);
      groupsByParent.set(c.parentId, list);
    }
  }

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q),
    );
  }, [products, productSearch]);

  const currentConfigKey = JSON.stringify({
    name,
    type,
    value,
    scopeType,
    categoryId,
    productIds,
    variantScope,
    variantLabel,
    startsAtLocal,
    endsAtLocal,
    isEnabled,
  });

  const isPreviewCurrent = previewKey === currentConfigKey;

  const previewRows = useMemo(() => {
    if (!isPreviewCurrent) return [];
    const startUtc =
      parseDateTimeInTz(startsAtLocal, timezone) ?? new Date(defaultNowIso);
    const endUtc = endsAtLocal
      ? parseDateTimeInTz(endsAtLocal, timezone)
      : null;

    const selectedCat = categories.find((c) => c.id === categoryId);
    const candidateDiscount: PricingDiscount = {
      id: initialDiscount?.id ?? "__candidate__",
      name: name.trim() || "New Discount",
      type,
      value: value || "0",
      scopeType,
      categoryId: scopeType === "category" ? categoryId : null,
      categoryIsGroup: Boolean(selectedCat?.parentId),
      productIds: scopeType === "products" ? productIds : [],
      variantScope,
      variantLabel: variantScope === "label" ? variantLabel : null,
      startsAt: startUtc.toISOString(),
      endsAt: endUtc ? endUtc.toISOString() : null,
      isEnabled: true, // Always preview impact as if enabled
    };

    const childCatIds = new Set(
      categories.filter((c) => c.parentId === categoryId).map((c) => c.id),
    );

    const rows: Array<{
      productId: string;
      productName: string;
      variantLabel: string;
      original: string;
      discounted: string;
      saved: string;
      isClamped: boolean;
      overlapWarning: string | null;
    }> = [];

    for (const prod of products) {
      let inScope = false;
      if (scopeType === "all") inScope = true;
      else if (scopeType === "products") inScope = productIds.includes(prod.id);
      else if (scopeType === "category" && categoryId) {
        inScope =
          prod.categoryId === categoryId || childCatIds.has(prod.categoryId);
      }
      if (!inScope) continue;

      const prodRef = {
        id: prod.id,
        categoryId: prod.parentCategoryId ?? prod.categoryId,
        groupId: prod.parentCategoryId ? prod.categoryId : null,
      };

      for (const v of prod.variants) {
        if (variantScope === "default" && !v.isDefault) continue;
        if (
          variantScope === "label" &&
          v.label.trim().toLowerCase() !== variantLabel.trim().toLowerCase()
        ) {
          continue;
        }

        const eff = effectivePrice(v, candidateDiscount);
        const overlappingOther = activeDiscountFor(
          v,
          prodRef,
          existingDiscounts,
          startUtc,
        );
        let overlapWarning: string | null = null;
        if (overlappingOther) {
          const winner = activeDiscountFor(
            v,
            prodRef,
            [candidateDiscount, ...existingDiscounts],
            startUtc,
          );
          overlapWarning =
            winner?.id === candidateDiscount.id
              ? `Overlaps "${overlappingOther.name}" (this discount wins)`
              : `Overlaps "${overlappingOther.name}" ("${overlappingOther.name}" wins)`;
        }

        rows.push({
          productId: prod.id,
          productName: prod.name,
          variantLabel: v.label,
          original: `₹${eff.original}`,
          discounted: `₹${eff.final}`,
          saved: `₹${eff.savedAmount}`,
          isClamped: eff.isClamped,
          overlapWarning,
        });
      }
    }

    return rows;
  }, [
    isPreviewCurrent,
    startsAtLocal,
    endsAtLocal,
    timezone,
    defaultNowIso,
    categories,
    categoryId,
    initialDiscount?.id,
    name,
    type,
    value,
    scopeType,
    productIds,
    variantScope,
    variantLabel,
    products,
    existingDiscounts,
  ]);

  function applyEndPreset(preset: "today" | "3d" | "1w" | "1m" | "none") {
    if (preset === "none") {
      setEndsAtLocal("");
      return;
    }
    const startUtc =
      parseDateTimeInTz(startsAtLocal, timezone) ?? new Date(defaultNowIso);
    let target: Date;
    if (preset === "today") {
      const startDay = formatDateTimeInTz(startUtc, timezone).slice(0, 10);
      setEndsAtLocal(`${startDay}T23:59`);
      return;
    } else if (preset === "3d") {
      target = new Date(startUtc.getTime() + 3 * 24 * 60 * 60 * 1000);
    } else if (preset === "1w") {
      target = new Date(startUtc.getTime() + 7 * 24 * 60 * 60 * 1000);
    } else {
      target = new Date(startUtc.getTime() + 30 * 24 * 60 * 60 * 1000);
    }
    setEndsAtLocal(formatDateTimeInTz(target, timezone));
  }

  function toggleProduct(id: string) {
    setProductIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id],
    );
  }

  function handleSave() {
    const startUtc = parseDateTimeInTz(startsAtLocal, timezone);
    if (!startUtc) {
      toast.error("Please enter a valid start date and time.");
      return;
    }
    const endUtc = endsAtLocal
      ? parseDateTimeInTz(endsAtLocal, timezone)
      : null;
    if (endsAtLocal && !endUtc) {
      toast.error("Please enter a valid end date and time.");
      return;
    }

    startTransition(async () => {
      const res = await saveDiscountAction({
        id: initialDiscount?.id,
        name,
        type,
        value,
        scopeType,
        categoryId: scopeType === "category" ? categoryId : null,
        productIds: scopeType === "products" ? productIds : [],
        variantScope,
        variantLabel: variantScope === "label" ? variantLabel : null,
        startsAt: startUtc.toISOString(),
        endsAt: endUtc ? endUtc.toISOString() : null,
        isEnabled,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }

      toast.success(res.message);
      router.push("/admin/discounts");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/discounts"
          aria-label="Back to discounts"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {isEdit ? "Edit Discount" : "New Discount"}
          </h1>
          <p className="text-xs text-muted-foreground">
            Times are entered in {timezone}. Base prices and options are never
            modified.
          </p>
        </div>
      </div>

      <div className="space-y-6 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label className="block text-sm font-medium text-foreground">
              Offer Name *
            </label>
            <input
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Diwali Offer"
              className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground">
              Discount Type
            </label>
            <select
              value={type}
              onChange={(e) =>
                setType(e.target.value as "percent" | "flat")
              }
              className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
            >
              <option value="percent">Percentage (1–90%)</option>
              <option value="flat">Flat amount (₹)</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground">
              {type === "percent" ? "Percent (%)" : "Flat Amount (₹)"}
            </label>
            <input
              type="number"
              step={type === "percent" ? "1" : "0.01"}
              min={type === "percent" ? "1" : "0.01"}
              max={type === "percent" ? "90" : "99999.99"}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
            />
          </div>
        </div>

        {/* Scope */}
        <div className="space-y-3 border-t border-border pt-4">
          <p className="text-sm font-semibold text-foreground">Applies To</p>
          <div className="flex flex-wrap gap-2">
            {(
              [
                { key: "products", label: "Specific products" },
                { key: "category", label: "Category or group" },
                { key: "all", label: "Whole catalog" },
              ] as const
            ).map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setScopeType(s.key)}
                className={`cursor-pointer rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  scopeType === s.key
                    ? "brand-gradient-bg border-transparent text-white"
                    : "border-border bg-surface text-foreground hover:bg-surface-muted"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {scopeType === "category" && (
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full max-w-md rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
            >
              <option value="">Select category or group...</option>
              {topCategories.map((cat) => {
                const groups = groupsByParent.get(cat.id) ?? [];
                return (
                  <optgroup key={cat.id} label={cat.name}>
                    <option value={cat.id}>
                      {cat.name} (All groups)
                    </option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {cat.name} &gt; {g.name}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          )}

          {scopeType === "products" && (
            <div className="space-y-2 rounded-xl border border-border bg-surface-muted/30 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search products..."
                    className="w-full rounded-xl border border-border bg-surface py-1.5 pr-3 pl-9 text-sm text-foreground outline-none focus:border-brand-from"
                  />
                </div>
                <span className="text-xs font-medium text-muted-foreground">
                  {productIds.length} selected
                </span>
              </div>
              <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                {filteredProducts.map((p) => {
                  const checked = productIds.includes(p.id);
                  return (
                    <label
                      key={p.id}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm hover:bg-surface"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleProduct(p.id)}
                          className="h-4 w-4 rounded border-border accent-brand-to"
                        />
                        <span className="font-medium text-foreground">
                          {p.name}
                        </span>
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {p.categoryName}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Variant Scope */}
        <div className="grid grid-cols-1 gap-4 border-t border-border pt-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-foreground">
              Variant Scope
            </label>
            <select
              value={variantScope}
              onChange={(e) =>
                setVariantScope(e.target.value as "all" | "default" | "label")
              }
              className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
            >
              <option value="all">All variants</option>
              <option value="default">Default variant only</option>
              <option value="label">Specific variant label</option>
            </select>
          </div>
          {variantScope === "label" && (
            <div>
              <label className="block text-sm font-medium text-foreground">
                Variant Label *
              </label>
              <input
                type="text"
                maxLength={60}
                value={variantLabel}
                onChange={(e) => setVariantLabel(e.target.value)}
                placeholder="e.g. Jain, Regular"
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
              />
            </div>
          )}
        </div>

        {/* Window */}
        <div className="space-y-3 border-t border-border pt-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-foreground">
                Starts At ({timezone}) *
              </label>
              <input
                type="datetime-local"
                value={startsAtLocal}
                onChange={(e) => setStartsAtLocal(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground">
                Ends At ({timezone})
              </label>
              <input
                type="datetime-local"
                value={endsAtLocal}
                onChange={(e) => setEndsAtLocal(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              End presets:
            </span>
            {(
              [
                { key: "today", label: "Today" },
                { key: "3d", label: "3 days" },
                { key: "1w", label: "1 week" },
                { key: "1m", label: "1 month" },
                { key: "none", label: "No end date" },
              ] as const
            ).map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => applyEndPreset(p.key)}
                className="cursor-pointer rounded-lg border border-border bg-surface-muted/50 px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-muted"
              >
                {p.label}
              </button>
            ))}
          </div>

          {!endsAtLocal && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
              No end date set — this offer will stay active until you disable
              it.
            </div>
          )}
        </div>

        {/* Enabled toggle */}
        <div className="flex items-center justify-between border-t border-border pt-4">
          <div>
            <p className="text-sm font-semibold text-foreground">Enabled</p>
            <p className="text-xs text-muted-foreground">
              Disabled discounts never appear on the public catalog.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isEnabled}
            onClick={() => setIsEnabled((prev) => !prev)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              isEnabled ? "bg-emerald-600" : "bg-border"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition ${
                isEnabled ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* Preview & Save */}
        <div className="space-y-4 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Mandatory Price Preview
              </h2>
              <p className="text-xs text-muted-foreground">
                Review discounted prices and any overlaps before saving.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPreviewKey(currentConfigKey)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-brand-to bg-brand-to/10 px-4 py-2 text-sm font-semibold text-brand-to hover:bg-brand-to/20"
            >
              <Eye className="h-4 w-4" />
              {isPreviewCurrent ? "Preview Up to Date" : "Generate Preview"}
            </button>
          </div>

          {isPreviewCurrent && (
            <div className="overflow-x-auto rounded-xl border border-border">
              {previewRows.length === 0 ? (
                <p className="p-4 text-center text-xs text-muted-foreground">
                  No product variants match the current scope.
                </p>
              ) : (
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-border bg-surface-muted/50 text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Product</th>
                      <th className="px-3 py-2 font-semibold">Variant</th>
                      <th className="px-3 py-2 font-semibold">Original</th>
                      <th className="px-3 py-2 font-semibold">Discounted</th>
                      <th className="px-3 py-2 font-semibold">Saved</th>
                      <th className="px-3 py-2 font-semibold">Warnings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {previewRows.map((row, i) => (
                      <tr key={`${row.productId}-${row.variantLabel}-${i}`}>
                        <td className="px-3 py-2 font-medium text-foreground">
                          {row.productName}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">
                          {row.variantLabel}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground line-through">
                          {row.original}
                        </td>
                        <td className="px-3 py-2 font-bold text-foreground">
                          {row.discounted}
                        </td>
                        <td className="px-3 py-2 font-medium text-emerald-700">
                          {row.saved}
                        </td>
                        <td className="px-3 py-2 text-xs">
                          {row.isClamped && (
                            <span className="mr-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-900">
                              Clamped to ₹1
                            </span>
                          )}
                          {row.overlapWarning && (
                            <span className="inline-block rounded bg-amber-50 px-1.5 py-0.5 text-amber-900">
                              {row.overlapWarning}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Link
              href="/admin/discounts"
              className="inline-flex items-center justify-center rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
            >
              Cancel
            </Link>
            <button
              type="button"
              disabled={!isPreviewCurrent || isPending}
              onClick={handleSave}
              className="brand-gradient-bg cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPending ? "Saving..." : "Save Discount"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
