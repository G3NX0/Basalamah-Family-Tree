import { and, desc, eq, isNotNull, isNull, or, sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "./index";
import { changeLogs, parentChild, persons, unions } from "./schema";
import {
  localCreateParentChild,
  localCreatePerson,
  localCreateUnion,
  localExecuteUndo,
  localGetActiveGraph,
  localGetHistoryAndDeleted,
  localRestorePerson,
  localSoftDeleteParentChild,
  localSoftDeletePerson,
  localUpdatePerson,
  localUpdateUnionStatus,
} from "./local-store";
import type {
  ChangeLogRecord,
  FamilyGraph,
  Gender,
  ParentChildRecord,
  ParentChildRelationType,
  PersonRecord,
  StorageMode,
  UnionRecord,
  UnionStatus,
} from "@/types/family";

export function getStorageMode(): StorageMode {
  return isDatabaseConfigured() ? "supabase" : "local";
}

function safeIso(value: Date | string | null | undefined): string {
  if (!value) return new Date().toISOString();
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function mapPerson(row: typeof persons.$inferSelect): PersonRecord {
  return {
    id: row.id,
    fullName: row.fullName,
    nickname: row.nickname,
    gender: (row.gender as Gender) || "OTHER",
    photoUrl: row.photoUrl,
    birthYear: row.birthYear,
    birthMonth: row.birthMonth,
    birthDay: row.birthDay,
    isAlive: row.isAlive,
    deathYear: row.deathYear,
    deathMonth: row.deathMonth,
    deathDay: row.deathDay,
    location: row.location,
    phone: row.phone,
    version: row.version,
    createdAt: safeIso(row.createdAt),
    updatedAt: safeIso(row.updatedAt),
    deletedAt: row.deletedAt ? safeIso(row.deletedAt) : null,
  };
}

function mapUnion(row: typeof unions.$inferSelect): UnionRecord {
  return {
    id: row.id,
    partner1Id: row.partner1Id,
    partner2Id: row.partner2Id,
    status: (row.status as UnionStatus) || "MARRIED",
    marriageYear: row.marriageYear,
    version: row.version,
    createdAt: safeIso(row.createdAt),
    updatedAt: safeIso(row.updatedAt),
    deletedAt: row.deletedAt ? safeIso(row.deletedAt) : null,
  };
}

function mapParentChild(row: typeof parentChild.$inferSelect): ParentChildRecord {
  return {
    id: row.id,
    unionId: row.unionId,
    childId: row.childId,
    relationType: (row.relationType as ParentChildRelationType) || "BIOLOGICAL",
    birthOrder: row.birthOrder,
    createdAt: safeIso(row.createdAt),
    deletedAt: row.deletedAt ? safeIso(row.deletedAt) : null,
  };
}

export async function getFullActiveGraph(): Promise<FamilyGraph> {
  if (!isDatabaseConfigured()) {
    return localGetActiveGraph();
  }
  const db = getDb();
  // Execute sequentially to avoid query pipelining mix-ups on Supabase Supavisor (port 6543, max: 1)
  const personRows = await db.select().from(persons).where(isNull(persons.deletedAt));
  const unionRows = await db.select().from(unions).where(isNull(unions.deletedAt));
  const pcRows = await db.select().from(parentChild).where(isNull(parentChild.deletedAt));
  return {
    persons: personRows.map(mapPerson),
    unions: unionRows.map(mapUnion),
    parentChild: pcRows.map(mapParentChild),
  };
}

export type PersonCreateInput = Omit<
  PersonRecord,
  "id" | "version" | "createdAt" | "updatedAt" | "deletedAt"
>;

export async function createPersonRepo(
  input: PersonCreateInput,
  actorLabel: string | null
): Promise<{ person: PersonRecord; changeLogId: string }> {
  if (!isDatabaseConfigured()) {
    return localCreatePerson(input, actorLabel);
  }
  const db = getDb();
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(persons)
      .values({
        fullName: input.fullName,
        nickname: input.nickname,
        gender: input.gender,
        photoUrl: input.photoUrl,
        birthYear: input.birthYear,
        birthMonth: input.birthMonth,
        birthDay: input.birthDay,
        isAlive: input.isAlive,
        deathYear: input.deathYear,
        deathMonth: input.deathMonth,
        deathDay: input.deathDay,
        location: input.location,
        phone: input.phone,
      })
      .returning();
    const mapped = mapPerson(row);
    const [log] = await tx
      .insert(changeLogs)
      .values({
        entityType: "person",
        entityId: mapped.id,
        action: "CREATE",
        actorLabel,
        beforeSnapshot: null,
        afterSnapshot: mapped as unknown as Record<string, unknown>,
      })
      .returning({ id: changeLogs.id });
    return { person: mapped, changeLogId: log.id };
  });
}

