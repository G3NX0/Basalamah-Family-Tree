import type { FamilyGraph } from "@/types/family";

/**
 * Identifies unions where both spouses share a common ancestor in the graph
 * (cross-branch or cross-generation cousin marriages).
 * Treating these as "portal unions" keeps sibling birth order clean and avoids
 * long horizontal marriage lines crossing dozens of cards.
 */
export function findPortalUnionIds(graph: FamilyGraph): Set<string> {
  const unionById = new Map(graph.unions.map((u) => [u.id, u]));
  const parentsByChild = new Map<string, string[]>();

  for (const pc of graph.parentChild) {
    const u = unionById.get(pc.unionId);
    if (!u) continue;
    const list = parentsByChild.get(pc.childId) ?? [];
    list.push(u.partner1Id);
    if (u.partner2Id) list.push(u.partner2Id);
    parentsByChild.set(pc.childId, list);
  }

  const getAncestors = (personId: string): Set<string> => {
    const visited = new Set<string>();
    const queue: string[] = [...(parentsByChild.get(personId) ?? [])];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (visited.has(curr)) continue;
      visited.add(curr);
      for (const p of parentsByChild.get(curr) ?? []) {
        if (!visited.has(p)) queue.push(p);
      }
    }
    return visited;
  };

  const portalIds = new Set<string>();
  for (const u of graph.unions) {
    if (!u.partner2Id) continue;
    const a1 = getAncestors(u.partner1Id);
    if (a1.size === 0) continue;
    const a2 = getAncestors(u.partner2Id);
    if (a2.size === 0) continue;

    let shares = false;
    for (const anc of a1) {
      if (a2.has(anc)) {
        shares = true;
        break;
      }
    }
    if (shares || a1.has(u.partner2Id) || a2.has(u.partner1Id)) {
      portalIds.add(u.id);
    }
  }

  return portalIds;
}
