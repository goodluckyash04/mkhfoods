"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import { ArrowDown, ArrowUp, Star } from "lucide-react";
import { toast } from "sonner";
import {
  reorderFeaturedProductsAction,
  toggleProductFeaturedAction,
} from "@/app/admin/products/actions";
import { ProductImage } from "@/components/ProductImage";
import { SortableItem } from "@/components/SortableItem";
import type { ProductImageMeta } from "@/db/images";
import { moveItemById } from "@/lib/reindex";

export type FeaturedAdminItem = {
  id: string;
  name: string;
  categoryName: string;
  badge: "none" | "bestseller" | "must_try" | "new";
  primaryImage: ProductImageMeta | null;
};

export function FeaturedAdminClient({
  initialItems,
}: {
  initialItems: FeaturedAdminItem[];
}) {
  const router = useRouter();
  const [items, setItems] = useState(initialItems);
  const [prevProp, setPrevProp] = useState(initialItems);
  if (initialItems !== prevProp) {
    setPrevProp(initialItems);
    setItems(initialItems);
  }
  const [isPending, startTransition] = useTransition();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  function saveOrder(nextItems: FeaturedAdminItem[]) {
    setItems(nextItems);
    startTransition(async () => {
      const res = await reorderFeaturedProductsAction({
        orderedIds: nextItems.map((i) => i.id),
      });
      if (!res.ok) {
        toast.error(res.error);
        setItems(initialItems);
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const fromIdx = items.findIndex((i) => i.id === active.id);
    const toIdx = items.findIndex((i) => i.id === over.id);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...items];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    saveOrder(next);
  }

  function handleMoveStep(id: string, direction: "up" | "down") {
    const next = moveItemById(items, id, direction);
    if (next === items) return;
    saveOrder(next);
  }

  function handleUnfeature(id: string) {
    startTransition(async () => {
      const res = await toggleProductFeaturedAction({ id });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(res.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Featured Products
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Up to 8 featured products appear in the &ldquo;Recommended for
            you&rdquo; section on the home page. Drag or use arrows to reorder.
          </p>
        </div>
        <Link
          href="/admin/products"
          className="rounded-xl border border-border bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-muted"
        >
          Manage in Products
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
          <Star className="mx-auto h-8 w-8 text-muted-foreground/60" />
          <p className="mt-2 text-sm font-medium text-foreground">
            No featured products yet
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Star published products in{" "}
            <Link
              href="/admin/products"
              className="font-semibold text-brand-to hover:underline"
            >
              Products
            </Link>{" "}
            to feature them on the home page. Until then, the home page falls
            back to Best Sellers and newest items.
          </p>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={items.map((i) => i.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2.5">
              {items.map((item, idx) => (
                <SortableItem
                  key={item.id}
                  id={item.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3 shadow-xs"
                >
                  {(dragHandle) => (
                    <>
                      <div className="flex min-w-0 items-center gap-3">
                        {dragHandle}
                        <span className="w-6 text-center text-xs font-bold text-muted-foreground">
                          #{idx + 1}
                        </span>
                        <ProductImage
                          image={item.primaryImage}
                          productName={item.name}
                          size="thumb"
                          width={44}
                          height={44}
                          className="h-11 w-11 shrink-0 rounded-xl object-cover"
                        />
                        <div className="min-w-0">
                          <Link
                            href={`/admin/products/${item.id}/edit`}
                            className="block truncate text-sm font-semibold text-foreground hover:text-brand-to"
                          >
                            {item.name}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {item.categoryName}
                            {idx >= 8 && (
                              <span className="ml-2 text-amber-700">
                                (Beyond top 8 — hidden on home page)
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isPending || idx === 0}
                          onClick={() => handleMoveStep(item.id, "up")}
                          aria-label={`Move ${item.name} up`}
                          className="rounded-lg border border-border bg-surface p-1.5 text-muted-foreground hover:bg-surface-muted hover:text-foreground disabled:opacity-30"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={isPending || idx === items.length - 1}
                          onClick={() => handleMoveStep(item.id, "down")}
                          aria-label={`Move ${item.name} down`}
                          className="rounded-lg border border-border bg-surface p-1.5 text-muted-foreground hover:bg-surface-muted hover:text-foreground disabled:opacity-30"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleUnfeature(item.id)}
                          aria-label={`Remove ${item.name} from featured`}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-amber-600 hover:bg-amber-50 disabled:opacity-50"
                        >
                          <Star className="h-3.5 w-3.5" fill="currentColor" />
                          Remove
                        </button>
                      </div>
                    </>
                  )}
                </SortableItem>
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
}
