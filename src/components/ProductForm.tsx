"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Copy,
  History,
  Languages,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  duplicateProductAction,
  setProductArchivedAction,
} from "@/app/admin/products/actions";
import { saveProductAction } from "@/app/admin/products/form-actions";
import { uploadProductImage } from "@/app/admin/products/image-actions";
import {
  ProductPhotosSection,
  type QueuedPhoto,
} from "@/components/ProductPhotosSection";
import type { ProductImageMeta } from "@/db/images";
import { compressImageForUpload } from "@/lib/images/client-compress";
import { sanitizeReturnTo } from "@/lib/return-to";
import { slugify } from "@/lib/slug";
import { getTagIcon } from "@/lib/tag-icons";
import { VARIANT_UNITS, type VariantUnit } from "@/lib/variants";

type CategoryOption = {
  id: string;
  name: string;
  parentId: string | null;
  isArchived: boolean;
};

type TagOption = {
  id: string;
  name: string;
  icon: string | null;
  isArchived: boolean;
};

type PriceHistoryEntry = {
  id: string;
  oldPrice: string;
  newPrice: string;
  changedAt: string;
};

export type ProductFormVariant = {
  id?: string;
  label: string;
  price: string;
  unit: VariantUnit;
  packSize: string;
  minOrderQty: string;
  isDefault: boolean;
  isAvailable: boolean;
  priceHistory?: PriceHistoryEntry[];
};

export type ProductFormOption = {
  id?: string;
  label: string;
  extraPrice: string;
  pricingMode: "per_unit" | "flat";
  isAvailable: boolean;
};

export type ProductFormInitialData = {
  id?: string;
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  badge: "none" | "bestseller" | "must_try" | "new";
  status: "draft" | "published" | "archived";
  availability: "available" | "sold_out" | "seasonal";
  ingredients: string;
  allergens: string;
  nutritionalInfo: string;
  isPerishable: boolean;
  shelfLifeDays: string;
  nameGu: string;
  nameHi: string;
  isFeatured?: boolean;
  tagIds: string[];
  variants: ProductFormVariant[];
  options?: ProductFormOption[];
};

export type ProductAffectingDiscount = {
  id: string;
  name: string;
  type: "percent" | "flat";
  value: string;
  isEnabled: boolean;
  startsAt: string;
  endsAt: string | null;
  status: "active" | "scheduled" | "expired";
};

type ProductFormProps = {
  initialData?: ProductFormInitialData;
  initialImages?: ProductImageMeta[];
  failedPhotoNames?: string | null;
  categories: CategoryOption[];
  tags: TagOption[];
  existingProductNames: Array<{ id: string; name: string; categoryId: string }>;
  returnTo?: string;
  affectingDiscounts?: ProductAffectingDiscount[];
};

function createDefaultNewData(): ProductFormInitialData {
  return {
    name: "",
    slug: "",
    description: "",
    categoryId: "",
    badge: "none",
    status: "draft",
    availability: "available",
    ingredients: "",
    allergens: "",
    nutritionalInfo: "",
    isPerishable: false,
    shelfLifeDays: "",
    nameGu: "",
    nameHi: "",
    isFeatured: false,
    tagIds: [],
    variants: [
      {
        label: "Regular",
        price: "",
        unit: "kg",
        packSize: "",
        minOrderQty: "1",
        isDefault: true,
        isAvailable: true,
      },
    ],
    options: [],
  };
}

