"use server";

import { headers } from "next/headers";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import {
  createPersonRepo,
  restorePersonRepo,
  softDeletePersonRepo,
  updatePersonRepo,
} from "@/db/repository";
import { assertEditAuthorized } from "@/lib/auth/edit-pin";
import { broadcastGraphDeltaServer } from "@/lib/supabase/admin";
import { cleanupOrphanPhoto } from "@/lib/supabase/storage-cleanup";
import { checkRateLimit } from "@/lib/utils/rate-limit";
import {
  personFieldsSchema,
  updatePersonInputSchema,
} from "@/lib/validation/person.schema";
import type { BroadcastPayload, PersonRecord } from "@/types/family";

async function enforceMutationRateLimit(): Promise<string | null> {
  const pinErr = await assertEditAuthorized();
  if (pinErr) return pinErr;

  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "local-client";
  const result = checkRateLimit(`mut:${ip}`, 30, 60_000);
  if (!result.allowed) {
    return `Terlalu banyak perubahan dalam waktu singkat. Coba lagi dalam ${result.retryAfterSeconds} detik.`;
  }
  return null;
}

export async function createPersonAction(
  rawInput: unknown,
  actorLabel: string | null = null
): Promise<
  | { ok: true; person: PersonRecord; changeLogId: string; delta: BroadcastPayload }
  | { ok: false; error: string }
> {
  try {
    const limitErr = await enforceMutationRateLimit();
    if (limitErr) return { ok: false, error: limitErr };

    const parsed = personFieldsSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Data anggota belum valid.",
      };
    }

    const { person, changeLogId } = await createPersonRepo(parsed.data, actorLabel);
    const delta: BroadcastPayload = {
      type: "GRAPH_DELTA",
      mutationId: crypto.randomUUID(),
      source: "server",
      persons: [person],
    };

    await broadcastGraphDeltaServer(delta);
    revalidatePath("/");
    return { ok: true, person, changeLogId, delta };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menyimpan anggota baru.",
    };
  }
}

export async function updatePersonAction(rawInput: unknown): Promise<
  | { ok: true; conflict: false; person: PersonRecord; changeLogId: string; delta: BroadcastPayload }
  | { ok: true; conflict: true; latest: PersonRecord }
  | { ok: false; error: string }
> {
  try {
    const limitErr = await enforceMutationRateLimit();
    if (limitErr) return { ok: false, error: limitErr };

    const parsed = updatePersonInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Data perubahan belum valid.",
      };
    }

    const { personId, expectedVersion, forceOverwrite, actorLabel, data } = parsed.data;
    const result = await updatePersonRepo(
      personId,
      expectedVersion,
      forceOverwrite,
      data,
      actorLabel
    );

    if (result.conflict) {
      return { ok: true, conflict: true, latest: result.latest };
    }

    // Best-effort cleanup of replaced/cleared photo file
    void cleanupOrphanPhoto(result.previousPhotoUrl, result.person.photoUrl);

    const delta: BroadcastPayload = {
      type: "GRAPH_DELTA",
      mutationId: crypto.randomUUID(),
      source: "server",
      persons: [result.person],
    };

    await broadcastGraphDeltaServer(delta);
    revalidatePath("/");
    return {
      ok: true,
      conflict: false,
      person: result.person,
      changeLogId: result.changeLogId,
      delta,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal memperbarui data anggota.",
    };
  }
}

export async function softDeletePersonAction(
  personId: string,
  actorLabel: string | null = null
): Promise<
  | { ok: true; removedPersonId: string; changeLogId: string; delta: BroadcastPayload }
  | { ok: false; error: string }
> {
  try {
    const limitErr = await enforceMutationRateLimit();
    if (limitErr) return { ok: false, error: limitErr };

    const { person, changeLogId } = await softDeletePersonRepo(personId, actorLabel);
    const delta: BroadcastPayload = {
      type: "GRAPH_DELTA",
      mutationId: crypto.randomUUID(),
      source: "server",
      removedPersonIds: [person.id],
    };

    await broadcastGraphDeltaServer(delta);
    revalidatePath("/");
    return { ok: true, removedPersonId: person.id, changeLogId, delta };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal menghapus anggota.",
    };
  }
}

export async function restorePersonAction(
  personId: string,
  actorLabel: string | null = null
): Promise<
  | { ok: true; person: PersonRecord; changeLogId: string; delta: BroadcastPayload }
  | { ok: false; error: string }
> {
  try {
    const limitErr = await enforceMutationRateLimit();
    if (limitErr) return { ok: false, error: limitErr };

    const { person, changeLogId } = await restorePersonRepo(personId, actorLabel);
    const delta: BroadcastPayload = {
      type: "GRAPH_DELTA",
      mutationId: crypto.randomUUID(),
      source: "server",
      persons: [person],
    };

    await broadcastGraphDeltaServer(delta);
    revalidatePath("/");
    return { ok: true, person, changeLogId, delta };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal memulihkan anggota.",
    };
  }
}
