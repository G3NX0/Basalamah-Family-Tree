import type { Gender } from "@/types/family";

/**
 * Returns the generational cohort label derived strictly from birth year.
 * Returns null when birthYear is missing or invalid.
 */
export function getGenerationCohort(
  birthYear: number | null | undefined
): string | null {
  if (typeof birthYear !== "number" || !Number.isFinite(birthYear)) {
    return null;
  }
  const year = Math.trunc(birthYear);
  if (year < 1850 || year > 2100) return null;
  if (year <= 1945) return "Generasi Silent";
  if (year <= 1964) return "Generasi Boomer";
  if (year <= 1980) return "Generasi X";
  if (year <= 1996) return "Generasi Milenial";
  if (year <= 2012) return "Generasi Z";
  return "Generasi Alpha";
}

/**
 * Returns the respectful Indonesian honorific prefix for deceased members.
 */
export function getDeceasedHonorific(gender: Gender): string {
  if (gender === "M") return "Alm.";
  if (gender === "F") return "Almh.";
  return "Alm./Almh.";
}