export async function updatePersonRepo(
  personId: string,
  expectedVersion: number,
  forceOverwrite: boolean,
  patch: Partial<PersonCreateInput>,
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
  if (!isDatabaseConfigured()) {
    return localUpdatePerson(personId, expectedVersion, forceOverwrite, patch, actorLabel);
  }
  const db = getDb();
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(persons)
      .where(and(eq(persons.id, personId), isNull(persons.deletedAt)));
    if (!existing) {
      throw new Error("Anggota keluarga tidak ditemukan.");
    }
    if (!forceOverwrite && existing.version !== expectedVersion) {
      return { conflict: true, latest: mapPerson(existing) };
    }

    const updateClause = {
      ...patch,
      version: existing.version + 1,
      updatedAt: new Date(),
    };

    const whereClause = forceOverwrite
      ? and(eq(persons.id, personId), isNull(persons.deletedAt))
      : and(
          eq(persons.id, personId),
          eq(persons.version, expectedVersion),
          isNull(persons.deletedAt)
        );

    const [updated] = await tx.update(persons).set(updateClause).where(whereClause).returning();
    if (!updated) {
      const [latest] = await tx.select().from(persons).where(eq(persons.id, personId));
      return { conflict: true, latest: mapPerson(latest) };
    }

    const beforeMapped = mapPerson(existing);
    const afterMapped = mapPerson(updated);
    const [log] = await tx
      .insert(changeLogs)
      .values({
        entityType: "person",
        entityId: personId,
        action: "UPDATE",
        actorLabel,
        beforeSnapshot: beforeMapped as unknown as Record<string, unknown>,
        afterSnapshot: afterMapped as unknown as Record<string, unknown>,
      })
      .returning({ id: changeLogs.id });
    return {
      conflict: false,
      person: afterMapped,
      changeLogId: log.id,
      previousPhotoUrl: beforeMapped.photoUrl,
    };
  });
}

export async function softDeletePersonRepo(
  personId: string,
  actorLabel: string | null
): Promise<{ person: PersonRecord; changeLogId: string }> {
  if (!isDatabaseConfigured()) {
    return localSoftDeletePerson(personId, actorLabel);
  }
  const db = getDb();
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(persons)
      .where(and(eq(persons.id, personId), isNull(persons.deletedAt)));
    if (!existing) {
      throw new Error("Anggota keluarga tidak ditemukan atau sudah dihapus.");
    }
    const now = new Date();
    const [updated] = await tx
      .update(persons)
      .set({ deletedAt: now, updatedAt: now, version: existing.version + 1 })
      .where(eq(persons.id, personId))
      .returning();

    const beforeMapped = mapPerson(existing);
    const afterMapped = mapPerson(updated);
    const [log] = await tx
      .insert(changeLogs)
      .values({
        entityType: "person",
        entityId: personId,
        action: "SOFT_DELETE",
        actorLabel,
        beforeSnapshot: beforeMapped as unknown as Record<string, unknown>,
        afterSnapshot: afterMapped as unknown as Record<string, unknown>,
      })
      .returning({ id: changeLogs.id });
    return { person: afterMapped, changeLogId: log.id };
  });
}

