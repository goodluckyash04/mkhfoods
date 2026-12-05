"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Archive,
  Ban,
  CheckCircle2,
  Copy,
  EyeOff,
  Globe,
  MoreVertical,
  Pencil,
  Percent,
  RotateCcw,
  X,
} from "lucide-react";
import type { ProductListItem } from "@/app/admin/products/queries";

type ProductRowMenuProps = {
  item: ProductListItem;
  editHref: string;
  isPending: boolean;
  onTogglePublish: () => void;
  onToggleAvailability: () => void;
  onDuplicate: () => void;
  onToggleArchive: () => void;
};

type DropdownCoords = {
  top?: number;
  bottom?: number;
  right: number;
};

/**
 * Three-dot row actions menu for /admin/products.
 * Opens a fixed-position keyboard-navigable dropdown on sm+ screens (never clipped by table overflow)
 * and a bottom sheet on mobile viewports (< 640px).
 */
export function ProductRowMenu({
  item,
  editHref,
  isPending,
  onTogglePublish,
  onToggleAvailability,
  onDuplicate,
  onToggleArchive,
}: ProductRowMenuProps) {
  const [mode, setMode] = useState<"closed" | "dropdown" | "sheet">("closed");
  const [coords, setCoords] = useState<DropdownCoords>({ right: 16, top: 0 });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const isPublished = item.status === "published";
  const isSoldOut = item.availability === "sold_out";
  const isArchived = item.status === "archived";

  function openMenu() {
    const isMobile = window.matchMedia("(max-width: 639px)").matches;
    if (!isMobile && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const right = Math.max(8, window.innerWidth - rect.right);
      if (spaceBelow < 270 && rect.top > 270) {
        setCoords({ right, bottom: window.innerHeight - rect.top + 4 });
      } else {
        setCoords({ right, top: rect.bottom + 4 });
      }
    }
    setMode(isMobile ? "sheet" : "dropdown");
  }

  function closeMenu(returnFocus = false) {
    setMode("closed");
    if (returnFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }

  useEffect(() => {
    if (mode === "closed") return;

    const menuEl = menuRef.current;
    const getItems = () =>
      menuEl
        ? Array.from(
            menuEl.querySelectorAll<HTMLElement>(
              '[role="menuitem"]:not([disabled])',
            ),
          )
        : [];

    getItems()[0]?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMenu(true);
        return;
      }

      const menuItems = getItems();
      if (menuItems.length === 0) return;
      const currentIdx = menuItems.indexOf(
        document.activeElement as HTMLElement,
      );

      if (e.key === "ArrowDown") {
        e.preventDefault();
        menuItems[currentIdx < 0 ? 0 : (currentIdx + 1) % menuItems.length]?.focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        menuItems[
          currentIdx < 0
            ? menuItems.length - 1
            : (currentIdx - 1 + menuItems.length) % menuItems.length
        ]?.focus();
      } else if (e.key === "Home") {
        e.preventDefault();
        menuItems[0]?.focus();
      } else if (e.key === "End") {
        e.preventDefault();
        menuItems[menuItems.length - 1]?.focus();
      } else if (mode === "dropdown" && e.key === "Tab") {
        setMode("closed");
      }
    };

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        menuRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setMode("closed");
    };

    const onScroll = () => {
      if (mode === "dropdown") {
        setMode("closed");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    if (mode === "dropdown") {
      document.addEventListener("mousedown", onPointerDown);
      document.addEventListener("touchstart", onPointerDown);
      window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    }

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [mode]);

  const itemClassName = (isSheet: boolean, destructive = false) =>
    `flex w-full cursor-pointer items-center gap-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from disabled:opacity-40 ${
      isSheet
        ? "min-h-[44px] rounded-xl px-3.5 py-2.5 text-sm font-medium"
        : "rounded-lg px-3 py-2 text-xs font-medium"
    } ${
      destructive
        ? "text-red-700 hover:bg-red-50 focus-visible:bg-red-50"
        : "text-foreground hover:bg-surface-muted focus-visible:bg-surface-muted"
    }`;

  function renderItems(isSheet: boolean) {
    return (
      <>
        <Link
          href={editHref}
          role="menuitem"
          onClick={() => setMode("closed")}
          className={itemClassName(isSheet)}
        >
          <Pencil
            className="h-4 w-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          Edit
        </Link>

        <button
          type="button"
          role="menuitem"
          disabled={isPending}
          onClick={() => {
            setMode("closed");
            onTogglePublish();
          }}
          className={itemClassName(isSheet)}
        >
          {isPublished ? (
            <>
              <EyeOff
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              Unpublish (move to draft)
            </>
          ) : (
            <>
              <Globe
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              Publish
            </>
          )}
        </button>

        <button
          type="button"
          role="menuitem"
          disabled={isPending}
          onClick={() => {
            setMode("closed");
            onToggleAvailability();
          }}
          className={itemClassName(isSheet)}
        >
          {isSoldOut ? (
            <>
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              Mark available
            </>
          ) : (
            <>
              <Ban
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              Mark sold out
            </>
          )}
        </button>

        <button
          type="button"
          role="menuitem"
          disabled={isPending}
          onClick={() => {
            setMode("closed");
            onDuplicate();
          }}
          className={itemClassName(isSheet)}
        >
          <Copy
            className="h-4 w-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          Duplicate
        </button>

        <Link
          href={`/admin/discounts/new?productIds=${encodeURIComponent(item.id)}`}
          role="menuitem"
          onClick={() => setMode("closed")}
          className={itemClassName(isSheet)}
        >
          <Percent
            className="h-4 w-4 shrink-0 text-brand-to"
            aria-hidden="true"
          />
          Add discount
        </Link>

        <div className="my-1 border-t border-border" role="separator" />

        <button
          type="button"
          role="menuitem"
          disabled={isPending}
          onClick={() => {
            setMode("closed");
            onToggleArchive();
          }}
          className={itemClassName(isSheet, !isArchived)}
        >
          {isArchived ? (
            <>
              <RotateCcw
                className="h-4 w-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              Restore to draft
            </>
          ) : (
            <>
              <Archive
                className="h-4 w-4 shrink-0 text-red-600"
                aria-hidden="true"
              />
              Archive product
            </>
          )}
        </button>
      </>
    );
  }

  return (
    <div className="relative inline-flex" data-row-interactive="true">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (mode === "closed" ? openMenu() : closeMenu(false))}
        aria-label={`More actions for ${item.name}`}
        aria-haspopup="menu"
        aria-expanded={mode !== "closed"}
        className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:h-9 sm:w-9 sm:rounded-lg"
      >
        <MoreVertical className="h-4 w-4" aria-hidden="true" />
      </button>

      {mode === "dropdown" && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={`Actions for ${item.name}`}
          style={{
            top: coords.top,
            bottom: coords.bottom,
            right: coords.right,
          }}
          className="fixed z-50 w-56 rounded-2xl border border-border bg-surface p-1.5 shadow-xl"
        >
          {renderItems(false)}
        </div>
      )}

      {mode === "sheet" && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-foreground/45 backdrop-blur-xs"
          data-row-interactive="true"
        >
          <button
            type="button"
            aria-label="Close actions sheet"
            onClick={() => closeMenu(true)}
            className="absolute inset-0 cursor-default"
          />
          <div
            ref={menuRef}
            role="dialog"
            aria-modal="true"
            aria-label={`Actions for ${item.name}`}
            className="relative z-10 w-full rounded-t-3xl border-t border-border bg-surface px-4 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl"
          >
            <div className="mb-2 flex items-center justify-between gap-2 border-b border-border pb-2.5">
              <p className="truncate text-sm font-semibold text-foreground">
                {item.name}
              </p>
              <button
                type="button"
                onClick={() => closeMenu(true)}
                aria-label="Close actions"
                className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-muted-foreground hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div role="menu" className="space-y-1">
              {renderItems(true)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
