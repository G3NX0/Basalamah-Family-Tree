"use client";

import { useMemo } from "react";
import { IconPlus } from "@/components/icons/Icons";
import { AnimatedList } from "@/components/shared/AnimatedList";
import { MemberAvatar } from "@/components/shared/MemberAvatar";
import {
  computeGenerationRanks,
  getRelativeGenerationLabel,
} from "@/lib/kinship/generation-rank";
import { findKinship } from "@/lib/kinship/relationship-engine";
import { compareByBirthDate, formatLifespan } from "@/lib/utils/date-format";
import { getDeceasedHonorific, getGenerationCohort } from "@/lib/utils/generation-cohort";
import { useFamilyStore } from "@/store/use-family-store";
import type { PersonRecord } from "@/types/family";

interface DirectoryListItem {
  id: string;
  person: PersonRecord;
  genKey: string;
  genLabel: string;
  kinshipLabel: string | null;
  lifespan: string;
}

export function DirectoryView() {
  const persons = useFamilyStore((s) => s.persons);
  const unions = useFamilyStore((s) => s.unions);
  const parentChild = useFamilyStore((s) => s.parentChild);
  const directoryGenFilter = useFamilyStore((s) => s.directoryGenFilter);
  const directorySearch = useFamilyStore((s) => s.directorySearch);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const selectedPersonId = useFamilyStore((s) => s.selectedPersonId);
  const kinshipLocale = useFamilyStore((s) => s.kinshipLocale);
  const theme = useFamilyStore((s) => s.theme);

  const setDirectoryGenFilter = useFamilyStore((s) => s.setDirectoryGenFilter);
  const requestFocusPerson = useFamilyStore((s) => s.requestFocusPerson);
  const openQuickAdd = useFamilyStore((s) => s.openQuickAdd);

  const activePovId = viewerPersonId ?? selectedPersonId;
  const activePovPerson = useMemo(
    () => (activePovId ? persons.find((p) => p.id === activePovId) ?? null : null),
    [activePovId, persons]
  );

  const graph = useMemo(
    () => ({ persons, unions, parentChild }),
    [persons, unions, parentChild]
  );

  const ranks = useMemo(() => computeGenerationRanks(graph), [graph]);
  const povRank = activePovId ? (ranks.get(activePovId) ?? null) : null;

  // Build objective (Gen 1..N) or POV-relative generation tabs dynamically
  const { tabs, metaByPersonId } = useMemo(() => {
    const tabMap = new Map<string, { key: string; label: string; sortOrder: number; count: number }>();
    const meta = new Map<string, { genKey: string; genLabel: string; sortOrder: number }>();

    for (const p of persons) {
      const absRank = ranks.get(p.id) ?? 0;
      const delta = povRank !== null ? povRank - absRank : null;
      const label = getRelativeGenerationLabel(delta, absRank, kinshipLocale);
      const key = delta !== null ? `rel:${delta >= 3 ? "buyut" : delta <= -3 ? "cicit" : delta}` : `abs:${absRank}`;
      const sortOrder = delta !== null ? -delta : absRank;

      meta.set(p.id, { genKey: key, genLabel: label, sortOrder });
      const prev = tabMap.get(key);
      if (prev) prev.count += 1;
      else tabMap.set(key, { key, label, sortOrder, count: 1 });
    }

    const sortedTabs = [...tabMap.values()].sort((a, b) => a.sortOrder - b.sortOrder);
    return { tabs: sortedTabs, metaByPersonId: meta };
  }, [persons, ranks, povRank, kinshipLocale]);

  const effectiveFilter =
    directoryGenFilter === "all" || tabs.some((t) => t.key === directoryGenFilter)
      ? directoryGenFilter
      : "all";

  const listItems: DirectoryListItem[] = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    return [...persons]
      .filter((p) => {
        if (effectiveFilter !== "all") {
          const m = metaByPersonId.get(p.id);
          if (m?.genKey !== effectiveFilter) return false;
        }
        if (q) {
          const hay = `${p.fullName} ${p.nickname ?? ""} ${p.location ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const ma = metaByPersonId.get(a.id)?.sortOrder ?? 0;
        const mb = metaByPersonId.get(b.id)?.sortOrder ?? 0;
        if (ma !== mb) return ma - mb;
        return compareByBirthDate(a, b);
      })
      .map((p) => {
        const m = metaByPersonId.get(p.id);
        const kinship = activePovId
          ? findKinship(activePovId, p.id, graph, kinshipLocale)
          : null;
        return {
          id: p.id,
          person: p,
          genKey: m?.genKey ?? "abs:0",
          genLabel: m?.genLabel ?? "Generasi 1",
          kinshipLabel: kinship?.label ?? null,
          lifespan: formatLifespan(p),
        };
      });
  }, [persons, effectiveFilter, directorySearch, metaByPersonId, activePovId, graph, kinshipLocale]);

  return (
    <main className="w-full h-[100dvh] infinity-canvas-bg pt-[76px] lg:pt-[86px] pb-6 px-3.5 sm:px-6 lg:px-10 flex flex-col">
      <div className="w-full max-w-3xl mx-auto flex flex-col flex-1 min-h-0 gap-3.5">
        {/* Aligned Row 1: Title + POV context on left, + Tambah on right */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="min-w-0">
            <h2 className="font-display-editorial text-[22px] sm:text-[26px] font-semibold tracking-[-0.02em] text-font leading-tight">
              Daftar Anggota
            </h2>
            <p className="text-[13px] text-on-surface-subtle truncate mt-0.5 tabular-nums">
              {listItems.length} anggota
              {activePovPerson
                ? ` · POV: ${activePovPerson.nickname || activePovPerson.fullName}`
                : " · Generasi pohon"}
            </p>
          </div>

          <button
            type="button"
            onClick={() => openQuickAdd({ anchorPersonId: null, relation: null })}
            className="min-h-[42px] px-3.5 rounded-[8px] bg-secondary text-on-secondary text-[13.5px] font-medium inline-flex items-center gap-1.5 hover:opacity-92 transition-opacity shrink-0 whitespace-nowrap"
          >
            <IconPlus size={15} />
            <span>Tambah</span>
          </button>
        </div>

        {/* Aligned Row 2: Single-line horizontal scrollable generation filter rail */}
        <div
          role="group"
          aria-label="Filter generasi"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 shrink-0"
        >
          <button
            type="button"
            aria-pressed={effectiveFilter === "all"}
            onClick={() => setDirectoryGenFilter("all")}
            className={`min-h-[38px] px-3 rounded-[8px] text-[13px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
              effectiveFilter === "all"
                ? "bg-secondary text-on-secondary border-secondary"
                : "bg-btn-surface text-font border-font/12 hover:bg-btn-hover"
            }`}
          >
            Semua
          </button>
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              aria-pressed={effectiveFilter === tab.key}
              onClick={() => setDirectoryGenFilter(tab.key)}
              className={`min-h-[38px] px-3 rounded-[8px] text-[13px] font-medium border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                effectiveFilter === tab.key
                  ? "bg-secondary text-on-secondary border-secondary"
                  : "bg-btn-surface text-font border-font/12 hover:bg-btn-hover"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[11.5px] tabular-nums ${
                  effectiveFilter === tab.key
                    ? "text-on-secondary/75"
                    : "text-on-surface-subtle"
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* React Bits AnimatedList (spring indicator, pop reveal, edge fade mask, sleek scrollbar) */}
        <div className="flex-1 min-h-0">
          {listItems.length === 0 ? (
            <div className="rounded-[12px] bg-primary border border-font/12 p-10 text-center flex flex-col items-center gap-2">
              <p className="font-display-editorial text-[20px] text-font">
                Anggota tidak ditemukan
              </p>
              <p className="text-[14px] text-on-surface-muted">
                Coba kata kunci lain atau pilih filter Semua.
              </p>
            </div>
          ) : (
            <AnimatedList
              items={listItems}
              theme={theme}
              animation="pop"
              animateOnce
              stagger={0.03}
              gap={8}
              radius={12}
              fadeSize={40}
              frame={false}
              showGradients
              displayScrollbar
              width="100%"
              maxHeight="calc(100dvh - 208px)"
              accentColor={theme === "dark" ? "#DF764A" : "#9E4B28"}
              onItemSelect={(item) => requestFocusPerson(item.person.id)}
              renderItem={(item) => {
                const { person, genLabel, kinshipLabel, lifespan } = item;
                const showNickname =
                  person.nickname &&
                  person.nickname.trim().toLowerCase() !==
                    person.fullName.trim().toLowerCase();
                const cohortLabel = getGenerationCohort(person.birthYear);

                return (
                  <div className="w-full flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <MemberAvatar
                        fullName={person.fullName}
                        photoUrl={person.photoUrl}
                        size="md"
                        className={!person.isAlive ? "opacity-80" : ""}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-display-editorial text-[16px] font-medium text-font leading-[1.2] truncate">
                            {!person.isAlive && (
                              <span className="text-on-surface-muted font-normal mr-1">
                                {getDeceasedHonorific(person.gender)}
                              </span>
                            )}
                            {person.fullName}
                          </span>
                          {showNickname && (
                            <span className="font-display-editorial italic text-[13.5px] text-on-surface-muted truncate">
                              {person.nickname}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="inline-flex px-1.5 py-[2px] rounded-[4px] bg-font/[0.06] text-[11px] font-medium text-on-surface-muted leading-none">
                            {genLabel}
                          </span>
                          {cohortLabel && (
                            <span className="inline-flex px-1.5 py-[2px] rounded-[4px] bg-font/[0.06] text-[11px] font-medium text-on-surface-muted leading-none">
                              {cohortLabel}
                            </span>
                          )}
                          {kinshipLabel && (
                            <span className="inline-flex px-1.5 py-[2px] rounded-[4px] bg-secondary text-on-secondary text-[11px] font-medium leading-none">
                              {kinshipLabel}
                            </span>
                          )}
                          {!person.isAlive && (
                            <span className="inline-flex px-1.5 py-[2px] rounded-[4px] border border-dashed border-font/28 text-[11px] font-medium text-on-surface-muted leading-none">
                              Wafat
                            </span>
                          )}
                        </div>
                        <p className="text-[12.5px] text-on-surface-subtle tabular-nums truncate mt-1">
                          {lifespan}
                          {person.location ? ` · ${person.location}` : ""}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        requestFocusPerson(person.id);
                      }}
                      className="min-h-[38px] px-3 rounded-[8px] bg-btn-surface border border-font/12 text-[12.5px] font-medium text-font hover:bg-btn-hover transition-colors whitespace-nowrap shrink-0"
                    >
                      Fokus
                    </button>
                  </div>
                );
              }}
            />
          )}
        </div>
      </div>
    </main>
  );
}
