"use client";

import { useEffect, useRef, useState } from "react";
import { IconChevronDown, IconUsers } from "@/components/icons/Icons";
import { useFamilyStore } from "@/store/use-family-store";
import type { KinshipLocale } from "@/types/family";

export function ViewerSelector() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const persons = useFamilyStore((s) => s.persons);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const kinshipLocale = useFamilyStore((s) => s.kinshipLocale);
  const setViewerPersonId = useFamilyStore((s) => s.setViewerPersonId);
  const setKinshipLocale = useFamilyStore((s) => s.setKinshipLocale);

  const viewer = persons.find((p) => p.id === viewerPersonId) ?? null;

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
        onClick={() => setOpen((v) => !v)}
        className="min-h-[44px] px-3 py-1.5 rounded-[8px] bg-primary border border-font/16 text-font text-[13px] font-medium inline-flex items-center gap-1.5 hover:bg-surface-subtle transition-colors whitespace-nowrap"
      >
        <IconUsers size={15} className="text-on-surface-muted shrink-0" />
        <span className="max-w-[110px] sm:max-w-[140px] truncate">
          {viewer ? viewer.nickname || viewer.fullName : "Lihat sebagai"}
        </span>
        <IconChevronDown size={14} className="text-on-surface-muted shrink-0" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Pengaturan sudut pandang dan istilah kekerabatan"
          className="absolute right-0 mt-2 w-[280px] rounded-[12px] bg-primary border border-font/16 p-3.5 z-50 flex flex-col gap-3"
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
              className="min-h-[44px] w-full px-3 rounded-[8px] bg-primary border border-font/16 text-[14px] text-font focus:border-secondary"
            >
              <option value="">Belum dipilih</option>
              {sortedPersons.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                </option>
              ))}
            </select>
            <p className="text-[13px] text-on-surface-subtle leading-[1.35]">
              Disimpan di perangkat ini saja untuk menghitung panggilan kerabat otomatis.
            </p>
          </div>

          <div className="pt-2.5 border-t border-font/16 flex flex-col gap-1.5">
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
                    ? "bg-secondary text-primary border-secondary"
                    : "bg-primary text-font border-font/16 hover:bg-surface-subtle"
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
                    ? "bg-secondary text-primary border-secondary"
                    : "bg-primary text-font border-font/16 hover:bg-surface-subtle"
                }`}
              >
                Indonesia
              </button>
            </div>
            <p className="text-[13px] text-on-surface-subtle leading-[1.35]">
              {kinshipLocale === "ar-id"
                ? "Contoh: Abi, Umi, Jidi, Jida, Ami/Ame, Hal/Haleh."
                : "Contoh: Ayah, Ibu, Kakek, Nenek, Paman, Bibi."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
