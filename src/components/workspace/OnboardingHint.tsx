"use client";

import { useEffect, useState } from "react";
import { IconClose } from "@/components/icons/Icons";
import { useAnimatedUnmount } from "@/hooks/use-animated-unmount";
import { STORAGE_KEYS } from "@/lib/constants/design-tokens";
import { useFamilyStore } from "@/store/use-family-store";

export function OnboardingHint() {
  const viewMode = useFamilyStore((s) => s.viewMode);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const selectedPersonId = useFamilyStore((s) => s.selectedPersonId);
  const triggerViewerPicker = useFamilyStore((s) => s.triggerViewerPicker);

  const [ready, setReady] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      const seen = window.localStorage.getItem(STORAGE_KEYS.HINT_DISMISSED) === "1";
      setDismissed(seen);
    } catch {
      setDismissed(false);
    }
    setReady(true);
  }, []);

  const persistDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(STORAGE_KEYS.HINT_DISMISSED, "1");
    } catch {
      // Ignore storage errors
    }
  };

  // Auto-dismiss as soon as user interacts (selects a card or sets POV)
  useEffect(() => {
    if (!ready || dismissed) return;
    if (viewerPersonId || selectedPersonId) {
      persistDismiss();
    }
  }, [ready, dismissed, viewerPersonId, selectedPersonId]);

  const isVisible =
    ready &&
    !dismissed &&
    viewMode === "canvas" &&
    !viewerPersonId &&
    !selectedPersonId;

  const { mounted, isExiting } = useAnimatedUnmount(isVisible, 200);

  if (!mounted) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${
        isExiting ? "animate-modal-out pointer-events-none" : "animate-modal-in"
      } fixed top-[68px] lg:top-[74px] left-1/2 -translate-x-1/2 z-20 w-[calc(100vw-24px)] sm:w-auto max-w-[calc(100vw-24px)] rounded-[12px] bg-primary hud-whisper border border-font/14 pl-3 pr-1.5 py-1.5 flex items-center justify-between gap-2`}
    >
      <p className="text-[12.5px] sm:text-[13px] text-on-surface-muted leading-[1.3] min-w-0 truncate">
        <span className="sm:hidden">Ketuk kartu · Geser kanvas</span>
        <span className="hidden sm:inline">Ketuk kartu untuk lihat panggilan · Geser untuk menjelajah</span>
      </p>
      <button
        type="button"
        onClick={() => {
          persistDismiss();
          triggerViewerPicker();
        }}
        className="min-h-[34px] px-2.5 rounded-[8px] bg-secondary text-on-secondary text-[12px] font-medium whitespace-nowrap shrink-0 hover:opacity-92 transition-opacity"
      >
        Pilih Namamu
      </button>
      <button
        type="button"
        aria-label="Tutup petunjuk"
        onClick={persistDismiss}
        className="w-8 h-8 rounded-[8px] flex items-center justify-center text-on-surface-muted hover:text-font hover:bg-btn-hover shrink-0"
      >
        <IconClose size={14} />
      </button>
    </div>
  );
}
