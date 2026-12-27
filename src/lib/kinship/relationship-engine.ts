import type { FamilyGraph, Gender, KinshipLocale, PersonRecord, UnionRecord } from "@/types/family";

export type LineageSide = "PATERNAL" | "MATERNAL" | "UNKNOWN";

export interface KinshipResult {
  label: string;
  generationDelta: number; // +2 = Jidi/Kakek, +1 = Abi/Ayah, 0 = Sebaya, -1 = Anak, -2 = Cucu
  lineageSide: LineageSide;
  pathPersonIds: string[];
  pathUnionIds: string[];
}

interface AncestorVisit {
  personId: string;
  depth: number;
  side: LineageSide;
  pathPersonIds: string[];
  pathUnionIds: string[];
}

function buildAdjacency(graph: FamilyGraph) {
  const personById = new Map<string, PersonRecord>();
  for (const p of graph.persons) {
    personById.set(p.id, p);
  }

  const unionById = new Map<string, UnionRecord>();
  const unionsByPartner = new Map<string, UnionRecord[]>();
  for (const u of graph.unions) {
    unionById.set(u.id, u);
    const l1 = unionsByPartner.get(u.partner1Id) ?? [];
    l1.push(u);
    unionsByPartner.set(u.partner1Id, l1);
    if (u.partner2Id) {
      const l2 = unionsByPartner.get(u.partner2Id) ?? [];
      l2.push(u);
      unionsByPartner.set(u.partner2Id, l2);
    }
  }

  const parentUnionsByChild = new Map<string, UnionRecord[]>();
  for (const pc of graph.parentChild) {
    const union = unionById.get(pc.unionId);
    if (!union) continue;
    const list = parentUnionsByChild.get(pc.childId) ?? [];
    list.push(union);
    parentUnionsByChild.set(pc.childId, list);
  }

  const getSpouseEntries = (personId: string): Array<{ spouseId: string; unionId: string }> => {
    const list = unionsByPartner.get(personId) ?? [];
    const out: Array<{ spouseId: string; unionId: string }> = [];
    for (const u of list) {
      if (u.partner1Id === personId && u.partner2Id && personById.has(u.partner2Id)) {
        out.push({ spouseId: u.partner2Id, unionId: u.id });
      } else if (u.partner2Id === personId && personById.has(u.partner1Id)) {
        out.push({ spouseId: u.partner1Id, unionId: u.id });
      }
    }
    return out;
  };

  return { personById, unionById, parentUnionsByChild, getSpouseEntries };
}

function genderToSide(gender: Gender | undefined): LineageSide {
  if (gender === "M") return "PATERNAL";
  if (gender === "F") return "MATERNAL";
  return "UNKNOWN";
}

function bfsAncestors(
  startId: string,
  personById: Map<string, PersonRecord>,
  parentUnionsByChild: Map<string, UnionRecord[]>
): Map<string, AncestorVisit[]> {
  const visits = new Map<string, AncestorVisit[]>();
  const queue: AncestorVisit[] = [
    {
      personId: startId,
      depth: 0,
      side: "UNKNOWN",
      pathPersonIds: [startId],
      pathUnionIds: [],
    },
  ];
  const seenKey = new Set<string>();

  while (queue.length > 0) {
    const current = queue.shift()!;
    const dedupe = `${current.personId}:${current.depth}:${current.side}`;
    if (seenKey.has(dedupe)) continue;
    seenKey.add(dedupe);

    const existing = visits.get(current.personId) ?? [];
    existing.push(current);
    visits.set(current.personId, existing);

    const pUnions = parentUnionsByChild.get(current.personId) ?? [];
    for (const union of pUnions) {
      const parentIds = [union.partner1Id, union.partner2Id].filter(
        (id): id is string => Boolean(id && personById.has(id))
      );
      for (const pid of parentIds) {
        if (current.pathPersonIds.includes(pid)) continue;
        const parentPerson = personById.get(pid);
        const nextSide =
          current.depth === 0 ? genderToSide(parentPerson?.gender) : current.side;
        queue.push({
          personId: pid,
          depth: current.depth + 1,
          side: nextSide,
          pathPersonIds: [...current.pathPersonIds, pid],
          pathUnionIds: [...current.pathUnionIds, union.id],
        });
      }
    }
  }

  return visits;
}

function compareAgeOlder(target: PersonRecord, reference: PersonRecord | undefined): boolean | null {
  if (!reference) return null;
  if (target.birthYear && reference.birthYear && target.birthYear !== reference.birthYear) {
    return target.birthYear < reference.birthYear;
  }
  if (
    target.birthYear === reference.birthYear &&
    target.birthMonth &&
    reference.birthMonth &&
    target.birthMonth !== reference.birthMonth
  ) {
    return target.birthMonth < reference.birthMonth;
  }
  return null;
}

