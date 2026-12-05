"use client";

import { useNow } from "@/lib/use-now";

export function FooterBottomBar({ businessName }: { businessName: string }) {
  const now = useNow(60_000 * 60);
  const year = now ? now.getFullYear() : 2026;

  return (
    <div className="border-t border-border pt-2 pr-32 text-[11px] leading-snug text-muted-foreground sm:pt-3 sm:pr-0 sm:text-xs">
      <p>
        &copy; {year} {businessName}. All rights reserved.
      </p>
    </div>
  );
}
