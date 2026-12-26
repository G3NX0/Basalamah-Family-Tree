import { z } from "zod";

const nullableInt = (min: number, max: number) =>
  z
    .union([z.number().int().min(min).max(max), z.null(), z.undefined()])
    .optional()
    .transform((v) => (typeof v === "number" && Number.isFinite(v) ? v : null));

const nullableTrimmed = (max: number) =>
  z
    .union([z.string().max(max), z.null(), z.undefined()])
    .optional()
    .transform((v) => {
      if (typeof v !== "string") return null;
      const trimmed = v.trim();
      return trimmed.length > 0 ? trimmed : null;
    });

const photoUrlSchema = z
  .union([z.string().max(1000), z.null(), z.undefined()])
  .optional()
  .transform((v) => {
    if (typeof v !== "string") return null;
    const trimmed = v.trim();
    if (!trimmed) return null;
    // Allow relative local upload paths (/uploads/...) or https URLs
    if (trimmed.startsWith("/uploads/") || trimmed.startsWith("https://")) {
      return trimmed;
    }
    if (trimmed.startsWith("http://localhost") || trimmed.startsWith("http://127.0.0.1")) {
      return trimmed;
    }
    return null;
  });

export const personFieldsSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(1, "Nama lengkap wajib diisi.")
      .max(120, "Nama lengkap maksimal 120 karakter."),
    nickname: nullableTrimmed(60),
    gender: z.enum(["M", "F", "OTHER"]).default("OTHER"),
    photoUrl: photoUrlSchema,
    birthYear: nullableInt(1800, 2100),
    birthMonth: nullableInt(1, 12),
    birthDay: nullableInt(1, 31),
    isAlive: z.boolean().default(true),
    deathYear: nullableInt(1800, 2100),
    deathMonth: nullableInt(1, 12),
    deathDay: nullableInt(1, 31),
    location: nullableTrimmed(120),
    phone: nullableTrimmed(30),
  })
  .superRefine((data, ctx) => {
    if (data.birthMonth !== null && data.birthYear === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["birthYear"],
        message: "Tahun lahir wajib diisi jika bulan lahir diisi.",
      });
    }
    if (data.birthDay !== null && data.birthMonth === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["birthMonth"],
        message: "Bulan lahir wajib diisi jika tanggal lahir diisi.",
      });
    }
    if (data.deathMonth !== null && data.deathYear === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["deathYear"],
        message: "Tahun wafat wajib diisi jika bulan wafat diisi.",
      });
    }
    if (data.deathDay !== null && data.deathMonth === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["deathMonth"],
        message: "Bulan wafat wajib diisi jika tanggal wafat diisi.",
      });
    }
    if (
      !data.isAlive &&
      data.birthYear !== null &&
      data.deathYear !== null &&
      data.deathYear < data.birthYear
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["deathYear"],
        message: "Tahun wafat tidak boleh lebih awal dari tahun lahir.",
      });
    }
  });

export const updatePersonInputSchema = z.object({
  personId: z.string().uuid(),
  expectedVersion: z.number().int().min(1),
  forceOverwrite: z.boolean().optional().default(false),
  actorLabel: nullableTrimmed(80),
  data: personFieldsSchema,
});

export const addRelativeInputSchema = z.object({
  anchorPersonId: z.string().uuid(),
  relation: z.enum(["parent", "spouse", "child"]),
  unionStatus: z.enum(["MARRIED", "DIVORCED", "WIDOWED", "UNKNOWN"]).optional().default("MARRIED"),
  marriageYear: nullableInt(1800, 2100),
  relationType: z.enum(["BIOLOGICAL", "ADOPTED", "STEP"]).optional().default("BIOLOGICAL"),
  existingPersonId: z.string().uuid().optional().nullable(),
  actorLabel: nullableTrimmed(80),
  data: personFieldsSchema.optional(),
});