export function ProductForm({
  initialData,
  initialImages = [],
  failedPhotoNames = null,
  categories,
  tags,
  existingProductNames,
  returnTo,
  affectingDiscounts = [],
}: ProductFormProps) {
  const router = useRouter();
  const isEdit = Boolean(initialData?.id);
  const safeReturnTo = sanitizeReturnTo(returnTo);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const seed = initialData ?? createDefaultNewData();

  const [name, setName] = useState(seed.name);
  const [slug, setSlug] = useState(seed.slug);
  const [slugCustomized, setSlugCustomized] = useState(isEdit);
  const [showSlugEditor, setShowSlugEditor] = useState(false);
  const [description, setDescription] = useState(seed.description);
  const [categoryId, setCategoryId] = useState(seed.categoryId);
  const [badge, setBadge] = useState(seed.badge);
  const [status, setStatus] = useState(seed.status);
  const [availability, setAvailability] = useState(seed.availability);
  const [ingredients, setIngredients] = useState(seed.ingredients);
  const [allergens, setAllergens] = useState(seed.allergens);
  const [nutritionalInfo, setNutritionalInfo] = useState(seed.nutritionalInfo);
  const [isPerishable, setIsPerishable] = useState(seed.isPerishable);
  const [shelfLifeDays, setShelfLifeDays] = useState(seed.shelfLifeDays);
  const [nameGu, setNameGu] = useState(seed.nameGu);
  const [nameHi, setNameHi] = useState(seed.nameHi);
  const [isFeatured, setIsFeatured] = useState(Boolean(seed.isFeatured));
  const [showLanguages, setShowLanguages] = useState(
    Boolean(seed.nameGu || seed.nameHi),
  );
  const [tagIds, setTagIds] = useState<string[]>(seed.tagIds);
  const [variants, setVariants] = useState<ProductFormVariant[]>(seed.variants);
  const [options, setOptions] = useState<ProductFormOption[]>(
    seed.options ?? [],
  );
  const [openHistory, setOpenHistory] = useState<Record<number, boolean>>({});
  const [queuedPhotos, setQueuedPhotos] = useState<QueuedPhoto[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isDirty, setIsDirty] = useState(false);
  const [confirmArchiveOpen, setConfirmArchiveOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  const duplicateNameMatch = useMemo(() => {
    const trimmed = name.trim().toLowerCase();
    if (!trimmed || !categoryId) return false;
    return existingProductNames.some(
      (p) =>
        p.id !== initialData?.id &&
        p.categoryId === categoryId &&
        p.name.trim().toLowerCase() === trimmed,
    );
  }, [name, categoryId, existingProductNames, initialData?.id]);

  // Visible categories: active ones + whichever archived category this product currently uses
  const visibleCategories = categories.filter(
    (c) => !c.isArchived || c.id === categoryId,
  );
  const topCategories = visibleCategories.filter((c) => !c.parentId);
  const groupsByParent = new Map<string, CategoryOption[]>();
  for (const cat of visibleCategories) {
    if (cat.parentId) {
      const list = groupsByParent.get(cat.parentId) ?? [];
      list.push(cat);
      groupsByParent.set(cat.parentId, list);
    }
  }

  // Visible tags: active ones + already-attached archived tags
  const visibleTags = tags.filter(
    (t) => !t.isArchived || tagIds.includes(t.id),
  );

  function markDirty() {
    if (!isDirty) setIsDirty(true);
  }

  function handleNameChange(val: string) {
    setName(val);
    if (!slugCustomized) {
      setSlug(val.trim() ? slugify(val) : "");
    }
    if (fieldErrors.name) {
      setFieldErrors((prev) => ({ ...prev, name: "" }));
    }
    markDirty();
  }

  function toggleTag(id: string) {
    setTagIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id],
    );
    markDirty();
  }

  function updateVariant(
    index: number,
    patch: Partial<ProductFormVariant>,
  ) {
    setVariants((prev) =>
      prev.map((v, i) => {
        if (patch.isDefault === true) {
          return i === index
            ? { ...v, ...patch, isDefault: true }
            : { ...v, isDefault: false };
        }
        return i === index ? { ...v, ...patch } : v;
      }),
    );
    markDirty();
  }

  function addVariant() {
    setVariants((prev) => [
      ...prev,
      {
        label: "",
        price: "",
        unit: "kg",
        packSize: "",
        minOrderQty: "1",
        isDefault: prev.length === 0,
        isAvailable: true,
      },
    ]);
    markDirty();
  }

  function removeVariant(index: number) {
    if (variants.length <= 1) return;
    setVariants((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (!next.some((v) => v.isDefault) && next.length > 0) {
        next[0] = { ...next[0], isDefault: true };
      }
      return next;
    });
    markDirty();
  }

  function moveVariant(index: number, direction: "up" | "down") {
    const swapIdx = direction === "up" ? index - 1 : index + 1;
    if (swapIdx < 0 || swapIdx >= variants.length) return;
    setVariants((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(swapIdx, 0, moved);
      return next;
    });
    markDirty();
  }

  function addOption() {
    setOptions((prev) => [
      ...prev,
      {
        label: "",
        extraPrice: "0",
        pricingMode: "per_unit",
        isAvailable: true,
      },
    ]);
    markDirty();
  }

  function updateOption(index: number, patch: Partial<ProductFormOption>) {
    setOptions((prev) =>
      prev.map((opt, i) => (i === index ? { ...opt, ...patch } : opt)),
    );
    markDirty();
  }

  function removeOption(index: number) {
    setOptions((prev) => prev.filter((_, i) => i !== index));
    markDirty();
  }

  function moveOption(index: number, direction: "up" | "down") {
    const swapIdx = direction === "up" ? index - 1 : index + 1;
    if (swapIdx < 0 || swapIdx >= options.length) return;
    setOptions((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(swapIdx, 0, moved);
      return next;
    });
    markDirty();
  }

  function resetNewForm() {
    const fresh = createDefaultNewData();
    setName(fresh.name);
    setSlug(fresh.slug);
    setSlugCustomized(false);
    setShowSlugEditor(false);
    setDescription(fresh.description);
    setCategoryId(fresh.categoryId);
    setBadge(fresh.badge);
    setStatus(fresh.status);
    setAvailability(fresh.availability);
    setIngredients(fresh.ingredients);
    setAllergens(fresh.allergens);
    setNutritionalInfo(fresh.nutritionalInfo);
    setIsPerishable(fresh.isPerishable);
    setShelfLifeDays(fresh.shelfLifeDays);
    setNameGu(fresh.nameGu);
    setNameHi(fresh.nameHi);
    setIsFeatured(false);
    setShowLanguages(false);
    setTagIds(fresh.tagIds);
    setVariants(fresh.variants);
    setOptions([]);
    setOpenHistory({});
    setQueuedPhotos((prev) => {
      for (const q of prev) {
        URL.revokeObjectURL(q.previewUrl);
      }
      return [];
    });
    setFieldErrors({});
    setIsDirty(false);
    requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  }

  function submitWithStatus(
    targetStatus: "draft" | "published" | "archived",
    addAnother = false,
  ) {
    const parsedShelfLife =
      isPerishable && shelfLifeDays.trim() !== ""
        ? Number.parseInt(shelfLifeDays, 10)
        : null;

    startTransition(async () => {
      const res = await saveProductAction({
        id: initialData?.id,
        name,
        slug: slugCustomized ? slug : undefined,
        slugCustomized,
        description,
        categoryId,
        badge,
        status: targetStatus,
        availability,
        ingredients,
        allergens: allergens || null,
        nutritionalInfo: nutritionalInfo || null,
        isPerishable,
        shelfLifeDays: Number.isNaN(parsedShelfLife) ? null : parsedShelfLife,
        nameGu: nameGu || null,
        nameHi: nameHi || null,
        isFeatured: targetStatus === "published" ? isFeatured : false,
        tagIds,
        variants: variants.map((v) => ({
          id: v.id,
          label: v.label,
          price: v.price,
          unit: v.unit,
          packSize: v.packSize || null,
          minOrderQty: v.minOrderQty || "1",
          isDefault: v.isDefault,
          isAvailable: v.isAvailable,
        })),
        options: options.map((o) => ({
          id: o.id,
          label: o.label,
          extraPrice: o.extraPrice || "0",
          pricingMode: o.pricingMode,
          isAvailable: o.isAvailable,
        })),
      });

      if (!res.ok) {
        setFieldErrors(res.fieldErrors ?? {});
        toast.error(res.error);
        return;
      }

      setFieldErrors({});
      setIsDirty(false);
      toast.success(res.message);

      if (!isEdit) {
        if (queuedPhotos.length > 0) {
          const failedNames: string[] = [];
          for (const queued of queuedPhotos) {
            try {
              const compressed = await compressImageForUpload(queued.file);
              const fd = new FormData();
              fd.append("file", compressed);
              const upRes = await uploadProductImage(res.productId, fd);
              if (!upRes.ok) {
                failedNames.push(queued.file.name);
              }
            } catch {
              failedNames.push(queued.file.name);
            } finally {
              URL.revokeObjectURL(queued.previewUrl);
            }
          }
          if (failedNames.length > 0) {
            toast.error(
              `Some photos failed to upload: ${failedNames.join(", ")}`,
            );
            router.push(
              `/admin/products/${res.productId}/edit?failedPhotos=${encodeURIComponent(
                failedNames.join(", "),
              )}&returnTo=${encodeURIComponent(safeReturnTo)}`,
            );
            return;
          }
        }
        if (addAnother) {
          resetNewForm();
          router.refresh();
          return;
        }
        router.push(safeReturnTo);
        router.refresh();
      } else {
        setStatus(targetStatus);
        router.push(safeReturnTo);
        router.refresh();
      }
    });
  }

  function handleDuplicate() {
    if (!initialData?.id) return;
    startTransition(async () => {
      const res = await duplicateProductAction({ id: initialData.id! });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      if (res.productId) {
        router.push(`/admin/products/${res.productId}/edit`);
      }
    });
  }

  function handleArchiveToggle() {
    if (!initialData?.id) return;
    const nextArchived = status !== "archived";
    startTransition(async () => {
      const res = await setProductArchivedAction(
        { id: initialData.id! },
        nextArchived,
      );
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setConfirmArchiveOpen(false);
      setStatus(nextArchived ? "archived" : "draft");
      setIsDirty(false);
      toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={safeReturnTo}
            aria-label="Back to products"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground sm:h-10 sm:w-10"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {isEdit ? "Edit Product" : "New Product"}
            </h1>
            {isDirty && (
              <p className="text-xs font-medium text-amber-700">
                You have unsaved changes
              </p>
            )}
          </div>
        </div>

        {isEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={handleDuplicate}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-50 sm:text-sm"
            >
              <Copy className="h-4 w-4" />
              Duplicate
            </button>
            <button
              type="button"
              disabled={isPending}
              onClick={() => setConfirmArchiveOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-50 sm:text-sm"
            >
              {status === "archived" ? (
                <>
                  <RotateCcw className="h-4 w-4" />
                  Restore
                </>
              ) : (
                <>
                  <Archive className="h-4 w-4" />
                  Archive
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Form Sections */}
      <form
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          submitWithStatus(status);
        }}
        className="space-y-6"
      >
        {/* 1. Basics */}
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold text-foreground sm:text-lg">
            Basics
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="product-name"
                className="block text-sm font-medium text-foreground"
              >
                Product Name *
              </label>
              <input
                ref={nameInputRef}
                id="product-name"
                type="text"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Punjabi Samosa"
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
              />
              {fieldErrors.name && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.name}
                </p>
              )}
              {duplicateNameMatch && (
                <p className="mt-1.5 flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Another product with this name already exists in this
                  category.
                </p>
              )}
            </div>

            {/* Slug with advanced toggle */}
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  URL Slug:{" "}
                  <code className="rounded bg-surface-muted px-1.5 py-0.5 text-foreground">
                    {slug || "auto-generated"}
                  </code>
                </span>
                <button
                  type="button"
                  onClick={() => setShowSlugEditor((v) => !v)}
                  className="cursor-pointer text-xs font-medium text-brand-to hover:underline"
                >
                  {showSlugEditor ? "Hide slug" : "Advanced: Edit slug"}
                </button>
              </div>
              {showSlugEditor && (
                <div className="mt-2">
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => {
                      setSlugCustomized(true);
                      setSlug(e.target.value);
                      markDirty();
                    }}
                    placeholder="custom-url-slug"
                    aria-label="Custom URL slug"
                    className="w-full rounded-xl border border-border bg-surface px-3.5 py-2 text-sm text-foreground outline-none focus:border-brand-from"
                  />
                  {fieldErrors.slug && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {fieldErrors.slug}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="product-category"
                className="block text-sm font-medium text-foreground"
              >
                Category / Group *
              </label>
              <select
                id="product-category"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  if (fieldErrors.categoryId) {
                    setFieldErrors((prev) => ({ ...prev, categoryId: "" }));
                  }
                  markDirty();
                }}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
              >
                <option value="">Select category or group...</option>
                {topCategories.map((cat) => {
                  const groups = groupsByParent.get(cat.id) ?? [];
                  const archivedSuffix = cat.isArchived ? " (Archived)" : "";
                  if (groups.length === 0) {
                    return (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                        {archivedSuffix}
                      </option>
                    );
                  }
                  return (
                    <optgroup
                      key={cat.id}
                      label={`${cat.name}${archivedSuffix}`}
                    >
                      <option value={cat.id}>
                        {cat.name} (General){archivedSuffix}
                      </option>
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                          {g.isArchived ? " (Archived)" : ""}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
              {fieldErrors.categoryId && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.categoryId}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="product-badge"
                className="block text-sm font-medium text-foreground"
              >
                Badge
              </label>
              <select
                id="product-badge"
                value={badge}
                onChange={(e) => {
                  setBadge(e.target.value as ProductFormInitialData["badge"]);
                  markDirty();
                }}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
              >
                <option value="none">None</option>
                <option value="bestseller">Bestseller</option>
                <option value="must_try">Must Try</option>
                <option value="new">New</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="product-description"
                  className="block text-sm font-medium text-foreground"
                >
                  Description
                </label>
                <span className="text-xs text-muted-foreground">
                  {description.length}/1000
                </span>
              </div>
              <textarea
                id="product-description"
                rows={3}
                maxLength={1000}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  markDirty();
                }}
                placeholder="Short description of taste, texture, and serving suggestions..."
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
              />
              {fieldErrors.description && (
                <p className="mt-1 text-xs font-medium text-red-600">
                  {fieldErrors.description}
                </p>
              )}
            </div>

            {/* Tags multi-select toggle chips */}
            <div className="sm:col-span-2">
              <span className="block text-sm font-medium text-foreground">
                Tags
              </span>
              {visibleTags.length === 0 ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  No active tags available.
                </p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {visibleTags.map((tag) => {
                    const selected = tagIds.includes(tag.id);
                    const Icon = getTagIcon(tag.icon);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => toggleTag(tag.id)}
                        aria-pressed={selected}
                        className={
                          selected
                            ? "brand-gradient-bg inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white shadow-sm"
                            : "inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                        }
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {tag.name}
                        {tag.isArchived ? " (Archived)" : ""}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 2. Photos */}
        <ProductPhotosSection
          productId={initialData?.id}
          initialImages={initialImages}
          queuedPhotos={queuedPhotos}
          onQueuedPhotosChange={(next) => {
            setQueuedPhotos(next);
            markDirty();
          }}
          failedPhotoNames={failedPhotoNames}
        />

        {/* 3. Variants */}
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-foreground sm:text-lg">
                Variants *
              </h2>
              <p className="text-xs text-muted-foreground">
                Add pack sizes or styles. Exactly one variant must be default.
              </p>
            </div>
            <button
              type="button"
              onClick={addVariant}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-surface-muted sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              Add variant
            </button>
          </div>

          {fieldErrors.variants && (
            <p className="text-xs font-medium text-red-600">
              {fieldErrors.variants}
            </p>
          )}

          <div className="space-y-3">
            {variants.map((variant, idx) => {
              const rowError = fieldErrors[`variants.${idx}`];
              const history = variant.priceHistory ?? [];
              const isHistoryOpen = Boolean(openHistory[idx]);

              return (
                <div
                  key={variant.id ?? `new-${idx}`}
                  className="space-y-3 rounded-xl border border-border bg-surface-muted/30 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                      <input
                        type="radio"
                        name="default-variant"
                        checked={variant.isDefault}
                        onChange={() =>
                          updateVariant(idx, { isDefault: true })
                        }
                        className="accent-brand-to"
                      />
                      Default variant
                    </label>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveVariant(idx, "up")}
                        title="Move variant up"
                        aria-label={`Move variant ${idx + 1} up`}
                        className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-foreground disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === variants.length - 1}
                        onClick={() => moveVariant(idx, "down")}
                        title="Move variant down"
                        aria-label={`Move variant ${idx + 1} down`}
                        className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-foreground disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={variants.length <= 1}
                        onClick={() => removeVariant(idx)}
                        title="Remove variant"
                        aria-label={`Remove variant ${idx + 1}`}
                        className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-red-600 disabled:opacity-30"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <div>
                      <label className="block text-xs font-medium text-muted-foreground">
                        Label *
                      </label>
                      <input
                        type="text"
                        value={variant.label}
                        onChange={(e) =>
                          updateVariant(idx, { label: e.target.value })
                        }
                        placeholder="e.g. Regular, Jain, 500 g"
                        className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand-from"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-muted-foreground">
                        Price (₹) *
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={variant.price}
                        onChange={(e) =>
                          updateVariant(idx, { price: e.target.value })
                        }
                        placeholder="e.g. 120.00"
                        className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand-from"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-muted-foreground">
                        Unit *
                      </label>
                      <select
                        value={variant.unit}
                        onChange={(e) =>
                          updateVariant(idx, {
                            unit: e.target.value as VariantUnit,
                          })
                        }
                        className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand-from"
                      >
                        {VARIANT_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-muted-foreground">
                        Pack Size
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={variant.packSize}
                        onChange={(e) =>
                          updateVariant(idx, { packSize: e.target.value })
                        }
                        placeholder="Optional"
                        className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand-from"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-muted-foreground">
                        Min Order Qty
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={variant.minOrderQty}
                        onChange={(e) =>
                          updateVariant(idx, { minOrderQty: e.target.value })
                        }
                        placeholder="1"
                        className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand-from"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                      <input
                        type="checkbox"
                        checked={variant.isAvailable}
                        onChange={(e) =>
                          updateVariant(idx, { isAvailable: e.target.checked })
                        }
                        className="accent-brand-to"
                      />
                      Available for enquiry
                    </label>

                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setOpenHistory((prev) => ({
                            ...prev,
                            [idx]: !prev[idx],
                          }))
                        }
                        className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-brand-to hover:underline"
                      >
                        <History className="h-3.5 w-3.5" />
                        Price history ({history.length})
                        {isHistoryOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {rowError && (
                    <p className="text-xs font-medium text-red-600">
                      {rowError}
                    </p>
                  )}

                  {isHistoryOpen && history.length > 0 && (
                    <div className="rounded-xl border border-border bg-surface p-3">
                      <p className="mb-2 text-xs font-semibold text-foreground">
                        Price History
                      </p>
                      <ul className="space-y-1 text-xs text-muted-foreground">
                        {history.map((h) => (
                          <li
                            key={h.id}
                            className="flex items-center justify-between gap-2"
                          >
                            <span>
                              ₹{h.oldPrice} →{" "}
                              <strong className="text-foreground">
                                ₹{h.newPrice}
                              </strong>
                            </span>
                            <span>
                              {new Date(h.changedAt).toLocaleString("en-IN", {
                                dateStyle: "medium",
                                timeStyle: "short",
                              })}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 2b. Options (Add-ons) */}
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-foreground sm:text-lg">
                Options (Add-ons)
              </h2>
              <p className="text-xs text-muted-foreground">
                Optional extras like Fried (+₹50/kg) or Gift Box (+₹30 flat).
              </p>
            </div>
            <button
              type="button"
              onClick={addOption}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-surface-muted sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              Add option
            </button>
          </div>

          {options.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              No add-on options yet. Click &ldquo;Add option&rdquo; to offer
              extras on this product.
            </p>
          ) : (
            <div className="space-y-3">
              {options.map((opt, idx) => (
                <div
                  key={opt.id ?? `new-opt-${idx}`}
                  className="rounded-xl border border-border bg-surface-muted/35 p-3 sm:p-4"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Option {idx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveOption(idx, "up")}
                        aria-label={`Move option ${idx + 1} up`}
                        className="rounded-lg p-1 text-muted-foreground hover:bg-surface hover:text-foreground disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === options.length - 1}
                        onClick={() => moveOption(idx, "down")}
                        aria-label={`Move option ${idx + 1} down`}
                        className="rounded-lg p-1 text-muted-foreground hover:bg-surface hover:text-foreground disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeOption(idx)}
                        aria-label={`Remove option ${idx + 1}`}
                        className="rounded-lg p-1 text-muted-foreground hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <label className="block text-xs font-medium text-foreground">
                        Label *
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={opt.label}
                        onChange={(e) =>
                          updateOption(idx, { label: e.target.value })
                        }
                        placeholder="e.g. Fried, Gift Box"
                        className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand-from"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-medium text-foreground">
                        Extra Price (₹)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="99999.99"
                        value={opt.extraPrice}
                        onChange={(e) =>
                          updateOption(idx, { extraPrice: e.target.value })
                        }
                        placeholder="50"
                        className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand-from"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-xs font-medium text-foreground">
                        Pricing Mode
                      </label>
                      <select
                        value={opt.pricingMode}
                        onChange={(e) =>
                          updateOption(idx, {
                            pricingMode: e.target.value as "per_unit" | "flat",
                          })
                        }
                        className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand-from"
                      >
                        <option value="per_unit">Per kg / unit</option>
                        <option value="flat">Flat (once per line)</option>
                      </select>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                      <input
                        type="checkbox"
                        checked={opt.isAvailable}
                        onChange={(e) =>
                          updateOption(idx, { isAvailable: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-border accent-brand-to"
                      />
                      Available
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 3. Availability & Status */}
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold text-foreground sm:text-lg">
            Availability & Status
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="product-availability"
                className="block text-sm font-medium text-foreground"
              >
                Availability
              </label>
              <select
                id="product-availability"
                value={availability}
                onChange={(e) => {
                  setAvailability(
                    e.target.value as ProductFormInitialData["availability"],
                  );
                  markDirty();
                }}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
              >
                <option value="available">Available</option>
                <option value="sold_out">Sold Out</option>
                <option value="seasonal">Seasonal</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="product-status"
                className="block text-sm font-medium text-foreground"
              >
                Status
              </label>
              <select
                id="product-status"
                value={status}
                onChange={(e) => {
                  setStatus(
                    e.target.value as ProductFormInitialData["status"],
                  );
                  markDirty();
                }}
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border pt-3">
            <div>
              <p className="text-sm font-medium text-foreground">
                Featured on Home Page
              </p>
              <p className="text-xs text-muted-foreground">
                {status === "published"
                  ? "Show in the Recommended for you section on /."
                  : "Only published products can be featured."}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={status === "published" && isFeatured}
              disabled={status !== "published"}
              onClick={() => {
                setIsFeatured((prev) => !prev);
                markDirty();
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                status === "published" && isFeatured
                  ? "bg-amber-500"
                  : "bg-border"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition ${
                  status === "published" && isFeatured
                    ? "translate-x-5"
                    : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </section>

        {/* 4. Food Details */}
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold text-foreground sm:text-lg">
            Food Details
          </h2>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="product-ingredients"
                  className="block text-sm font-medium text-foreground"
                >
                  Ingredients
                </label>
                <span className="text-xs text-muted-foreground">
                  {ingredients.length}/1000
                </span>
              </div>
              <textarea
                id="product-ingredients"
                rows={2}
                maxLength={1000}
                value={ingredients}
                onChange={(e) => {
                  setIngredients(e.target.value);
                  markDirty();
                }}
                placeholder="Key ingredients used..."
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
              />
            </div>

            <div>
              <label
                htmlFor="product-allergens"
                className="block text-sm font-medium text-foreground"
              >
                Allergens
              </label>
              <input
                id="product-allergens"
                type="text"
                value={allergens}
                onChange={(e) => {
                  setAllergens(e.target.value);
                  markDirty();
                }}
                placeholder="e.g. Peanuts, Dairy, Wheat"
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="product-nutrition"
                  className="block text-sm font-medium text-foreground"
                >
                  Nutritional Info
                </label>
                <span className="text-xs text-muted-foreground">
                  {nutritionalInfo.length}/2000
                </span>
              </div>
              <textarea
                id="product-nutrition"
                rows={2}
                maxLength={2000}
                value={nutritionalInfo}
                onChange={(e) => {
                  setNutritionalInfo(e.target.value);
                  markDirty();
                }}
                placeholder="Optional nutritional notes..."
                className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={isPerishable}
                  onChange={(e) => {
                    setIsPerishable(e.target.checked);
                    if (!e.target.checked) {
                      setFieldErrors((prev) => ({ ...prev, shelfLifeDays: "" }));
                    }
                    markDirty();
                  }}
                  className="accent-brand-to"
                />
                Perishable item
              </label>

              {isPerishable && (
                <div className="flex-1 sm:max-w-xs">
                  <label
                    htmlFor="product-shelf-life"
                    className="block text-xs font-medium text-muted-foreground"
                  >
                    Shelf Life (days) *
                  </label>
                  <input
                    id="product-shelf-life"
                    type="number"
                    min={1}
                    value={shelfLifeDays}
                    onChange={(e) => {
                      setShelfLifeDays(e.target.value);
                      if (fieldErrors.shelfLifeDays) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          shelfLifeDays: "",
                        }));
                      }
                      markDirty();
                    }}
                    placeholder="e.g. 3"
                    className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand-from"
                  />
                  {fieldErrors.shelfLifeDays && (
                    <p className="mt-1 text-xs font-medium text-red-600">
                      {fieldErrors.shelfLifeDays}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 5. Names in Other Languages (Collapsed by default) */}
        <section className="rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
          <button
            type="button"
            onClick={() => setShowLanguages((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between gap-2 text-left"
          >
            <span className="flex items-center gap-2 text-base font-semibold text-foreground">
              <Languages className="h-4 w-4 text-brand-to" />
              Names in other languages
            </span>
            {showLanguages ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </button>

          {showLanguages && (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="product-name-gu"
                  className="block text-sm font-medium text-foreground"
                >
                  Gujarati Name
                </label>
                <input
                  id="product-name-gu"
                  type="text"
                  value={nameGu}
                  onChange={(e) => {
                    setNameGu(e.target.value);
                    markDirty();
                  }}
                  placeholder="e.g. પંજાબી સમોસા"
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
                />
              </div>

              <div>
                <label
                  htmlFor="product-name-hi"
                  className="block text-sm font-medium text-foreground"
                >
                  Hindi Name
                </label>
                <input
                  id="product-name-hi"
                  type="text"
                  value={nameHi}
                  onChange={(e) => {
                    setNameHi(e.target.value);
                    markDirty();
                  }}
                  placeholder="e.g. पंजाबी समोसा"
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-brand-from"
                />
              </div>
            </div>
          )}
        </section>

        {isEdit && (
          <section className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-foreground sm:text-lg">
                Discounts Affecting This Product
              </h2>
              <Link
                href={`/admin/discounts/new?productIds=${encodeURIComponent(initialData!.id!)}`}
                className="text-xs font-semibold text-brand-to hover:underline"
              >
                + New discount
              </Link>
            </div>
            {affectingDiscounts.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No active or scheduled discounts currently apply to this product.
              </p>
            ) : (
              <ul className="space-y-2">
                {affectingDiscounts.map((d) => (
                  <li
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted/35 px-3 py-2 text-xs sm:text-sm"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/admin/discounts/${d.id}/edit`}
                        className="font-semibold text-foreground hover:text-brand-to hover:underline"
                      >
                        {d.name}
                      </Link>
                      <span className="rounded bg-brand-to/10 px-1.5 py-0.5 text-[11px] font-bold text-brand-to">
                        {d.type === "percent"
                          ? `${d.value.replace(/\.00$/, "")}% OFF`
                          : `₹${d.value.replace(/\.00$/, "")} OFF`}
                      </span>
                      <span className="rounded bg-surface px-1.5 py-0.5 text-[11px] font-medium uppercase text-muted-foreground">
                        {d.status}
                      </span>
                      {!d.isEnabled && (
                        <span className="rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-semibold text-red-700">
                          Disabled
                        </span>
                      )}
                    </div>
                    <Link
                      href={`/admin/discounts/${d.id}/edit`}
                      className="text-xs font-medium text-brand-to hover:underline"
                    >
                      View / Edit
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* Submit Actions */}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Link
            href={safeReturnTo}
            className="inline-flex items-center justify-center rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
          >
            Cancel
          </Link>
          {!isEdit ? (
            <>
              <button
                type="button"
                disabled={isPending}
                onClick={() => submitWithStatus(status, true)}
                className="cursor-pointer rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-surface-muted disabled:opacity-60"
              >
                {isPending ? "Saving..." : "Save and add another"}
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="brand-gradient-bg cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
              >
                {isPending ? "Saving..." : "Save"}
              </button>
            </>
          ) : (
            <button
              type="submit"
              disabled={isPending}
              className="brand-gradient-bg cursor-pointer rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
            >
              {isPending ? "Saving..." : "Save changes"}
            </button>
          )}
        </div>
      </form>

      {/* Archive / Restore Confirmation Modal */}
      {confirmArchiveOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="archive-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 shadow-lg">
            <h2
              id="archive-confirm-title"
              className="text-lg font-semibold text-foreground"
            >
              {status === "archived" ? "Restore product?" : "Archive product?"}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {status === "archived"
                ? "This product will be restored as a draft."
                : "Archived products are hidden from active listings and can be restored anytime."}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setConfirmArchiveOpen(false)}
                className="cursor-pointer rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleArchiveToggle}
                className="brand-gradient-bg cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm disabled:opacity-60"
              >
                {isPending
                  ? "Updating..."
                  : status === "archived"
                    ? "Restore"
                    : "Archive"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
