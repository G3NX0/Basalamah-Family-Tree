import { findPortalUnionIds } from "@/lib/layout/portal-unions";
import type { FamilyGraph } from "@/types/family";

export interface HubBranchInfo {
  hubId: string;
  unionId: string;
  spouseId: string;
  spouseName: string;
  shortSpouseName: string;
  orderIndex: number; // 1-based
  orderLabel: string; // e.g. "Istri 1"
  directChildCount: number;
  descendantCount: number;
}

/**
 * Finds the primary multi-spouse hub (>= 3 non-portal pair unions) and returns
 * its ordered branches so the UI can show clean branch tabs and smart-collapse
 * secondary branches by default on wide trees.
 */
export function findPrimaryHubBranches(graph: FamilyGraph): HubBranchInfo[] {
  const personById = new Map(graph.persons.map((p) => [p.id, p]));
  const portalUnionSet = findPortalUnionIds(graph);

  const pairUnionsByPerson = new Map<string, string[]>();
  const unionById = new Map(graph.unions.map((u) => [u.id, u]));

  for (const u of graph.unions) {
    if (!u.partner2Id || portalUnionSet.has(u.id)) continue;
    if (!personById.has(u.partner1Id) || !personById.has(u.partner2Id)) continue;
    const l1 = pairUnionsByPerson.get(u.partner1Id) ?? [];
    l1.push(u.id);
    pairUnionsByPerson.set(u.partner1Id, l1);
    const l2 = pairUnionsByPerson.get(u.partner2Id) ?? [];
    l2.push(u.id);
    pairUnionsByPerson.set(u.partner2Id, l2);
  }

  let bestHubId: string | null = null;
  let bestCount = 0;
  for (const [pid, uids] of pairUnionsByPerson.entries()) {
    if (uids.length >= 3 && uids.length > bestCount) {
      bestHubId = pid;
      bestCount = uids.length;
    }
  }
  if (!bestHubId) return [];

  const childrenByUnionId = new Map<string, string[]>();
  for (const pc of graph.parentChild) {
    const list = childrenByUnionId.get(pc.unionId) ?? [];
    list.push(pc.childId);
    childrenByUnionId.set(pc.unionId, list);
  }

  const unionsByPartnerId = new Map<string, string[]>();
  for (const u of graph.unions) {
    const l1 = unionsByPartnerId.get(u.partner1Id) ?? [];
    l1.push(u.id);
    unionsByPartnerId.set(u.partner1Id, l1);
    if (u.partner2Id) {
      const l2 = unionsByPartnerId.get(u.partner2Id) ?? [];
      l2.push(u.id);
      unionsByPartnerId.set(u.partner2Id, l2);
    }
  }

  const countDescendants = (startUnionId: string): number => {
    const seen = new Set<string>();
    const queue = [...(childrenByUnionId.get(startUnionId) ?? [])];
    while (queue.length > 0) {
      const pid = queue.shift()!;
      if (seen.has(pid)) continue;
      seen.add(pid);
      for (const uid of unionsByPartnerId.get(pid) ?? []) {
        for (const cid of childrenByUnionId.get(uid) ?? []) {
          if (!seen.has(cid)) queue.push(cid);
        }
      }
    }
    return seen.size;
  };

  const hubUnions = (pairUnionsByPerson.get(bestHubId) ?? [])
    .map((uid) => unionById.get(uid)!)
    .filter(Boolean);

  return hubUnions.map((u, idx) => {
    const spouseId = u.partner1Id === bestHubId ? u.partner2Id! : u.partner1Id;
    const spouse = personById.get(spouseId)!;
    const role =
      spouse.gender === "F"
        ? "Istri"
        : spouse.gender === "M"
        ? "Suami"
        : "Pasangan";
    const shortSpouseName =
      spouse.nickname?.trim() ||
      spouse.fullName.split(" ").slice(0, 2).join(" ");

    return {
      hubId: bestHubId!,
      unionId: u.id,
      spouseId,
      spouseName: spouse.fullName,
      shortSpouseName,
      orderIndex: idx + 1,
      orderLabel: `${role} ${idx + 1}`,
      directChildCount: (childrenByUnionId.get(u.id) ?? []).length,
      descendantCount: countDescendants(u.id),
    };
  });
}

/**
 * Checks whether a target person lies inside the descendant subtree of `unionId`.
 */
export function isDescendantOfUnion(
  graph: FamilyGraph,
  unionId: string,
  targetPersonId: string
): boolean {
  const childrenByUnionId = new Map<string, string[]>();
  for (const pc of graph.parentChild) {
    const list = childrenByUnionId.get(pc.unionId) ?? [];
    list.push(pc.childId);
    childrenByUnionId.set(pc.unionId, list);
  }
  const unionsByPartnerId = new Map<string, string[]>();
  for (const u of graph.unions) {
    const l1 = unionsByPartnerId.get(u.partner1Id) ?? [];
    l1.push(u.id);
    unionsByPartnerId.set(u.partner1Id, l1);
    if (u.partner2Id) {
      const l2 = unionsByPartnerId.get(u.partner2Id) ?? [];
      l2.push(u.id);
      unionsByPartnerId.set(u.partner2Id, l2);
    }
  }
  const seen = new Set<string>();
  const queue = [...(childrenByUnionId.get(unionId) ?? [])];
  while (queue.length > 0) {
    const pid = queue.shift()!;
    if (pid === targetPersonId) return true;
    if (seen.has(pid)) continue;
    seen.add(pid);
    for (const uid of unionsByPartnerId.get(pid) ?? []) {
      for (const cid of childrenByUnionId.get(uid) ?? []) {
        if (!seen.has(cid)) queue.push(cid);
      }
    }
  }
  return false;
}
