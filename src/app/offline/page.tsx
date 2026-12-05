import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff } from "lucide-react";
import { OfflineRetryButton } from "@/components/OfflineRetryButton";

export const metadata: Metadata = {
  title: "You're Offline",
};

/**
 * Offline fallback page — served by the service worker when the user navigates
 * to a page that is not cached and the network is unavailable.
 */
export default function OfflinePage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-border bg-surface-muted text-brand-to shadow-xs">
        <WifiOff className="h-8 w-8" aria-hidden="true" />
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          You&rsquo;re offline
        </h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          It looks like your internet connection is unavailable. Some pages you
          visited earlier may still be accessible from the catalog.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link
          href="/catalog"
          className="brand-gradient-bg inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
        >
          Try the catalog
        </Link>
        <OfflineRetryButton />
      </div>

      <p className="text-xs text-muted-foreground">
        Your basket is saved on this device and will be ready when you&rsquo;re
        back online.
      </p>
    </div>
  );
}
