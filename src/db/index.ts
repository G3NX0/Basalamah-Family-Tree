import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

const globalForDb = globalThis as unknown as {
  pgClient?: ReturnType<typeof postgres>;
};

export function getDb() {
  if (!isDatabaseConfigured()) {
    throw new Error("DATABASE_URL is not configured.");
  }
  const client =
    globalForDb.pgClient ??
    postgres(process.env.DATABASE_URL!, {
      prepare: false, // Required for Supabase Supavisor transaction pooler (port 6543)
      max: process.env.NODE_ENV === "production" ? 1 : 5,
      idle_timeout: 20,
      connect_timeout: 10,
    });
  globalForDb.pgClient = client;
  return drizzle(client, { schema });
}
