import { describe, expect, it } from "vitest";
import { findKinship } from "@/lib/kinship/relationship-engine";
import { computeGenerationRanks, rankToBucket } from "@/lib/kinship/generation-rank";
import { computeTreeLayout } from "@/lib/layout/tree-layout";
import { computeCollapsedGraph } from "@/lib/layout/branch-collapse";
import { findPortalUnionIds } from "@/lib/layout/portal-unions";
import { wouldCreateCycle } from "@/lib/validation/cycle-guard";
import { formatLifespan, formatPartialDate, getInitials } from "@/lib/utils/date-format";
import { getDeceasedHonorific, getGenerationCohort } from "@/lib/utils/generation-cohort";
import { extractStorageObjectPath } from "@/lib/supabase/storage-cleanup";
import {
  addRelativeInputSchema,
  personFieldsSchema,
  updatePersonInputSchema,
} from "@/lib/validation/person.schema";
import type { FamilyGraph, PersonRecord, UnionRecord, ParentChildRecord } from "@/types/family";

const now = "2026-01-01T00:00:00.000Z";
const makePerson = (overrides: Partial<PersonRecord> & { id: string; fullName: string }): PersonRecord => ({
  nickname: null,
  gender: "M",
  photoUrl: null,
  birthYear: null,
  birthMonth: null,
  birthDay: null,
  isAlive: true,
  deathYear: null,
  deathMonth: null,
  deathDay: null,
  location: null,
  phone: null,
  version: 1,
  createdAt: now,
  updatedAt: now,
  deletedAt: null,
  ...overrides,
});

