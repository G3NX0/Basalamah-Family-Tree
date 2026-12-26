"use client";

import {
  IconCompare,
  IconCrosshair,
  IconDownload,
  IconFit,
  IconHistory,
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
  const selectedPersonId = useFamilyStore((s) => s.selectedPersonId);
  const undoCount = useFamilyStore((s) => s.undoStack.length);
  const syncStatus = useFamilyStore((s) => s.syncStatus);
  const setCompareOpen = useFamilyStore((s) => s.setCompareOpen);
  const setHistoryOpen = useFamilyStore((s) => s.setHistoryOpen);
  const setExportOpen = useFamilyStore((s) => s.setExportOpen);
  const isOffline = syncStatus === "reconnecting";

  return (
    <div
      className={`fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-20 pointer-events-auto max-w-[calc(100vw-24px)] transition-[left] duration-200 ease-out ${
        selectedPersonId
          ? "max-lg:[@media(min-height:521px)]:hidden lg:left-[calc(50%-188px)]"
          : ""
      }`}
    >
      {/* HUD blur 2 of 2 */}
      <div className="flex items-center gap-0.5 sm:gap-1 px-1.5 py-1.5 rounded-[12px] bg-primary/92 backdrop-blur-sm border border-font/10 hud-whisper overflow-x-auto no-scrollbar">
        <button
          type="button"
          disabled={isOffline}
          aria-label="Tambah anggota"
          title="Tambah anggota"
          onClick={() => openQuickAdd({ anchorPersonId: null, relation: null })}
          className="min-h-[44px] min-w-[44px] px-2.5 sm:px-4 rounded-[8px] bg-secondary text-on-secondary text-[14px] font-medium inline-flex items-center justify-center gap-1.5 hover:opacity-92 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <IconPlus size={16} />
          <span className="hidden sm:inline">Tambah</span>
        </button>

        <div className="h-5 w-px bg-font/12 mx-0.5 shrink-0" aria-hidden="true" />

        {/* Zoom Controls */}
        <div className="hidden sm:flex items-center shrink-0">
          <button
            type="button"
            aria-label="Perkecil kanvas"
            onClick={onZoomOut}
            className="w-10 h-11 rounded-[8px] flex items-center justify-center text-font hover:bg-font/[0.05] transition-colors"
          >
            <IconMinus size={15} />
          </button>
          <span className="min-w-[44px] text-center text-[13px] font-medium text-on-surface-muted tabular-nums select-none">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Perbesar kanvas"
            onClick={onZoomIn}
            className="w-10 h-11 rounded-[8px] flex items-center justify-center text-font hover:bg-font/[0.05] transition-colors"
          >
            <IconPlus size={15} />
          </button>
        </div>

        <button
          type="button"
          aria-label="Sesuaikan seluruh pohon ke layar"
          title="Fit to Screen"
          onClick={onFitAll}
          className="min-h-[44px] min-w-[40px] sm:min-w-[44px] px-2 rounded-[8px] flex items-center justify-center gap-1.5 text-[13px] font-medium text-font hover:bg-font/[0.05] transition-colors shrink-0"
        >
          <IconFit size={16} />
          <span className="hidden md:inline">Fit</span>
        </button>

        <button
          type="button"
          aria-label="Fokus ke posisi saya"
          title={viewerPersonId ? "Fokus Saya" : "Pilih 'Lihat sebagai' terlebih dahulu"}
          onClick={onFocusMe}
          className="min-h-[44px] min-w-[40px] sm:min-w-[44px] px-2 rounded-[8px] flex items-center justify-center gap-1.5 text-[13px] font-medium text-font hover:bg-font/[0.05] transition-colors shrink-0"
        >
          <IconCrosshair size={16} />
          <span className="hidden md:inline">Fokus</span>
        </button>

        <button
          type="button"
          disabled={undoCount === 0 || isOffline}
          aria-label="Urungkan perubahan terakhir"
          title="Urungkan (Undo)"
          onClick={onUndo}
          className="min-h-[44px] min-w-[40px] sm:min-w-[44px] px-2 rounded-[8px] flex items-center justify-center text-font hover:bg-font/[0.05] disabled:opacity-35 transition-colors shrink-0"
        >
          <IconUndo size={16} />
        </button>

        <div className="h-5 w-px bg-font/12 mx-0.5 shrink-0" aria-hidden="true" />

        <button
          type="button"
          aria-label="Cek hubungan dua anggota"
          title="Cek Hubungan"
          onClick={() => setCompareOpen(true)}
          className="min-h-[44px] min-w-[40px] sm:min-w-[44px] px-2 rounded-[8px] flex items-center justify-center text-font hover:bg-font/[0.05] transition-colors shrink-0"
        >
          <IconCompare size={16} />
        </button>

        <button
          type="button"
          aria-label="Riwayat perubahan dan data terhapus"
          title="Riwayat & Pulihkan"
          onClick={() => setHistoryOpen(true)}
          className="min-h-[44px] min-w-[40px] sm:min-w-[44px] px-2 rounded-[8px] flex items-center justify-center text-font hover:bg-font/[0.05] transition-colors shrink-0"
        >
          <IconHistory size={16} />
        </button>

        <button
          type="button"
          aria-label="Ekspor poster silsilah"
          title="Ekspor Poster"
          onClick={() => setExportOpen(true)}
          className="min-h-[44px] min-w-[40px] sm:min-w-[44px] px-2 rounded-[8px] flex items-center justify-center text-font hover:bg-font/[0.05] transition-colors shrink-0"
        >
          <IconDownload size={16} />
        </button>
      </div>
    </div>
  );
}
