"use client";

import { useEffect, useState } from "react";
import { X, Download } from "lucide-react";

/**
 * BeforeInstallPromptEvent is not in the standard lib; type it locally.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED_KEY = "mkh-pwa-install-dismissed";

/**
 * Shows a bottom banner asking the user to install the app.
 * Hides itself once dismissed (persisted in localStorage) or after install.
 * Only appears on devices that support the beforeinstallprompt API (Android /
 * Chrome/Edge on desktop). On iOS the user is shown a manual guide.
 */
export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Don't show if already dismissed or already installed (standalone mode)
    if (
      localStorage.getItem(DISMISSED_KEY) ||
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone
    ) {
      return;
    }

    // iOS Safari — no beforeinstallprompt; show manual guide instead
    const isIos =
      /iphone|ipad|ipod/i.test(navigator.userAgent) && !("MSStream" in window);
    if (isIos) {
      // Delay so it doesn't flash immediately on page load
      const t = setTimeout(() => setShowIosGuide(true), 3000);
      return () => clearTimeout(t);
    }

    // Android / Chrome / Edge
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      // Delay so it doesn't interrupt first meaningful paint
      setTimeout(() => setVisible(true), 2000);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, "1");
    setVisible(false);
    setShowIosGuide(false);
  };

  const install = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setDeferredPrompt(null);
      setVisible(false);
    }
  };

  if (showIosGuide) {
    return (
      <div
        role="banner"
        aria-label="Install app"
        className="fixed bottom-0 inset-x-0 z-50 p-4 bg-white dark:bg-neutral-900 border-t border-border shadow-lg"
      >
        <button
          onClick={dismiss}
          aria-label="Dismiss"
          className="absolute top-3 right-3 p-1 rounded-full text-muted-foreground hover:bg-muted"
        >
          <X size={18} />
        </button>
        <div className="flex items-start gap-3 max-w-sm mx-auto">
          <span className="text-2xl mt-0.5">📱</span>
          <div className="text-sm text-foreground">
            <p className="font-semibold mb-1">Add to Home Screen</p>
            <p className="text-muted-foreground">
              Tap the{" "}
              <span className="font-medium text-foreground">Share</span> button
              in Safari, then{" "}
              <span className="font-medium text-foreground">
                &ldquo;Add to Home Screen&rdquo;
              </span>{" "}
              for quick access.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!visible || !deferredPrompt) return null;

  return (
    <div
      role="banner"
      aria-label="Install app"
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:left-auto sm:right-4 sm:w-80 z-50 rounded-2xl bg-white dark:bg-neutral-900 border border-border shadow-2xl p-4"
    >
      <button
        onClick={dismiss}
        aria-label="Dismiss"
        className="absolute top-3 right-3 p-1 rounded-full text-muted-foreground hover:bg-muted"
      >
        <X size={18} />
      </button>

      <div className="flex items-center gap-3 mb-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icon-192.png"
          alt=""
          className="w-12 h-12 rounded-xl flex-shrink-0"
        />
        <div>
          <p className="font-semibold text-sm text-foreground leading-tight">
            Install MKH Catalog
          </p>
          <p className="text-xs text-muted-foreground">
            Quick access — works offline
          </p>
        </div>
      </div>

      <button
        onClick={install}
        className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary text-white text-sm font-semibold py-2.5 transition hover:opacity-90 active:scale-95"
      >
        <Download size={16} />
        Install
      </button>
    </div>
  );
}
