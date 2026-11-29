"use client";

import { useEffect } from "react";

/**
 * Registers /sw.js on mount.
 * Runs only in the browser, only when the Service Worker API is available, and
 * only on the client bundle (never on the server).
 */
export function SwRegistrar() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((registration) => {
        // Check for updates on every page focus
        const handleVisibilityChange = () => {
          if (document.visibilityState === "visible") {
            registration.update().catch(() => {});
          }
        };
        document.addEventListener("visibilitychange", handleVisibilityChange);
        return () => {
          document.removeEventListener(
            "visibilitychange",
            handleVisibilityChange
          );
        };
      })
      .catch((err) => {
        // Log but do not break the app if SW registration fails
        console.warn("[SW] Registration failed:", err);
      });
  }, []);

  return null;
}
