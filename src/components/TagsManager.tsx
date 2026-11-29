"use client";

import { useState, useTransition } from "react";
import { Archive, Pencil, Plus, RotateCcw, Tag, X } from "lucide-react";
import { toast } from "sonner";
import {
  createTagAction,
  setTagArchivedAction,
  updateTagAction,
} from "@/app/admin/tags/actions";
import {
  getTagIcon,
  TAG_ICON_OPTIONS,
  type TagIconName,
} from "@/lib/tag-icons";

export type TagRow = {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  sortOrder: number;
  isArchived: boolean;
  productCount: number;
};

type DialogState =
  | { mode: "closed" }
  | { mode: "create" }
  | { mode: "edit"; tag: TagRow };

export function TagsManager({ tags }: { tags: TagRow[] }) {
  const [showArchived, setShowArchived] = useState(false);
  const [dialog, setDialog] = useState<DialogState>({ mode: "closed" });
  const [nameInput, setNameInput] = useState("");
  const [iconInput, setIconInput] = useState<TagIconName>("Tag");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const archivedCount = tags.filter((t) => t.isArchived).length;
  const visibleTags = tags.filter((t) => showArchived || !t.isArchived);

  function openCreate() {
    setNameInput("");
    setIconInput("Tag");
    setFieldError(null);
    setDialog({ mode: "create" });
  }

  function openEdit(tag: TagRow) {
    setNameInput(tag.name);
    setIconInput(
      tag.icon && (TAG_ICON_OPTIONS as string[]).includes(tag.icon)
        ? (tag.icon as TagIconName)
        : "Tag",
    );
    setFieldError(null);
    setDialog({ mode: "edit", tag });
  }

  function closeDialog() {
    if (isPending) return;
    setDialog({ mode: "closed" });
    setFieldError(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setFieldError("Tag name is required.");
      return;
    }

    startTransition(async () => {
      const result =
        dialog.mode === "create"
          ? await createTagAction({ name: trimmed, icon: iconInput })
          : dialog.mode === "edit"
            ? await updateTagAction({
                id: dialog.tag.id,
                name: trimmed,
                icon: iconInput,
              })
            : null;

      if (!result) return;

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

  function handleArchiveToggle(id: string, nextArchived: boolean) {
    startTransition(async () => {
      const result = await setTagArchivedAction({ id }, nextArchived);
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
            Tags
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Highlight preparation styles and dietary attributes on products.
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
            onClick={openCreate}
            className="brand-gradient-bg inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            Add tag
          </button>
        </div>
      </div>

      {visibleTags.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface p-8 text-center shadow-sm sm:p-12">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-brand-to">
            <Tag className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-foreground">
            No tags to display
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {archivedCount > 0 && !showArchived
              ? "All tags are archived. Toggle 'Show archived' to restore one."
              : "Create your first tag to label products."}
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="brand-gradient-bg mt-5 inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Add tag
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table (>= 640px) */}
          <div className="hidden overflow-hidden rounded-2xl border border-border bg-surface shadow-sm sm:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/50 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Tag</th>
                  <th className="px-4 py-3">Products</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibleTags.map((tag) => {
                  const Icon = getTagIcon(tag.icon);
                  return (
                    <tr key={tag.id} className="hover:bg-surface-muted/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-brand-to">
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="font-medium text-foreground">
                            {tag.name}
                          </span>
                          {tag.isArchived && (
                            <span className="rounded-md bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                              Archived
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {tag.productCount}{" "}
                        {tag.productCount === 1 ? "product" : "products"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => openEdit(tag)}
                            title="Edit tag"
                            aria-label={`Edit ${tag.name}`}
                            className="inline-flex cursor-pointer items-center justify-center rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() =>
                              handleArchiveToggle(tag.id, !tag.isArchived)
                            }
                            title={
                              tag.isArchived ? "Restore tag" : "Archive tag"
                            }
                            aria-label={
                              tag.isArchived
                                ? `Restore ${tag.name}`
                                : `Archive ${tag.name}`
                            }
                            className="inline-flex cursor-pointer items-center justify-center rounded-lg p-2 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground disabled:opacity-40"
                          >
                            {tag.isArchived ? (
                              <RotateCcw className="h-4 w-4" />
                            ) : (
                              <Archive className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards (< 640px) */}
          <div className="space-y-3 sm:hidden">
            {visibleTags.map((tag) => {
              const Icon = getTagIcon(tag.icon);
              return (
                <div
                  key={tag.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3.5 shadow-sm"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-brand-to">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {tag.name}
                        </span>
                        {tag.isArchived && (
                          <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            Archived
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {tag.productCount}{" "}
                        {tag.productCount === 1 ? "product" : "products"}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => openEdit(tag)}
                      title="Edit tag"
                      aria-label={`Edit ${tag.name}`}
                      className="inline-flex cursor-pointer items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        handleArchiveToggle(tag.id, !tag.isArchived)
                      }
                      title={tag.isArchived ? "Restore tag" : "Archive tag"}
                      aria-label={
                        tag.isArchived
                          ? `Restore ${tag.name}`
                          : `Archive ${tag.name}`
                      }
                      className="inline-flex cursor-pointer items-center justify-center rounded-lg p-2 text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                    >
                      {tag.isArchived ? (
                        <RotateCcw className="h-4 w-4" />
                      ) : (
                        <Archive className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Inline Dialog */}
      {dialog.mode !== "closed" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tag-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="tag-dialog-title"
                className="text-lg font-semibold text-foreground"
              >
                {dialog.mode === "create" ? "Add Tag" : "Edit Tag"}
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

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="tag-name-input"
                  className="block text-sm font-medium text-foreground"
                >
                  Name
                </label>
                <input
                  id="tag-name-input"
                  type="text"
                  autoFocus
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    if (fieldError) setFieldError(null);
                  }}
                  placeholder="e.g. Jain Friendly"
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground outline-none transition-colors focus:border-brand-from"
                />
                {fieldError && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">
                    {fieldError}
                  </p>
                )}
              </div>

              <div>
                <span className="block text-sm font-medium text-foreground">
                  Icon
                </span>
                <div className="mt-2 grid grid-cols-6 gap-2">
                  {TAG_ICON_OPTIONS.map((opt) => {
                    const Icon = getTagIcon(opt);
                    const selected = iconInput === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setIconInput(opt)}
                        title={opt}
                        aria-label={`Select ${opt} icon`}
                        aria-pressed={selected}
                        className={
                          selected
                            ? "brand-gradient-bg flex h-10 cursor-pointer items-center justify-center rounded-xl text-white shadow-sm"
                            : "flex h-10 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                        }
                      >
                        <Icon className="h-4 w-4" />
                      </button>
                    );
                  })}
                </div>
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
