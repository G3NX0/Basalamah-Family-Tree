"use server";

import { revalidatePath } from "next/cache";
import crypto from "node:crypto";
import { executeUndoRepo } from "@/db/repository";
import { assertEditAuthorized } from "@/lib/auth/edit-pin";
import { broadcastGraphDeltaServer } from "@/lib/supabase/admin";
import type { BroadcastPayload, FamilyGraph } from "@/types/family";

export async function executeUndoAction(changeLogId: string): Promise<
  | { ok: true; graph: FamilyGraph; restoredLabel: string; delta: BroadcastPayload }
  | { ok: false; error: string }
> {
  try {
    const pinErr = await assertEditAuthorized();
    if (pinErr) return { ok: false, error: pinErr };

    if (!changeLogId) {
      return { ok: false, error: "Tidak ada aksi yang bisa diurungkan." };
    }
    const { graph, restoredLabel } = await executeUndoRepo(changeLogId);
    const delta: BroadcastPayload = {
      type: "GRAPH_DELTA",
      mutationId: crypto.randomUUID(),
      source: "server",
      persons: graph.persons,
      unions: graph.unions,
      parentChild: graph.parentChild,
    };

    await broadcastGraphDeltaServer(delta);
    revalidatePath("/");
    return { ok: true, graph, restoredLabel, delta };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal mengurungkan perubahan.",
    };
  }
}
