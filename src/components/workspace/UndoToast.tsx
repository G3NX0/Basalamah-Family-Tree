"use client";

import { useEffect } from "react";
import { IconClose, IconUndo } from "@/components/icons/Icons";
import { useAnimatedUnmount, useRetainedValue } from "@/hooks/use-animated-unmount";
import { useFamilyStore } from "@/store/use-family-store";

interface UndoToastProps {
  onUndo: (changeLogId: string) => void;
}

export function UndoToast({ onUndo }: UndoToastProps) {
  const activeToast = useFamilyStore((s) => s.activeToast);
  const dismissToast = useFamilyStore((s) => s.dismissToast);
  const { mounted, isExiting } = useAnimatedUnmount(Boolean(activeToast), 200);
  const toast = useRetainedValue(activeToast, mounted);

  useEffect(() => {
    if (!activeToast) return;
    const timer = window.setTimeout(() => {
      dismissToast();
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [activeToast, dismissToast]);

  if (!mounted || !toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${
        isExiting ? "animate-toast-out pointer-events-none" : "animate-toast-in"
      } fixed bottom-20 sm:bottom-24 left-1/2 -translate-x-1/2 z-50 w-[calc(100vw-24px)] max-w-[420px] rounded-[12px] toast-surface px-4 py-3 flex items-center justify-between gap-3 border border-font/20`}
    >
      <span className="text-[14px] leading-[1.35] min-w-0 truncate">
        {toast.message}
      </span>

      <div className="flex items-center gap-1 shrink-0">
        {toast.undoChangeLogId && (
          <button
            type="button"
            onClick={() => {
              const id = toast.undoChangeLogId!;
              dismissToast();
              onUndo(id);
            }}
            className="min-h-[44px] px-3 rounded-[8px] bg-primary text-font text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-surface-subtle transition-colors"
          >
            <IconUndo size={15} />
            <span>Urungkan</span>
          </button>
        )}
        <button
          type="button"
          aria-label="Tutup notifikasi"
          onClick={dismissToast}
          className="w-11 h-11 rounded-[8px] flex items-center justify-center text-primary/80 hover:text-primary"
        >
          <IconClose size={16} />
        </button>
      </div>
    </div>
  );
}
