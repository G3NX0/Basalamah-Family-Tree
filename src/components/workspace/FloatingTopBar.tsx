"use client";

import { useRef } from "react";
import {
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconSearch,
  IconTree,
} from "@/components/icons/Icons";
import { ViewerSelector } from "@/components/shared/ViewerSelector";
import { useFamilyStore } from "@/store/use-family-store";

export function FloatingTopBar() {
  const inputRef = useRef<HTMLInputElement>(null);

  const viewMode = useFamilyStore((s) => s.viewMode);
  const setViewMode = useFamilyStore((s) => s.setViewMode);
  const searchQuery = useFamilyStore((s) => s.searchQuery);
  const searchMatchIds = useFamilyStore((s) => s.searchMatchIds);
  const activeMatchIndex = useFamilyStore((s) => s.activeMatchIndex);
  const setSearchQuery = useFamilyStore((s) => s.setSearchQuery);
  const nextMatch = useFamilyStore((s) => s.nextMatch);
  const prevMatch = useFamilyStore((s) => s.prevMatch);
  const clearSearch = useFamilyStore((s) => s.clearSearch);

  const onlineCount = useFamilyStore((s) => s.onlineCount);
  const syncStatus = useFamilyStore((s) => s.syncStatus);
  const directorySearch = useFamilyStore((s) => s.directorySearch);
  const setDirectorySearch = useFamilyStore((s) => s.setDirectorySearch);

  const isCanvas = viewMode === "canvas";
  const hasMatches = searchMatchIds.length > 0;
  const activeSearchVal = isCanvas ? searchQuery : directorySearch;

  const handleInputChange = (val: string) => {
    if (isCanvas) setSearchQuery(val);
    else setDirectorySearch(val);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      if (isCanvas) clearSearch();
      else setDirectorySearch("");
      inputRef.current?.blur();
    } else if (isCanvas && e.key === "Enter" && hasMatches) {
      e.preventDefault();
      if (e.shiftKey) prevMatch();
      else nextMatch();
    }
  };

  const presenceText =
    syncStatus === "reconnecting"
      ? "Koneksi terputus"
      : `${onlineCount} sedang melihat`;

  return (
    <header className="fixed top-3 left-3 right-3 sm:top-5 sm:left-5 sm:right-5 z-30 flex flex-wrap items-center justify-between gap-2 sm:gap-3 pointer-events-none">
      {/* HUD 1 of 2 allowed backdrop-blur */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-2 sm:gap-3 px-2.5 sm:px-3 py-1.5 rounded-[12px] bg-primary/95 backdrop-blur-sm border border-font/16 w-full lg:w-auto">
        {/* Brand */}
        <div className="flex items-center gap-2 pr-2 sm:pr-3 border-r border-font/16">
          <IconTree size={19} className="text-secondary shrink-0" />
          <h1 className="font-display-editorial text-[17px] sm:text-[20px] font-semibold tracking-[-0.02em] text-font whitespace-nowrap">
            Silsilah Keluarga
          </h1>
        </div>

        {/* View Toggle (Pohon / Direktori) */}
        <nav
          aria-label="Mode tampilan"
          className="flex items-center p-0.5 rounded-[8px] bg-surface-subtle border border-font/16 ml-auto sm:ml-0"
        >
          <button
            type="button"
            aria-pressed={isCanvas}
            onClick={() => setViewMode("canvas")}
            className={`min-h-[40px] sm:min-h-[44px] px-3 py-1.5 rounded-[6px] text-[13px] sm:text-[14px] font-medium transition-colors ${
              isCanvas
                ? "bg-primary text-font border border-font/16"
                : "text-on-surface-muted hover:text-font border border-transparent"
            }`}
          >
            Pohon
          </button>
          <button
            type="button"
            aria-pressed={!isCanvas}
            onClick={() => setViewMode("directory")}
            className={`min-h-[40px] sm:min-h-[44px] px-3 py-1.5 rounded-[6px] text-[13px] sm:text-[14px] font-medium transition-colors ${
              !isCanvas
                ? "bg-primary text-font border border-font/16"
                : "text-on-surface-muted hover:text-font border border-transparent"
            }`}
          >
            Direktori
          </button>
        </nav>

        {/* Search Spotlight Input */}
        <div className="relative flex items-center flex-1 min-w-[180px] sm:w-[250px] sm:flex-none">
          <IconSearch
            size={16}
            className="text-on-surface-subtle absolute left-3 pointer-events-none"
          />
          <input
            ref={inputRef}
            type="search"
            value={activeSearchVal}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Cari nama atau kota..."
            aria-label="Cari anggota keluarga"
            className="min-h-[44px] w-full pl-9 pr-9 py-1.5 rounded-[8px] bg-surface-subtle/60 border border-font/16 text-[14px] text-font placeholder:text-on-surface-subtle focus:bg-primary focus:border-secondary focus:outline-none"
          />
          {activeSearchVal && (
            <button
              type="button"
              aria-label="Bersihkan pencarian"
              onClick={() => {
                if (isCanvas) clearSearch();
                else setDirectorySearch("");
                inputRef.current?.focus();
              }}
              className="absolute right-0 w-11 h-11 flex items-center justify-center text-on-surface-muted hover:text-font"
            >
              <IconClose size={15} />
            </button>
          )}
        </div>

        {/* Multi-Match Stepper (Canvas Search Spotlight) */}
        {isCanvas && searchQuery.trim().length > 0 && (
          <div
            aria-live="polite"
            className="flex items-center gap-1 pl-1 text-[13px] text-on-surface-muted tabular-nums"
          >
            {searchMatchIds.length === 0 ? (
              <span className="px-2">Tidak ditemukan</span>
            ) : (
              <>
                <span className="px-1.5 font-medium text-font">
                  {activeMatchIndex + 1} / {searchMatchIds.length}
                </span>
                {searchMatchIds.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Hasil sebelumnya"
                      onClick={prevMatch}
                      className="w-11 h-11 rounded-[8px] border border-font/16 bg-primary flex items-center justify-center text-font hover:bg-surface-subtle"
                    >
                      <IconChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      aria-label="Hasil berikutnya"
                      onClick={nextMatch}
                      className="w-11 h-11 rounded-[8px] border border-font/16 bg-primary flex items-center justify-center text-font hover:bg-surface-subtle"
                    >
                      <IconChevronRight size={16} />
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Right side: Viewer Selector + Presence Pill */}
      <div className="pointer-events-auto flex items-center gap-2 ml-auto">
        <ViewerSelector />

        <div
          role="status"
          aria-live="polite"
          className="hidden sm:flex items-center gap-2 px-3 min-h-[44px] rounded-[12px] bg-primary/95 border border-font/16"
        >
          <span
            aria-hidden="true"
            className={`w-2 h-2 rounded-full ${
              syncStatus === "reconnecting"
                ? "bg-font/30"
                : "bg-secondary"
            }`}
          />
          <span className="text-[13px] font-medium text-on-surface-muted whitespace-nowrap">
            {presenceText}
          </span>
        </div>
      </div>
    </header>
  );
}
