"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  History,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import {
  applyBulkPriceUpdateAction,
  previewBulkPriceUpdateAction,
  undoPriceBatchAction,
  type PricePreviewRow,
} from "@/app/admin/products/price-actions";
import {
  isBatchUndoEligible,
  type PriceChangeMode,
  type PriceRoundingStep,
} from "@/lib/prices";

type CategoryOption = {
  id: string;
  name: string;
  parentId: string | null;
  isArchived: boolean;
};

type BatchItem = {
  id: string;
  createdAt: string;
  description: string;
  scopeSummary: string;
  undoneAt: string | null;
};

type BulkPricesClientProps = {
  selectedProductIds: string[];
  categories: CategoryOption[];
  variantLabels: string[];
  batches: BatchItem[];
};

export function BulkPricesClient({
  selectedProductIds,
  categories,
  variantLabels,
  batches,
}: BulkPricesClientProps) {
  const router = useRouter();
  const [scope, setScope] = useState<"selected" | "category" | "all_published">(
    selectedProductIds.length > 0 ? "selected" : "all_published",
  );
  const [categoryId, setCategoryId] = useState("");
  const [variantScope, setVariantScope] = useState<
    "all" | "default_only" | "label"
  >("all");
  const [variantLabel, setVariantLabel] = useState(variantLabels[0] ?? "");
  const [mode, setMode] = useState<PriceChangeMode>("percent");
  const [value, setValue] = useState("");
  const [rounding, setRounding] = useState<PriceRoundingStep>("none");

  const [preview, setPreview] = useState<{
    rows: PricePreviewRow[];
    hasOutOfBounds: boolean;
    changedCount: number;
    scopeSummary: string;
  } | null>(null);
  const [skippedReport, setSkippedReport] = useState<
    Array<{
      productName: string;
      variantLabel: string;
      expectedPrice: string;
      currentPrice: string;
    }>
  >([]);
  const [isPending, startTransition] = useTransition();

  const topCategories = categories.filter((c) => !c.parentId && !c.isArchived);
  const groupsByParent = new Map<string, CategoryOption[]>();
  for (const cat of categories) {
    if (cat.parentId && !cat.isArchived) {
      const list = groupsByParent.get(cat.parentId) ?? [];
      list.push(cat);
      groupsByParent.set(cat.parentId, list);
    }
  }

  function buildInput() {
    return {
      scope,
      productIds: scope === "selected" ? selectedProductIds : [],
      categoryId: scope === "category" ? categoryId : undefined,
      variantScope,
      variantLabel: variantScope === "label" ? variantLabel : undefined,
      mode,
      value,
      rounding,
    };
  }

  function handlePreview(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await previewBulkPriceUpdateAction(buildInput());
      if (!res.ok) {
        toast.error(res.error);
        setPreview(null);
        return;
      }
      setPreview({
        rows: res.rows,
        hasOutOfBounds: res.hasOutOfBounds,
        changedCount: res.changedCount,
        scopeSummary: res.scopeSummary,
      });
    });
  }

  function handleApply() {
    if (!preview || preview.hasOutOfBounds || preview.changedCount === 0) return;
    startTransition(async () => {
      const res = await applyBulkPriceUpdateAction(buildInput());
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      setPreview(null);
      router.refresh();
    });
  }

  function handleUndo(batchId: string) {
    startTransition(async () => {
      const res = await undoPriceBatchAction({ batchId });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setSkippedReport(res.skipped);
      toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/products"
          aria-label="Back to products"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Bulk Price Update
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Preview changes before applying. Undo is available for 7 days.
          </p>
        </div>
      </div>

      {/* Config Form */}
      <form
        onSubmit={handlePreview}
        className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-muted-foreground">
              Product Scope
            </label>
            <select
              value={scope}
              onChange={(e) => {
                setScope(
                  e.target.value as "selected" | "category" | "all_published",
                );
                setPreview(null);
              }}
              className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
            >
              {selectedProductIds.length > 0 && (
                <option value="selected">
                  Selected ({selectedProductIds.length} products)
                </option>
              )}
              <option value="all_published">All published products</option>
              <option value="category">Category / Group</option>
            </select>
          </div>

          {scope === "category" && (
            <div>
              <label className="block text-xs font-medium text-muted-foreground">
                Category / Group
              </label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setPreview(null);
                }}
                className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
              >
                <option value="">Select category...</option>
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
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-muted-foreground">
              Variant Scope
            </label>
            <select
              value={variantScope}
              onChange={(e) => {
                setVariantScope(
                  e.target.value as "all" | "default_only" | "label",
                );
                setPreview(null);
              }}
              className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
            >
              <option value="all">All variants</option>
              <option value="default_only">Default variant only</option>
              <option value="label">Specific label (e.g. Jain)</option>
            </select>
          </div>

          {variantScope === "label" && (
            <div>
              <label className="block text-xs font-medium text-muted-foreground">
                Variant Label
              </label>
              <input
                type="text"
                list="variant-label-options"
                value={variantLabel}
                onChange={(e) => {
                  setVariantLabel(e.target.value);
                  setPreview(null);
                }}
                placeholder="e.g. Jain"
                className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
              />
              <datalist id="variant-label-options">
                {variantLabels.map((lbl) => (
                  <option key={lbl} value={lbl} />
                ))}
              </datalist>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-muted-foreground">
              Change Type
            </label>
            <select
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as PriceChangeMode);
                setPreview(null);
              }}
              className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
            >
              <option value="percent">Percentage (+/- %)</option>
              <option value="flat">Flat amount (+/- ₹)</option>
              <option value="exact">Exact price (₹)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground">
              Value {mode === "percent" ? "(%)" : "(₹)"}
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setPreview(null);
              }}
              placeholder={mode === "percent" ? "e.g. 10 or -5" : "e.g. 20"}
              className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground">
              Rounding
            </label>
            <select
              value={rounding}
              onChange={(e) => {
                setRounding(e.target.value as PriceRoundingStep);
                setPreview(null);
              }}
              className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
            >
              <option value="none">None</option>
              <option value="1">Nearest ₹1</option>
              <option value="5">Nearest ₹5</option>
              <option value="10">Nearest ₹10</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <button
            type="submit"
            disabled={isPending || !value.trim()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:bg-surface-muted disabled:opacity-50"
          >
            <Eye className="h-4 w-4" />
            Preview changes
          </button>
        </div>
      </form>

      {/* Mandatory Preview Table */}
      {preview && (
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Preview ({preview.changedCount} of {preview.rows.length}{" "}
                variants changing)
              </h2>
              <p className="text-xs text-muted-foreground">
                Scope: {preview.scopeSummary}
              </p>
            </div>

            <button
              type="button"
              disabled={
                isPending ||
                preview.hasOutOfBounds ||
                preview.changedCount === 0
              }
              onClick={handleApply}
              className="brand-gradient-bg inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {isPending ? "Applying..." : `Apply (${preview.changedCount})`}
            </button>
          </div>

          {preview.hasOutOfBounds && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                One or more resulting prices are below ₹0.01 or above
                ₹99,999.99. Apply is blocked until all prices are within bounds.
              </span>
            </div>
          )}

          {preview.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No matching variants found for this scope.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-3.5 py-2.5">Product</th>
                    <th className="px-3.5 py-2.5">Variant</th>
                    <th className="px-3.5 py-2.5">Old Price</th>
                    <th className="px-3.5 py-2.5">New Price</th>
                    <th className="px-3.5 py-2.5">Diff</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {preview.rows.map((r) => (
                    <tr
                      key={r.variantId}
                      className={r.outOfBounds ? "bg-red-50/70" : ""}
                    >
                      <td className="px-3.5 py-2.5 font-medium text-foreground">
                        {r.productName}
                      </td>
                      <td className="px-3.5 py-2.5 text-muted-foreground">
                        {r.variantLabel}
                      </td>
                      <td className="px-3.5 py-2.5">₹{r.oldPrice}</td>
                      <td
                        className={`px-3.5 py-2.5 font-semibold ${
                          r.outOfBounds ? "text-red-700" : "text-foreground"
                        }`}
                      >
                        ₹{r.newPrice}
                      </td>
                      <td className="px-3.5 py-2.5 text-xs font-medium text-muted-foreground">
                        {r.diff}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Skipped variants report after Undo */}
      {skippedReport.length > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          <p className="font-semibold">
            Skipped variants (edited after the batch was applied):
          </p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
            {skippedReport.map((s, i) => (
              <li key={i}>
                {s.productName} ({s.variantLabel}): expected ₹{s.expectedPrice},
                current ₹{s.currentPrice}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Batch History */}
      <section className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-brand-to" />
          <h2 className="text-base font-semibold text-foreground">
            Recent Price Batches
          </h2>
        </div>

        {batches.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No bulk price updates applied yet.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {batches.map((b) => {
              const eligible = isBatchUndoEligible({
                createdAt: new Date(b.createdAt),
                undoneAt: b.undoneAt ? new Date(b.undoneAt) : null,
              });
              return (
                <div
                  key={b.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">
                        {b.description}
                      </span>
                      {b.undoneAt && (
                        <span className="rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          Undone
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {b.scopeSummary} ·{" "}
                      {new Date(b.createdAt).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>

                  {eligible && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleUndo(b.id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-50 sm:self-auto"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      Undo
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
