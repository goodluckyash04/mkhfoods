"use client";

import { useEffect, useState } from "react";

/**
 * Returns the visitor's current Date (hydrated via rAF to avoid SSR mismatch
 * and updated every 30s so offers start/expire on schedule without reload).
 */
export function useNow(intervalMs = 30_000): Date | null {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setNow(new Date());
    });
    const timer = setInterval(() => {
      setNow(new Date());
    }, intervalMs);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(timer);
    };
  }, [intervalMs]);

  return now;
}
