"use client";

import { useMemo } from "react";
import {
  IconCalendar,
  IconEdit,
  IconPhone,
  IconPin,
  IconPlus,
  IconTrash,
} from "@/components/icons/Icons";
import { MemberAvatar } from "@/components/shared/MemberAvatar";
import {
  computeGenerationRanks,
  getGenerationBucketLabel,
  rankToBucket,
} from "@/lib/kinship/generation-rank";
import { findKinship } from "@/lib/kinship/relationship-engine";
import { formatLifespan, formatWhatsAppUrl } from "@/lib/utils/date-format";
import { useFamilyStore } from "@/store/use-family-store";
import type { PersonRecord, RelativeRelationKind } from "@/types/family";

interface MemberDetailViewProps {
  person: PersonRecord;
  onEdit: () => void;
  onAddRelative: (relation: RelativeRelationKind) => void;
  onSoftDelete: () => void;
  onSelectPerson: (personId: string) => void;
  isOffline: boolean;
}

interface RelationGroup {
  title: string;
  items: Array<{ person: PersonRecord; role: string }>;
}

export function MemberDetailView({
  person,
  onEdit,
  onAddRelative,
  onSoftDelete,
  onSelectPerson,
  isOffline,
}: MemberDetailViewProps) {
  const persons = useFamilyStore((s) => s.persons);
  const unions = useFamilyStore((s) => s.unions);
  const parentChild = useFamilyStore((s) => s.parentChild);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const selectedPersonId = useFamilyStore((s) => s.selectedPersonId);
  const kinshipLocale = useFamilyStore((s) => s.kinshipLocale);

  const activePovId = viewerPersonId ?? selectedPersonId;

  const graph = useMemo(
    () => ({ persons, unions, parentChild }),
    [persons, unions, parentChild]
  );

  const kinship = useMemo(() => {
    if (!activePovId) return null;
    if (activePovId === person.id && !viewerPersonId) return null;
    return findKinship(activePovId, person.id, graph, kinshipLocale);
  }, [activePovId, viewerPersonId, person.id, graph, kinshipLocale]);

  const generationLabel = useMemo(() => {
    const ranks = computeGenerationRanks(graph);
    const rank = ranks.get(person.id) ?? 0;
    return getGenerationBucketLabel(rankToBucket(rank), kinshipLocale);
  }, [graph, person.id, kinshipLocale]);

  const relationGroups: RelationGroup[] = useMemo(() => {
    const personById = new Map(persons.map((p) => [p.id, p]));
    const unionById = new Map(unions.map((u) => [u.id, u]));

    const parentItems: Array<{ person: PersonRecord; role: string }> = [];
    const seenParents = new Set<string>();
    const myParentUnionIds = new Set<string>();
    for (const pc of parentChild) {
      if (pc.childId !== person.id) continue;
      myParentUnionIds.add(pc.unionId);
      const u = unionById.get(pc.unionId);
      if (!u) continue;
      for (const pid of [u.partner1Id, u.partner2Id]) {
        if (pid && !seenParents.has(pid) && personById.has(pid)) {
          seenParents.add(pid);
          const p = personById.get(pid)!;
          const role =
            kinshipLocale === "ar-id"
              ? p.gender === "M"
                ? "Abi"
                : p.gender === "F"
                ? "Umi"
                : "Orang Tua"
              : p.gender === "M"
              ? "Ayah"
              : p.gender === "F"
              ? "Ibu"
              : "Orang Tua";
          parentItems.push({ person: p, role });
        }
      }
    }

    const spouseItems: Array<{ person: PersonRecord; role: string }> = [];
    const myUnions = unions.filter(
      (u) => u.partner1Id === person.id || u.partner2Id === person.id
    );
    for (const u of myUnions) {
      const otherId = u.partner1Id === person.id ? u.partner2Id : u.partner1Id;
      if (otherId && personById.has(otherId)) {
        const sp = personById.get(otherId)!;
        const role =
          u.status === "DIVORCED"
            ? "Mantan Pasangan"
            : sp.gender === "M"
            ? "Suami"
            : sp.gender === "F"
            ? "Istri"
            : "Pasangan";
        spouseItems.push({ person: sp, role });
      }
    }

    const siblingItems: Array<{ person: PersonRecord; role: string }> = [];
    const seenSibs = new Set<string>();
    for (const pc of parentChild) {
      if (!myParentUnionIds.has(pc.unionId)) continue;
      if (pc.childId === person.id || seenSibs.has(pc.childId)) continue;
      if (!personById.has(pc.childId)) continue;
      seenSibs.add(pc.childId);
      siblingItems.push({
        person: personById.get(pc.childId)!,
        role: "Saudara",
      });
    }

    const childItems: Array<{ person: PersonRecord; role: string }> = [];
    const seenChildren = new Set<string>();
    const myUnionIds = new Set(myUnions.map((u) => u.id));
    for (const pc of parentChild) {
      if (!myUnionIds.has(pc.unionId)) continue;
      if (seenChildren.has(pc.childId) || !personById.has(pc.childId)) continue;
      seenChildren.add(pc.childId);
      childItems.push({
        person: personById.get(pc.childId)!,
        role: pc.relationType === "ADOPTED" ? "Angkat" : "Anak",
      });
    }

    const groups: RelationGroup[] = [
      { title: "Orang Tua", items: parentItems },
      { title: "Pasangan", items: spouseItems },
      { title: "Saudara", items: siblingItems },
      { title: "Anak", items: childItems },
    ];
    return groups.filter((g) => g.items.length > 0);
  }, [persons, unions, parentChild, person.id, kinshipLocale]);

  const lifespanLong = formatLifespan(person, { long: true });
  const waUrl = person.phone ? formatWhatsAppUrl(person.phone) : null;

  return (
    <div className="flex flex-col gap-6">
      {/* Identity Header (Editorial Dossier, zero nested boxes) */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] bg-font/[0.06] text-[12px] font-medium text-on-surface-muted">
            {generationLabel}
          </span>
          {kinship && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] bg-secondary text-on-secondary text-[12px] font-medium">
              {kinship.label}
            </span>
          )}
          {!person.isAlive && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] border border-dashed border-font/28 text-[12px] font-medium text-on-surface-muted">
              Telah Berpulang
            </span>
          )}
        </div>

        <div className="flex items-center gap-4">
          <MemberAvatar fullName={person.fullName} photoUrl={person.photoUrl} size="lg" />
          <div className="min-w-0">
            <h2 className="font-display-editorial text-[26px] font-medium leading-[1.18] tracking-[-0.015em] text-font">
              {person.fullName}
            </h2>
            {person.nickname && (
              <p className="font-display-editorial italic text-[16px] text-on-surface-muted mt-0.5">
                {person.nickname}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Essential Facts separated by single hairline */}
      <dl className="flex flex-col gap-3.5 pt-5 border-t hairline-divider">
        <div className="flex items-start gap-3">
          <IconCalendar size={17} className="text-on-surface-subtle mt-0.5 shrink-0" />
          <div className="min-w-0">
            <dt className="text-[13px] text-on-surface-subtle">
              {person.isAlive ? "Tanggal Lahir" : "Rentang Hidup"}
            </dt>
            <dd className="text-[15px] text-font tabular-nums">{lifespanLong}</dd>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <IconPin size={17} className="text-on-surface-subtle mt-0.5 shrink-0" />
          <div className="min-w-0">
            <dt className="text-[13px] text-on-surface-subtle">Tempat Tinggal</dt>
            <dd className="text-[15px] text-font">
              {person.location || (
                <span className="text-on-surface-subtle">Belum diisi</span>
              )}
            </dd>
          </div>
        </div>

        {person.phone && (
          <div className="flex items-start gap-3">
            <IconPhone size={17} className="text-on-surface-subtle mt-0.5 shrink-0" />
            <div className="min-w-0 flex flex-col gap-1">
              <dt className="text-[13px] text-on-surface-subtle">Nomor Telepon</dt>
              <dd className="flex flex-wrap items-center gap-3">
                <a
                  href={`tel:${person.phone.replace(/\s+/g, "")}`}
                  className="text-[15px] text-secondary underline underline-offset-4 tabular-nums"
                >
                  {person.phone}
                </a>
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center px-2.5 py-1 rounded-[4px] bg-font/[0.06] text-[13px] font-medium text-font hover:bg-font/[0.1]"
                  >
                    WhatsApp
                  </a>
                )}
              </dd>
            </div>
          </div>
        )}
      </dl>

      {/* Grouped Editorial Relative Lists (NO nested boxes) */}
      <div className="flex flex-col gap-4 pt-5 border-t hairline-divider">
        {relationGroups.length === 0 ? (
          <p className="text-[14px] text-on-surface-subtle">
            Belum terhubung ke orang tua, pasangan, atau anak.
          </p>
        ) : (
          relationGroups.map((group) => (
            <section key={group.title} className="flex flex-col">
              <h3 className="text-[13px] font-medium text-on-surface-subtle mb-1">
                {group.title}
              </h3>
              <div className="flex flex-col divide-y divide-font/[0.08]">
                {group.items.map((rel, idx) => (
                  <button
                    key={`${rel.person.id}-${rel.role}-${idx}`}
                    type="button"
                    onClick={() => onSelectPerson(rel.person.id)}
                    className="min-h-[46px] w-full py-2 flex items-center justify-between gap-2 hover:bg-font/[0.03] -mx-2 px-2 rounded-[8px] transition-colors text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MemberAvatar
                        fullName={rel.person.fullName}
                        photoUrl={rel.person.photoUrl}
                        size="sm"
                      />
                      <span className="font-display-editorial text-[15px] text-font truncate">
                        {rel.person.fullName}
                      </span>
                    </div>
                    <span className="text-[13px] text-on-surface-subtle shrink-0">
                      {rel.role}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ))
        )}

        {/* Quiet relative-add shortcuts */}
        <div className="flex flex-wrap gap-2 pt-1">
          {(
            [
              ["parent", "Ortu"],
              ["spouse", "Pasangan"],
              ["child", "Anak"],
            ] as const
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              disabled={isOffline}
              onClick={() => onAddRelative(kind)}
              className="min-h-[44px] px-3 rounded-[8px] bg-btn-surface border border-font/14 text-[13px] font-medium text-font inline-flex items-center gap-1 hover:bg-btn-hover disabled:opacity-40 transition-colors"
            >
              <IconPlus size={14} />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex items-center gap-2 pt-5 border-t hairline-divider">
        <button
          type="button"
          disabled={isOffline}
          onClick={onEdit}
          className="flex-1 min-h-[44px] px-4 rounded-[8px] bg-secondary text-on-secondary text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:opacity-92 disabled:opacity-50"
        >
          <IconEdit size={15} />
          <span>Edit Langsung</span>
        </button>

        <button
          type="button"
          disabled={isOffline}
          onClick={onSoftDelete}
          aria-label={`Hapus ${person.fullName}`}
          title="Hapus anggota (bisa diurungkan)"
          className="min-h-[44px] min-w-[44px] px-3 rounded-[8px] bg-btn-surface border border-font/14 text-on-surface-muted hover:text-font hover:bg-btn-hover disabled:opacity-40 inline-flex items-center justify-center transition-colors"
        >
          <IconTrash size={16} />
        </button>
      </div>
    </div>
  );
}