export async function restorePersonRepo(
  personId: string,
  actorLabel: string | null
): Promise<{ person: PersonRecord; changeLogId: string }> {
  if (!isDatabaseConfigured()) {
    return localRestorePerson(personId, actorLabel);
  }
  const db = getDb();
  return db.transaction(async (tx) => {
    const [existing] = await tx.select().from(persons).where(eq(persons.id, personId));
    if (!existing) {
      throw new Error("Anggota keluarga tidak ditemukan.");
    }
    const now = new Date();
    const [updated] = await tx
      .update(persons)
      .set({ deletedAt: null, updatedAt: now, version: existing.version + 1 })
      .where(eq(persons.id, personId))
      .returning();
    const [log] = await tx
      .insert(changeLogs)
      .values({
        entityType: "person",
        entityId: personId,
        action: "RESTORE",
        actorLabel,
        beforeSnapshot: mapPerson(existing) as unknown as Record<string, unknown>,
        afterSnapshot: mapPerson(updated) as unknown as Record<string, unknown>,
      })
      .returning({ id: changeLogs.id });
    return { person: mapPerson(updated), changeLogId: log.id };
  });
}

export async function createUnionRepo(
  input: Omit<UnionRecord, "id" | "version" | "createdAt" | "updatedAt" | "deletedAt">,
  actorLabel: string | null
): Promise<{ union: UnionRecord; changeLogId: string }> {
  if (!isDatabaseConfigured()) {
    return localCreateUnion(input, actorLabel);
  }
  const db = getDb();
  return db.transaction(async (tx) => {
    if (input.partner2Id) {
      const [existingPair] = await tx
        .select()
        .from(unions)
        .where(
          and(
            isNull(unions.deletedAt),
            or(
              and(eq(unions.partner1Id, input.partner1Id), eq(unions.partner2Id, input.partner2Id)),
              and(eq(unions.partner1Id, input.partner2Id), eq(unions.partner2Id, input.partner1Id))
            )
          )
        );
      if (existingPair) {
        return { union: mapUnion(existingPair), changeLogId: "" };
      }

      const [singleUnion] = await tx
        .select()
        .from(unions)
        .where(
          and(
            isNull(unions.deletedAt),
            eq(unions.partner1Id, input.partner1Id),
            sql`${unions.partner2Id} IS NULL`
          )
        );
      if (singleUnion) {
        const [updated] = await tx
          .update(unions)
          .set({
            partner2Id: input.partner2Id,
            status: input.status,
            marriageYear: input.marriageYear ?? singleUnion.marriageYear,
            version: singleUnion.version + 1,
            updatedAt: new Date(),
          })
          .where(eq(unions.id, singleUnion.id))
          .returning();
        const [log] = await tx
          .insert(changeLogs)
          .values({
            entityType: "union",
            entityId: updated.id,
            action: "UPDATE",
            actorLabel,
            beforeSnapshot: mapUnion(singleUnion) as unknown as Record<string, unknown>,
            afterSnapshot: mapUnion(updated) as unknown as Record<string, unknown>,
          })
          .returning({ id: changeLogs.id });
        return { union: mapUnion(updated), changeLogId: log.id };
      }
    } else {
      const [existingSingle] = await tx
        .select()
        .from(unions)
        .where(
          and(
            isNull(unions.deletedAt),
            eq(unions.partner1Id, input.partner1Id),
            sql`${unions.partner2Id} IS NULL`
          )
        );
      if (existingSingle) {
        return { union: mapUnion(existingSingle), changeLogId: "" };
      }
    }

    const [created] = await tx
      .insert(unions)
      .values({
        partner1Id: input.partner1Id,
        partner2Id: input.partner2Id,
        status: input.status,
        marriageYear: input.marriageYear,
      })
      .returning();
    const mapped = mapUnion(created);
    const [log] = await tx
      .insert(changeLogs)
      .values({
        entityType: "union",
        entityId: mapped.id,
        action: "CREATE",
        actorLabel,
        beforeSnapshot: null,
        afterSnapshot: mapped as unknown as Record<string, unknown>,
      })
      .returning({ id: changeLogs.id });
    return { union: mapped, changeLogId: log.id };
  });
}

