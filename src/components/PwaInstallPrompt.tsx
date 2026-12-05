"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Download, Smartphone, X } from "lucide-react";

/**
 * BeforeInstallPromptEvent is not in the standard lib; type it locally.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED_KEY = "mkh-pwa-install-dismissed";

/**
 * Shows a bottom banner asking the user to install the app on public pages.
 * Hides itself once dismissed (persisted in localStorage) or after install.
 * Positioned clear of the floating Enquiry Basket button on bottom-right.
 */
export function PwaInstallPrompt() {
  const pathname = usePathname();
  const isPrivateRoute =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/auth");

  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isPrivateRoute) return;

    // Don't show if already dismissed or already installed (standalone mode)
    try {
      if (localStorage.getItem(DISMISSED_KEY)) return;
    } catch {
      // Ignore storage restrictions
    }

    if (
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone
    ) {
      return;
    }

    // iOS Safari — no beforeinstallprompt; show manual guide instead
    const isIos =
      /iphone|ipad|ipod/i.test(navigator.userAgent) && !("MSStream" in window);
    if (isIos) {
      const t = setTimeout(() => setShowIosGuide(true), 3000);
      return () => clearTimeout(t);
    }

    // Android / Chrome / Edge
    let revealTimer: ReturnType<typeof setTimeout> | null = null;
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      revealTimer = setTimeout(() => setVisible(true), 2000);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      if (revealTimer) clearTimeout(revealTimer);
    };
  }, [isPrivateRoute]);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Ignore storage restrictions
    }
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

  if (isPrivateRoute) return null;

  if (showIosGuide) {
    return (
      <div
        role="region"
        aria-label="Install app"
        className="fixed inset-x-4 bottom-20 z-30 rounded-2xl border border-border bg-surface p-4 shadow-xl sm:right-auto sm:bottom-6 sm:left-6 sm:w-80 print:hidden"
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss install prompt"
          className="absolute top-3 right-3 cursor-pointer rounded-full p-1 text-muted-foreground hover:bg-surface-muted hover:text-foreground"
        >
          <X size={18} />
        </button>
        <div className="flex items-start gap-3 pr-5">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-brand-to">
            <Smartphone className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="text-xs text-foreground sm:text-sm">
            <p className="mb-1 font-semibold">Add to Home Screen</p>
            <p className="text-muted-foreground">
              Tap{" "}
              <span className="font-medium text-foreground">Share</span> in
              Safari, then{" "}
              <span className="font-medium text-foreground">
                &ldquo;Add to Home Screen&rdquo;
              </span>{" "}
              for quick offline access.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!visible || !deferredPrompt) return null;

  return (
    <div
      role="region"
      aria-label="Install app"
      className="fixed inset-x-4 bottom-20 z-30 rounded-2xl border border-border bg-surface p-4 shadow-2xl sm:right-auto sm:bottom-6 sm:left-6 sm:w-80 print:hidden"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss install prompt"
        className="absolute top-3 right-3 cursor-pointer rounded-full p-1 text-muted-foreground hover:bg-surface-muted hover:text-foreground"
      >
        <X size={18} />
      </button>

      <div className="mb-3 flex items-center gap-3 pr-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icon-192.png"
          alt=""
          className="h-12 w-12 shrink-0 rounded-xl border border-border"
        />
        <div>
          <p className="text-sm font-semibold leading-tight text-foreground">
            Install Catalog App
          </p>
          <p className="text-xs text-muted-foreground">
            Quick access — works offline
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={install}
        className="brand-gradient-bg flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
      >
        <Download size={16} aria-hidden="true" />
        Install
      </button>
    </div>
  );
}
