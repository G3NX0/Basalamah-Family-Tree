import ELK from "elkjs/lib/elk.bundled.js";
import { LAYOUT_CONSTANTS } from "@/lib/constants/design-tokens";
import { computeGenerationRanks } from "@/lib/kinship/generation-rank";
import { findPortalUnionIds } from "@/lib/layout/portal-unions";
import { compareByBirthDate } from "@/lib/utils/date-format";
import type { FamilyGraph, PersonRecord, UnionRecord } from "@/types/family";

export interface PositionedPerson {
  nodeId: string;
  person: PersonRecord;
  x: number;
  y: number;
  width: number;
  height: number;
  generationRank: number;
  isGhost?: boolean;
  mirrorFromUnionId?: string;
}

export interface PositionedUnion {
  union: UnionRecord;
  x: number;
  y: number;
  size: number;
  isPair: boolean;
}

export interface ComputedTreeLayout {
  persons: PositionedPerson[];
  unions: PositionedUnion[];
  portalUnionIds: string[];
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

const { NODE_WIDTH, NODE_HEIGHT, UNION_SIZE, COUPLE_GAP, LAYER_GAP, BRANCH_GAP, COMPONENT_GAP } =
  LAYOUT_CONSTANTS;

const elk = new ELK();

interface UnionCluster {
  id: string;
  members: Array<{ nodeId: string; person: PersonRecord; isGhost?: boolean; unionId?: string }>;
  unions: UnionRecord[];
  rank: number;
  width: number;
  memberOffsets: Map<string, number>;
  unionOffsets: Map<string, number>;
}

/**
 * Computes a deterministic, couple-aware layered layout using ELK.js.
 * Spouses are grouped into horizontal Couple Units so husbands/wives stay side-by-side
 * (including remarriages: central person flanked by partners).
 */
export async function computeTreeLayout(graph: FamilyGraph): Promise<ComputedTreeLayout> {
  if (graph.persons.length === 0) {
    return {
      persons: [],
      unions: [],
      portalUnionIds: [],
      bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
    };
  }

  const personById = new Map(graph.persons.map((p) => [p.id, p]));
  const unionById = new Map(graph.unions.map((u) => [u.id, u]));
  const ranks = computeGenerationRanks(graph);
  const portalUnionSet = findPortalUnionIds(graph);

  // Build pair-union connected components (spouse groups, excluding cross-branch portal unions)
  const spouseAdj = new Map<string, Set<string>>();
  for (const p of graph.persons) spouseAdj.set(p.id, new Set());
  const pairUnionsByPerson = new Map<string, UnionRecord[]>();

  for (const u of graph.unions) {
    if (!u.partner2Id || portalUnionSet.has(u.id)) continue;
    if (!personById.has(u.partner1Id) || !personById.has(u.partner2Id)) continue;
    spouseAdj.get(u.partner1Id)!.add(u.partner2Id);
    spouseAdj.get(u.partner2Id)!.add(u.partner1Id);
    pairUnionsByPerson.set(u.partner1Id, [...(pairUnionsByPerson.get(u.partner1Id) ?? []), u]);
    pairUnionsByPerson.set(u.partner2Id, [...(pairUnionsByPerson.get(u.partner2Id) ?? []), u]);
  }

  const personToCluster = new Map<string, string>();
  const clusters = new Map<string, UnionCluster>();
  const visited = new Set<string>();

  for (const person of [...graph.persons].sort(compareByBirthDate)) {
    if (visited.has(person.id)) continue;

    // BFS across spouse connections
    const groupIds: string[] = [];
    const queue = [person.id];
    visited.add(person.id);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      groupIds.push(curr);
      for (const next of spouseAdj.get(curr) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }

    // Order members in the cluster so remarriage central person sits in the middle,
    // or standard pair puts male / partner1 on the left and partner2 on the right.
    let orderedMembers = groupIds
      .map((id) => personById.get(id)!)
      .sort((a, b) => {
        if (a.gender === "M" && b.gender === "F") return -1;
        if (a.gender === "F" && b.gender === "M") return 1;
        return compareByBirthDate(a, b);
      });

    if (orderedMembers.length >= 3) {
      // Find hub person (highest spouse degree) and place in center
      const hub = [...orderedMembers].sort(
        (a, b) => (spouseAdj.get(b.id)?.size ?? 0) - (spouseAdj.get(a.id)?.size ?? 0)
      )[0];
      const others = orderedMembers.filter((m) => m.id !== hub.id);
      const mid = Math.floor(others.length / 2);
      orderedMembers = [...others.slice(0, mid), hub, ...others.slice(mid)];
    }

    const clusterId = `cluster:${orderedMembers.map((m) => m.id).join("_")}`;
    const memberSet = new Set(orderedMembers.map((m) => m.id));
    const memberEntries: Array<{ nodeId: string; person: PersonRecord; isGhost?: boolean; unionId?: string }> =
      orderedMembers.map((m) => ({ nodeId: m.id, person: m }));

    // Attach ghost/mirror spouse cards for cross-branch portal unions where this member is partner1,
    // so husband & wife always appear clearly side-by-side with interlocking wedding rings.
    const portalUnionsHere = graph.unions.filter(
      (u) =>
        u.partner2Id &&
        portalUnionSet.has(u.id) &&
        memberSet.has(u.partner1Id) &&
        personById.has(u.partner2Id)
    );
    for (const pu of portalUnionsHere) {
      const spouse = personById.get(pu.partner2Id!)!;
      const ghostNodeId = `ghost:${pu.id}:${spouse.id}`;
      // Place ghost spouse immediately to the right of partner1
      const p1Idx = memberEntries.findIndex((e) => e.nodeId === pu.partner1Id);
      const insertAt = p1Idx !== -1 ? p1Idx + 1 : memberEntries.length;
      memberEntries.splice(insertAt, 0, {
        nodeId: ghostNodeId,
        person: spouse,
        isGhost: true,
        unionId: pu.id,
      });
    }

    const memberOffsets = new Map<string, number>();

    memberEntries.forEach((m, index) => {
      memberOffsets.set(m.nodeId, index * (NODE_WIDTH + COUPLE_GAP));
      if (!m.isGhost) {
        personToCluster.set(m.nodeId, clusterId);
      }
    });

    const clusterUnions = graph.unions.filter((u) => {
      if (u.partner2Id && !portalUnionSet.has(u.id)) {
        return memberSet.has(u.partner1Id) && memberSet.has(u.partner2Id);
      }
      return memberSet.has(u.partner1Id);
    });

    const unionOffsets = new Map<string, number>();
    for (const u of clusterUnions) {
      const partner2NodeKey =
        u.partner2Id && portalUnionSet.has(u.id)
          ? `ghost:${u.id}:${u.partner2Id}`
          : u.partner2Id;
      if (
        partner2NodeKey &&
        memberOffsets.has(u.partner1Id) &&
        memberOffsets.has(partner2NodeKey)
      ) {
        const x1 = memberOffsets.get(u.partner1Id)!;
        const x2 = memberOffsets.get(partner2NodeKey)!;
        const left = Math.min(x1, x2);
        const right = Math.max(x1, x2);
        const midpoint = (left + NODE_WIDTH + right) / 2;
        unionOffsets.set(u.id, midpoint - UNION_SIZE / 2);
      } else if (memberOffsets.has(u.partner1Id)) {
        const x1 = memberOffsets.get(u.partner1Id)!;
        unionOffsets.set(u.id, x1 + NODE_WIDTH / 2 - UNION_SIZE / 2);
      }
    }

    const width =
      memberEntries.length * NODE_WIDTH +
      Math.max(0, memberEntries.length - 1) * COUPLE_GAP;

    const clusterRank = Math.max(...orderedMembers.map((m) => ranks.get(m.id) ?? 0));

    clusters.set(clusterId, {
      id: clusterId,
      members: memberEntries,
      unions: clusterUnions,
      rank: clusterRank,
      width,
      memberOffsets,
      unionOffsets,
    });
  }

  // Sort parent-child edges: oldest first by birth date when known, else birthOrder
  const sortedPc = [...graph.parentChild].sort((a, b) => {
    const pa = personById.get(a.childId);
    const pb = personById.get(b.childId);
    if (pa && pb && pa.birthYear !== null && pb.birthYear !== null) {
      const byDate = compareByBirthDate(pa, pb);
      if (byDate !== 0) return byDate;
    }
    const oa = a.birthOrder ?? Number.MAX_SAFE_INTEGER;
    const ob = b.birthOrder ?? Number.MAX_SAFE_INTEGER;
    if (oa !== ob) return oa - ob;
    if (pa && pb) return compareByBirthDate(pa, pb);
    return a.id.localeCompare(b.id);
  });

  // Build ELK graph over Couple Clusters
  const clusterEdges: Array<{ id: string; sources: string[]; targets: string[] }> = [];
  const seenEdgePairs = new Set<string>();
  const connectedClusterIds = new Set<string>();

  for (const pc of sortedPc) {
    const union = unionById.get(pc.unionId);
    if (!union) continue;
    const srcCluster = personToCluster.get(union.partner1Id);
    const tgtCluster = personToCluster.get(pc.childId);
    if (!srcCluster || !tgtCluster || srcCluster === tgtCluster) continue;
    const key = `${srcCluster}->${tgtCluster}`;
    if (seenEdgePairs.has(key)) continue;
    seenEdgePairs.add(key);
    connectedClusterIds.add(srcCluster);
    connectedClusterIds.add(tgtCluster);
    clusterEdges.push({
      id: `edge:${key}`,
      sources: [srcCluster],
      targets: [tgtCluster],
    });
  }

  const mainClusters = [...clusters.values()].filter(
    (c) => connectedClusterIds.has(c.id) || c.members.length > 1
  );
  const orphanClusters = [...clusters.values()].filter(
    (c) => !connectedClusterIds.has(c.id) && c.members.length === 1
  );

  const clusterPositions = new Map<string, { x: number; y: number }>();

  if (mainClusters.length > 0) {
    const elkGraph = {
      id: "root",
      layoutOptions: {
        "elk.algorithm": "layered",
        "elk.direction": "DOWN",
        "elk.layered.spacing.nodeNodeBetweenLayers": String(LAYER_GAP),
        "elk.spacing.nodeNode": String(BRANCH_GAP),
        "elk.spacing.componentComponent": String(COMPONENT_GAP),
        "elk.layered.crossingMinimization.strategy": "LAYER_SWEEP",
        "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
        "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
      },
      children: mainClusters.map((c) => ({
        id: c.id,
        width: c.width,
        height: NODE_HEIGHT,
      })),
      edges: clusterEdges.filter(
        (e) =>
          mainClusters.some((c) => c.id === e.sources[0]) &&
          mainClusters.some((c) => c.id === e.targets[0])
      ),
    };

    const laidOut = await elk.layout(elkGraph);
    for (const child of laidOut.children ?? []) {
      clusterPositions.set(child.id, {
        x: Math.round(child.x ?? 0),
        y: Math.round(child.y ?? 0),
      });
    }
  }

  // Place disconnected orphan nodes cleanly to the right of the main tree
  let maxMainX = 0;
  for (const c of mainClusters) {
    const pos = clusterPositions.get(c.id);
    if (pos) maxMainX = Math.max(maxMainX, pos.x + c.width);
  }
  const orphanStartX = mainClusters.length > 0 ? maxMainX + COMPONENT_GAP : 0;
  orphanClusters.forEach((c, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    clusterPositions.set(c.id, {
      x: orphanStartX + col * (NODE_WIDTH + BRANCH_GAP),
      y: row * (NODE_HEIGHT + 40),
    });
  });

  // Expand cluster positions into individual person and union node coordinates
  const positionedPersons: PositionedPerson[] = [];
  const positionedUnions: PositionedUnion[] = [];

  let minX = Number.MAX_SAFE_INTEGER;
  let minY = Number.MAX_SAFE_INTEGER;
  let maxX = Number.MIN_SAFE_INTEGER;
  let maxY = Number.MIN_SAFE_INTEGER;

  for (const cluster of clusters.values()) {
    const base = clusterPositions.get(cluster.id) ?? { x: 0, y: 0 };

    for (const member of cluster.members) {
      const x = base.x + (cluster.memberOffsets.get(member.nodeId) ?? 0);
      const y = base.y;
      positionedPersons.push({
        nodeId: member.nodeId,
        person: member.person,
        x,
        y,
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
        generationRank: ranks.get(member.person.id) ?? 0,
        isGhost: member.isGhost,
        mirrorFromUnionId: member.unionId,
      });
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x + NODE_WIDTH);
      maxY = Math.max(maxY, y + NODE_HEIGHT);
    }

    for (const union of cluster.unions) {
      const isPair = Boolean(union.partner2Id && personById.has(union.partner2Id));
      const ux = base.x + (cluster.unionOffsets.get(union.id) ?? NODE_WIDTH / 2 - UNION_SIZE / 2);
      const uy = isPair ? base.y + NODE_HEIGHT / 2 - UNION_SIZE / 2 : base.y + NODE_HEIGHT - UNION_SIZE / 2;
      positionedUnions.push({
        union,
        x: ux,
        y: uy,
        size: UNION_SIZE,
        isPair,
      });
    }
  }

  return {
    persons: positionedPersons,
    unions: positionedUnions,
    portalUnionIds: [...portalUnionSet],
    bounds: {
      minX: Number.isFinite(minX) ? minX : 0,
      minY: Number.isFinite(minY) ? minY : 0,
      maxX: Number.isFinite(maxX) ? maxX : 0,
      maxY: Number.isFinite(maxY) ? maxY : 0,
    },
  };
}
