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
  const kinshipLocale = useFamilyStore((s) => s.kinshipLocale);

  const graph = useMemo(
    () => ({ persons, unions, parentChild }),
    [persons, unions, parentChild]
  );

  const kinship = useMemo(() => {
    if (!viewerPersonId) return null;
    return findKinship(viewerPersonId, person.id, graph, kinshipLocale);
  }, [viewerPersonId, person.id, graph, kinshipLocale]);

  const generationLabel = useMemo(() => {
    const ranks = computeGenerationRanks(graph);
    const rank = ranks.get(person.id) ?? 0;
    return getGenerationBucketLabel(rankToBucket(rank), kinshipLocale);
  }, [graph, person.id, kinshipLocale]);

  const relations = useMemo(() => {
    const personById = new Map(persons.map((p) => [p.id, p]));
    const unionById = new Map(unions.map((u) => [u.id, u]));

    const parentList: Array<{ person: PersonRecord; role: string }> = [];
    const seenParents = new Set<string>();
    for (const pc of parentChild) {
      if (pc.childId !== person.id) continue;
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
          parentList.push({ person: p, role });
        }
      }
    }

    const spouseList: Array<{ person: PersonRecord; role: string }> = [];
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
        spouseList.push({ person: sp, role });
      }
    }

    const childList: Array<{ person: PersonRecord; role: string }> = [];
    const seenChildren = new Set<string>();
    const myUnionIds = new Set(myUnions.map((u) => u.id));
    for (const pc of parentChild) {
      if (!myUnionIds.has(pc.unionId)) continue;
      if (seenChildren.has(pc.childId) || !personById.has(pc.childId)) continue;
      seenChildren.add(pc.childId);
      const role = pc.relationType === "ADOPTED" ? "Anak Angkat" : "Anak";
      childList.push({ person: personById.get(pc.childId)!, role });
    }

    return [...parentList, ...spouseList, ...childList];
  }, [persons, unions, parentChild, person.id, kinshipLocale]);

  const lifespanLong = formatLifespan(person, { long: true });
  const waUrl = person.phone ? formatWhatsAppUrl(person.phone) : null;

  return (
    <div className="flex flex-col gap-5">
      {/* Badges */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center px-2.5 py-1 rounded-[4px] bg-surface-subtle border border-font/16 text-[13px] font-medium text-font">
          {generationLabel}
        </span>
        {kinship && (
          <span className="inline-flex items-center px-2.5 py-1 rounded-[4px] bg-secondary text-primary text-[13px] font-medium">
            {kinship.label}
          </span>
        )}
        {!person.isAlive && (
          <span className="inline-flex items-center px-2.5 py-1 rounded-[4px] border border-dashed border-font/30 text-[13px] font-medium text-on-surface-muted">
            Telah Berpulang
          </span>
        )}
      </div>

      {/* Header identity (avatar + name, NO biography) */}
      <div className="flex items-center gap-4">
        <MemberAvatar fullName={person.fullName} photoUrl={person.photoUrl} size="lg" />
        <div className="min-w-0">
          <h2 className="font-display-editorial text-[26px] font-medium leading-[1.2] tracking-[-0.015em] text-font">
            {person.fullName}
          </h2>
          {person.nickname && (
            <p className="text-[14px] text-on-surface-muted mt-0.5">
              Panggilan: {person.nickname}
            </p>
          )}
        </div>
      </div>

      {/* Concise Data List (NO biography) */}
      <dl className="flex flex-col gap-3.5 pt-4 border-t border-font/16">
        <div className="flex items-start gap-3">
          <IconCalendar size={18} className="text-on-surface-subtle mt-0.5 shrink-0" />
          <div className="min-w-0">
            <dt className="text-[13px] text-on-surface-subtle">
              {person.isAlive ? "Tanggal Lahir" : "Rentang Hidup"}
            </dt>
            <dd className="text-[15px] text-font tabular-nums">{lifespanLong}</dd>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <IconPin size={18} className="text-on-surface-subtle mt-0.5 shrink-0" />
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
            <IconPhone size={18} className="text-on-surface-subtle mt-0.5 shrink-0" />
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
                    className="inline-flex items-center px-2.5 py-1 rounded-[4px] border border-font/16 text-[13px] font-medium text-font hover:bg-surface-subtle"
                  >
                    WhatsApp
                  </a>
                )}
              </dd>
            </div>
          </div>
        )}
      </dl>

      {/* Connected Relatives */}
      <div className="flex flex-col gap-2.5 pt-4 border-t border-font/16">
        <h3 className="text-[14px] font-medium text-on-surface-muted">
          Relasi Terhubung
        </h3>
        {relations.length === 0 ? (
          <p className="text-[14px] text-on-surface-subtle">
            Belum terhubung ke orang tua, pasangan, atau anak.
          </p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {relations.map((rel, idx) => (
              <button
                key={`${rel.person.id}-${rel.role}-${idx}`}
                type="button"
                onClick={() => onSelectPerson(rel.person.id)}
                className="min-h-[44px] w-full px-3 py-2 rounded-[8px] border border-font/16 flex items-center justify-between gap-2 hover:bg-surface-subtle transition-colors text-left"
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
        )}

        {/* Quick add relative shortcuts */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <button
            type="button"
            disabled={isOffline}
            onClick={() => onAddRelative("parent")}
            className="min-h-[44px] px-2 rounded-[8px] border border-font/16 text-[13px] font-medium text-font inline-flex items-center justify-center gap-1 hover:bg-surface-subtle disabled:opacity-40"
          >
            <IconPlus size={14} />
            <span>Ortu</span>
          </button>
          <button
            type="button"
            disabled={isOffline}
            onClick={() => onAddRelative("spouse")}
            className="min-h-[44px] px-2 rounded-[8px] border border-font/16 text-[13px] font-medium text-font inline-flex items-center justify-center gap-1 hover:bg-surface-subtle disabled:opacity-40"
          >
            <IconPlus size={14} />
            <span>Pasangan</span>
          </button>
          <button
            type="button"
            disabled={isOffline}
            onClick={() => onAddRelative("child")}
            className="min-h-[44px] px-2 rounded-[8px] border border-font/16 text-[13px] font-medium text-font inline-flex items-center justify-center gap-1 hover:bg-surface-subtle disabled:opacity-40"
          >
            <IconPlus size={14} />
            <span>Anak</span>
          </button>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex items-center gap-2 pt-4 border-t border-font/16">
        <button
          type="button"
          disabled={isOffline}
          onClick={onEdit}
          className="flex-1 min-h-[44px] px-4 py-2.5 rounded-[8px] bg-secondary text-primary text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:opacity-92 disabled:opacity-50"
        >
          <IconEdit size={16} />
          <span>Edit Langsung</span>
        </button>

        <button
          type="button"
          disabled={isOffline}
          onClick={onSoftDelete}
          aria-label={`Hapus ${person.fullName}`}
          title="Hapus anggota (bisa diurungkan)"
          className="min-h-[44px] min-w-[44px] px-3 rounded-[8px] border border-font/16 text-on-surface-muted hover:text-font hover:bg-surface-subtle disabled:opacity-40 inline-flex items-center justify-center"
        >
          <IconTrash size={16} />
        </button>
      </div>
    </div>
  );
}
