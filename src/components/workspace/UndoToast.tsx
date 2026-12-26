"use client";

import { useEffect } from "react";
import { IconClose, IconUndo } from "@/components/icons/Icons";
import { useFamilyStore } from "@/store/use-family-store";

interface UndoToastProps {
  onUndo: (changeLogId: string) => void;
}

export function UndoToast({ onUndo }: UndoToastProps) {
  const activeToast = useFamilyStore((s) => s.activeToast);
  const dismissToast = useFamilyStore((s) => s.dismissToast);

  useEffect(() => {
    if (!activeToast) return;
    const timer = window.setTimeout(() => {
      dismissToast();
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [activeToast, dismissToast]);

  if (!activeToast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 sm:bottom-24 left-1/2 -translate-x-1/2 z-50 w-[calc(100vw-24px)] max-w-[420px] rounded-[12px] bg-font text-primary px-4 py-3 flex items-center justify-between gap-3 border border-font/20"
    >
      <span className="text-[14px] leading-[1.35] min-w-0 truncate">
        {activeToast.message}
      </span>

      <div className="flex items-center gap-1 shrink-0">
        {activeToast.undoChangeLogId && (
          <button
            type="button"
            onClick={() => {
              const id = activeToast.undoChangeLogId!;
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
