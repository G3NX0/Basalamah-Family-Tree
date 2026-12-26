"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  IconChevronDown,
  IconClose,
  IconSearch,
  IconUsers,
} from "@/components/icons/Icons";
import { useAnimatedUnmount } from "@/hooks/use-animated-unmount";
import { useFamilyStore } from "@/store/use-family-store";
import type { KinshipLocale } from "@/types/family";

interface ViewerSelectorProps {
  onlineCount: number;
  isOffline: boolean;
}

export function ViewerSelector({ onlineCount, isOffline }: ViewerSelectorProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const persons = useFamilyStore((s) => s.persons);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const selectedPersonId = useFamilyStore((s) => s.selectedPersonId);
  const kinshipLocale = useFamilyStore((s) => s.kinshipLocale);
  const viewerPickerNonce = useFamilyStore((s) => s.viewerPickerNonce);
  const setViewerPersonId = useFamilyStore((s) => s.setViewerPersonId);
  const setKinshipLocale = useFamilyStore((s) => s.setKinshipLocale);
  const requestFocusPerson = useFamilyStore((s) => s.requestFocusPerson);

  const { mounted, isExiting } = useAnimatedUnmount(open, 200);

  useEffect(() => {
    if (viewerPickerNonce > 0) setOpen(true);
  }, [viewerPickerNonce]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const onDocClick = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const activePovId = viewerPersonId ?? selectedPersonId;
  const activePovPerson = persons.find((p) => p.id === activePovId) ?? null;

  const filteredPersons = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...persons]
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "id"))
      .filter((p) => {
        if (!q) return true;
        return `${p.fullName} ${p.nickname ?? ""}`.toLowerCase().includes(q);
      });
  }, [persons, query]);

  const handleSelectViewer = (personId: string | null) => {
    setViewerPersonId(personId);
    setOpen(false);
    if (personId) {
      requestFocusPerson(personId);
    }
  };

  const handleLocale = (loc: KinshipLocale) => {
    setKinshipLocale(loc);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Sudut pandang: ${activePovPerson ? activePovPerson.nickname || activePovPerson.fullName : "Otomatis (tanpa default)"}. ${isOffline ? "Koneksi terputus" : `${onlineCount} sedang melihat`}`}
        onClick={() => setOpen((v) => !v)}
        className="min-h-[44px] px-2 sm:px-3.5 py-1.5 rounded-[12px] bg-primary hud-whisper border border-font/10 text-font text-[12px] sm:text-[13px] font-medium inline-flex items-center gap-1 sm:gap-2 hover:bg-surface-subtle transition-colors whitespace-nowrap"
      >
        <IconUsers size={15} className="text-on-surface-muted shrink-0 hidden sm:block" />
        <span className="max-w-[44px] sm:max-w-[130px] truncate">
          {activePovPerson ? (
            activePovPerson.nickname || activePovPerson.fullName
          ) : (
            <>
              <span className="sm:hidden">POV</span>
              <span className="hidden sm:inline">Sudut Pandang</span>
            </>
          )}
        </span>
        <span className="hidden sm:block h-4 w-px bg-font/14 shrink-0" aria-hidden="true" />
        <span className="inline-flex items-center gap-1 sm:gap-1.5 text-on-surface-muted tabular-nums">
          <span
            aria-hidden="true"
            className={`w-1.5 h-1.5 rounded-full ${
              isOffline ? "bg-font/30" : "bg-secondary"
            }`}
          />
          <span>{isOffline ? "!" : onlineCount}</span>
        </span>
        <IconChevronDown size={13} className="text-on-surface-muted shrink-0 hidden sm:block" />
      </button>

      {mounted && (
        <div
          role="dialog"
          aria-label="Pengaturan sudut pandang dan istilah kekerabatan"
          className={`${
            isExiting ? "animate-modal-out pointer-events-none" : "animate-modal-in"
          } absolute right-0 mt-2 w-[min(300px,calc(100vw-24px))] rounded-[12px] bg-primary hud-whisper border border-font/14 p-3.5 z-50 flex flex-col gap-3`}
        >
          {/* Explicit header with Close button */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b hairline-divider">
            <span className="text-[14px] font-semibold text-font">
              Lihat silsilah sebagai
            </span>
            <button
              type="button"
              aria-label="Tutup sudut pandang"
              onClick={() => setOpen(false)}
              className="w-8 h-8 -mr-1 rounded-[8px] flex items-center justify-center text-on-surface-muted hover:text-font hover:bg-btn-hover transition-colors"
            >
              <IconClose size={15} />
            </button>
          </div>

          {/* Custom searchable picker (replaces native blue OS dropdown) */}
          <div className="flex flex-col gap-2">
            <div className="relative flex items-center">
              <IconSearch
                size={14}
                className="text-on-surface-subtle absolute left-3 pointer-events-none"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama Anda..."
                aria-label="Cari nama untuk sudut pandang"
                className="min-h-[38px] w-full pl-8 pr-3 rounded-[8px] bg-btn-surface border border-font/14 text-[13.5px] text-font placeholder:text-on-surface-subtle focus:border-secondary focus:outline-none"
              />
            </div>

            <div
              role="listbox"
              aria-label="Daftar anggota keluarga"
              className="max-h-[196px] overflow-y-auto overscroll-contain rounded-[8px] border border-font/12 bg-btn-surface p-1 flex flex-col gap-0.5"
            >
              {!query.trim() && (
                <button
                  type="button"
                  role="option"
                  aria-selected={viewerPersonId === null}
                  onClick={() => handleSelectViewer(null)}
                  className={`min-h-[38px] w-full px-2.5 rounded-[6px] text-left text-[13px] flex items-center justify-between gap-2 transition-colors ${
                    viewerPersonId === null
                      ? "bg-secondary text-on-secondary font-medium"
                      : "text-on-surface-muted hover:bg-btn-hover hover:text-font"
                  }`}
                >
                  <span className="truncate">Otomatis (ikut kartu diklik)</span>
                </button>
              )}

              {filteredPersons.length === 0 ? (
                <p className="px-2.5 py-4 text-center text-[13px] text-on-surface-subtle">
                  Nama tidak ditemukan.
                </p>
              ) : (
                filteredPersons.map((p) => {
                  const isActive = viewerPersonId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onClick={() => handleSelectViewer(p.id)}
                      className={`min-h-[38px] w-full px-2.5 rounded-[6px] text-left text-[13.5px] flex items-center justify-between gap-2 transition-colors ${
                        isActive
                          ? "bg-secondary text-on-secondary font-medium"
                          : "text-font hover:bg-btn-hover"
                      }`}
                    >
                      <span className="truncate">{p.fullName}</span>
                      {p.nickname &&
                        p.nickname.toLowerCase() !== p.fullName.toLowerCase() && (
                          <span
                            className={`text-[12px] truncate shrink-0 max-w-[92px] ${
                              isActive
                                ? "text-on-secondary/80"
                                : "text-on-surface-subtle"
                            }`}
                          >
                            {p.nickname}
                          </span>
                        )}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="pt-2.5 border-t hairline-divider flex flex-col gap-2">
            <span className="text-[13px] font-medium text-font">
              Istilah kekerabatan
            </span>
            <div
              role="radiogroup"
              aria-label="Pilih bahasa istilah kekerabatan"
              className="grid grid-cols-2 gap-1.5"
            >
              <button
                type="button"
                role="radio"
                aria-checked={kinshipLocale === "ar-id"}
                onClick={() => handleLocale("ar-id")}
                className={`min-h-[40px] px-2.5 py-1 rounded-[8px] text-[13px] font-medium border transition-colors ${
                  kinshipLocale === "ar-id"
                    ? "bg-secondary text-on-secondary border-secondary"
                    : "bg-btn-surface text-font border-font/14 hover:bg-btn-hover"
                }`}
              >
                Arab-Indonesia
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={kinshipLocale === "id"}
                onClick={() => handleLocale("id")}
                className={`min-h-[40px] px-2.5 py-1 rounded-[8px] text-[13px] font-medium border transition-colors ${
                  kinshipLocale === "id"
                    ? "bg-secondary text-on-secondary border-secondary"
                    : "bg-btn-surface text-font border-font/14 hover:bg-btn-hover"
                }`}
              >
                Indonesia
              </button>
            </div>
          </div>

          <div className="pt-2 border-t hairline-divider text-[12.5px] text-on-surface-subtle flex items-center justify-between">
            <span>Status ruang</span>
            <span className="font-medium text-font tabular-nums">
              {isOffline ? "Koneksi terputus" : `${onlineCount} sedang melihat`}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
