"use client";

import { useEffect, useMemo, useState } from "react";
import { IconClose } from "@/components/icons/Icons";
import { useAnimatedUnmount } from "@/hooks/use-animated-unmount";
import { computeGenerationRanks } from "@/lib/kinship/generation-rank";
import { findKinship } from "@/lib/kinship/relationship-engine";
import { useFamilyStore } from "@/store/use-family-store";

export function KinshipCompareModal() {
  const compareOpen = useFamilyStore((s) => s.compareOpen);
  const setCompareOpen = useFamilyStore((s) => s.setCompareOpen);
  const persons = useFamilyStore((s) => s.persons);
  const unions = useFamilyStore((s) => s.unions);
  const parentChild = useFamilyStore((s) => s.parentChild);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const selectedPersonId = useFamilyStore((s) => s.selectedPersonId);
  const kinshipLocale = useFamilyStore((s) => s.kinshipLocale);
  const setCompareHighlight = useFamilyStore((s) => s.setCompareHighlight);
  const expandAllBranches = useFamilyStore((s) => s.expandAllBranches);
  const requestFocusPerson = useFamilyStore((s) => s.requestFocusPerson);

  const { mounted, isExiting } = useAnimatedUnmount(compareOpen, 210);

  const sortedPersons = useMemo(
    () => [...persons].sort((a, b) => a.fullName.localeCompare(b.fullName, "id")),
    [persons]
  );

  const [personAId, setPersonAId] = useState("");
  const [personBId, setPersonBId] = useState("");

  useEffect(() => {
    if (!compareOpen) return;
    const defaultA = viewerPersonId || selectedPersonId || sortedPersons[0]?.id || "";
    const defaultB =
      sortedPersons.find((p) => p.id !== defaultA)?.id || defaultA;
    setPersonAId((prev) =>
      prev && persons.some((p) => p.id === prev) ? prev : defaultA
    );
    setPersonBId((prev) =>
      prev && persons.some((p) => p.id === prev) ? prev : defaultB
    );

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCompareOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compareOpen, viewerPersonId, selectedPersonId, sortedPersons, persons, setCompareOpen]);

  const graph = useMemo(
    () => ({ persons, unions, parentChild }),
    [persons, unions, parentChild]
  );

  const personById = useMemo(
    () => new Map(persons.map((p) => [p.id, p])),
    [persons]
  );

  const aToB = useMemo(() => {
    if (!personAId || !personBId) return null;
    return findKinship(personAId, personBId, graph, kinshipLocale);
  }, [personAId, personBId, graph, kinshipLocale]);

  const bToA = useMemo(() => {
    if (!personAId || !personBId) return null;
    return findKinship(personBId, personAId, graph, kinshipLocale);
  }, [personAId, personBId, graph, kinshipLocale]);

  const ranks = useMemo(() => computeGenerationRanks(graph), [graph]);

  const orderedPathIds = useMemo(() => {
    if (!aToB || aToB.pathPersonIds.length <= 1) return [];
    const ids = aToB.pathPersonIds;
    const firstRank = ranks.get(ids[0]) ?? 0;
    const lastRank = ranks.get(ids[ids.length - 1]) ?? 0;
    return firstRank > lastRank ? [...ids].reverse() : ids;
  }, [aToB, ranks]);

  if (!mounted) return null;

  const personA = personById.get(personAId) ?? null;
  const personB = personById.get(personBId) ?? null;

  const handleHighlight = () => {
    if (!personAId || !personBId || !aToB) return;
    expandAllBranches();
    setCompareHighlight({ personAId, personBId });
    requestFocusPerson(personBId);
    setCompareOpen(false);
  };

  return (
    <div
      className={`${
        isExiting ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      } fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-5 bg-font/35`}
      onClick={(e) => {
        if (e.target === e.currentTarget) setCompareOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="compare-modal-title"
        className={`${
          isExiting ? "animate-modal-out" : "animate-modal-in"
        } w-full sm:max-w-[460px] rounded-t-[16px] sm:rounded-[12px] bg-primary hud-whisper border border-font/14 p-5 flex flex-col gap-4`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2
              id="compare-modal-title"
              className="font-display-editorial text-[20px] font-medium text-font"
            >
              Cek Hubungan Dua Anggota
            </h2>
            <p className="text-[13px] text-on-surface-muted mt-0.5">
              Lihat panggilan timbal balik dan sorot jalurnya di kanvas.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup cek hubungan"
            onClick={() => setCompareOpen(false)}
            className="w-10 h-10 -mr-1.5 -mt-1 rounded-[8px] flex items-center justify-center text-font hover:bg-btn-hover shrink-0"
          >
            <IconClose size={17} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-[13px] font-medium text-font">Orang A</span>
            <select
              value={personAId}
              onChange={(e) => setPersonAId(e.target.value)}
              className="select-field min-h-[44px] w-full px-3 rounded-[8px] border border-font/14 text-[14px] text-font"
            >
              {sortedPersons.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[13px] font-medium text-font">Orang B</span>
            <select
              value={personBId}
              onChange={(e) => setPersonBId(e.target.value)}
              className="select-field min-h-[44px] w-full px-3 rounded-[8px] border border-font/14 text-[14px] text-font"
            >
              {sortedPersons.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Result summary */}
        <div className="pt-3 border-t hairline-divider flex flex-col gap-3">
          {!aToB || !bToA || !personA || !personB ? (
            <p className="text-[14px] text-on-surface-subtle">
              Kedua anggota belum terhubung dalam satu jalur silsilah.
            </p>
          ) : (
            <>
              <div className="flex flex-col gap-2 text-[14px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-on-surface-muted truncate">
                    {personA.nickname || personA.fullName.split(" ")[0]} memanggil{" "}
                    {personB.nickname || personB.fullName.split(" ")[0]}
                  </span>
                  <span className="px-2 py-0.5 rounded-[4px] bg-secondary text-on-secondary text-[12.5px] font-medium whitespace-nowrap shrink-0">
                    {aToB.label}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-on-surface-muted truncate">
                    {personB.nickname || personB.fullName.split(" ")[0]} memanggil{" "}
                    {personA.nickname || personA.fullName.split(" ")[0]}
                  </span>
                  <span className="px-2 py-0.5 rounded-[4px] bg-font/[0.08] text-font text-[12.5px] font-medium whitespace-nowrap shrink-0">
                    {bToA.label}
                  </span>
                </div>
              </div>

              {orderedPathIds.length > 1 && (
                <nav
                  aria-label="Jalur hubungan"
                  className="overflow-x-auto no-scrollbar -mx-1 px-1 py-0.5"
                >
                  <ol className="inline-flex items-center gap-1 whitespace-nowrap text-[12.5px]">
                    {orderedPathIds.map((pid, idx) => {
                      const node = personById.get(pid);
                      if (!node) return null;
                      const shortName =
                        node.nickname?.trim() || node.fullName.split(" ")[0];
                      const isEnd = idx === orderedPathIds.length - 1;
                      const isTarget = pid === personBId;
                      return (
                        <li key={`${pid}-${idx}`} className="inline-flex items-center gap-1">
                          <span
                            className={`px-2 py-0.5 rounded-[4px] border ${
                              isTarget
                                ? "bg-secondary text-on-secondary border-secondary font-medium"
                                : "bg-btn-surface text-font border-font/12"
                            }`}
                          >
                            {shortName}
                          </span>
                          {!isEnd && (
                            <span aria-hidden="true" className="text-on-surface-subtle">
                              →
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </nav>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t hairline-divider">
          <button
            type="button"
            onClick={() => setCompareOpen(false)}
            className="min-h-[44px] px-4 rounded-[8px] border border-font/14 text-[14px] font-medium text-font hover:bg-btn-hover transition-colors"
          >
            Tutup
          </button>
          <button
            type="button"
            disabled={!aToB || personAId === personBId}
            onClick={handleHighlight}
            className="min-h-[44px] px-4 rounded-[8px] bg-secondary text-on-secondary text-[14px] font-medium hover:opacity-92 disabled:opacity-45 transition-opacity"
          >
            Sorot Jalur di Kanvas
          </button>
        </div>
      </div>
    </div>
  );
}
