import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const persons = pgTable(
  "persons",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    fullName: varchar("full_name", { length: 120 }).notNull(),
    nickname: varchar("nickname", { length: 60 }),
    gender: varchar("gender", { length: 10 }).notNull().default("OTHER"),
    photoUrl: text("photo_url"),
    birthYear: smallint("birth_year"),
    birthMonth: smallint("birth_month"),
    birthDay: smallint("birth_day"),
    isAlive: boolean("is_alive").notNull().default(true),
    deathYear: smallint("death_year"),
    deathMonth: smallint("death_month"),
    deathDay: smallint("death_day"),
    location: varchar("location", { length: 120 }),
    phone: varchar("phone", { length: 30 }),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    check("chk_persons_gender", sql`${table.gender} IN ('M', 'F', 'OTHER')`),
    check("chk_persons_birth_year", sql`${table.birthYear} IS NULL OR (${table.birthYear} BETWEEN 1800 AND 2100)`),
    check("chk_persons_birth_month", sql`${table.birthMonth} IS NULL OR (${table.birthMonth} BETWEEN 1 AND 12)`),
    check("chk_persons_birth_day", sql`${table.birthDay} IS NULL OR (${table.birthDay} BETWEEN 1 AND 31)`),
    check("chk_persons_birth_month_req_year", sql`${table.birthMonth} IS NULL OR ${table.birthYear} IS NOT NULL`),
    check("chk_persons_birth_day_req_month", sql`${table.birthDay} IS NULL OR ${table.birthMonth} IS NOT NULL`),
    check("chk_persons_death_year", sql`${table.deathYear} IS NULL OR (${table.deathYear} BETWEEN 1800 AND 2100)`),
    check("chk_persons_death_month", sql`${table.deathMonth} IS NULL OR (${table.deathMonth} BETWEEN 1 AND 12)`),
    check("chk_persons_death_day", sql`${table.deathDay} IS NULL OR (${table.deathDay} BETWEEN 1 AND 31)`),
    check("chk_persons_death_month_req_year", sql`${table.deathMonth} IS NULL OR ${table.deathYear} IS NOT NULL`),
    check("chk_persons_death_day_req_month", sql`${table.deathDay} IS NULL OR ${table.deathMonth} IS NOT NULL`),
    index("idx_persons_active")
      .on(table.id)
      .where(sql`${table.deletedAt} IS NULL`),
  ]
);

export const unions = pgTable(
  "unions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    partner1Id: uuid("partner1_id")
      .notNull()
      .references(() => persons.id),
    partner2Id: uuid("partner2_id").references(() => persons.id),
    status: varchar("status", { length: 20 }).notNull().default("MARRIED"),
    marriageYear: smallint("marriage_year"),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    check("chk_unions_status", sql`${table.status} IN ('MARRIED', 'DIVORCED', 'WIDOWED', 'UNKNOWN')`),
    check("chk_unions_distinct_partners", sql`${table.partner2Id} IS NULL OR ${table.partner1Id} <> ${table.partner2Id}`),
    uniqueIndex("idx_unions_unique_pair")
      .on(
        sql`LEAST(${table.partner1Id}, ${table.partner2Id})`,
        sql`GREATEST(${table.partner1Id}, ${table.partner2Id})`
      )
      .where(sql`${table.partner2Id} IS NOT NULL AND ${table.deletedAt} IS NULL`),
    index("idx_unions_p1")
      .on(table.partner1Id)
      .where(sql`${table.deletedAt} IS NULL`),
    index("idx_unions_p2")
      .on(table.partner2Id)
      .where(sql`${table.deletedAt} IS NULL`),
  ]
);

export const parentChild = pgTable(
  "parent_child",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    unionId: uuid("union_id")
      .notNull()
      .references(() => unions.id),
    childId: uuid("child_id")
      .notNull()
      .references(() => persons.id),
    relationType: varchar("relation_type", { length: 20 }).notNull().default("BIOLOGICAL"),
    birthOrder: smallint("birth_order"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    check("chk_pc_relation_type", sql`${table.relationType} IN ('BIOLOGICAL', 'ADOPTED', 'STEP')`),
    uniqueIndex("idx_parent_child_unique")
      .on(table.unionId, table.childId)
      .where(sql`${table.deletedAt} IS NULL`),
    index("idx_pc_union")
      .on(table.unionId)
      .where(sql`${table.deletedAt} IS NULL`),
    index("idx_pc_child")
      .on(table.childId)
      .where(sql`${table.deletedAt} IS NULL`),
  ]
);

export const changeLogs = pgTable(
  "change_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    entityType: varchar("entity_type", { length: 20 }).notNull(),
    entityId: uuid("entity_id").notNull(),
    action: varchar("action", { length: 20 }).notNull(),
    actorLabel: varchar("actor_label", { length: 80 }),
    beforeSnapshot: jsonb("before_snapshot").$type<Record<string, unknown> | null>(),
    afterSnapshot: jsonb("after_snapshot").$type<Record<string, unknown> | null>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("chk_change_logs_entity_type", sql`${table.entityType} IN ('person', 'union', 'parent_child')`),
    check("chk_change_logs_action", sql`${table.action} IN ('CREATE', 'UPDATE', 'SOFT_DELETE', 'RESTORE')`),
    index("idx_change_logs_recent").on(table.createdAt.desc()),
  ]
);