export async function updateUnionStatusRepo(
  unionId: string,
  status: UnionStatus,
  actorLabel: string | null
): Promise<{ union: UnionRecord; changeLogId: string }> {
  if (!isDatabaseConfigured()) {
    return localUpdateUnionStatus(unionId, status, actorLabel);
  }
  const db = getDb();
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(unions)
      .where(and(eq(unions.id, unionId), isNull(unions.deletedAt)));
    if (!existing) {
      throw new Error("Relasi pernikahan tidak ditemukan.");
    }
    const [updated] = await tx
      .update(unions)
      .set({
        status,
        version: existing.version + 1,
        updatedAt: new Date(),
      })
      .where(eq(unions.id, unionId))
      .returning();
    const beforeMapped = mapUnion(existing);
    const afterMapped = mapUnion(updated);
    const [log] = await tx
      .insert(changeLogs)
      .values({
        entityType: "union",
        entityId: unionId,
        action: "UPDATE",
        actorLabel,
        beforeSnapshot: beforeMapped as unknown as Record<string, unknown>,
        afterSnapshot: afterMapped as unknown as Record<string, unknown>,
      })
      .returning({ id: changeLogs.id });
    return { union: afterMapped, changeLogId: log.id };
  });
}

export async function createParentChildRepo(
  input: Omit<ParentChildRecord, "id" | "createdAt" | "deletedAt">,
  actorLabel: string | null
): Promise<{ parentChild: ParentChildRecord; changeLogId: string }> {
  if (!isDatabaseConfigured()) {
    return localCreateParentChild(input, actorLabel);
  }
  const db = getDb();
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(parentChild)
      .where(
        and(
          isNull(parentChild.deletedAt),
          eq(parentChild.unionId, input.unionId),
          eq(parentChild.childId, input.childId)
        )
      );
    if (existing) {
      return { parentChild: mapParentChild(existing), changeLogId: "" };
    }
    const [created] = await tx
      .insert(parentChild)
      .values({
        unionId: input.unionId,
        childId: input.childId,
        relationType: input.relationType,
        birthOrder: input.birthOrder,
      })
      .returning();
    const mapped = mapParentChild(created);
    const [log] = await tx
      .insert(changeLogs)
      .values({
        entityType: "parent_child",
        entityId: mapped.id,
        action: "CREATE",
        actorLabel,
        beforeSnapshot: null,
        afterSnapshot: mapped as unknown as Record<string, unknown>,
      })
      .returning({ id: changeLogs.id });
    return { parentChild: mapped, changeLogId: log.id };
  });
}

export async function softDeleteParentChildRepo(
  linkId: string,
  actorLabel: string | null
): Promise<{ removedId: string; changeLogId: string }> {
  if (!isDatabaseConfigured()) {
    return localSoftDeleteParentChild(linkId, actorLabel);
  }
  const db = getDb();
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(parentChild)
      .where(and(eq(parentChild.id, linkId), isNull(parentChild.deletedAt)));
    if (!existing) throw new Error("Relasi tidak ditemukan.");
    const now = new Date();
    const [updated] = await tx
      .update(parentChild)
      .set({ deletedAt: now })
      .where(eq(parentChild.id, linkId))
      .returning();
    const [log] = await tx
      .insert(changeLogs)
      .values({
        entityType: "parent_child",
        entityId: linkId,
        action: "SOFT_DELETE",
        actorLabel,
        beforeSnapshot: mapParentChild(existing) as unknown as Record<string, unknown>,
        afterSnapshot: mapParentChild(updated) as unknown as Record<string, unknown>,
      })
      .returning({ id: changeLogs.id });
    return { removedId: linkId, changeLogId: log.id };
  });
}

