"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Delays unmount when `open` turns false so exit CSS animations can finish cleanly.
 */
export function useAnimatedUnmount(
  open: boolean,
  durationMs = 220
): { mounted: boolean; isExiting: boolean } {
  const [mounted, setMounted] = useState(open);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setIsExiting(false);
      return;
    }

    if (!mounted) return;
    setIsExiting(true);
    const timer = window.setTimeout(() => {
      setMounted(false);
      setIsExiting(false);
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [open, mounted, durationMs]);

  return { mounted, isExiting };
}

/**
 * Retains the last non-null value while a closing container is still mounted.
 */
export function useRetainedValue<T>(
  value: T | null,
  mounted: boolean
): T | null {
  const ref = useRef<T | null>(value);
  if (value !== null) {
    ref.current = value;
  } else if (!mounted) {
    ref.current = null;
  }
  return value ?? (mounted ? ref.current : null);
}
