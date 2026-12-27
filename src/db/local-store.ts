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

  const mk = (
    num: string,
    fullName: string,
    gender: "M" | "F",
    birthYear: number | null,
    isAlive: boolean,
    location: string | null = null
  ): PersonRecord => ({
    id: id(num),
    fullName,
    nickname: null,
    gender,
    photoUrl: null,
    birthYear,
    birthMonth: null,
    birthDay: null,
    isAlive,
    deathYear: null,
    deathMonth: null,
    deathDay: null,
    location,
    phone: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });

  // Real Bassalamah extended family tree (5 generations, 91 unique persons, 18 unions, 74 parent-child links)
  // Muhammad Bassalamah wives ordered: 1) Aisyah Basewed, 2) Siti Ramlah, 3) Aisyah Bindiab
  const persons: PersonRecord[] = [
    // Gen 1: Root patriarch + 3 wives
    mk("1", "Muhammad Bassalamah", "M", null, false, "Cirebon"),
    mk("57", "Aisyah Basewed", "F", null, false),
    mk("2", "Siti Ramlah", "F", null, false, "Cilimus"),
    mk("58", "Aisyah Bindiab", "F", null, false),

    // Gen 2 (Istri ke-1: Aisyah Basewed - 6 children)
    mk("59", "Salim Bassalamah", "M", null, false),
    mk("60", "Khodijah Bassalamah", "F", null, false),
    mk("61", "Abdullah Bassalamah", "M", null, false),
    mk("62", "Husain Bassalamah", "M", null, false),
    mk("63", "Zaenab Bassalamah", "F", null, false),
    mk("64", "Ali Bassalamah", "M", null, false),

    // Gen 2 (Istri ke-2: Siti Ramlah - 11 children + 9 spouses)
    mk("3", "Umar Bassalamah", "M", 1933, false, "Cirebon"),
    mk("4", "Nung Baisa", "F", null, false),
    mk("5", "Abdul Aziz Bassalmah", "M", 1935, false),
    mk("6", "Latifah Baisa", "F", null, false),
    mk("7", "Saidah Bassalamah", "F", 1937, false),
    mk("8", "Ismail Jawas", "M", null, false),
    mk("9", "Aisyah Bassalamah", "F", 1939, false),
    mk("10", "Umar Bagabas", "M", null, false),
    mk("11", "Faridah Bassalamah", "F", 1941, true),
    mk("12", "Abdullah Bassalamah", "M", null, true), // menantu dari luar
    mk("13", "Faisal Bassalamah", "M", 1943, false),
    mk("65", "Jamilah Ba'mumin", "F", null, true),
    mk("14", "Salmah Bassalamah", "F", 1945, true, "Cilimus"),
    mk("15", "Abdul Kadir Bahaiyan", "M", 1951, false, "Cirebon"),
    mk("16", "Maimunah Bassalamah", "F", 1947, true),
    mk("17", "Zahra Bassalamah", "F", 1949, true),
    mk("18", "Abdurachman Magad", "M", null, true),
    mk("19", "Hasan Bassalamah", "M", 1951, true),
    mk("20", "Asma Bawazir", "F", null, false),
    mk("21", "Zen Bassalamah", "M", 1953, false),
    mk("22", "Anisah Bahabazi", "F", null, true),

    // Gen 2 (Istri ke-3: Aisyah Bindiab - 7 children)
    mk("66", "Ruqayyah Bassalamah", "F", null, false),
    mk("67", "Nur Bassalamah", "F", null, false),
    mk("68", "Nafisah Bassalamah", "F", null, false),
    mk("69", "Faizah Bassalamah", "F", null, false),
    mk("70", "Abdurachman Bassalamah", "M", null, false),
    mk("71", "Su'ud Bassalamah", "M", null, false),
    mk("72", "Faroq Bassalamah", "M", null, true),

    // Gen 3: Grandchildren + spouses
    mk("23", "Helwi Bassalamah", "M", null, true),
    mk("24", "Zakiyah Bassalamah", "F", null, true),
    mk("73", "Aida Bassalamah", "F", null, true),
    mk("74", "Nuraini Bassalamah", "F", null, true),
    mk("75", "Syukri Bassalamah", "M", null, true),
    mk("76", "Fahimah Bassalamah", "F", null, true),
    mk("77", "Khairunisa Bassalamah", "F", null, true),
    mk("25", "Aisyah Jawas", "F", null, true),
    mk("26", "Hisyam Jawas", "M", null, true),
    mk("27", "Latifah Baraja", "F", null, true),
    mk("28", "Najib Jawas", "M", null, true),
    mk("29", "Nurbaiti Bagabas", "F", null, true),
    mk("30", "Yusuf Magad", "M", null, true),
    mk("31", "Soleha Bagabas", "F", null, true),
    mk("78", "Chamimah Bassalamah", "F", null, true),
    mk("79", "Tsurayah Bassalamah", "F", null, true),
    mk("80", "Fatimah Bassalamah", "F", null, true),
    mk("81", "Muhammad Bassalamah", "M", null, true),
    mk("82", "Fitria Bassalamah", "F", null, true),
    mk("83", "Saepudin Bassalamah", "M", null, true),
    mk("84", "Arif Bassalamah", "M", null, true),
    mk("85", "Susan Bassalamah", "F", null, true),
    mk("86", "Fitria Bassalamah", "F", null, true),
    mk("87", "Fahri Bassalamah", "M", null, true),
    mk("32", "Aisyah Bahaiyan", "F", 1979, true, "Madura"),
    mk("33", "Lubnah Bahaiyan", "F", 1981, true, "Cilimus"),
    mk("34", "Muhammad Bahaiyan", "M", 1984, true, "Jakarta Selatan"),
    mk("35", "Fakhrudin Magad", "M", null, true),
    mk("36", "Irfan Magad", "M", null, true),
    mk("37", "Yahya Magad", "M", null, true),
    mk("38", "Hanif Bassalamah", "M", null, true),
    mk("39", "Sumayyah Bassalamah", "F", null, true),
    mk("40", "Yasmin Bassalamah", "F", null, true),
    mk("88", "Ismail Bassalamah", "M", null, true),
    mk("89", "Salman Bassalamah", "M", null, true),
    mk("90", "Khumairah Bassalamah", "F", null, true),
    mk("91", "Laila Bassalamah", "F", null, true),
    mk("41", "Muhammad Shalahuddin", "M", null, true),
    mk("42", "Siti Masyitah", "F", null, true),

    // Gen 4: Great-grandchildren + 1 spouse
    mk("43", "Ahmad Jawas", "M", null, false),
    mk("44", "Rosyid Jawas", "M", null, true),
    mk("45", "Salim Jawas", "M", null, true),
    mk("46", "Siti Sarah", "F", null, true),
    mk("47", "Sulaiman Jawas", "M", null, true),
    mk("48", "Fahmi Magad", "M", null, true),
    mk("49", "Fatimah Baisa", "F", null, true),
    mk("50", "Hanifah Magad", "F", null, true),

    // Gen 5: Great-great-grandchildren
    mk("51", "Muhammad Azzam Jawas", "M", null, true),
    mk("52", "Muhammad Hilmi Jawas", "M", null, true),
    mk("53", "Putri Jasmine Jawas", "F", null, true),
    mk("54", "Shidiq Jawas", "M", null, true),
    mk("55", "Hamzah Jawas", "M", null, true),
    mk("56", "Farhanah Magad", "F", null, true),
  ];

  const unions: UnionRecord[] = [
    // Root patriarch unions ordered: Istri 1 (Aisyah Basewed), Istri 2 (Siti Ramlah), Istri 3 (Aisyah Bindiab)
    { id: id("117"), partner1Id: id("1"), partner2Id: id("57"), status: "WIDOWED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("101"), partner1Id: id("1"), partner2Id: id("2"), status: "WIDOWED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("118"), partner1Id: id("1"), partner2Id: id("58"), status: "WIDOWED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    // Gen 2 unions
    { id: id("102"), partner1Id: id("3"), partner2Id: id("4"), status: "MARRIED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("103"), partner1Id: id("5"), partner2Id: id("6"), status: "MARRIED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("104"), partner1Id: id("7"), partner2Id: id("8"), status: "MARRIED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("105"), partner1Id: id("9"), partner2Id: id("10"), status: "MARRIED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("115"), partner1Id: id("11"), partner2Id: id("12"), status: "MARRIED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("116"), partner1Id: id("13"), partner2Id: id("65"), status: "WIDOWED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("106"), partner1Id: id("14"), partner2Id: id("15"), status: "WIDOWED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("107"), partner1Id: id("17"), partner2Id: id("18"), status: "MARRIED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("108"), partner1Id: id("19"), partner2Id: id("20"), status: "WIDOWED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("109"), partner1Id: id("21"), partner2Id: id("22"), status: "WIDOWED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    // Gen 3 & 4 unions
    { id: id("110"), partner1Id: id("26"), partner2Id: id("27"), status: "MARRIED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("111"), partner1Id: id("29"), partner2Id: id("30"), status: "MARRIED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("112"), partner1Id: id("48"), partner2Id: id("49"), status: "MARRIED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    // Cross-family cousin marriages
    { id: id("113"), partner1Id: id("43"), partner2Id: id("33"), status: "WIDOWED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
    { id: id("114"), partner1Id: id("44"), partner2Id: id("42"), status: "MARRIED", marriageYear: null, version: 1, createdAt: now, updatedAt: now, deletedAt: null },
  ];

  const parentChild: ParentChildRecord[] = [
    // Gen 2 children of Istri ke-1 (Aisyah Basewed, 6)
    { id: id("244"), unionId: id("117"), childId: id("59"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("245"), unionId: id("117"), childId: id("60"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("246"), unionId: id("117"), childId: id("61"), relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: id("247"), unionId: id("117"), childId: id("62"), relationType: "BIOLOGICAL", birthOrder: 4, createdAt: now, deletedAt: null },
    { id: id("248"), unionId: id("117"), childId: id("63"), relationType: "BIOLOGICAL", birthOrder: 5, createdAt: now, deletedAt: null },
    { id: id("249"), unionId: id("117"), childId: id("64"), relationType: "BIOLOGICAL", birthOrder: 6, createdAt: now, deletedAt: null },
    // Gen 2 children of Istri ke-2 (Siti Ramlah, 11)
    { id: id("201"), unionId: id("101"), childId: id("3"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("202"), unionId: id("101"), childId: id("5"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("203"), unionId: id("101"), childId: id("7"), relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: id("204"), unionId: id("101"), childId: id("9"), relationType: "BIOLOGICAL", birthOrder: 4, createdAt: now, deletedAt: null },
    { id: id("205"), unionId: id("101"), childId: id("11"), relationType: "BIOLOGICAL", birthOrder: 5, createdAt: now, deletedAt: null },
    { id: id("207"), unionId: id("101"), childId: id("13"), relationType: "BIOLOGICAL", birthOrder: 6, createdAt: now, deletedAt: null },
    { id: id("208"), unionId: id("101"), childId: id("14"), relationType: "BIOLOGICAL", birthOrder: 7, createdAt: now, deletedAt: null },
    { id: id("209"), unionId: id("101"), childId: id("16"), relationType: "BIOLOGICAL", birthOrder: 8, createdAt: now, deletedAt: null },
    { id: id("210"), unionId: id("101"), childId: id("17"), relationType: "BIOLOGICAL", birthOrder: 9, createdAt: now, deletedAt: null },
    { id: id("211"), unionId: id("101"), childId: id("19"), relationType: "BIOLOGICAL", birthOrder: 10, createdAt: now, deletedAt: null },
    { id: id("212"), unionId: id("101"), childId: id("21"), relationType: "BIOLOGICAL", birthOrder: 11, createdAt: now, deletedAt: null },
    // Gen 2 children of Istri ke-3 (Aisyah Bindiab, 7)
    { id: id("250"), unionId: id("118"), childId: id("66"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("251"), unionId: id("118"), childId: id("67"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("252"), unionId: id("118"), childId: id("68"), relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: id("253"), unionId: id("118"), childId: id("69"), relationType: "BIOLOGICAL", birthOrder: 4, createdAt: now, deletedAt: null },
    { id: id("254"), unionId: id("118"), childId: id("70"), relationType: "BIOLOGICAL", birthOrder: 5, createdAt: now, deletedAt: null },
    { id: id("255"), unionId: id("118"), childId: id("71"), relationType: "BIOLOGICAL", birthOrder: 6, createdAt: now, deletedAt: null },
    { id: id("256"), unionId: id("118"), childId: id("72"), relationType: "BIOLOGICAL", birthOrder: 7, createdAt: now, deletedAt: null },
    // Gen 3 children
    { id: id("213"), unionId: id("103"), childId: id("23"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("214"), unionId: id("103"), childId: id("24"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("257"), unionId: id("103"), childId: id("73"), relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: id("258"), unionId: id("103"), childId: id("74"), relationType: "BIOLOGICAL", birthOrder: 4, createdAt: now, deletedAt: null },
    { id: id("259"), unionId: id("103"), childId: id("75"), relationType: "BIOLOGICAL", birthOrder: 5, createdAt: now, deletedAt: null },
    { id: id("260"), unionId: id("103"), childId: id("76"), relationType: "BIOLOGICAL", birthOrder: 6, createdAt: now, deletedAt: null },
    { id: id("261"), unionId: id("103"), childId: id("77"), relationType: "BIOLOGICAL", birthOrder: 7, createdAt: now, deletedAt: null },
    { id: id("215"), unionId: id("104"), childId: id("25"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("216"), unionId: id("104"), childId: id("26"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("217"), unionId: id("104"), childId: id("28"), relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: id("218"), unionId: id("105"), childId: id("29"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("219"), unionId: id("105"), childId: id("31"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("262"), unionId: id("115"), childId: id("78"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("263"), unionId: id("115"), childId: id("79"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("264"), unionId: id("115"), childId: id("80"), relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: id("265"), unionId: id("115"), childId: id("81"), relationType: "BIOLOGICAL", birthOrder: 4, createdAt: now, deletedAt: null },
    { id: id("266"), unionId: id("115"), childId: id("82"), relationType: "BIOLOGICAL", birthOrder: 5, createdAt: now, deletedAt: null },
    { id: id("267"), unionId: id("116"), childId: id("83"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("268"), unionId: id("116"), childId: id("84"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("269"), unionId: id("116"), childId: id("85"), relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: id("270"), unionId: id("116"), childId: id("86"), relationType: "BIOLOGICAL", birthOrder: 4, createdAt: now, deletedAt: null },
    { id: id("271"), unionId: id("116"), childId: id("87"), relationType: "BIOLOGICAL", birthOrder: 5, createdAt: now, deletedAt: null },
    { id: id("220"), unionId: id("106"), childId: id("32"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("221"), unionId: id("106"), childId: id("33"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("222"), unionId: id("106"), childId: id("34"), relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: id("223"), unionId: id("107"), childId: id("35"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("224"), unionId: id("107"), childId: id("36"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("225"), unionId: id("107"), childId: id("37"), relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: id("226"), unionId: id("108"), childId: id("38"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("227"), unionId: id("108"), childId: id("39"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("228"), unionId: id("108"), childId: id("40"), relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: id("272"), unionId: id("108"), childId: id("88"), relationType: "BIOLOGICAL", birthOrder: 4, createdAt: now, deletedAt: null },
    { id: id("273"), unionId: id("108"), childId: id("89"), relationType: "BIOLOGICAL", birthOrder: 5, createdAt: now, deletedAt: null },
    { id: id("274"), unionId: id("108"), childId: id("90"), relationType: "BIOLOGICAL", birthOrder: 6, createdAt: now, deletedAt: null },
    { id: id("275"), unionId: id("108"), childId: id("91"), relationType: "BIOLOGICAL", birthOrder: 7, createdAt: now, deletedAt: null },
    { id: id("229"), unionId: id("109"), childId: id("41"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("230"), unionId: id("109"), childId: id("42"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    // Gen 4 children
    { id: id("231"), unionId: id("110"), childId: id("43"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("232"), unionId: id("110"), childId: id("44"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("233"), unionId: id("110"), childId: id("45"), relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: id("234"), unionId: id("110"), childId: id("46"), relationType: "BIOLOGICAL", birthOrder: 4, createdAt: now, deletedAt: null },
    { id: id("235"), unionId: id("110"), childId: id("47"), relationType: "BIOLOGICAL", birthOrder: 5, createdAt: now, deletedAt: null },
    { id: id("236"), unionId: id("111"), childId: id("48"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("237"), unionId: id("111"), childId: id("50"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    // Gen 5 children
    { id: id("238"), unionId: id("113"), childId: id("51"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("239"), unionId: id("113"), childId: id("52"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("240"), unionId: id("113"), childId: id("53"), relationType: "BIOLOGICAL", birthOrder: 3, createdAt: now, deletedAt: null },
    { id: id("241"), unionId: id("114"), childId: id("54"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
    { id: id("242"), unionId: id("114"), childId: id("55"), relationType: "BIOLOGICAL", birthOrder: 2, createdAt: now, deletedAt: null },
    { id: id("243"), unionId: id("112"), childId: id("56"), relationType: "BIOLOGICAL", birthOrder: 1, createdAt: now, deletedAt: null },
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

export async function localUpdateUnionStatus(
  unionId: string,
  status: UnionRecord["status"],
  actorLabel: string | null
): Promise<{ union: UnionRecord; changeLogId: string }> {
  return mutateLocalDb((db) => {
    const idx = db.unions.findIndex((u) => u.id === unionId && !u.deletedAt);
    if (idx === -1) {
      throw new Error("Relasi pernikahan tidak ditemukan.");
    }
    const before = db.unions[idx];
    const now = new Date().toISOString();
    const updated: UnionRecord = {
      ...before,
      status,
      version: before.version + 1,
      updatedAt: now,
    };
    db.unions[idx] = updated;
    const changeLogId = crypto.randomUUID();
    db.changeLogs.unshift({
      id: changeLogId,
      entityType: "union",
      entityId: unionId,
      action: "UPDATE",
      actorLabel,
      beforeSnapshot: before as unknown as Record<string, unknown>,
      afterSnapshot: updated as unknown as Record<string, unknown>,
      createdAt: now,
    });
    return { union: updated, changeLogId };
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
