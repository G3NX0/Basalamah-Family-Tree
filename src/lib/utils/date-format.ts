import type { PersonRecord } from "@/types/family";

const MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Ags",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const MONTHS_ID_LONG = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

export function formatPartialDate(
  year: number | null,
  month: number | null,
  day: number | null,
  longMonth = false
): string | null {
  if (!year) return null;
  const list = longMonth ? MONTHS_ID_LONG : MONTHS_ID;
  if (month && month >= 1 && month <= 12) {
    if (day && day >= 1 && day <= 31) {
      return `${day} ${list[month - 1]} ${year}`;
    }
    return `${list[month - 1]} ${year}`;
  }
  return `${year}`;
}

export function formatLifespan(
  person: Pick<
    PersonRecord,
    "birthYear" | "birthMonth" | "birthDay" | "isAlive" | "deathYear" | "deathMonth" | "deathDay"
  >,
  options?: { long?: boolean }
): string {
  const long = options?.long ?? false;
  const birth = formatPartialDate(person.birthYear, person.birthMonth, person.birthDay, long);
  if (!person.isAlive) {
    const death = formatPartialDate(person.deathYear, person.deathMonth, person.deathDay, long);
    if (person.birthYear && person.deathYear && !long) {
      return `${person.birthYear} - ${person.deathYear}`;
    }
    if (birth && death) {
      return `${birth} - ${death}`;
    }
    if (death) return `Wafat ${death}`;
    if (birth) return `${birth} - Wafat`;
    return "Telah berpulang";
  }
  return birth ?? "Tanggal belum diisi";
}

export function compareByBirthDate(a: PersonRecord, b: PersonRecord): number {
  const ya = a.birthYear ?? Number.MAX_SAFE_INTEGER;
  const yb = b.birthYear ?? Number.MAX_SAFE_INTEGER;
  if (ya !== yb) return ya - yb;

  const ma = a.birthMonth ?? Number.MAX_SAFE_INTEGER;
  const mb = b.birthMonth ?? Number.MAX_SAFE_INTEGER;
  if (ma !== mb) return ma - mb;

  const da = a.birthDay ?? Number.MAX_SAFE_INTEGER;
  const db = b.birthDay ?? Number.MAX_SAFE_INTEGER;
  if (da !== db) return da - db;

  return a.createdAt.localeCompare(b.createdAt);
}

export function getInitials(fullName: string): string {
  const cleaned = fullName
    .replace(/\b(H|Hj|R|Dr|Drs|Ir|KH|Ust|Ustadz|Habib|Syarifah)\.\s*/gi, "")
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatWhatsAppUrl(phone: string): string | null {
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.length < 8) return null;
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
}
