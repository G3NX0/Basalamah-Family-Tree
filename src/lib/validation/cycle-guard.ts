import type { FamilyGraph } from "@/types/family";

/**
 * Returns true if linking `childId` under `parentIds` would create a cycle
 * (i.e. childId is equal to or already an ancestor of any parent in parentIds).
 */
export function wouldCreateCycle(
  parentIds: string[],
  childId: string,
  graph: FamilyGraph
): boolean {
  const validParents = parentIds.filter(Boolean);
  if (validParents.includes(childId)) return true;

  const unionById = new Map(graph.unions.map((u) => [u.id, u]));
  const parentUnionsByChild = new Map<string, string[]>();
  for (const pc of graph.parentChild) {
    const list = parentUnionsByChild.get(pc.childId) ?? [];
    list.push(pc.unionId);
    parentUnionsByChild.set(pc.childId, list);
  }

  // BFS upward from every parent in parentIds; if we reach childId, adding childId below creates a cycle.
  const visited = new Set<string>();
  const queue = [...validParents];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === childId) return true;
    if (visited.has(current)) continue;
    visited.add(current);

    const pUnions = parentUnionsByChild.get(current) ?? [];
    for (const uId of pUnions) {
      const union = unionById.get(uId);
      if (!union) continue;
      if (union.partner1Id && !visited.has(union.partner1Id)) {
        queue.push(union.partner1Id);
      }
      if (union.partner2Id && !visited.has(union.partner2Id)) {
        queue.push(union.partner2Id);
      }
    }
  }

  return false;
}
