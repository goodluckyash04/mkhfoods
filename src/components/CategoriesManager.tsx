"use client";

import { useState, useTransition } from "react";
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
  FolderPlus,
  FolderTree,
  Pencil,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  createCategoryAction,
  moveCategoryAction,
  renameCategoryAction,
  reorderCategoriesAction,
  setCategoryArchivedAction,
} from "@/app/admin/categories/actions";
import { SortableItem } from "@/components/SortableItem";
import { moveItemById } from "@/lib/reindex";

export type CategoryNode = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  sortOrder: number;
  isArchived: boolean;
  productCount: number;
  children: CategoryNode[];
};

type DialogState =
  | { mode: "closed" }
  | { mode: "create-category" }
  | { mode: "create-group"; parentId: string; parentName: string }
  | { mode: "rename"; id: string; currentName: string; isGroup: boolean };

export function CategoriesManager({
  categories: initialCategories,
}: {
  categories: CategoryNode[];
}) {
  const [categories, setCategories] = useState(initialCategories);
  const [showArchived, setShowArchived] = useState(false);
  const [dialog, setDialog] = useState<DialogState>({ mode: "closed" });
  const [nameInput, setNameInput] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Keep local state in sync when server props update after create/rename/archive
  const [prevProp, setPrevProp] = useState(initialCategories);
  if (initialCategories !== prevProp) {
    setPrevProp(initialCategories);
    setCategories(initialCategories);
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const archivedCount = categories.reduce(
    (acc, cat) =>
      acc +
      (cat.isArchived ? 1 : 0) +
      cat.children.filter((c) => c.isArchived).length,
    0,
  );

  const visibleCategories = categories
    .filter((cat) => showArchived || !cat.isArchived)
    .map((cat) => ({
      ...cat,
      children: cat.children.filter((c) => showArchived || !c.isArchived),
    }));

  function openCreateCategory() {
    setNameInput("");
    setFieldError(null);
    setDialog({ mode: "create-category" });
  }

  function openCreateGroup(parentId: string, parentName: string) {
    setNameInput("");
    setFieldError(null);
    setDialog({ mode: "create-group", parentId, parentName });
  }

  function openRename(id: string, currentName: string, isGroup: boolean) {
    setNameInput(currentName);
    setFieldError(null);
    setDialog({ mode: "rename", id, currentName, isGroup });
  }

  function closeDialog() {
    if (isPending) return;
    setDialog({ mode: "closed" });
    setFieldError(null);
  }

  function handleDialogSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setFieldError("Name is required.");
      return;
    }

    startTransition(async () => {
      let result;
      if (dialog.mode === "create-category") {
        result = await createCategoryAction({ name: trimmed, parentId: null });
      } else if (dialog.mode === "create-group") {
        result = await createCategoryAction({
          name: trimmed,
          parentId: dialog.parentId,
        });
      } else if (dialog.mode === "rename") {
        result = await renameCategoryAction({ id: dialog.id, name: trimmed });
      } else {
        return;
      }

      if (!result.ok) {
        setFieldError(result.fieldErrors?.name ?? result.error);
        toast.error(result.error);
        return;
      }

      toast.success(result.message);
      setDialog({ mode: "closed" });
      setFieldError(null);
    });
  }

  function handleMove(id: string, direction: "up" | "down") {
    startTransition(async () => {
      const result = await moveCategoryAction({ id, direction });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
    });
  }

  function handleTopLevelDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const previous = categories;
    const next = moveItemById(categories, String(active.id), String(over.id));
    setCategories(next);

    startTransition(async () => {
      const res = await reorderCategoriesAction({
        parentId: null,
        orderedIds: next.map((c) => c.id),
      });
      if (!res.ok) {
        setCategories(previous);
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
    });
  }

  function handleGroupDragEnd(parentId: string, event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const previous = categories;
    const parent = categories.find((c) => c.id === parentId);
    if (!parent) return;

    const nextChildren = moveItemById(
      parent.children,
      String(active.id),
      String(over.id),
    );
    const nextCategories = categories.map((c) =>
      c.id === parentId ? { ...c, children: nextChildren } : c,
    );
    setCategories(nextCategories);

    startTransition(async () => {
      const res = await reorderCategoriesAction({
        parentId,
        orderedIds: nextChildren.map((g) => g.id),
      });
      if (!res.ok) {
        setCategories(previous);
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
    });
  }

  function handleArchiveToggle(id: string, nextArchived: boolean) {
    startTransition(async () => {
      const result = await setCategoryArchivedAction({ id }, nextArchived);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Categories
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Drag handles or use up/down buttons to reorder categories and
            groups.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {archivedCount > 0 && (
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground sm:text-sm"
            >
              {showArchived
                ? "Hide archived"
                : `Show archived (${archivedCount})`}
            </button>
          )}
          <button
            type="button"
            onClick={openCreateCategory}
            className="brand-gradient-bg inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            Add category
          </button>
        </div>
      </div>

      {visibleCategories.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-sm sm:p-12">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-brand-to">
            <FolderTree className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-foreground">
            No categories to display
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {archivedCount > 0 && !showArchived
              ? "All categories are archived. Toggle 'Show archived' to restore one."
              : "Create your first category to start organizing products."}
          </p>
          <button
            type="button"
            onClick={openCreateCategory}
            className="brand-gradient-bg mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Add category
          </button>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleTopLevelDragEnd}
        >
          <SortableContext
            items={visibleCategories.map((c) => c.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-3" role="tree" aria-label="Category tree">
              {visibleCategories.map((cat, catIdx) => {
                const totalChildrenProducts = cat.children.reduce(
                  (sum, c) => sum + c.productCount,
                  0,
                );

                return (
                  <SortableItem
                    key={cat.id}
                    id={cat.id}
                    className="rounded-2xl border border-border bg-surface p-3 shadow-sm sm:p-4"
                  >
                    {(dragHandle) => (
                      <div
                        role="treeitem"
                        aria-expanded={cat.children.length > 0}
                        aria-selected={false}
                      >
                        {/* Top-level Category Row */}
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex min-w-0 items-center gap-2">
                            {dragHandle}
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-brand-to">
                              <FolderTree className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate font-semibold text-foreground">
                                  {cat.name}
                                </span>
                                {cat.isArchived && (
                                  <span className="rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                    Archived
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground">
                                {cat.productCount} direct{" "}
                                {cat.productCount === 1
                                  ? "product"
                                  : "products"}
                                {cat.children.length > 0 &&
                                  ` · ${cat.children.length} ${
                                    cat.children.length === 1
                                      ? "group"
                                      : "groups"
                                  } (${totalChildrenProducts} products)`}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1 self-end sm:self-auto">
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => openCreateGroup(cat.id, cat.name)}
                              title="Add group"
                              aria-label={`Add group under ${cat.name}`}
                              className="inline-flex cursor-pointer items-center justify-center rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
                            >
                              <FolderPlus className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                openRename(cat.id, cat.name, false)
                              }
                              title="Rename category"
                              aria-label={`Rename ${cat.name}`}
                              className="inline-flex cursor-pointer items-center justify-center rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={isPending || catIdx === 0}
                              onClick={() => handleMove(cat.id, "up")}
                              title="Move up"
                              aria-label={`Move ${cat.name} up`}
                              className="inline-flex cursor-pointer items-center justify-center rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <ArrowUp className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={
                                isPending ||
                                catIdx === visibleCategories.length - 1
                              }
                              onClick={() => handleMove(cat.id, "down")}
                              title="Move down"
                              aria-label={`Move ${cat.name} down`}
                              className="inline-flex cursor-pointer items-center justify-center rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
                            >
                              <ArrowDown className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                handleArchiveToggle(cat.id, !cat.isArchived)
                              }
                              title={
                                cat.isArchived
                                  ? "Restore category"
                                  : "Archive category"
                              }
                              aria-label={
                                cat.isArchived
                                  ? `Restore ${cat.name}`
                                  : `Archive ${cat.name}`
                              }
                              className="inline-flex cursor-pointer items-center justify-center rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
                            >
                              {cat.isArchived ? (
                                <RotateCcw className="h-4 w-4" />
                              ) : (
                                <Archive className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Indented Child Groups (own DndContext scoped to same parent) */}
                        {cat.children.length > 0 && (
                          <DndContext
                            sensors={sensors}
                            collisionDetection={closestCenter}
                            onDragEnd={(ev) => handleGroupDragEnd(cat.id, ev)}
                          >
                            <SortableContext
                              items={cat.children.map((g) => g.id)}
                              strategy={verticalListSortingStrategy}
                            >
                              <div
                                role="group"
                                className="mt-3 ml-3 space-y-2 border-l-2 border-border pl-3 sm:ml-5 sm:pl-5"
                              >
                                {cat.children.map((group, groupIdx) => (
                                  <SortableItem
                                    key={group.id}
                                    id={group.id}
                                    className="rounded-xl border border-border/70 bg-surface-muted/40 px-3 py-2.5"
                                  >
                                    {(groupHandle) => (
                                      <div
                                        role="treeitem"
                                        aria-selected={false}
                                        className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                                      >
                                        <div className="flex min-w-0 items-center gap-2">
                                          {groupHandle}
                                          <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                              <span className="truncate text-sm font-medium text-foreground">
                                                {group.name}
                                              </span>
                                              {group.isArchived && (
                                                <span className="rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                                  Archived
                                                </span>
                                              )}
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                              {group.productCount}{" "}
                                              {group.productCount === 1
                                                ? "product"
                                                : "products"}
                                            </p>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-1 self-end sm:self-auto">
                                          <button
                                            type="button"
                                            disabled={isPending}
                                            onClick={() =>
                                              openRename(
                                                group.id,
                                                group.name,
                                                true,
                                              )
                                            }
                                            title="Rename group"
                                            aria-label={`Rename ${group.name}`}
                                            className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface hover:text-foreground disabled:opacity-40"
                                          >
                                            <Pencil className="h-3.5 w-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            disabled={
                                              isPending || groupIdx === 0
                                            }
                                            onClick={() =>
                                              handleMove(group.id, "up")
                                            }
                                            title="Move up"
                                            aria-label={`Move ${group.name} up`}
                                            className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
                                          >
                                            <ArrowUp className="h-3.5 w-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            disabled={
                                              isPending ||
                                              groupIdx ===
                                                cat.children.length - 1
                                            }
                                            onClick={() =>
                                              handleMove(group.id, "down")
                                            }
                                            title="Move down"
                                            aria-label={`Move ${group.name} down`}
                                            className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
                                          >
                                            <ArrowDown className="h-3.5 w-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            disabled={isPending}
                                            onClick={() =>
                                              handleArchiveToggle(
                                                group.id,
                                                !group.isArchived,
                                              )
                                            }
                                            title={
                                              group.isArchived
                                                ? "Restore group"
                                                : "Archive group"
                                            }
                                            aria-label={
                                              group.isArchived
                                                ? `Restore ${group.name}`
                                                : `Archive ${group.name}`
                                            }
                                            className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface hover:text-foreground disabled:opacity-40"
                                          >
                                            {group.isArchived ? (
                                              <RotateCcw className="h-3.5 w-3.5" />
                                            ) : (
                                              <Archive className="h-3.5 w-3.5" />
                                            )}
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </SortableItem>
                                ))}
                              </div>
                            </SortableContext>
                          </DndContext>
                        )}
                      </div>
                    )}
                  </SortableItem>
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* Inline Dialog */}
      {dialog.mode !== "closed" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="category-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="category-dialog-title"
                className="text-lg font-semibold text-foreground"
              >
                {dialog.mode === "create-category" && "Add Category"}
                {dialog.mode === "create-group" &&
                  `Add Group under "${dialog.parentName}"`}
                {dialog.mode === "rename" &&
                  (dialog.isGroup ? "Rename Group" : "Rename Category")}
              </h2>
              <button
                type="button"
                onClick={closeDialog}
                aria-label="Close dialog"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleDialogSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="category-name-input"
                  className="block text-sm font-medium text-foreground"
                >
                  Name
                </label>
                <input
                  id="category-name-input"
                  type="text"
                  autoFocus
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    if (fieldError) setFieldError(null);
                  }}
                  placeholder={
                    dialog.mode === "create-group"
                      ? "e.g. Samosas"
                      : "e.g. Snacks"
                  }
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-brand-from"
                />
                {fieldError && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">
                    {fieldError}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeDialog}
                  disabled={isPending}
                  className="cursor-pointer rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-muted disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="brand-gradient-bg cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
                >
                  {isPending ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