function resolveBloodLabel(
  up: number,
  down: number,
  side: LineageSide,
  viewer: PersonRecord,
  target: PersonRecord,
  locale: KinshipLocale
): string {
  const g = target.gender;
  const isAr = locale === "ar-id";

  // Direct ancestors (down === 0)
  if (down === 0) {
    if (up === 1) {
      if (isAr) return g === "M" ? "Abi" : g === "F" ? "Umi" : "Orang Tua";
      return g === "M" ? "Ayah" : g === "F" ? "Ibu" : "Orang Tua";
    }
    if (up === 2) {
      if (isAr) return g === "M" ? "Jidi" : g === "F" ? "Jida" : "Jidi / Jida";
      return g === "M" ? "Kakek" : g === "F" ? "Nenek" : "Kakek / Nenek";
    }
    if (up === 3) {
      if (isAr) {
        return g === "M"
          ? "Buyut (Jidi Besar)"
          : g === "F"
          ? "Buyut (Jida Besar)"
          : "Buyut";
      }
      return "Buyut";
    }
    if (up === 4) return "Canggah";
    return `Leluhur (Gen +${up})`;
  }

  // Direct descendants (up === 0)
  if (up === 0) {
    if (down === 1) return "Anak";
    if (down === 2) return "Cucu";
    if (down === 3) return "Cicit";
    return `Keturunan (Gen -${down})`;
  }

  // Siblings (1, 1)
  if (up === 1 && down === 1) {
    const older = compareAgeOlder(target, viewer);
    if (older === true) return "Kakak";
    if (older === false) return "Adik";
    return "Saudara Kandung";
  }

  // Uncles / Aunts (2, 1)
  if (up === 2 && down === 1) {
    if (isAr) {
      if (side === "PATERNAL") {
        return g === "M" ? "Ami" : g === "F" ? "Ame" : "Ami / Ame";
      }
      if (side === "MATERNAL") {
        return g === "M" ? "Hal" : g === "F" ? "Haleh" : "Hal / Haleh";
      }
      return g === "M" ? "Ami / Hal" : g === "F" ? "Ame / Haleh" : "Paman / Bibi";
    }
    return g === "M" ? "Paman" : g === "F" ? "Bibi" : "Paman / Bibi";
  }

  // Nephew / Niece (1, 2)
  if (up === 1 && down === 2) {
    return "Keponakan";
  }

  // Cousins (2, 2)
  if (up === 2 && down === 2) {
    if (isAr) {
      if (side === "PATERNAL") return "Sepupu (Jalur Abi)";
      if (side === "MATERNAL") return "Sepupu (Jalur Umi)";
    }
    return "Sepupu";
  }

  // Great-uncle / great-aunt / grandparent-generation collateral (generationDelta === 2)
  if (up - down === 2 && down >= 1) {
    if (isAr) return g === "M" ? "Jidi" : g === "F" ? "Jida" : "Jidi / Jida";
    return g === "M" ? "Kakek" : g === "F" ? "Nenek" : "Kakek / Nenek";
  }

  // Buyut-generation collateral (generationDelta >= 3)
  if (up - down >= 3 && down >= 1) {
    if (isAr) {
      if (up - down === 3) {
        return g === "M" ? "Buyut (Jidi)" : g === "F" ? "Buyut (Jida)" : "Buyut";
      }
      return `Leluhur (Gen +${up - down})`;
    }
    return up - down === 3 ? "Buyut" : `Leluhur (Gen +${up - down})`;
  }

  // Cousin once removed etc. (generationDelta === 1, i.e., parent's cousin)
  if (up - down === 1 && down >= 2) {
    if (isAr) {
      if (side === "PATERNAL") return g === "M" ? "Ami" : g === "F" ? "Ame" : "Ami / Ame";
      if (side === "MATERNAL") return g === "M" ? "Hal" : g === "F" ? "Haleh" : "Hal / Haleh";
      return g === "M" ? "Ami / Hal" : g === "F" ? "Ame / Haleh" : "Paman / Bibi";
    }
    return g === "M" ? "Paman" : g === "F" ? "Bibi" : "Paman / Bibi";
  }

  if (up === 2 && down === 3) {
    return "Keponakan (Anak Sepupu)";
  }

  if (up === down) {
    return `Sepupu (Derajat ${up - 1})`;
  }

  return "Kerabat Sedarah";
}