export async function executeUndoRepo(changeLogId: string): Promise<{
  graph: FamilyGraph;
  restoredLabel: string;
}> {
  if (!isDatabaseConfigured()) {
    return localExecuteUndo(changeLogId);
  }
  const db = getDb();
  const restoredLabel = await db.transaction(async (tx) => {
    const [log] = await tx
      .select()
      .from(changeLogs)
      .where(eq(changeLogs.id, changeLogId));
    if (!log) throw new Error("Riwayat perubahan tidak ditemukan.");
    const now = new Date();

    if (log.entityType === "person") {
      if (log.action === "CREATE") {
        await tx
          .update(persons)
          .set({ deletedAt: now, updatedAt: now, version: sql`${persons.version} + 1` })
          .where(eq(persons.id, log.entityId));
        return "Penambahan dibatalkan";
      }
      if ((log.action === "UPDATE" || log.action === "SOFT_DELETE") && log.beforeSnapshot) {
        const b = log.beforeSnapshot as unknown as PersonRecord;
        await tx
          .update(persons)
          .set({
            fullName: b.fullName,
            nickname: b.nickname,
            gender: b.gender,
            photoUrl: b.photoUrl,
            birthYear: b.birthYear,
            birthMonth: b.birthMonth,
            birthDay: b.birthDay,
            isAlive: b.isAlive,
            deathYear: b.deathYear,
            deathMonth: b.deathMonth,
            deathDay: b.deathDay,
            location: b.location,
            phone: b.phone,
            deletedAt: null,
            updatedAt: now,
            version: sql`${persons.version} + 1`,
          })
          .where(eq(persons.id, log.entityId));
        return log.action === "SOFT_DELETE" ? "Anggota dipulihkan" : "Perubahan diurungkan";
      }
      if (log.action === "RESTORE") {
        await tx
          .update(persons)
          .set({ deletedAt: now, updatedAt: now, version: sql`${persons.version} + 1` })
          .where(eq(persons.id, log.entityId));
        return "Pemulihan dibatalkan";
      }
    } else if (log.entityType === "union") {
      if (log.action === "CREATE") {
        await tx
          .update(unions)
          .set({ deletedAt: now, updatedAt: now, version: sql`${unions.version} + 1` })
          .where(eq(unions.id, log.entityId));
        return "Relasi pasangan dibatalkan";
      }
      if (log.beforeSnapshot) {
        const b = log.beforeSnapshot as unknown as UnionRecord;
        await tx
          .update(unions)
          .set({
            partner1Id: b.partner1Id,
            partner2Id: b.partner2Id,
            status: b.status,
            marriageYear: b.marriageYear,
            deletedAt: null,
            updatedAt: now,
            version: sql`${unions.version} + 1`,
          })
          .where(eq(unions.id, log.entityId));
        return "Relasi pasangan dipulihkan";
      }
    } else if (log.entityType === "parent_child") {
      if (log.action === "CREATE") {
        await tx
          .update(parentChild)
          .set({ deletedAt: now })
          .where(eq(parentChild.id, log.entityId));
        return "Relasi anak dibatalkan";
      }
      if (log.beforeSnapshot) {
        await tx
          .update(parentChild)
          .set({ deletedAt: null })
          .where(eq(parentChild.id, log.entityId));
        return "Relasi anak dipulihkan";
      }
    }
    return "Perubahan diurungkan";
  });

  const graph = await getFullActiveGraph();
  return { graph, restoredLabel };
}

export async function getHistoryAndDeletedRepo(limit = 30): Promise<{
  logs: ChangeLogRecord[];
  deletedPersons: PersonRecord[];
}> {
  if (!isDatabaseConfigured()) {
    return localGetHistoryAndDeleted(limit);
  }
  const db = getDb();
  const logRows = await db
    .select()
    .from(changeLogs)
    .orderBy(desc(changeLogs.createdAt))
    .limit(limit);
  const deletedRows = await db
    .select()
    .from(persons)
    .where(isNotNull(persons.deletedAt))
    .orderBy(desc(persons.deletedAt));

  const logs: ChangeLogRecord[] = logRows.map((row) => ({
    id: row.id,
    entityType: row.entityType as ChangeLogRecord["entityType"],
    entityId: row.entityId,
    action: row.action as ChangeLogRecord["action"],
    actorLabel: row.actorLabel,
    beforeSnapshot: row.beforeSnapshot,
    afterSnapshot: row.afterSnapshot,
    createdAt: safeIso(row.createdAt),
  }));

  return {
    logs,
    deletedPersons: deletedRows.map(mapPerson),
  };
}
