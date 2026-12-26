"use client";

import { useEffect, useRef, useState } from "react";
import { IconChevronDown, IconUsers } from "@/components/icons/Icons";
import { useAnimatedUnmount } from "@/hooks/use-animated-unmount";
import { useFamilyStore } from "@/store/use-family-store";
import type { KinshipLocale } from "@/types/family";

interface ViewerSelectorProps {
  onlineCount: number;
  isOffline: boolean;
}

export function ViewerSelector({ onlineCount, isOffline }: ViewerSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const persons = useFamilyStore((s) => s.persons);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const selectedPersonId = useFamilyStore((s) => s.selectedPersonId);
  const kinshipLocale = useFamilyStore((s) => s.kinshipLocale);
  const viewerPickerNonce = useFamilyStore((s) => s.viewerPickerNonce);
  const setViewerPersonId = useFamilyStore((s) => s.setViewerPersonId);
  const setKinshipLocale = useFamilyStore((s) => s.setKinshipLocale);

  const { mounted, isExiting } = useAnimatedUnmount(open, 200);

  useEffect(() => {
    if (viewerPickerNonce > 0) setOpen(true);
  }, [viewerPickerNonce]);

  const activePovId = viewerPersonId ?? selectedPersonId;
  const activePovPerson = persons.find((p) => p.id === activePovId) ?? null;

  useEffect(() => {
    if (!open) return;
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

  const sortedPersons = [...persons].sort((a, b) =>
    a.fullName.localeCompare(b.fullName, "id")
  );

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
          } absolute right-0 mt-2 w-[292px] rounded-[12px] bg-primary hud-whisper border border-font/14 p-4 z-50 flex flex-col gap-4`}
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="viewer-person-select"
              className="text-[13px] font-medium text-font"
            >
              Lihat silsilah sebagai
            </label>
            <select
              id="viewer-person-select"
              value={viewerPersonId ?? ""}
              onChange={(e) => setViewerPersonId(e.target.value || null)}
              className="select-field min-h-[44px] w-full px-3 rounded-[8px] border border-font/14 text-[14px] text-font focus:border-secondary"
            >
              <option value="">Otomatis (ikut kartu diklik)</option>
              {sortedPersons.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                </option>
              ))}
            </select>
            <p className="text-[13px] text-on-surface-subtle leading-[1.4]">
              Default tanpa penyebutan. Klik kartu mana saja untuk melihat panggilan dari sudut pandang orang tersebut, atau kunci satu nama di atas.
            </p>
          </div>

          <div className="pt-3 border-t hairline-divider flex flex-col gap-2">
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
                className={`min-h-[44px] px-2.5 py-1.5 rounded-[8px] text-[13px] font-medium border transition-colors ${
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
                className={`min-h-[44px] px-2.5 py-1.5 rounded-[8px] text-[13px] font-medium border transition-colors ${
                  kinshipLocale === "id"
                    ? "bg-secondary text-on-secondary border-secondary"
                    : "bg-btn-surface text-font border-font/14 hover:bg-btn-hover"
                }`}
              >
                Indonesia
              </button>
            </div>
            <p className="text-[13px] text-on-surface-subtle leading-[1.4]">
              {kinshipLocale === "ar-id"
                ? "Abi, Umi, Jidi, Jida, Ami/Ame, Hal/Haleh."
                : "Ayah, Ibu, Kakek, Nenek, Paman, Bibi."}
            </p>
          </div>

          <div className="pt-2.5 border-t hairline-divider text-[13px] text-on-surface-subtle flex items-center justify-between">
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
