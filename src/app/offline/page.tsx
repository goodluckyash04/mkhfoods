import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "You're Offline",
};

/**
 * Offline fallback page — served by the service worker when the user navigates
 * to a page that is not cached and the network is unavailable.
 */
export default function OfflinePage() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-6 px-6 text-center">
      {/* Icon */}
      <div className="text-7xl" role="img" aria-label="No internet">
        📶
      </div>

      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-foreground">
          You&rsquo;re offline
        </h1>
        <p className="text-muted-foreground max-w-sm">
          It looks like your internet connection is unavailable. Some pages you
          visited earlier may still be accessible from the catalog.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <Link
          href="/catalog"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow transition hover:opacity-90 active:scale-95"
        >
          Try the catalog
        </Link>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-6 py-3 text-sm font-semibold text-foreground transition hover:bg-muted active:scale-95"
        >
          Retry
        </button>
      </div>

      <p className="text-xs text-muted-foreground">
        Your basket is saved on this device and will be ready when you&rsquo;re
        back online.
      </p>
    </div>
  );
}
