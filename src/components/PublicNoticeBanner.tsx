"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Info, X } from "lucide-react";
import { Container } from "@/components/Container";
import { isAnnouncementActive } from "@/lib/business-hours";

type PublicNoticeBannerProps = {
  enabled: boolean;
  text: string;
  tone: "info" | "warning";
  startsAt: string | null;
  endsAt: string | null;
  forcePreview?: boolean;
};

export function PublicNoticeBanner({
  enabled,
  text,
  tone,
  startsAt,
  endsAt,
  forcePreview = false,
}: PublicNoticeBannerProps) {
  const storageKey = `mkh_banner_dismissed_${text.trim().slice(0, 40)}_${startsAt ?? ""}`;
  const [visible, setVisible] = useState(forcePreview);

  useEffect(() => {
    if (forcePreview) return;

    const active = isAnnouncementActive(
      {
        announcementEnabled: enabled,
        announcementText: text,
        announcementStartsAt: startsAt,
        announcementEndsAt: endsAt,
      },
      new Date(),
    );

    if (!active) {
      return;
    }

    let isDismissed = false;
    try {
      isDismissed = window.sessionStorage.getItem(storageKey) === "1";
    } catch {
      isDismissed = false;
    }

    if (!isDismissed) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setVisible(true);
    }
  }, [enabled, text, startsAt, endsAt, storageKey, forcePreview]);

  if (!visible || !text.trim()) {
    return null;
  }

  function handleDismiss() {
    setVisible(false);
    if (!forcePreview) {
      try {
        window.sessionStorage.setItem(storageKey, "1");
      } catch {
        // Ignore storage errors
      }
    }
  }

  const isWarning = tone === "warning";

  return (
    <div
      role="status"
      className={
        isWarning
          ? "border-b border-amber-300 bg-amber-50 text-amber-950"
          : "border-b border-brand-from/25 bg-surface-muted text-foreground"
      }
    >
      <Container className="flex items-center justify-between gap-3 py-2 text-xs sm:text-sm">
        <div className="flex min-w-0 items-center gap-2">
          {isWarning ? (
            <AlertTriangle
              className="h-4 w-4 shrink-0 text-amber-700"
              aria-hidden="true"
            />
          ) : (
            <Info
              className="h-4 w-4 shrink-0 text-brand-to"
              aria-hidden="true"
            />
          )}
          <p className="truncate font-medium">{text}</p>
        </div>
        {!forcePreview && (
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss notice"
            className="shrink-0 cursor-pointer rounded-lg p-1 opacity-75 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </Container>
    </div>
  );
}
