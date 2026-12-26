"use client";

import { useEffect, useRef, useState } from "react";
import {
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconMoon,
  IconSearch,
  IconSun,
  IconTree,
} from "@/components/icons/Icons";
import { ViewerSelector } from "@/components/shared/ViewerSelector";
import { useFamilyStore } from "@/store/use-family-store";

export function FloatingTopBar() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const persons = useFamilyStore((s) => s.persons);
  const viewMode = useFamilyStore((s) => s.viewMode);
  const setViewMode = useFamilyStore((s) => s.setViewMode);
  const searchQuery = useFamilyStore((s) => s.searchQuery);
  const searchMatchIds = useFamilyStore((s) => s.searchMatchIds);
  const activeMatchIndex = useFamilyStore((s) => s.activeMatchIndex);
  const setSearchQuery = useFamilyStore((s) => s.setSearchQuery);
  const nextMatch = useFamilyStore((s) => s.nextMatch);
  const prevMatch = useFamilyStore((s) => s.prevMatch);
  const clearSearch = useFamilyStore((s) => s.clearSearch);
  const selectPerson = useFamilyStore((s) => s.selectPerson);

  const onlineCount = useFamilyStore((s) => s.onlineCount);
  const syncStatus = useFamilyStore((s) => s.syncStatus);
  const directorySearch = useFamilyStore((s) => s.directorySearch);
  const setDirectorySearch = useFamilyStore((s) => s.setDirectorySearch);
  const theme = useFamilyStore((s) => s.theme);
  const toggleTheme = useFamilyStore((s) => s.toggleTheme);

  const isCanvas = viewMode === "canvas";
  const hasMatches = searchMatchIds.length > 0;
  const activeSearchVal = isCanvas ? searchQuery : directorySearch;
  const activeMatchPerson =
    isCanvas && hasMatches
      ? persons.find((p) => p.id === searchMatchIds[activeMatchIndex]) ?? null
      : null;

  const showMobileSearchRow = mobileSearchOpen || activeSearchVal.trim().length > 0;

  useEffect(() => {
    if (mobileSearchOpen) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(timer);
    }
  }, [mobileSearchOpen]);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }
      e.preventDefault();
      setMobileSearchOpen(true);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, []);

  const handleInputChange = (val: string) => {
    if (isCanvas) setSearchQuery(val);
    else setDirectorySearch(val);
  };

  const handleClearOrClose = () => {
    if (isCanvas) clearSearch();
    else setDirectorySearch("");
    setMobileSearchOpen(false);
    inputRef.current?.blur();
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      handleClearOrClose();
    } else if (isCanvas && e.key === "Enter" && hasMatches) {
      e.preventDefault();
      if (e.shiftKey) {
        prevMatch();
      } else if (searchMatchIds.length === 1 && activeMatchPerson) {
        selectPerson(activeMatchPerson.id, "view");
        inputRef.current?.blur();
      } else {
        nextMatch();
      }
    }
  };

  const themeToggleLabel =
    theme === "dark" ? "Ganti ke mode terang" : "Ganti ke mode gelap";

  return (
    <header className="fixed top-3 left-3 right-3 sm:top-4 sm:left-5 sm:right-5 z-30 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-2 pointer-events-none">
      {/* Row 1 (Mobile 1-row slim HUD) / Island 1 (Desktop Left): Brand + Switcher (HUD blur 1 of 2) */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-2 w-full lg:w-auto min-w-0">
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2.5 pl-2 sm:pl-3 pr-1 sm:pr-1.5 py-1 rounded-[12px] bg-primary/92 backdrop-blur-sm border border-font/10 hud-whisper min-w-0 shrink">
          <div className="flex items-center gap-1.5 sm:gap-2 pr-1.5 sm:pr-2.5 border-r hairline-divider shrink-0">
            <IconTree size={17} className="hidden sm:block text-secondary shrink-0" />
            <h1 className="font-display-editorial text-[13.5px] sm:text-[18px] font-semibold tracking-[-0.02em] text-font whitespace-nowrap">
              Basalamah<span className="hidden sm:inline font-normal text-on-surface-muted"> Silsilah</span>
            </h1>
          </div>

          <nav
            aria-label="Mode tampilan"
            className="flex items-center p-0.5 rounded-[8px] bg-font/[0.05] shrink-0"
          >
            <button
              type="button"
              aria-pressed={isCanvas}
              onClick={() => setViewMode("canvas")}
              className={`min-h-[38px] sm:min-h-[40px] px-1.5 sm:px-3 rounded-[6px] text-[11.5px] sm:text-[13px] font-medium transition-colors whitespace-nowrap ${
                isCanvas
                  ? "bg-primary text-font border border-font/14"
                  : "text-on-surface-muted hover:text-font border border-transparent"
              }`}
            >
              Pohon
            </button>
            <button
              type="button"
              aria-pressed={!isCanvas}
              onClick={() => setViewMode("directory")}
              className={`min-h-[38px] sm:min-h-[40px] px-1.5 sm:px-3 rounded-[6px] text-[11.5px] sm:text-[13px] font-medium transition-colors whitespace-nowrap ${
                !isCanvas
                  ? "bg-primary text-font border border-font/14"
                  : "text-on-surface-muted hover:text-font border border-transparent"
              }`}
            >
              <span className="sm:hidden">Daftar</span>
              <span className="hidden sm:inline">Direktori</span>
            </button>
          </nav>
        </div>

        {/* Mobile Right: Expandable Search + Theme toggle + Viewer/Presence */}
        <div className="pointer-events-auto lg:hidden flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            aria-expanded={showMobileSearchRow}
            aria-label={showMobileSearchRow ? "Tutup pencarian" : "Cari anggota"}
            title="Cari anggota"
            className={`w-[36px] h-[44px] rounded-[12px] hud-whisper border flex items-center justify-center transition-colors ${
              showMobileSearchRow
                ? "bg-secondary text-on-secondary border-secondary"
                : "bg-primary text-font border-font/10 hover:bg-surface-subtle"
            }`}
          >
            {showMobileSearchRow ? <IconClose size={15} /> : <IconSearch size={15} />}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={themeToggleLabel}
            title={themeToggleLabel}
            className="w-[36px] h-[44px] rounded-[12px] bg-primary hud-whisper border border-font/10 flex items-center justify-center text-font hover:bg-surface-subtle transition-colors"
          >
            {theme === "dark" ? <IconSun size={15} /> : <IconMoon size={15} />}
          </button>

          <ViewerSelector
            onlineCount={onlineCount}
            isOffline={syncStatus === "reconnecting"}
          />
        </div>
      </div>

      {/* Island 2 (Center Desktop / Expandable Overlay on Mobile): Search Spotlight */}
      <div
        className={`pointer-events-auto w-full lg:w-[320px] xl:w-[360px] flex-col items-stretch lg:items-center gap-1.5 ${
          showMobileSearchRow ? "flex" : "hidden lg:flex"
        }`}
      >
        <div className="relative flex items-center w-full">
          <IconSearch
            size={15}
            className="text-on-surface-subtle absolute left-3.5 pointer-events-none"
          />
          <input
            ref={inputRef}
            type="search"
            value={activeSearchVal}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Cari nama atau kota..."
            aria-label="Cari anggota keluarga"
            className="min-h-[44px] w-full pl-9 pr-12 py-1.5 rounded-[12px] bg-primary hud-whisper border border-font/10 text-[14px] text-font placeholder:text-on-surface-subtle focus:border-secondary focus:outline-none"
          />
          {(activeSearchVal || mobileSearchOpen) ? (
            <button
              type="button"
              aria-label="Bersihkan pencarian"
              onClick={handleClearOrClose}
              className="absolute right-0 w-11 h-11 flex items-center justify-center text-on-surface-muted hover:text-font"
            >
              <IconClose size={15} />
            </button>
          ) : (
            <kbd
              aria-hidden="true"
              className="hidden lg:inline-flex items-center justify-center absolute right-3 w-5 h-5 rounded-[4px] border border-font/14 text-[12px] text-on-surface-subtle pointer-events-none"
            >
              /
            </kbd>
          )}
        </div>

        {/* Contextual Search Spotlight Result Pill */}
        {isCanvas && searchQuery.trim().length > 0 && (
          <div
            aria-live="polite"
            className="self-center flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-[8px] bg-primary border border-font/16 text-[13px] text-on-surface-muted max-w-full"
          >
            {!hasMatches ? (
              <span className="pr-1.5 py-1">Tidak ditemukan</span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => activeMatchPerson && selectPerson(activeMatchPerson.id, "view")}
                  className="text-font font-medium truncate max-w-[170px] hover:text-secondary min-h-[32px] inline-flex items-center"
                >
                  {activeMatchPerson?.fullName}
                </button>
                <span className="tabular-nums text-on-surface-subtle shrink-0">
                  {activeMatchIndex + 1}/{searchMatchIds.length}
                </span>
                {searchMatchIds.length > 1 && (
                  <div className="flex items-center gap-0.5 ml-0.5">
                    <button
                      type="button"
                      aria-label="Hasil sebelumnya"
                      onClick={prevMatch}
                      className="w-8 h-8 rounded-[6px] flex items-center justify-center text-font hover:bg-surface-subtle"
                    >
                      <IconChevronLeft size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label="Hasil berikutnya"
                      onClick={nextMatch}
                      className="w-8 h-8 rounded-[6px] flex items-center justify-center text-font hover:bg-surface-subtle"
                    >
                      <IconChevronRight size={14} />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Island 3 (Desktop Right): Theme Toggle + Viewer + Presence unified pill */}
      <div className="pointer-events-auto hidden lg:flex items-center gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={themeToggleLabel}
          title={themeToggleLabel}
          className="w-11 h-11 rounded-[12px] bg-primary hud-whisper border border-font/10 flex items-center justify-center text-font hover:bg-surface-subtle transition-colors"
        >
          {theme === "dark" ? <IconSun size={17} /> : <IconMoon size={17} />}
        </button>

        <ViewerSelector
          onlineCount={onlineCount}
          isOffline={syncStatus === "reconnecting"}
        />
      </div>
    </header>
  );
}
