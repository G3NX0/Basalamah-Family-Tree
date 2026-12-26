"use client";

import { useMemo } from "react";
import { IconPlus } from "@/components/icons/Icons";
import { MemberAvatar } from "@/components/shared/MemberAvatar";
import {
  computeGenerationRanks,
  GENERATION_ORDER,
  getGenerationBucketLabel,
  rankToBucket,
  type GenerationBucket,
} from "@/lib/kinship/generation-rank";
import { findKinship } from "@/lib/kinship/relationship-engine";
import { compareByBirthDate, formatLifespan } from "@/lib/utils/date-format";
import { useFamilyStore } from "@/store/use-family-store";

export function DirectoryView() {
  const persons = useFamilyStore((s) => s.persons);
  const unions = useFamilyStore((s) => s.unions);
  const parentChild = useFamilyStore((s) => s.parentChild);
  const directoryGenFilter = useFamilyStore((s) => s.directoryGenFilter);
  const directorySearch = useFamilyStore((s) => s.directorySearch);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const kinshipLocale = useFamilyStore((s) => s.kinshipLocale);

  const setDirectoryGenFilter = useFamilyStore((s) => s.setDirectoryGenFilter);
  const requestFocusPerson = useFamilyStore((s) => s.requestFocusPerson);
  const openQuickAdd = useFamilyStore((s) => s.openQuickAdd);

  const graph = useMemo(
    () => ({ persons, unions, parentChild }),
    [persons, unions, parentChild]
  );

  const ranks = useMemo(() => computeGenerationRanks(graph), [graph]);

  const bucketByPersonId = useMemo(() => {
    const map = new Map<string, GenerationBucket>();
    for (const p of persons) {
      map.set(p.id, rankToBucket(ranks.get(p.id) ?? 0));
    }
    return map;
  }, [persons, ranks]);

  const availableBuckets = useMemo(() => {
    const present = new Set(bucketByPersonId.values());
    return GENERATION_ORDER.filter((b) => present.has(b));
  }, [bucketByPersonId]);

  const filtered = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    return [...persons]
      .filter((p) => {
        if (directoryGenFilter !== "all") {
          const b = bucketByPersonId.get(p.id);
          if (b !== directoryGenFilter) return false;
        }
        if (q) {
          const hay = `${p.fullName} ${p.nickname ?? ""} ${p.location ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort(compareByBirthDate);
  }, [persons, directoryGenFilter, directorySearch, bucketByPersonId]);

  return (
    <main className="w-full min-h-[100dvh] bg-primary pt-[152px] sm:pt-[108px] lg:pt-[96px] pb-24 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto flex flex-col gap-6">
        {/* Generation Filter Chips */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter generasi"
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              aria-pressed={directoryGenFilter === "all"}
              onClick={() => setDirectoryGenFilter("all")}
              className={`min-h-[44px] px-3.5 py-2 rounded-[8px] text-[14px] font-medium border transition-colors ${
                directoryGenFilter === "all"
                  ? "bg-secondary text-primary border-secondary"
                  : "bg-primary text-font border-font/16 hover:bg-surface-subtle"
              }`}
            >
              Semua
            </button>
            {availableBuckets.map((bucket) => (
              <button
                key={bucket}
                type="button"
                aria-pressed={directoryGenFilter === bucket}
                onClick={() => setDirectoryGenFilter(bucket)}
                className={`min-h-[44px] px-3.5 py-2 rounded-[8px] text-[14px] font-medium border transition-colors ${
                  directoryGenFilter === bucket
                    ? "bg-secondary text-primary border-secondary"
                    : "bg-primary text-font border-font/16 hover:bg-surface-subtle"
                }`}
              >
                {getGenerationBucketLabel(bucket, kinshipLocale)}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-[13px] text-on-surface-subtle tabular-nums">
              {filtered.length} anggota ditampilkan
            </span>
            <button
              type="button"
              onClick={() => openQuickAdd({ anchorPersonId: null, relation: null })}
              className="min-h-[44px] px-3.5 rounded-[8px] bg-secondary text-primary text-[14px] font-medium inline-flex items-center gap-1.5"
            >
              <IconPlus size={16} />
              <span>Tambah Anggota</span>
            </button>
          </div>
        </div>

        {/* Empty filter state */}
        {filtered.length === 0 ? (
          <div className="rounded-[12px] border border-font/16 p-8 text-center flex flex-col items-center gap-2">
            <p className="font-display-editorial text-[20px] text-font">
              Anggota tidak ditemukan
            </p>
            <p className="text-[14px] text-on-surface-muted">
              Coba kata kunci lain atau pilih filter generasi Semua.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {filtered.map((person) => {
              const bucket = bucketByPersonId.get(person.id) ?? "anak";
              const kinship = viewerPersonId
                ? findKinship(viewerPersonId, person.id, graph, kinshipLocale)
                : null;
              const lifespan = formatLifespan(person);

              return (
                <article
                  key={person.id}
                  className={`p-5 rounded-[12px] bg-primary flex flex-col justify-between gap-4 border ${
                    !person.isAlive
                      ? "border-dashed border-font/25"
                      : "border-font/16"
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <MemberAvatar
                      fullName={person.fullName}
                      photoUrl={person.photoUrl}
                      size="md"
                    />
                    <div className="min-w-0 flex flex-col gap-1">
                      <div className="flex flex-wrap gap-1.5">
                        <span className="inline-flex self-start px-2 py-0.5 rounded-[4px] bg-surface-subtle border border-font/16 text-[13px] font-medium text-on-surface-muted">
                          {getGenerationBucketLabel(bucket, kinshipLocale)}
                        </span>
                        {kinship && (
                          <span className="inline-flex self-start px-2 py-0.5 rounded-[4px] bg-secondary text-primary text-[13px] font-medium">
                            {kinship.label}
                          </span>
                        )}
                      </div>
                      <h2 className="font-display-editorial text-[17px] font-medium text-font leading-[1.25]">
                        {person.fullName}
                      </h2>
                      <p className="text-[13px] text-on-surface-subtle tabular-nums">
                        {lifespan}
                      </p>
                      {person.location && (
                        <p className="text-[13px] text-on-surface-muted truncate">
                          {person.location}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => requestFocusPerson(person.id)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-[8px] border border-font/16 text-[14px] font-medium text-font hover:bg-surface-subtle transition-colors"
                  >
                    Fokus di Kanvas
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
