import fs from "node:fs";
import path from "node:path";
import { getDb, isDatabaseConfigured } from "./index";
import { createSeedData } from "./local-store";
import { parentChild, persons, unions } from "./schema";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key] && val) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvLocal();
  if (!isDatabaseConfigured()) {
    console.error("ERROR: DATABASE_URL belum diisi di .env.local.");
    process.exit(1);
  }

  const db = getDb();
  const seed = createSeedData();

  await db.transaction(async (tx) => {
    await tx
      .insert(persons)
      .values(
        seed.persons.map((p) => ({
          id: p.id,
          fullName: p.fullName,
          nickname: p.nickname,
          gender: p.gender,
          photoUrl: p.photoUrl,
          birthYear: p.birthYear,
          birthMonth: p.birthMonth,
          birthDay: p.birthDay,
          isAlive: p.isAlive,
          deathYear: p.deathYear,
          deathMonth: p.deathMonth,
          deathDay: p.deathDay,
          location: p.location,
          phone: p.phone,
          version: p.version,
          createdAt: new Date(p.createdAt),
          updatedAt: new Date(p.updatedAt),
          deletedAt: p.deletedAt ? new Date(p.deletedAt) : null,
        }))
      )
      .onConflictDoNothing();

    await tx
      .insert(unions)
      .values(
        seed.unions.map((u) => ({
          id: u.id,
          partner1Id: u.partner1Id,
          partner2Id: u.partner2Id,
          status: u.status,
          marriageYear: u.marriageYear,
          version: u.version,
          createdAt: new Date(u.createdAt),
          updatedAt: new Date(u.updatedAt),
          deletedAt: u.deletedAt ? new Date(u.deletedAt) : null,
        }))
      )
      .onConflictDoNothing();

    await tx
      .insert(parentChild)
      .values(
        seed.parentChild.map((pc) => ({
          id: pc.id,
          unionId: pc.unionId,
          childId: pc.childId,
          relationType: pc.relationType,
          birthOrder: pc.birthOrder,
          createdAt: new Date(pc.createdAt),
          deletedAt: pc.deletedAt ? new Date(pc.deletedAt) : null,
        }))
      )
      .onConflictDoNothing();
  });

  console.log(
    `Seed selesai (idempoten): ${seed.persons.length} persons, ${seed.unions.length} unions, ${seed.parentChild.length} parent_child.`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed gagal:", err);
  process.exit(1);
});
