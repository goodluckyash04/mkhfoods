"use client";

import type { ReactNode } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";

type SortableItemProps = {
  id: string;
  children: (dragHandle: ReactNode) => ReactNode;
  className?: string;
};

export function SortableItem({
  id,
  children,
  className = "",
}: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const dragHandle = (
    <button
      type="button"
      {...attributes}
      {...listeners}
      title="Drag to reorder"
      aria-label="Drag to reorder"
      className="inline-flex cursor-grab touch-none items-center justify-center rounded-lg p-1.5 text-muted-foreground hover:bg-surface-muted hover:text-foreground active:cursor-grabbing"
    >
      <GripVertical className="h-4 w-4" />
    </button>
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${className} ${isDragging ? "z-30 opacity-85 shadow-md" : ""}`.trim()}
    >
      {children(dragHandle)}
    </div>
  );
}
