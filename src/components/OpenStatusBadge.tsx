"use client";

import { useEffect, useRef, useState } from "react";
import { Clock, X } from "lucide-react";
import type { OpeningHoursMap } from "@/db/schema";
import {
  formatShortTime,
  getOpenStatusSummary,
  WEEKDAYS,
} from "@/lib/business-hours";
import { useNow } from "@/lib/use-now";

type OpenStatusBadgeProps = {
  hours: OpeningHoursMap;
  timezone: string;
  compactOnMobile?: boolean;
  popoverPlacement?: "top" | "bottom";
  popoverAlign?: "left" | "right" | "responsive";
};

/**
 * Compact interactive open/closed status chip ("Open · until 9 PM" /
 * "Closed · opens 9 AM tomorrow"). Clicking opens a small popover listing
 * the full weekly opening hours.
 */
export function OpenStatusBadge({
  hours,
  timezone,
  compactOnMobile = false,
  popoverPlacement = "bottom",
  popoverAlign = "right",
}: OpenStatusBadgeProps) {
  const now = useNow(60_000);
  const [openPopover, setOpenPopover] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openPopover) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenPopover(false);
        buttonRef.current?.focus();
      }
    };
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        popoverRef.current?.contains(target) ||
        buttonRef.current?.contains(target)
      ) {
        return;
      }
      setOpenPopover(false);
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [openPopover]);

  if (!now) {
    return null;
  }

  const summary = getOpenStatusSummary(hours, now, timezone);
  const placementClass =
    popoverPlacement === "top" ? "bottom-full mb-2" : "top-full mt-2";
  const alignClass =
    popoverAlign === "left"
      ? "left-0"
      : popoverAlign === "responsive"
        ? "left-0 sm:left-auto sm:right-0"
        : "right-0";

  return (
    <div className="relative inline-flex">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpenPopover((v) => !v)}
        aria-expanded={openPopover}
        aria-haspopup="dialog"
        aria-label={`${summary.label}. Click to view weekly opening hours.`}
        className={`inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:text-xs ${
          summary.isOpen
            ? "border-emerald-200 bg-emerald-50/90 text-emerald-800 hover:bg-emerald-100/80"
            : "border-border bg-surface-muted text-muted-foreground hover:text-foreground"
        }`}
      >
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
            summary.isOpen ? "bg-emerald-500" : "bg-muted-foreground/60"
          }`}
          aria-hidden="true"
        />
        {compactOnMobile ? (
          <>
            <span className="sm:hidden">{summary.shortLabel}</span>
            <span className="hidden whitespace-nowrap sm:inline">
              {summary.label}
            </span>
          </>
        ) : (
          <span className="whitespace-nowrap">{summary.label}</span>
        )}
      </button>

      {openPopover && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Weekly opening hours"
          className={`absolute ${placementClass} ${alignClass} z-50 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-surface p-3.5 text-left shadow-xl`}
        >
          <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-border pb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-foreground">
              <Clock className="h-3.5 w-3.5 text-brand-to" aria-hidden="true" />
              Opening Hours
            </span>
            <button
              type="button"
              onClick={() => {
                setOpenPopover(false);
                buttonRef.current?.focus();
              }}
              aria-label="Close hours"
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <dl className="space-y-1.5 text-xs">
            {WEEKDAYS.map((day) => {
              const slot = hours[day.key];
              return (
                <div
                  key={day.key}
                  className="flex items-center justify-between gap-2"
                >
                  <dt className="font-medium text-foreground">{day.label}</dt>
                  <dd className="text-muted-foreground">
                    {!slot || slot.closed
                      ? "Closed"
                      : `${formatShortTime(slot.open)} – ${formatShortTime(slot.close)}`}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      )}
    </div>
  );
}
