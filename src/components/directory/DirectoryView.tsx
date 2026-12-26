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
import type { PersonRecord } from "@/types/family";

export function DirectoryView() {
  const persons = useFamilyStore((s) => s.persons);
  const unions = useFamilyStore((s) => s.unions);
  const parentChild = useFamilyStore((s) => s.parentChild);
  const directoryGenFilter = useFamilyStore((s) => s.directoryGenFilter);
  const directorySearch = useFamilyStore((s) => s.directorySearch);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const selectedPersonId = useFamilyStore((s) => s.selectedPersonId);
  const kinshipLocale = useFamilyStore((s) => s.kinshipLocale);

  const activePovId = viewerPersonId ?? selectedPersonId;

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

  // Group filtered members by generation bucket for scannable editorial index
  const sections = useMemo(() => {
    const groups = new Map<GenerationBucket, PersonRecord[]>();
    for (const p of filtered) {
      const b = bucketByPersonId.get(p.id) ?? "anak";
      const list = groups.get(b) ?? [];
      list.push(p);
      groups.set(b, list);
    }
    return GENERATION_ORDER.filter((b) => groups.has(b)).map((bucket, idx) => ({
      bucket,
      orderNumber: GENERATION_ORDER.indexOf(bucket) + 1,
      title: getGenerationBucketLabel(bucket, kinshipLocale),
      items: groups.get(bucket)!,
      key: `${bucket}-${idx}`,
    }));
  }, [filtered, bucketByPersonId, kinshipLocale]);

  return (
    <main className="w-full min-h-[100dvh] infinity-canvas-bg pt-[80px] lg:pt-[92px] pb-24 px-4 sm:px-6 lg:px-10">
      <div className="max-w-4xl mx-auto flex flex-col gap-8">
        {/* Generation Filter Chips */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter generasi"
            className="flex flex-wrap items-center gap-1.5"
          >
            <button
              type="button"
              aria-pressed={directoryGenFilter === "all"}
              onClick={() => setDirectoryGenFilter("all")}
              className={`min-h-[44px] px-3.5 rounded-[8px] text-[13px] font-medium border transition-colors ${
                directoryGenFilter === "all"
                  ? "bg-secondary text-on-secondary border-secondary"
                  : "bg-primary text-font border-font/14 hover:bg-surface-subtle"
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
                className={`min-h-[44px] px-3.5 rounded-[8px] text-[13px] font-medium border transition-colors ${
                  directoryGenFilter === bucket
                    ? "bg-secondary text-on-secondary border-secondary"
                    : "bg-primary text-font border-font/14 hover:bg-surface-subtle"
                }`}
              >
                {getGenerationBucketLabel(bucket, kinshipLocale)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => openQuickAdd({ anchorPersonId: null, relation: null })}
            className="min-h-[44px] px-4 rounded-[8px] bg-secondary text-on-secondary text-[14px] font-medium inline-flex items-center gap-1.5 hover:opacity-92 shrink-0"
          >
            <IconPlus size={16} />
            <span>Tambah Anggota</span>
          </button>
        </div>

        {/* Empty filter state */}
        {sections.length === 0 ? (
          <div className="rounded-[12px] bg-primary border border-font/14 p-10 text-center flex flex-col items-center gap-2">
            <p className="font-display-editorial text-[22px] text-font">
              Anggota tidak ditemukan
            </p>
            <p className="text-[14px] text-on-surface-muted">
              Coba kata kunci lain atau pilih filter generasi Semua.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-10">
            {sections.map((section) => (
              <section key={section.key} className="flex flex-col gap-3">
                <header className="flex items-baseline justify-between gap-4 pb-2 border-b hairline-divider">
                  <h2 className="font-display-editorial text-[22px] font-medium tracking-[-0.015em] text-font">
                    {section.title}
                  </h2>
                  <span className="font-display-editorial italic text-[14px] text-on-surface-subtle">
                    Generasi {section.orderNumber}
                  </span>
                </header>

                <div className="rounded-[12px] bg-primary tile-whisper border border-font/10 divide-y divide-font/[0.08] overflow-hidden">
                  {section.items.map((person) => {
                    const kinship = activePovId
                      ? findKinship(activePovId, person.id, graph, kinshipLocale)
                      : null;
                    const lifespan = formatLifespan(person);
                    const showNickname =
                      person.nickname &&
                      person.nickname.trim().toLowerCase() !==
                        person.fullName.trim().toLowerCase();

                    return (
                      <article
                        key={person.id}
                        className={`px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 ${
                          !person.isAlive ? "specimen-card-deceased" : ""
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          <MemberAvatar
                            fullName={person.fullName}
                            photoUrl={person.photoUrl}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <h3 className="font-display-editorial text-[17px] font-medium text-font leading-[1.25] truncate">
                                {person.fullName}
                              </h3>
                              {showNickname && (
                                <span className="font-display-editorial italic text-[14px] text-on-surface-muted truncate">
                                  {person.nickname}
                                </span>
                              )}
                              {kinship && (
                                <span className="inline-flex px-1.5 py-[2px] rounded-[4px] bg-secondary text-on-secondary text-[11px] font-medium leading-none">
                                  {kinship.label}
                                </span>
                              )}
                              {!person.isAlive && (
                                <span className="inline-flex px-1.5 py-[2px] rounded-[4px] border border-dashed border-font/28 text-[11px] font-medium text-on-surface-muted leading-none">
                                  Wafat
                                </span>
                              )}
                            </div>
                            <p className="text-[13px] text-on-surface-subtle tabular-nums truncate mt-0.5">
                              {lifespan}
                              {person.location ? ` · ${person.location}` : ""}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => requestFocusPerson(person.id)}
                          className="min-h-[44px] px-3.5 rounded-[8px] border border-font/14 text-[13px] font-medium text-font hover:bg-font/[0.05] transition-colors whitespace-nowrap shrink-0"
                        >
                          Fokus
                        </button>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
