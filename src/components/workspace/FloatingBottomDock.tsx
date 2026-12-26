"use client";

import {
  IconCrosshair,
  IconFit,
  IconMinus,
  IconPlus,
  IconUndo,
} from "@/components/icons/Icons";
import { useFamilyStore } from "@/store/use-family-store";

interface FloatingBottomDockProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitAll: () => void;
  onFocusMe: () => void;
  onUndo: () => void;
}

export function FloatingBottomDock({
  zoom,
  onZoomIn,
  onZoomOut,
  onFitAll,
  onFocusMe,
  onUndo,
}: FloatingBottomDockProps) {
  const openQuickAdd = useFamilyStore((s) => s.openQuickAdd);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const undoCount = useFamilyStore((s) => s.undoStack.length);
  const syncStatus = useFamilyStore((s) => s.syncStatus);
  const isOffline = syncStatus === "reconnecting";

  return (
    <div className="fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-20 pointer-events-auto max-w-[calc(100vw-24px)]">
      {/* HUD 2 of 2 allowed backdrop-blur */}
      <div className="flex items-center gap-1.5 sm:gap-2 px-2 py-1.5 rounded-[12px] bg-primary/95 backdrop-blur-sm border border-font/16 overflow-x-auto">
        <button
          type="button"
          disabled={isOffline}
          onClick={() => openQuickAdd({ anchorPersonId: null, relation: null })}
          className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-[8px] bg-secondary text-primary text-[14px] font-medium inline-flex items-center gap-1.5 hover:opacity-92 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <IconPlus size={16} />
          <span className="hidden sm:inline">Tambah Anggota</span>
          <span className="sm:hidden">Tambah</span>
        </button>

        <div className="h-6 w-px bg-font/16 shrink-0" aria-hidden="true" />

        {/* Zoom Controls */}
        <div className="hidden sm:flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            aria-label="Perkecil kanvas"
            onClick={onZoomOut}
            className="w-11 h-11 rounded-[8px] flex items-center justify-center text-font hover:bg-surface-subtle transition-colors"
          >
            <IconMinus size={16} />
          </button>
          <span className="min-w-[46px] text-center text-[13px] font-medium text-on-surface-muted tabular-nums select-none">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Perbesar kanvas"
            onClick={onZoomIn}
            className="w-11 h-11 rounded-[8px] flex items-center justify-center text-font hover:bg-surface-subtle transition-colors"
          >
            <IconPlus size={16} />
          </button>
        </div>

        <button
          type="button"
          aria-label="Sesuaikan seluruh pohon ke layar"
          title="Fit to Screen"
          onClick={onFitAll}
          className="min-h-[44px] min-w-[44px] px-2.5 rounded-[8px] flex items-center justify-center gap-1.5 text-[13px] font-medium text-font hover:bg-surface-subtle transition-colors shrink-0"
        >
          <IconFit size={17} />
          <span className="hidden md:inline">Fit</span>
        </button>

        <button
          type="button"
          aria-label="Fokus ke posisi saya"
          title={viewerPersonId ? "Fokus Saya" : "Pilih 'Lihat sebagai' terlebih dahulu"}
          onClick={onFocusMe}
          className="min-h-[44px] min-w-[44px] px-2.5 rounded-[8px] flex items-center justify-center gap-1.5 text-[13px] font-medium text-font hover:bg-surface-subtle transition-colors shrink-0"
        >
          <IconCrosshair size={17} />
          <span className="hidden md:inline">Fokus</span>
        </button>

        <button
          type="button"
          disabled={undoCount === 0 || isOffline}
          aria-label="Urungkan perubahan terakhir"
          title="Urungkan (Undo)"
          onClick={onUndo}
          className="min-h-[44px] min-w-[44px] px-2.5 rounded-[8px] flex items-center justify-center gap-1.5 text-[13px] font-medium text-font hover:bg-surface-subtle disabled:opacity-40 transition-colors shrink-0"
        >
          <IconUndo size={17} />
          <span className="hidden md:inline">Undo</span>
        </button>
      </div>
    </div>
  );
}
