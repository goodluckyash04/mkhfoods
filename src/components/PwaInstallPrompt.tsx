"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { Download, Smartphone, X } from "lucide-react";
import { isPrivateInstallRoute, isRealIosSafari } from "@/lib/pwa-install";

/**
 * BeforeInstallPromptEvent is not in the standard lib; type it locally.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getPromptSnapshot() {
  return deferredInstallPrompt;
}

function getServerSnapshot() {
  return null;
}

function subscribeNoop() {
  return () => {};
}

function getClientTrue() {
  return true;
}

function getClientFalse() {
  return false;
}

/**
 * Passively captures `beforeinstallprompt` (suppressing Chrome's automatic
 * bottom mini-infobar) and clears state on `appinstalled`. Renders nothing —
 * installation is strictly opt-in via `PwaInstallButton` in the footer.
 */
export function PwaInstallListener() {
  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredInstallPrompt = e as BeforeInstallPromptEvent;
      notifyListeners();
    };

    const handleAppInstalled = () => {
      deferredInstallPrompt = null;
      notifyListeners();
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  return null;
}

type PwaInstallButtonProps = {
  allowOnAdmin?: boolean;
  variant?: "icon" | "menu-item" | "sheet-item";
  label?: string;
  onTriggered?: () => void;
};

/**
 * Quiet, opt-in Install App trigger rendered inline (in the public footer or
 * admin navigation) only when installable or on genuine iOS Safari.
 * Never auto-pops banners over customer or admin content.
 */
export function PwaInstallButton({
  allowOnAdmin = false,
  variant = "icon",
  label = "Install app",
  onTriggered,
}: PwaInstallButtonProps = {}) {
  const pathname = usePathname();
  const isPrivateRoute = isPrivateInstallRoute(pathname, allowOnAdmin);
  const isClient = useSyncExternalStore(
    subscribeNoop,
    getClientTrue,
    getClientFalse,
  );
  const deferredPrompt = useSyncExternalStore(
    subscribe,
    getPromptSnapshot,
    getServerSnapshot,
  );

  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  const isStandalone =
    isClient &&
    (window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone));
  const iosSafari =
    isClient &&
    !isStandalone &&
    isRealIosSafari(
      navigator.userAgent,
      navigator.platform,
      navigator.maxTouchPoints,
    );

  useEffect(() => {
    if (!iosGuideOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIosGuideOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIosGuideOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [iosGuideOpen]);

  if (isPrivateRoute || isStandalone) return null;
  if (!deferredPrompt && !iosSafari) return null;

  const isIosGuideMode = iosSafari && !deferredPrompt;

  const handleClick = async () => {
    if (deferredPrompt) {
      const promptEvent = deferredPrompt;
      // BeforeInstallPromptEvent.prompt() can only be invoked once per event.
      deferredInstallPrompt = null;
      notifyListeners();
      onTriggered?.();
      try {
        await promptEvent.prompt();
        await promptEvent.userChoice;
      } catch {
        // Ignore user cancellation / blocked prompt errors
      }
      return;
    }

    if (iosSafari) {
      setIosGuideOpen((prev) => !prev);
    }
  };

  if (variant === "menu-item" || variant === "sheet-item") {
    const isSheet = variant === "sheet-item";
    return (
      <div
        ref={containerRef}
        className={isSheet ? "col-span-2 space-y-2" : "space-y-2"}
      >
        <button
          ref={buttonRef}
          type="button"
          onClick={handleClick}
          aria-expanded={isIosGuideMode ? iosGuideOpen : undefined}
          className={
            isSheet
              ? "flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
              : "flex min-h-[40px] w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from"
          }
        >
          <Download
            className={`h-4 w-4 shrink-0 ${isSheet ? "text-brand-to" : ""}`}
            aria-hidden="true"
          />
          <span className="truncate">{label}</span>
        </button>

        {isIosGuideMode && iosGuideOpen && (
          <div
            role="dialog"
            aria-label="Add to Home Screen"
            className="rounded-xl border border-border bg-surface-muted/80 p-3 text-xs text-muted-foreground"
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <Smartphone
                  className="h-3.5 w-3.5 text-brand-to"
                  aria-hidden="true"
                />
                Add to Home Screen
              </span>
              <button
                type="button"
                onClick={() => {
                  setIosGuideOpen(false);
                  buttonRef.current?.focus();
                }}
                aria-label="Close install instructions"
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-surface hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="leading-relaxed">
              Tap <span className="font-medium text-foreground">Share</span> in
              Safari, then choose{" "}
              <span className="font-medium text-foreground">
                &ldquo;Add to Home Screen&rdquo;
              </span>
              .
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleClick}
        aria-label={label}
        title={label}
        aria-expanded={isIosGuideMode ? iosGuideOpen : undefined}
        aria-haspopup={isIosGuideMode ? "dialog" : undefined}
        className="relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-foreground transition-colors after:absolute after:-inset-1 hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-from sm:h-[38px] sm:w-[38px] sm:after:hidden"
      >
        <Download className="h-4 w-4 text-brand-to" aria-hidden="true" />
      </button>

      {isIosGuideMode && iosGuideOpen && (
        <div
          role="dialog"
          aria-label="Add to Home Screen"
          className="fixed inset-x-4 bottom-16 z-50 rounded-2xl border border-border bg-surface p-3.5 text-left shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:bottom-full sm:mb-2 sm:w-64"
        >
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-border pb-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Smartphone
                className="h-3.5 w-3.5 text-brand-to"
                aria-hidden="true"
              />
              Add to Home Screen
            </span>
            <button
              type="button"
              onClick={() => {
                setIosGuideOpen(false);
                buttonRef.current?.focus();
              }}
              aria-label="Close install instructions"
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Tap <span className="font-medium text-foreground">Share</span> in
            Safari, then choose{" "}
            <span className="font-medium text-foreground">
              &ldquo;Add to Home Screen&rdquo;
            </span>{" "}
            for quick offline access.
          </p>
        </div>
      )}
    </div>
  );
}
