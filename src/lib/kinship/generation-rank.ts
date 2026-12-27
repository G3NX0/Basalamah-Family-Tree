import { findPortalUnionIds } from "@/lib/layout/portal-unions";
import type { FamilyGraph, KinshipLocale } from "@/types/family";

export type GenerationBucket =
  | "buyut"
  | "kakek"
  | "orang_tua"
  | "anak"
  | "cucu"
  | "cicit";

export const GENERATION_ORDER: GenerationBucket[] = [
  "buyut",
  "kakek",
  "orang_tua",
  "anak",
  "cucu",
  "cicit",
];

export function getGenerationBucketLabel(
  bucket: GenerationBucket,
  locale: KinshipLocale
): string {
  switch (bucket) {
    case "buyut":
      return "Buyut";
    case "kakek":
      return locale === "ar-id" ? "Jidi / Jida" : "Kakek / Nenek";
    case "orang_tua":
      return locale === "ar-id" ? "Abi / Umi & Ami / Hal" : "Orang Tua";
    case "anak":
      return "Anak";
    case "cucu":
      return "Cucu";
    case "cicit":
      return "Cicit";
  }
}

/**
 * Returns a clean POV-relative generation group label for the Directory.
 * When `povPersonId` is null (default, no POV), labels stay strictly objective ("Generasi 1", "Generasi 2", ...).
 * When `povPersonId` is active, delta = rank(pov) - rank(person) maps to relative kinship labels.
 */
export function getRelativeGenerationLabel(
  delta: number | null,
  absoluteRank: number,
  locale: KinshipLocale
): string {
  if (delta === null) {
    return `Generasi ${absoluteRank + 1}`;
  }
  const isAr = locale === "ar-id";
  if (delta >= 3) return "Buyut";
  if (delta === 2) return isAr ? "Jidi / Jida" : "Kakek / Nenek";
  if (delta === 1) return isAr ? "Abi / Umi & Ami / Hal" : "Orang Tua & Paman";
  if (delta === 0) return "Sebaya";
  if (delta === -1) return "Anak & Keponakan";
  if (delta === -2) return "Cucu";
  return "Cicit";
}

/**
 * Assigns each person a normalized generation rank (0 = oldest root ancestor in graph)
 * using parent->child BFS/longest-path relaxation and spouse alignment.
 */
export function computeGenerationRanks(graph: FamilyGraph): Map<string, number> {
  const rank = new Map<string, number>();
  const unionById = new Map(graph.unions.map((u) => [u.id, u]));
  const portalUnionIds = findPortalUnionIds(graph);

  for (const p of graph.persons) {
    rank.set(p.id, 0);
  }

  const maxIter = Math.max(4, Math.min(20, graph.persons.length + 2));
  for (let i = 0; i < maxIter; i++) {
    let changed = false;

    for (const pc of graph.parentChild) {
      const union = unionById.get(pc.unionId);
      if (!union) continue;
      const r1 = rank.get(union.partner1Id) ?? 0;
      const r2 = union.partner2Id ? (rank.get(union.partner2Id) ?? 0) : r1;
      const targetChildRank = Math.max(r1, r2) + 1;
      const current = rank.get(pc.childId) ?? 0;
      if (targetChildRank > current) {
        rank.set(pc.childId, targetChildRank);
        changed = true;
      }
    }

    // Align spouses on the same generation level (skip cross-branch portal unions
    // so cousin marriages across generations stay on their true biological row)
    for (const u of graph.unions) {
      if (!u.partner2Id || portalUnionIds.has(u.id)) continue;
      if (!rank.has(u.partner1Id) || !rank.has(u.partner2Id)) continue;
      const r1 = rank.get(u.partner1Id)!;
      const r2 = rank.get(u.partner2Id)!;
      const m = Math.max(r1, r2);
      if (r1 !== m) {
        rank.set(u.partner1Id, m);
        changed = true;
      }
      if (r2 !== m) {
        rank.set(u.partner2Id, m);
        changed = true;
      }
    }

    if (!changed) break;
  }

  // Normalize so minimum rank is 0
  let minRank = Number.MAX_SAFE_INTEGER;
  for (const v of rank.values()) {
    if (v < minRank) minRank = v;
  }
  if (minRank > 0 && Number.isFinite(minRank)) {
    for (const [k, v] of rank.entries()) {
      rank.set(k, v - minRank);
    }
  }

  return rank;
}

export function rankToBucket(rank: number): GenerationBucket {
  if (rank <= 0) return "buyut";
  if (rank === 1) return "kakek";
  if (rank === 2) return "orang_tua";
  if (rank === 3) return "anak";
  if (rank === 4) return "cucu";
  return "cicit";
}