function buildSampleGraph(): FamilyGraph {
  const persons: PersonRecord[] = [
    makePerson({ id: "buyut", fullName: "Salim", gender: "M", birthYear: 1920, isAlive: false, deathYear: 1998 }),
    makePerson({ id: "jidi-p", fullName: "Hasan", gender: "M", birthYear: 1945 }),
    makePerson({ id: "jida-p", fullName: "Aisyah", gender: "F", birthYear: 1948 }),
    makePerson({ id: "jidi-m", fullName: "Umar", gender: "M", birthYear: 1946 }),
    makePerson({ id: "jida-m", fullName: "Khadijah", gender: "F", birthYear: 1950 }),
    makePerson({ id: "ami", fullName: "Fauzi", gender: "M", birthYear: 1969 }),
    makePerson({ id: "abi", fullName: "Ahmad", gender: "M", birthYear: 1972 }),
    makePerson({ id: "ame", fullName: "Nadia", gender: "F", birthYear: 1977 }),
    makePerson({ id: "umi", fullName: "Maryam", gender: "F", birthYear: 1975 }),
    makePerson({ id: "hal", fullName: "Karim", gender: "M", birthYear: 1978 }),
    makePerson({ id: "haleh", fullName: "Salma", gender: "F", birthYear: 1982 }),
    makePerson({ id: "kakak", fullName: "Rania", gender: "F", birthYear: 1998 }),
    makePerson({ id: "azam", fullName: "Azam", gender: "M", birthYear: 2001 }),
    makePerson({ id: "adik", fullName: "Zayd", gender: "M", birthYear: 2005 }),
    makePerson({ id: "sepupu-p", fullName: "Laila", gender: "F", birthYear: 2000 }),
    makePerson({ id: "keponakan", fullName: "Bilal", gender: "M", birthYear: 2023 }),
    makePerson({ id: "orphan", fullName: "Yusuf", gender: "M", birthYear: 1990 }),
    // Remarriage test: spouse of Azam
    makePerson({ id: "istri-azam", fullName: "Hana", gender: "F", birthYear: 2002 }),
    makePerson({ id: "mertua", fullName: "Ibrahim", gender: "M", birthYear: 1970 }),
  ];

  const unions: UnionRecord[] = [
    { id: "u-buyut", partner1Id: "buyut", partner2Id: null, status: "WIDOWED", marriageYear: 1942, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: "u-pgrand", partner1Id: "jidi-p", partner2Id: "jida-p", status: "MARRIED", marriageYear: 1968, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: "u-mgrand", partner1Id: "jidi-m", partner2Id: "jida-m", status: "MARRIED", marriageYear: 1972, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: "u-parents", partner1Id: "abi", partner2Id: "umi", status: "MARRIED", marriageYear: 1996, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: "u-ami", partner1Id: "ami", partner2Id: null, status: "UNKNOWN", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: "u-kakak", partner1Id: "kakak", partner2Id: null, status: "UNKNOWN", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: "u-azam", partner1Id: "azam", partner2Id: "istri-azam", status: "MARRIED", marriageYear: 2024, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: "u-mertua", partner1Id: "mertua", partner2Id: null, status: "UNKNOWN", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
  ];

  const parentChild: ParentChildRecord[] = [
    { id: "pc1", unionId: "u-buyut", childId: "jidi-p", relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: "pc2", unionId: "u-pgrand", childId: "ami", relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: "pc3", unionId: "u-pgrand", childId: "abi", relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: "pc4", unionId: "u-pgrand", childId: "ame", relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: "pc5", unionId: "u-mgrand", childId: "umi", relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: "pc6", unionId: "u-mgrand", childId: "hal", relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: "pc7", unionId: "u-mgrand", childId: "haleh", relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: "pc8", unionId: "u-parents", childId: "kakak", relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: "pc9", unionId: "u-parents", childId: "azam", relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: "pc10", unionId: "u-parents", childId: "adik", relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: "pc11", unionId: "u-ami", childId: "sepupu-p", relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: "pc12", unionId: "u-kakak", childId: "keponakan", relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: "pc13", unionId: "u-mertua", childId: "istri-azam", relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
  ];

  return { persons, unions, parentChild };
}

describe("date-format helpers", () => {
  it("formats partial dates accurately without inventing days or months", () => {
    expect(formatPartialDate(1945, null, null)).toBe("1945");
    expect(formatPartialDate(1945, 5, null)).toBe("Mei 1945");
    expect(formatPartialDate(1945, 5, 12)).toBe("12 Mei 1945");
    expect(formatPartialDate(1945, 8, 17, true)).toBe("17 Agustus 1945");
    expect(formatPartialDate(null, null, null)).toBeNull();
  });

  it("formats lifespan for deceased and living members", () => {
    expect(
      formatLifespan({
        birthYear: 1940, birthMonth: null, birthDay: null,
        isAlive: false,
        deathYear: 2018, deathMonth: 5, deathDay: 2,
      })
    ).toBe("1940 - 2018");
    expect(
      formatLifespan({
        birthYear: 2001, birthMonth: 9, birthDay: 8,
        isAlive: true,
        deathYear: null, deathMonth: null, deathDay: null,
      })
    ).toBe("8 Sep 2001");
  });

  it("extracts initials ignoring common honorific titles", () => {
    expect(getInitials("H. Salim Al-Haddad")).toBe("SA");
    expect(getInitials("R. Budi Santoso")).toBe("BS");
    expect(getInitials("Azam")).toBe("AZ");
  });
});

describe("personFieldsSchema partial date rules", () => {
  it("rejects month without year and day without month", () => {
    const r1 = personFieldsSchema.safeParse({
      fullName: "Test",
      birthYear: null,
      birthMonth: 5,
      birthDay: null,
    });
    expect(r1.success).toBe(false);

    const r2 = personFieldsSchema.safeParse({
      fullName: "Test",
      birthYear: 1990,
      birthMonth: null,
      birthDay: 12,
    });
    expect(r2.success).toBe(false);
  });

  it("rejects death year earlier than birth year", () => {
    const res = personFieldsSchema.safeParse({
      fullName: "Test",
      isAlive: false,
      birthYear: 1990,
      deathYear: 1980,
    });
    expect(res.success).toBe(false);
  });

  it("accepts addRelativeInputSchema and updatePersonInputSchema when optional fields like marriageYear are omitted", () => {
    const addRes = addRelativeInputSchema.safeParse({
      anchorPersonId: "00000000-0000-4000-8000-000000000001",
      relation: "child",
      unionStatus: "MARRIED",
      relationType: "BIOLOGICAL",
      actorLabel: null,
      data: {
        fullName: "Faridah Bassalamah",
        nickname: null,
        gender: "F",
        photoUrl: null,
        birthYear: 1941,
        birthMonth: null,
        birthDay: null,
        isAlive: false,
        deathYear: null,
        deathMonth: null,
        deathDay: null,
        location: null,
        phone: null,
      },
    });
    expect(addRes.success).toBe(true);
    if (addRes.success) {
      expect(addRes.data.marriageYear).toBeNull();
    }

    const updateRes = updatePersonInputSchema.safeParse({
      personId: "00000000-0000-4000-8000-000000000001",
      expectedVersion: 1,
      data: {
        fullName: "Muhammad Bassalamah",
        gender: "M",
        isAlive: false,
      },
    });
    expect(updateRes.success).toBe(true);
    if (updateRes.success) {
      expect(updateRes.data.actorLabel).toBeNull();
      expect(updateRes.data.data.nickname).toBeNull();
      expect(updateRes.data.data.photoUrl).toBeNull();
    }
  });
});

describe("cycle-guard", () => {
  it("detects direct self and ancestor cycles", () => {
    const graph = buildSampleGraph();
    expect(wouldCreateCycle(["azam"], "azam", graph)).toBe(true);
    expect(wouldCreateCycle(["azam"], "buyut", graph)).toBe(true);
    expect(wouldCreateCycle(["azam"], "abi", graph)).toBe(true);
    expect(wouldCreateCycle(["abi", "umi"], "orphan", graph)).toBe(false);
  });
});

describe("dual-locale kinship engine (id & ar-id)", () => {
  const graph = buildSampleGraph();

  it("returns paternal/maternal Arab-Indonesian terms accurately for Azam", () => {
    expect(findKinship("azam", "azam", graph, "ar-id")?.label).toBe("Anda");
    expect(findKinship("azam", "abi", graph, "ar-id")?.label).toBe("Abi");
    expect(findKinship("azam", "umi", graph, "ar-id")?.label).toBe("Umi");
    expect(findKinship("azam", "jidi-p", graph, "ar-id")?.label).toBe("Jidi");
    expect(findKinship("azam", "jida-p", graph, "ar-id")?.label).toBe("Jida");
    expect(findKinship("azam", "buyut", graph, "ar-id")?.label).toBe("Buyut (Jidi Besar)");
    expect(findKinship("azam", "ami", graph, "ar-id")?.label).toBe("Ami");
    expect(findKinship("azam", "ame", graph, "ar-id")?.label).toBe("Ame");
    expect(findKinship("azam", "hal", graph, "ar-id")?.label).toBe("Hal");
    expect(findKinship("azam", "haleh", graph, "ar-id")?.label).toBe("Haleh");
    expect(findKinship("azam", "kakak", graph, "ar-id")?.label).toBe("Kakak");
    expect(findKinship("azam", "adik", graph, "ar-id")?.label).toBe("Adik");
    expect(findKinship("azam", "sepupu-p", graph, "ar-id")?.label).toBe("Sepupu (Jalur Abi)");
    expect(findKinship("azam", "keponakan", graph, "ar-id")?.label).toBe("Keponakan");
    expect(findKinship("azam", "istri-azam", graph, "ar-id")?.label).toBe("Istri");
    expect(findKinship("azam", "mertua", graph, "ar-id")?.label).toBe("Mertua");
  });

  it("switches smoothly to neutral Indonesian terms", () => {
    expect(findKinship("azam", "abi", graph, "id")?.label).toBe("Ayah");
    expect(findKinship("azam", "umi", graph, "id")?.label).toBe("Ibu");
    expect(findKinship("azam", "jidi-p", graph, "id")?.label).toBe("Kakek");
    expect(findKinship("azam", "jida-m", graph, "id")?.label).toBe("Nenek");
    expect(findKinship("azam", "ami", graph, "id")?.label).toBe("Paman");
    expect(findKinship("azam", "hal", graph, "id")?.label).toBe("Paman");
    expect(findKinship("azam", "ame", graph, "id")?.label).toBe("Bibi");
    expect(findKinship("azam", "haleh", graph, "id")?.label).toBe("Bibi");
    expect(findKinship("azam", "sepupu-p", graph, "id")?.label).toBe("Sepupu");
  });

  it("addresses grandparent-generation siblings and cousins as Jidi/Jida (Kakek/Nenek), never Hal/Haleh", () => {
    // keponakan (Bilal, Gen 4) -> ami (Fauzi, Gen 2, brother of grandfather) & ame (Nadia, Gen 2, sister of grandfather)
    expect(findKinship("keponakan", "ami", graph, "ar-id")?.label).toBe("Jidi");
    expect(findKinship("keponakan", "ame", graph, "ar-id")?.label).toBe("Jida");
    expect(findKinship("keponakan", "ami", graph, "id")?.label).toBe("Kakek");
    expect(findKinship("keponakan", "ame", graph, "id")?.label).toBe("Nenek");
    // keponakan (Bilal) -> buyut (Gen 0, direct +4 ancestor -> Canggah)
    expect(findKinship("keponakan", "buyut", graph, "ar-id")?.label).toBe("Canggah");
    // keponakan (Bilal) -> sepupu-p (Laila, cousin of Bilal's mother Rania) -> Haleh (maternal side, Gen +1)
    expect(findKinship("keponakan", "sepupu-p", graph, "ar-id")?.label).toBe("Haleh");
  });

  it("returns null for completely disconnected nodes", () => {
    expect(findKinship("azam", "orphan", graph, "ar-id")).toBeNull();
  });

  it("computes generation ranks cleanly", () => {
    const ranks = computeGenerationRanks(graph);
    expect(rankToBucket(ranks.get("buyut")!)).toBe("buyut");
    expect(rankToBucket(ranks.get("jidi-p")!)).toBe("kakek");
    expect(rankToBucket(ranks.get("abi")!)).toBe("orang_tua");
    expect(rankToBucket(ranks.get("azam")!)).toBe("anak");
    expect(rankToBucket(ranks.get("keponakan")!)).toBe("cucu");
  });
});

describe("couple-aware tree-layout (ELK.js)", () => {
  it("positions all persons without overlapping bounding boxes and keeps spouses adjacent", async () => {
    const graph = buildSampleGraph();
    const layout = await computeTreeLayout(graph);

    expect(layout.persons.length).toBe(graph.persons.length);

    // Check pairwise non-overlap
    for (let i = 0; i < layout.persons.length; i++) {
      for (let j = i + 1; j < layout.persons.length; j++) {
        const a = layout.persons[i];
        const b = layout.persons[j];
        const overlapX = a.x < b.x + b.width && a.x + a.width > b.x;
        const overlapY = a.y < b.y + b.height && a.y + a.height > b.y;
        expect(overlapX && overlapY, `Overlap between ${a.person.id} and ${b.person.id}`).toBe(false);
      }
    }

    // Check spouses sit on exact same Y row
    const abi = layout.persons.find((p) => p.person.id === "abi")!;
    const umi = layout.persons.find((p) => p.person.id === "umi")!;
    expect(abi.y).toBe(umi.y);
  });
});

describe("generation cohort and deceased honorific helpers", () => {
  it("classifies birth years into exact generational cohorts", () => {
    expect(getGenerationCohort(null)).toBeNull();
    expect(getGenerationCohort(undefined)).toBeNull();
    expect(getGenerationCohort(1945)).toBe("Generasi Silent");
    expect(getGenerationCohort(1946)).toBe("Generasi Boomer");
    expect(getGenerationCohort(1964)).toBe("Generasi Boomer");
    expect(getGenerationCohort(1972)).toBe("Generasi X");
    expect(getGenerationCohort(1980)).toBe("Generasi X");
    expect(getGenerationCohort(1981)).toBe("Generasi Milenial");
    expect(getGenerationCohort(1996)).toBe("Generasi Milenial");
    expect(getGenerationCohort(1997)).toBe("Generasi Z");
    expect(getGenerationCohort(2012)).toBe("Generasi Z");
    expect(getGenerationCohort(2013)).toBe("Generasi Alpha");
    expect(getGenerationCohort(2023)).toBe("Generasi Alpha");
  });

  it("returns respectful Indonesian honorifics by gender", () => {
    expect(getDeceasedHonorific("M")).toBe("Alm.");
    expect(getDeceasedHonorific("F")).toBe("Almh.");
    expect(getDeceasedHonorific("OTHER")).toBe("Alm./Almh.");
  });
});

describe("branch collapse projection", () => {
  const graph = buildSampleGraph();

  it("returns the full graph when no unions are collapsed", () => {
    const res = computeCollapsedGraph(graph, new Set());
    expect(res.visibleGraph.persons.length).toBe(graph.persons.length);
    expect(res.hiddenCountByUnionId.size).toBe(0);
    expect(res.childCountByUnionId.get("u-parents")).toBe(3);
  });

  it("hides descendants and tracks hidden counts when collapsing a union", () => {
    const res = computeCollapsedGraph(graph, new Set(["u-parents"]));
    expect(res.hiddenCountByUnionId.get("u-parents")).toBe(4);
    expect(res.visibleGraph.persons.some((p) => p.id === "kakak")).toBe(false);
    expect(res.visibleGraph.persons.some((p) => p.id === "azam")).toBe(false);
    expect(res.visibleGraph.persons.some((p) => p.id === "adik")).toBe(false);
    expect(res.visibleGraph.persons.some((p) => p.id === "keponakan")).toBe(false);
    // Parents stay visible
    expect(res.visibleGraph.persons.some((p) => p.id === "abi")).toBe(true);
    expect(res.visibleGraph.persons.some((p) => p.id === "umi")).toBe(true);
  });
});

describe("orphan photo storage path extraction", () => {
  it("extracts safe Supabase public object keys and local upload filenames", () => {
    expect(
      extractStorageObjectPath(
        "https://abc.supabase.co/storage/v1/object/public/member-photos/photo-1.webp",
        "member-photos"
      )
    ).toEqual({ kind: "supabase", path: "photo-1.webp" });

    expect(extractStorageObjectPath("/uploads/uuid-123.webp")).toEqual({
      kind: "local",
      path: "uuid-123.webp",
    });
  });

  it("rejects path traversal and ignores external URLs", () => {
    expect(extractStorageObjectPath("/uploads/../secret.env")).toBeNull();
    expect(extractStorageObjectPath("/uploads/sub/file.webp")).toBeNull();
    expect(extractStorageObjectPath("https://example.com/avatar.png")).toBeNull();
    expect(extractStorageObjectPath(null)).toBeNull();
  });
});

describe("cross-branch portal unions", () => {
  it("flags cousin marriages sharing a common ancestor without affecting unrelated spouses", () => {
    const graph = buildSampleGraph();
    // Add cross-generation cousin marriage between sepupu-p (Gen 3) and keponakan (Gen 4)
    graph.unions.push({
      id: "u-cousin",
      partner1Id: "keponakan",
      partner2Id: "sepupu-p",
      status: "MARRIED",
      marriageYear: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });
    const portals = findPortalUnionIds(graph);
    expect(portals.has("u-cousin")).toBe(true);
    expect(portals.has("u-parents")).toBe(false);
    expect(portals.has("u-azam")).toBe(false);
  });
});
