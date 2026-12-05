"use client";

import { useNow } from "@/lib/use-now";

export function FooterBottomBar({ businessName }: { businessName: string }) {
  const now = useNow(60_000 * 60);
  const year = now ? now.getFullYear() : 2026;

  return (
    <div className="border-t border-border pt-3.5 text-xs text-muted-foreground">
      <p>
        &copy; {year} {businessName}. All rights reserved.
      </p>
    </div>
  );
}
