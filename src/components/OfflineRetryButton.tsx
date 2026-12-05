"use client";

import { RefreshCw } from "lucide-react";

/**
 * Interactive retry button for the offline fallback page.
 */
export function OfflineRetryButton() {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-surface px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-surface-muted active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
    >
      <RefreshCw className="h-4 w-4 text-brand-to" aria-hidden="true" />
      Retry
    </button>
  );
}
