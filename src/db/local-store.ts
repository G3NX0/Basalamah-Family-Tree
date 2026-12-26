import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import type {
  ChangeLogRecord,
  FamilyGraph,
  ParentChildRecord,
  PersonRecord,
  UnionRecord,
} from "@/types/family";

interface LocalDbFile {
  persons: PersonRecord[];
  unions: UnionRecord[];
  parentChild: ParentChildRecord[];
  changeLogs: ChangeLogRecord[];
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "family-tree.json");

export function createSeedData(): LocalDbFile {
  const now = new Date().toISOString();
  const id = (n: string) => `00000000-0000-4000-8000-${n.padStart(12, "0")}`;

  // 4-generation Indonesian-Arab extended family seed (realistic, no biographies)
  // Includes paternal side (Jidi/Jida/Ami/Ame) & maternal side (Jidi/Jida/Hal/Haleh) around Azam.
  const persons: PersonRecord[] = [
    // Gen 0: Buyut (paternal great-grandparents)
    {
      id: id("1"),
      fullName: "H. Salim Al-Haddad",
      nickname: "Buyut Salim",
      gender: "M",
      photoUrl: null,
      birthYear: 1920,
      birthMonth: null,
      birthDay: null,
      isAlive: false,
      deathYear: 1998,
      deathMonth: 5,
      deathDay: 14,
      location: "Surabaya, Jawa Timur",
      phone: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: id("2"),
      fullName: "Hj. Fatimah Basalamah",
      nickname: "Buyut Fatimah",
      gender: "F",
      photoUrl: null,
      birthYear: 1924,
      birthMonth: null,
      birthDay: null,
      isAlive: false,
      deathYear: 2004,
      deathMonth: 11,
      deathDay: 2,
      location: "Surabaya, Jawa Timur",
      phone: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },

    // Gen 1: Jidi & Jida (paternal grandparents)
    {
      id: id("3"),
      fullName: "H. Hasan Al-Haddad",
      nickname: "Jidi Hasan",
      gender: "M",
      photoUrl: null,
      birthYear: 1945,
      birthMonth: 8,
      birthDay: 17,
      isAlive: false,
      deathYear: 2019,
      deathMonth: 3,
      deathDay: 9,
      location: "Surabaya, Jawa Timur",
      phone: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: id("4"),
      fullName: "Hj. Aisyah Al-Kaff",
      nickname: "Jida Aisyah",
      gender: "F",
      photoUrl: null,
      birthYear: 1948,
      birthMonth: 4,
      birthDay: 21,
      isAlive: true,
      deathYear: null,
      deathMonth: null,
      deathDay: null,
      location: "Surabaya, Jawa Timur",
      phone: "+6281231100404",
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },

    // Gen 1: Jidi & Jida (maternal grandparents)
    {
      id: id("5"),
      fullName: "H. Umar Bin Yahya",
      nickname: "Jidi Umar",
      gender: "M",
      photoUrl: null,
      birthYear: 1946,
      birthMonth: 2,
      birthDay: 10,
      isAlive: true,
      deathYear: null,
      deathMonth: null,
      deathDay: null,
      location: "Pekalongan, Jawa Tengah",
      phone: "+6281228100505",
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: id("6"),
      fullName: "Hj. Khadijah Al-Attas",
      nickname: "Jida Khadijah",
      gender: "F",
      photoUrl: null,
      birthYear: 1950,
      birthMonth: 9,
      birthDay: 15,
      isAlive: true,
      deathYear: null,
      deathMonth: null,
      deathDay: null,
      location: "Pekalongan, Jawa Tengah",
      phone: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },

    // Gen 2: Paternal side (Ami, Abi, Ame)
    {
      id: id("7"),
      fullName: "Fauzi Al-Haddad",
      nickname: "Ami Fauzi",
      gender: "M",
      photoUrl: null,
      birthYear: 1969,
      birthMonth: 1,
      birthDay: 12,
      isAlive: true,
      deathYear: null,
      deathMonth: null,
      deathDay: null,
      location: "Sidoarjo, Jawa Timur",
      phone: "+6281234000707",
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: id("8"),
      fullName: "Ahmad Al-Haddad",
      nickname: "Abi Ahmad",
      gender: "M",
      photoUrl: null,
      birthYear: 1972,
      birthMonth: 6,
      birthDay: 5,
      isAlive: true,
      deathYear: null,
      deathMonth: null,
      deathDay: null,
      location: "Bandung, Jawa Barat",
      phone: "+6281122340808",
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: id("9"),
      fullName: "Nadia Al-Haddad",
      nickname: "Ame Nadia",
      gender: "F",
      photoUrl: null,
      birthYear: 1977,
      birthMonth: 10,
      birthDay: 23,
      isAlive: true,
      deathYear: null,
      deathMonth: null,
      deathDay: null,
      location: "Malang, Jawa Timur",
      phone: "+6281331000909",
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },

    // Gen 2: Maternal side (Umi, Hal, Haleh)
    {
      id: id("10"),
      fullName: "Maryam Bin Yahya",
      nickname: "Umi Maryam",
      gender: "F",
      photoUrl: null,
      birthYear: 1975,
      birthMonth: 3,
      birthDay: 18,
      isAlive: true,
      deathYear: null,
      deathMonth: null,
      deathDay: null,
      location: "Bandung, Jawa Barat",
      phone: "+6281122341010",
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: id("11"),
      fullName: "Karim Bin Yahya",
      nickname: "Hal Karim",
      gender: "M",
      photoUrl: null,
      birthYear: 1978,
      birthMonth: 7,
      birthDay: 4,
      isAlive: true,
      deathYear: null,
      deathMonth: null,
      deathDay: null,
      location: "Semarang, Jawa Tengah",
      phone: "+6281229001111",
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: id("12"),
      fullName: "Salma Bin Yahya",
      nickname: "Haleh Salma",
      gender: "F",
      photoUrl: null,
      birthYear: 1982,
      birthMonth: 12,
      birthDay: 1,
      isAlive: true,
      deathYear: null,
      deathMonth: null,
      deathDay: null,
      location: "Jakarta Selatan, DKI Jakarta",
      phone: "+6281318001212",
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },

    // Gen 3: Azam, siblings & spouse
    {
      id: id("13"),
      fullName: "Rania Al-Haddad",
      nickname: "Rania",
      gender: "F",
      photoUrl: null,
      birthYear: 1998,
      birthMonth: 2,
      birthDay: 14,
      isAlive: true,
      deathYear: null,
      deathMonth: null,
      deathDay: null,
      location: "Jakarta Selatan, DKI Jakarta",
      phone: "+6281290001313",
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: id("14"),
      fullName: "Azam Al-Haddad",
      nickname: "Azam",
      gender: "M",
      photoUrl: null,
      birthYear: 2001,
      birthMonth: 9,
      birthDay: 8,
      isAlive: true,
      deathYear: null,
      deathMonth: null,
      deathDay: null,
      location: "Bandung, Jawa Barat",
      phone: "+6281290001414",
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    {
      id: id("15"),
      fullName: "Zayd Al-Haddad",
      nickname: "Zayd",
      gender: "M",
      photoUrl: null,
      birthYear: 2005,
      birthMonth: 5,
      birthDay: 20,
      isAlive: true,
      deathYear: null,
      deathMonth: null,
      deathDay: null,
      location: "Bandung, Jawa Barat",
      phone: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    // Cousin from Ami Fauzi
    {
      id: id("16"),
      fullName: "Laila Al-Haddad",
      nickname: "Laila",
      gender: "F",
      photoUrl: null,
      birthYear: 2000,
      birthMonth: 11,
      birthDay: 3,
      isAlive: true,
      deathYear: null,
      deathMonth: null,
      deathDay: null,
      location: "Sidoarjo, Jawa Timur",
      phone: "+6281234001616",
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
    // Child of Rania (Keponakan for Azam)
    {
      id: id("17"),
      fullName: "Bilal Al-Haddad",
      nickname: "Bilal",
      gender: "M",
      photoUrl: null,
      birthYear: 2023,
      birthMonth: 4,
      birthDay: 12,
      isAlive: true,
      deathYear: null,
      deathMonth: null,
      deathDay: null,
      location: "Jakarta Selatan, DKI Jakarta",
      phone: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    },
  ];

  const unions: UnionRecord[] = [
    { id: id("101"), partner1Id: id("1"), partner2Id: id("2"), status: "WIDOWED", marriageYear: 1942, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("102"), partner1Id: id("3"), partner2Id: id("4"), status: "WIDOWED", marriageYear: 1968, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("103"), partner1Id: id("5"), partner2Id: id("6"), status: "MARRIED", marriageYear: 1972, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("104"), partner1Id: id("8"), partner2Id: id("10"), status: "MARRIED", marriageYear: 1996, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("105"), partner1Id: id("7"), partner2Id: null, status: "UNKNOWN", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("106"), partner1Id: id("13"), partner2Id: null, status: "UNKNOWN", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
  ];

  const parentChild: ParentChildRecord[] = [
    { id: id("201"), unionId: id("101"), childId: id("3"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("202"), unionId: id("102"), childId: id("7"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("203"), unionId: id("102"), childId: id("8"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("204"), unionId: id("102"), childId: id("9"), relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: id("205"), unionId: id("103"), childId: id("10"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("206"), unionId: id("103"), childId: id("11"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("207"), unionId: id("103"), childId: id("12"), relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: id("208"), unionId: id("104"), childId: id("13"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("209"), unionId: id("104"), childId: id("14"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("210"), unionId: id("104"), childId: id("15"), relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: id("211"), unionId: id("105"), childId: id("16"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("212"), unionId: id("106"), childId: id("17"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
  ];

  return { persons, unions, parentChild, changeLogs: [] };
}

async function ensureFile(): Promise<LocalDbFile> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    return JSON.parse(raw) as LocalDbFile;
  } catch {
    const seed = createSeedData();
    await fs.writeFile(DATA_FILE, JSON.stringify(seed, null, 2), "utf8");
    return seed;
  }
}

let writeQueue: Promise<void> = Promise.resolve();

async function mutateLocalDb<T>(fn: (db: LocalDbFile) => T): Promise<T> {
  let result!: T;
  let error: unknown;

  const task = writeQueue.then(async () => {
    try {
      const db = await ensureFile();
      result = fn(db);
      await fs.writeFile(DATA_FILE, JSON.stringify(db, null, 2), "utf8");
    } catch (err) {
      error = err;
    }
  });

  writeQueue = task.then(
    () => undefined,
    () => undefined
  );
  await task;

  if (error) throw error;
  return result;
}

export async function localGetActiveGraph(): Promise<FamilyGraph> {
  const db = await ensureFile();
  return {
    persons: db.persons.filter((p) => !p.deletedAt),
    unions: db.unions.filter((u) => !u.deletedAt),
    parentChild: db.parentChild.filter((pc) => !pc.deletedAt),
  };
}

export async function localCreatePerson(
  input: Omit<PersonRecord, "id" | "version" | "createdAt" | "updatedAt" | "deletedAt">,
  actorLabel: string | null
): Promise<{ person: PersonRecord; changeLogId: string }> {
  return mutateLocalDb((db) => {
    const now = new Date().toISOString();
    const person: PersonRecord = {
      ...input,
      id: crypto.randomUUID(),
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    db.persons.push(person);
    const changeLogId = crypto.randomUUID();
    db.changeLogs.unshift({
      id: changeLogId,
      entityType: "person",
      entityId: person.id,
      action: "CREATE",
      actorLabel,
      beforeSnapshot: null,
      afterSnapshot: person as unknown as Record<string, unknown>,
      createdAt: now,
    });
    return { person, changeLogId };
  });
}

export async function localUpdatePerson(
  personId: string,
  expectedVersion: number,
  forceOverwrite: boolean,
  patch: Partial<
    Omit<PersonRecord, "id" | "version" | "createdAt" | "updatedAt" | "deletedAt">
  >,
  actorLabel: string | null
): Promise<
  | { conflict: true; latest: PersonRecord }
  | {
      conflict: false;
      person: PersonRecord;
      changeLogId: string;
      previousPhotoUrl: string | null;
    }
> {
  return mutateLocalDb((db) => {
    const idx = db.persons.findIndex((p) => p.id === personId && !p.deletedAt);
    if (idx === -1) {
      throw new Error("Anggota keluarga tidak ditemukan.");
    }
    const existing = db.persons[idx];
    if (!forceOverwrite && existing.version !== expectedVersion) {
      return { conflict: true, latest: existing };
    }
    const now = new Date().toISOString();
    const updated: PersonRecord = {
      ...existing,
      ...patch,
      version: existing.version + 1,
      updatedAt: now,
    };
    db.persons[idx] = updated;
    const changeLogId = crypto.randomUUID();
    db.changeLogs.unshift({
      id: changeLogId,
      entityType: "person",
      entityId: personId,
      action: "UPDATE",
      actorLabel,
      beforeSnapshot: existing as unknown as Record<string, unknown>,
      afterSnapshot: updated as unknown as Record<string, unknown>,
      createdAt: now,
    });
    return {
      conflict: false,
      person: updated,
      changeLogId,
      previousPhotoUrl: existing.photoUrl,
    };
  });
}

export async function localSoftDeletePerson(
  personId: string,
  actorLabel: string | null
): Promise<{ person: PersonRecord; changeLogId: string }> {
  return mutateLocalDb((db) => {
    const idx = db.persons.findIndex((p) => p.id === personId && !p.deletedAt);
    if (idx === -1) {
      throw new Error("Anggota keluarga tidak ditemukan atau sudah dihapus.");
    }
    const existing = db.persons[idx];
    const now = new Date().toISOString();
    const updated: PersonRecord = {
      ...existing,
      deletedAt: now,
      updatedAt: now,
      version: existing.version + 1,
    };
    db.persons[idx] = updated;
    const changeLogId = crypto.randomUUID();
    db.changeLogs.unshift({
      id: changeLogId,
      entityType: "person",
      entityId: personId,
      action: "SOFT_DELETE",
      actorLabel,
      beforeSnapshot: existing as unknown as Record<string, unknown>,
      afterSnapshot: updated as unknown as Record<string, unknown>,
      createdAt: now,
    });
    return { person: updated, changeLogId };
  });
}

export async function localRestorePerson(
  personId: string,
  actorLabel: string | null
): Promise<{ person: PersonRecord; changeLogId: string }> {
  return mutateLocalDb((db) => {
    const idx = db.persons.findIndex((p) => p.id === personId);
    if (idx === -1) {
      throw new Error("Anggota keluarga tidak ditemukan.");
    }
    const existing = db.persons[idx];
    const now = new Date().toISOString();
    const updated: PersonRecord = {
      ...existing,
      deletedAt: null,
      updatedAt: now,
      version: existing.version + 1,
    };
    db.persons[idx] = updated;
    const changeLogId = crypto.randomUUID();
    db.changeLogs.unshift({
      id: changeLogId,
      entityType: "person",
      entityId: personId,
      action: "RESTORE",
      actorLabel,
      beforeSnapshot: existing as unknown as Record<string, unknown>,
      afterSnapshot: updated as unknown as Record<string, unknown>,
      createdAt: now,
    });
    return { person: updated, changeLogId };
  });
}

export async function localCreateUnion(
  input: Omit<UnionRecord, "id" | "version" | "createdAt" | "updatedAt" | "deletedAt">,
  actorLabel: string | null
): Promise<{ union: UnionRecord; changeLogId: string }> {
  return mutateLocalDb((db) => {
    // Check existing active pair
    if (input.partner2Id) {
      const existing = db.unions.find(
        (u) =>
          !u.deletedAt &&
          ((u.partner1Id === input.partner1Id && u.partner2Id === input.partner2Id) ||
            (u.partner1Id === input.partner2Id && u.partner2Id === input.partner1Id))
      );
      if (existing) {
        return { union: existing, changeLogId: "" };
      }
      // Upgrade single-parent union if one exists for partner1 with null partner2
      const singleIdx = db.unions.findIndex(
        (u) => !u.deletedAt && u.partner1Id === input.partner1Id && u.partner2Id === null
      );
      if (singleIdx !== -1) {
        const before = db.unions[singleIdx];
        const now = new Date().toISOString();
        const updated: UnionRecord = {
          ...before,
          partner2Id: input.partner2Id,
          status: input.status,
          marriageYear: input.marriageYear ?? before.marriageYear,
          version: before.version + 1,
          updatedAt: now,
        };
        db.unions[singleIdx] = updated;
        const changeLogId = crypto.randomUUID();
        db.changeLogs.unshift({
          id: changeLogId,
          entityType: "union",
          entityId: updated.id,
          action: "UPDATE",
          actorLabel,
          beforeSnapshot: before as unknown as Record<string, unknown>,
          afterSnapshot: updated as unknown as Record<string, unknown>,
          createdAt: now,
        });
        return { union: updated, changeLogId };
      }
    } else {
      const existingSingle = db.unions.find(
        (u) => !u.deletedAt && u.partner1Id === input.partner1Id && u.partner2Id === null
      );
      if (existingSingle) {
        return { union: existingSingle, changeLogId: "" };
      }
    }

    const now = new Date().toISOString();
    const union: UnionRecord = {
      ...input,
      id: crypto.randomUUID(),
      version: 1,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    db.unions.push(union);
    const changeLogId = crypto.randomUUID();
    db.changeLogs.unshift({
      id: changeLogId,
      entityType: "union",
      entityId: union.id,
      action: "CREATE",
      actorLabel,
      beforeSnapshot: null,
      afterSnapshot: union as unknown as Record<string, unknown>,
      createdAt: now,
    });
    return { union, changeLogId };
  });
}

export async function localCreateParentChild(
  input: Omit<ParentChildRecord, "id" | "createdAt" | "deletedAt">,
  actorLabel: string | null
): Promise<{ parentChild: ParentChildRecord; changeLogId: string }> {
  return mutateLocalDb((db) => {
    const existing = db.parentChild.find(
      (pc) => !pc.deletedAt && pc.unionId === input.unionId && pc.childId === input.childId
    );
    if (existing) {
      return { parentChild: existing, changeLogId: "" };
    }
    const now = new Date().toISOString();
    const pc: ParentChildRecord = {
      ...input,
      id: crypto.randomUUID(),
      createdAt: now,
      deletedAt: null,
    };
    db.parentChild.push(pc);
    const changeLogId = crypto.randomUUID();
    db.changeLogs.unshift({
      id: changeLogId,
      entityType: "parent_child",
      entityId: pc.id,
      action: "CREATE",
      actorLabel,
      beforeSnapshot: null,
      afterSnapshot: pc as unknown as Record<string, unknown>,
      createdAt: now,
    });
    return { parentChild: pc, changeLogId };
  });
}

export async function localExecuteUndo(changeLogId: string): Promise<{
  graph: FamilyGraph;
  restoredLabel: string;
}> {
  return mutateLocalDb((db) => {
    const log = db.changeLogs.find((c) => c.id === changeLogId);
    if (!log) {
      throw new Error("Riwayat perubahan tidak ditemukan untuk diurungkan.");
    }
    const now = new Date().toISOString();

    if (log.entityType === "person") {
      const idx = db.persons.findIndex((p) => p.id === log.entityId);
      if (log.action === "CREATE" && idx !== -1) {
        db.persons[idx] = {
          ...db.persons[idx],
          deletedAt: now,
          updatedAt: now,
          version: db.persons[idx].version + 1,
        };
      } else if (
        (log.action === "UPDATE" || log.action === "SOFT_DELETE") &&
        log.beforeSnapshot &&
        idx !== -1
      ) {
        const before = log.beforeSnapshot as unknown as PersonRecord;
        db.persons[idx] = {
          ...before,
          deletedAt: null,
          updatedAt: now,
          version: db.persons[idx].version + 1,
        };
      } else if (log.action === "RESTORE" && idx !== -1) {
        db.persons[idx] = {
          ...db.persons[idx],
          deletedAt: now,
          updatedAt: now,
          version: db.persons[idx].version + 1,
        };
      }
    } else if (log.entityType === "union") {
      const idx = db.unions.findIndex((u) => u.id === log.entityId);
      if (log.action === "CREATE" && idx !== -1) {
        db.unions[idx] = {
          ...db.unions[idx],
          deletedAt: now,
          updatedAt: now,
          version: db.unions[idx].version + 1,
        };
      } else if (log.beforeSnapshot && idx !== -1) {
        const before = log.beforeSnapshot as unknown as UnionRecord;
        db.unions[idx] = {
          ...before,
          updatedAt: now,
          version: db.unions[idx].version + 1,
        };
      }
    } else if (log.entityType === "parent_child") {
      const idx = db.parentChild.findIndex((pc) => pc.id === log.entityId);
      if (log.action === "CREATE" && idx !== -1) {
        db.parentChild[idx] = {
          ...db.parentChild[idx],
          deletedAt: now,
        };
      } else if (log.beforeSnapshot && idx !== -1) {
        const before = log.beforeSnapshot as unknown as ParentChildRecord;
        db.parentChild[idx] = {
          ...before,
          deletedAt: null,
        };
      }
    }

    return {
      graph: {
        persons: db.persons.filter((p) => !p.deletedAt),
        unions: db.unions.filter((u) => !u.deletedAt),
        parentChild: db.parentChild.filter((pc) => !pc.deletedAt),
      },
      restoredLabel:
        log.action === "SOFT_DELETE"
          ? "Anggota dipulihkan"
          : log.action === "CREATE"
          ? "Penambahan dibatalkan"
          : "Perubahan diurungkan",
    };
  });
}

export async function localSoftDeleteParentChild(
  linkId: string,
  actorLabel: string | null
): Promise<{ removedId: string; changeLogId: string }> {
  return mutateLocalDb((db) => {
    const idx = db.parentChild.findIndex((pc) => pc.id === linkId && !pc.deletedAt);
    if (idx === -1) throw new Error("Relasi tidak ditemukan.");
    const before = db.parentChild[idx];
    const now = new Date().toISOString();
    const after: ParentChildRecord = { ...before, deletedAt: now };
    db.parentChild[idx] = after;
    const changeLogId = crypto.randomUUID();
    db.changeLogs.unshift({
      id: changeLogId,
      entityType: "parent_child",
      entityId: linkId,
      action: "SOFT_DELETE",
      actorLabel,
      beforeSnapshot: before as unknown as Record<string, unknown>,
      afterSnapshot: after as unknown as Record<string, unknown>,
      createdAt: now,
    });
    return { removedId: linkId, changeLogId };
  });
}

export async function localGetHistoryAndDeleted(limit = 30): Promise<{
  logs: ChangeLogRecord[];
  deletedPersons: PersonRecord[];
}> {
  const db = await ensureFile();
  const logs = [...db.changeLogs]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
  const deletedPersons = db.persons
    .filter((p) => Boolean(p.deletedAt))
    .sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? ""));
  return { logs, deletedPersons };
}
