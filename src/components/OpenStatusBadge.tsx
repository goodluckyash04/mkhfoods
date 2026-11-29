"use client";

import { useEffect, useState } from "react";
import type { OpeningHoursMap } from "@/db/schema";
import { isOpenNow } from "@/lib/business-hours";

type OpenStatusBadgeProps = {
  hours: OpeningHoursMap;
  timezone: string;
};

export function OpenStatusBadge({ hours, timezone }: OpenStatusBadgeProps) {
  const [open, setOpen] = useState<boolean | null>(null);

  useEffect(() => {
    const update = () => setOpen(isOpenNow(hours, new Date(), timezone));
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [hours, timezone]);

  if (open === null) {
    return null;
  }

  return (
    <span
      className={
        open
          ? "rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700"
          : "rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground"
      }
    >
      {open ? "Open now" : "Closed"}
    </span>
  );
}
