import fs from "node:fs/promises";
import path from "node:path";
import { STORAGE_BUCKET } from "@/lib/constants/design-tokens";
import { getSupabaseAdminClient, isSupabaseAdminConfigured } from "./admin";

export interface StorageObjectTarget {
  kind: "supabase" | "local";
  path: string;
}

/**
 * Extracts a safe deletable storage path from either a Supabase Storage public URL
 * or a local `/uploads/<filename>` path. Returns null for external URLs or unsafe paths.
 */
export function extractStorageObjectPath(
  photoUrl: string | null | undefined,
  bucket: string = STORAGE_BUCKET
): StorageObjectTarget | null {
  if (!photoUrl || typeof photoUrl !== "string") return null;
  const trimmed = photoUrl.trim();
  if (!trimmed) return null;

  // Local uploaded file path: strictly a single safe filename inside /uploads/
  if (trimmed.startsWith("/uploads/")) {
    const file = trimmed.slice("/uploads/".length).split("?")[0];
    if (
      !file ||
      file.includes("..") ||
      file.includes("/") ||
      file.includes("\\")
    ) {
      return null;
    }
    return { kind: "local", path: file };
  }

  // Supabase Storage public object URL
  const marker = `/storage/v1/object/public/${bucket}/`;
  const idx = trimmed.indexOf(marker);
  if (idx !== -1) {
    const rawKey = trimmed.slice(idx + marker.length).split("?")[0];
    if (!rawKey) return null;
    try {
      const decoded = decodeURIComponent(rawKey);
      if (decoded.includes("..") || decoded.includes("\\")) return null;
      return { kind: "supabase", path: decoded };
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Best-effort cleanup of replaced or removed member photos in Supabase Storage or local uploads.
 */
export async function cleanupOrphanPhoto(
  oldPhotoUrl: string | null | undefined,
  newPhotoUrl: string | null | undefined
): Promise<void> {
  if (!oldPhotoUrl || oldPhotoUrl === newPhotoUrl) return;
  const target = extractStorageObjectPath(oldPhotoUrl);
  if (!target) return;

  try {
    if (target.kind === "supabase") {
      if (!isSupabaseAdminConfigured()) return;
      const admin = getSupabaseAdminClient();
      if (!admin) return;
      await admin.storage.from(STORAGE_BUCKET).remove([target.path]);
      return;
    }

    const absPath = path.join(process.cwd(), "public", "uploads", target.path);
    await fs.unlink(absPath);
  } catch {
    // Non-fatal: missing files or temporary storage hiccups must never fail user saves
  }
}