function findBestLca(
  viewerAncestors: Map<string, AncestorVisit[]>,
  targetAncestors: Map<string, AncestorVisit[]>
): { a: AncestorVisit; b: AncestorVisit } | null {
  let best: { a: AncestorVisit; b: AncestorVisit; score: number } | null = null;

  for (const [ancestorId, visitsA] of viewerAncestors.entries()) {
    const visitsB = targetAncestors.get(ancestorId);
    if (!visitsB) continue;

    for (const a of visitsA) {
      for (const b of visitsB) {
        const delta = a.depth - b.depth;
        const total = a.depth + b.depth;
        // For elders in cross-generation cousin marriages (e.g. Hamzah -> Zakiyah),
        // prefer the more senior/respectful generation call (Jidi/Jida over Hal/Haleh),
        // then shortest path, then known paternal/maternal side.
        const elderBonus = delta > 0 ? -delta * 2 : 0;
        const sideBonus = a.side !== "UNKNOWN" ? -0.1 : 0;
        const score = total + elderBonus + sideBonus;
        if (!best || score < best.score) {
          best = { a, b, score };
        }
      }
    }
  }

  return best ? { a: best.a, b: best.b } : null;
}

function mergePaths(a: AncestorVisit, b: AncestorVisit): { personIds: string[]; unionIds: string[] } {
  const downPeople = [...b.pathPersonIds].reverse().slice(1);
  const downUnions = [...b.pathUnionIds].reverse();
  return {
    personIds: [...a.pathPersonIds, ...downPeople],
    unionIds: Array.from(new Set([...a.pathUnionIds, ...downUnions])),
  };
}

function resolveBloodOnly(
  viewerId: string,
  targetId: string,
  graph: FamilyGraph,
  locale: KinshipLocale,
  ctx: ReturnType<typeof buildAdjacency>
): KinshipResult | null {
  const viewer = ctx.personById.get(viewerId);
  const target = ctx.personById.get(targetId);
  if (!viewer || !target) return null;

  const ancA = bfsAncestors(viewerId, ctx.personById, ctx.parentUnionsByChild);
  const ancB = bfsAncestors(targetId, ctx.personById, ctx.parentUnionsByChild);
  const lca = findBestLca(ancA, ancB);
  if (!lca) return null;

  const up = lca.a.depth;
  const down = lca.b.depth;
  const merged = mergePaths(lca.a, lca.b);

  return {
    label: resolveBloodLabel(up, down, lca.a.side, viewer, target, locale),
    generationDelta: up - down,
    lineageSide: lca.a.side,
    pathPersonIds: merged.personIds,
    pathUnionIds: merged.unionIds,
  };
}

function findUndirectedPath(
  startId: string,
  goalId: string,
  graph: FamilyGraph,
  ctx: ReturnType<typeof buildAdjacency>
): { personIds: string[]; unionIds: string[] } {
  if (startId === goalId) return { personIds: [startId], unionIds: [] };

  const neighbors = new Map<string, Array<{ nextId: string; unionId: string }>>();
  const addEdge = (a: string, b: string, unionId: string) => {
    const la = neighbors.get(a) ?? [];
    la.push({ nextId: b, unionId });
    neighbors.set(a, la);
    const lb = neighbors.get(b) ?? [];
    lb.push({ nextId: a, unionId });
    neighbors.set(b, lb);
  };

  for (const u of graph.unions) {
    if (u.partner2Id && ctx.personById.has(u.partner1Id) && ctx.personById.has(u.partner2Id)) {
      addEdge(u.partner1Id, u.partner2Id, u.id);
    }
  }
  for (const pc of graph.parentChild) {
    const u = ctx.unionById.get(pc.unionId);
    if (!u || !ctx.personById.has(pc.childId)) continue;
    if (ctx.personById.has(u.partner1Id)) addEdge(u.partner1Id, pc.childId, u.id);
    if (u.partner2Id && ctx.personById.has(u.partner2Id)) addEdge(u.partner2Id, pc.childId, u.id);
  }

  const visited = new Set<string>([startId]);
  const queue: Array<{ id: string; personIds: string[]; unionIds: string[] }> = [
    { id: startId, personIds: [startId], unionIds: [] },
  ];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const edge of neighbors.get(curr.id) ?? []) {
      if (visited.has(edge.nextId)) continue;
      const nextPeople = [...curr.personIds, edge.nextId];
      const nextUnions = Array.from(new Set([...curr.unionIds, edge.unionId]));
      if (edge.nextId === goalId) {
        return { personIds: nextPeople, unionIds: nextUnions };
      }
      visited.add(edge.nextId);
      queue.push({ id: edge.nextId, personIds: nextPeople, unionIds: nextUnions });
    }
  }

  return { personIds: [], unionIds: [] };
}

