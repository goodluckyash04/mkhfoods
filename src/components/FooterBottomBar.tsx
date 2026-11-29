"use client";

import { ArrowUp } from "lucide-react";
import { useNow } from "@/lib/use-now";

export function FooterBottomBar({ businessName }: { businessName: string }) {
  const now = useNow(60_000 * 60);
  const year = now ? now.getFullYear() : 2026;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-xs text-muted-foreground">
      <p>
        &copy; {year} {businessName}. All rights reserved.
      </p>
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
      >
        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
        Back to top
      </button>
    </div>
  );
}
