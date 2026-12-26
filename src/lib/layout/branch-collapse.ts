import type { FamilyGraph } from "@/types/family";

export interface CollapsedGraphResult {
  visibleGraph: FamilyGraph;
  hiddenCountByUnionId: Map<string, number>;
  childCountByUnionId: Map<string, number>;
}

/**
 * Hides descendant subtrees for any union IDs inside `collapsedUnionIds`.
 * Pure client-side projection: never mutates server data.
 */
export function computeCollapsedGraph(
  graph: FamilyGraph,
  collapsedUnionIds: Set<string>
): CollapsedGraphResult {
  const childCountByUnionId = new Map<string, number>();
  const childrenByUnionId = new Map<string, string[]>();
  const unionsByPartnerId = new Map<string, string[]>();
  const parentUnionsByChildId = new Map<string, string[]>();

  for (const pc of graph.parentChild) {
    childCountByUnionId.set(
      pc.unionId,
      (childCountByUnionId.get(pc.unionId) ?? 0) + 1
    );
    const list = childrenByUnionId.get(pc.unionId);
    if (list) list.push(pc.childId);
    else childrenByUnionId.set(pc.unionId, [pc.childId]);

    const pList = parentUnionsByChildId.get(pc.childId);
    if (pList) pList.push(pc.unionId);
    else parentUnionsByChildId.set(pc.childId, [pc.unionId]);
  }

  const unionById = new Map(graph.unions.map((u) => [u.id, u]));
  for (const u of graph.unions) {
    const p1 = unionsByPartnerId.get(u.partner1Id);
    if (p1) p1.push(u.id);
    else unionsByPartnerId.set(u.partner1Id, [u.id]);
    if (u.partner2Id) {
      const p2 = unionsByPartnerId.get(u.partner2Id);
      if (p2) p2.push(u.id);
      else unionsByPartnerId.set(u.partner2Id, [u.id]);
    }
  }

  const hiddenCountByUnionId = new Map<string, number>();
  if (collapsedUnionIds.size === 0) {
    return {
      visibleGraph: graph,
      hiddenCountByUnionId,
      childCountByUnionId,
    };
  }

  const activePersonIds = new Set(graph.persons.map((p) => p.id));

  const collectHiddenFromUnion = (startUnionId: string): Set<string> => {
    const hidden = new Set<string>();
    const startUnion = unionById.get(startUnionId);
    if (!startUnion) return hidden;

    const protectedIds = new Set<string>([startUnion.partner1Id]);
    if (startUnion.partner2Id) protectedIds.add(startUnion.partner2Id);

    // BFS strictly downward through children and their own unions
    const queue: string[] = [...(childrenByUnionId.get(startUnionId) ?? [])];
    while (queue.length > 0) {
      const personId = queue.shift()!;
      if (!activePersonIds.has(personId) || hidden.has(personId) || protectedIds.has(personId)) {
        continue;
      }
      hidden.add(personId);

      const ownUnions = unionsByPartnerId.get(personId) ?? [];
      for (const uid of ownUnions) {
        const nextChildren = childrenByUnionId.get(uid) ?? [];
        for (const cid of nextChildren) {
          if (!hidden.has(cid) && !protectedIds.has(cid)) {
            queue.push(cid);
          }
        }
      }
    }

    // Also hide spouses of hidden descendants if those spouses have no parent/union link outside the hidden set
    let addedSpouse = true;
    while (addedSpouse) {
      addedSpouse = false;
      for (const pid of [...hidden]) {
        const ownUnions = unionsByPartnerId.get(pid) ?? [];
        for (const uid of ownUnions) {
          const u = unionById.get(uid);
          if (!u) continue;
          const spouseId = u.partner1Id === pid ? u.partner2Id : u.partner1Id;
          if (!spouseId || hidden.has(spouseId) || protectedIds.has(spouseId)) continue;

          // Keep spouse visible if they have parents outside hidden or another union with someone outside hidden
          const spouseParentUnions = parentUnionsByChildId.get(spouseId) ?? [];
          const hasVisibleParent = spouseParentUnions.some((puId) => {
            const pu = unionById.get(puId);
            if (!pu) return false;
            const p1Visible = !hidden.has(pu.partner1Id);
            const p2Visible = pu.partner2Id ? !hidden.has(pu.partner2Id) : false;
            return p1Visible || p2Visible;
          });
          if (hasVisibleParent) continue;

          const spouseUnions = unionsByPartnerId.get(spouseId) ?? [];
          const hasOtherVisibleUnion = spouseUnions.some((suId) => {
            const su = unionById.get(suId);
            if (!su) return false;
            const other = su.partner1Id === spouseId ? su.partner2Id : su.partner1Id;
            return Boolean(other && !hidden.has(other));
          });
          if (hasOtherVisibleUnion) continue;

          hidden.add(spouseId);
          addedSpouse = true;
        }
      }
    }

    return hidden;
  };

  const globalHiddenPersons = new Set<string>();
  for (const unionId of collapsedUnionIds) {
    if (!unionById.has(unionId)) continue;
    const subHidden = collectHiddenFromUnion(unionId);
    hiddenCountByUnionId.set(unionId, subHidden.size);
    for (const id of subHidden) {
      globalHiddenPersons.add(id);
    }
  }

  const visiblePersons = graph.persons.filter((p) => !globalHiddenPersons.has(p.id));
  const visiblePersonSet = new Set(visiblePersons.map((p) => p.id));

  const visibleUnions = graph.unions.filter((u) => {
    const p1Ok = visiblePersonSet.has(u.partner1Id);
    const p2Ok = u.partner2Id ? visiblePersonSet.has(u.partner2Id) : true;
    return p1Ok && p2Ok;
  });
  const visibleUnionSet = new Set(visibleUnions.map((u) => u.id));

  const visibleParentChild = graph.parentChild.filter(
    (pc) =>
      !collapsedUnionIds.has(pc.unionId) &&
      visibleUnionSet.has(pc.unionId) &&
      visiblePersonSet.has(pc.childId)
  );

  return {
    visibleGraph: {
      persons: visiblePersons,
      unions: visibleUnions,
      parentChild: visibleParentChild,
    },
    hiddenCountByUnionId,
    childCountByUnionId,
  };
}