export function findKinship(
  viewerId: string,
  targetId: string,
  graph: FamilyGraph,
  locale: KinshipLocale = "ar-id"
): KinshipResult | null {
  const ctx = buildAdjacency(graph);
  const viewer = ctx.personById.get(viewerId);
  const target = ctx.personById.get(targetId);
  if (!viewer || !target) return null;

  if (viewerId === targetId) {
    return {
      label: "Anda",
      generationDelta: 0,
      lineageSide: "UNKNOWN",
      pathPersonIds: [viewerId],
      pathUnionIds: [],
    };
  }

  // 1. Direct spouse
  const directSpouse = ctx.getSpouseEntries(viewerId).find((s) => s.spouseId === targetId);
  if (directSpouse) {
    const label = target.gender === "M" ? "Suami" : target.gender === "F" ? "Istri" : "Pasangan";
    return {
      label,
      generationDelta: 0,
      lineageSide: "UNKNOWN",
      pathPersonIds: [viewerId, targetId],
      pathUnionIds: [directSpouse.unionId],
    };
  }

  // 2. Direct blood kinship via LCA
  const blood = resolveBloodOnly(viewerId, targetId, graph, locale, ctx);
  if (blood) return blood;

  // 3a. Target is spouse of a blood relative of viewer (Menantu, Ipar, Pasangan Ami/Ame/Hal/Haleh)
  for (const spouseEntry of ctx.getSpouseEntries(targetId)) {
    const relativeBlood = resolveBloodOnly(viewerId, spouseEntry.spouseId, graph, locale, ctx);
    if (!relativeBlood) continue;

    let label = `Pasangan ${relativeBlood.label}`;
    if (relativeBlood.generationDelta === -1 && relativeBlood.label === "Anak") {
      label = "Menantu";
    } else if (
      relativeBlood.generationDelta === 0 &&
      (relativeBlood.label === "Kakak" ||
        relativeBlood.label === "Adik" ||
        relativeBlood.label === "Saudara Kandung")
    ) {
      label = relativeBlood.label === "Saudara Kandung" ? "Ipar" : `${relativeBlood.label} Ipar`;
    } else if (relativeBlood.generationDelta === 1 && locale === "ar-id") {
      if (relativeBlood.lineageSide === "PATERNAL") {
        label = target.gender === "M" ? "Ami (Suami Ame)" : target.gender === "F" ? "Ame (Istri Ami)" : label;
      } else if (relativeBlood.lineageSide === "MATERNAL") {
        label = target.gender === "M" ? "Hal (Suami Haleh)" : target.gender === "F" ? "Haleh (Istri Hal)" : label;
      }
    } else if (relativeBlood.generationDelta === 2) {
      if (locale === "ar-id") {
        label = target.gender === "M" ? "Jidi" : target.gender === "F" ? "Jida" : "Jidi / Jida";
      } else {
        label = target.gender === "M" ? "Kakek" : target.gender === "F" ? "Nenek" : "Kakek / Nenek";
      }
    } else if (relativeBlood.generationDelta === 3) {
      label = "Buyut";
    }

    return {
      label,
      generationDelta: relativeBlood.generationDelta,
      lineageSide: relativeBlood.lineageSide,
      pathPersonIds: [...relativeBlood.pathPersonIds, targetId],
      pathUnionIds: Array.from(new Set([...relativeBlood.pathUnionIds, spouseEntry.unionId])),
    };
  }

  // 3b. Target is blood relative of viewer's spouse (Mertua, Ipar)
  for (const mySpouse of ctx.getSpouseEntries(viewerId)) {
    const inLawBlood = resolveBloodOnly(mySpouse.spouseId, targetId, graph, locale, ctx);
    if (!inLawBlood) continue;

    let label = `${inLawBlood.label} (Keluarga Pasangan)`;
    if (inLawBlood.generationDelta === 1 && ["Ayah", "Ibu", "Abi", "Umi", "Orang Tua"].includes(inLawBlood.label)) {
      label = "Mertua";
    } else if (inLawBlood.generationDelta === 0) {
      label = "Ipar";
    }

    return {
      label,
      generationDelta: inLawBlood.generationDelta,
      lineageSide: inLawBlood.lineageSide,
      pathPersonIds: [viewerId, ...inLawBlood.pathPersonIds],
      pathUnionIds: Array.from(new Set([mySpouse.unionId, ...inLawBlood.pathUnionIds])),
    };
  }

  // 4. Connected distant relative or disconnected branch
  const anyPath = findUndirectedPath(viewerId, targetId, graph, ctx);
  if (anyPath.personIds.length > 0) {
    return {
      label: "Kerabat Jauh",
      generationDelta: 0,
      lineageSide: "UNKNOWN",
      pathPersonIds: anyPath.personIds,
      pathUnionIds: anyPath.unionIds,
    };
  }

  return null;
}
