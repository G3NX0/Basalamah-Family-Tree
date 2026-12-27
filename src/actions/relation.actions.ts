"use server";

import { headers } from "next/headers";
import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import {
  createParentChildRepo,
  createPersonRepo,
  createUnionRepo,
  getFullActiveGraph,
  softDeleteParentChildRepo,
  updateUnionStatusRepo,
} from "@/db/repository";
import { assertEditAuthorized } from "@/lib/auth/edit-pin";
import { broadcastGraphDeltaServer } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/utils/rate-limit";
import { wouldCreateCycle } from "@/lib/validation/cycle-guard";
import { addRelativeInputSchema } from "@/lib/validation/person.schema";
import { z } from "zod";
import type {
  BroadcastPayload,
  ParentChildRecord,
  PersonRecord,
  UnionRecord,
  UnionStatus,
} from "@/types/family";

async function enforceRateLimit(): Promise<string | null> {
  const pinErr = await assertEditAuthorized();
  if (pinErr) return pinErr;

  const h = await headers();
  const ip =
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "local-client";
  const result = checkRateLimit(`rel:${ip}`, 30, 60_000);
  if (!result.allowed) {
    return `Terlalu banyak perubahan dalam waktu singkat. Coba lagi dalam ${result.retryAfterSeconds} detik.`;
  }
  return null;
}

export async function addRelativeAction(rawInput: unknown): Promise<
  | {
      ok: true;
      person: PersonRecord;
      union: UnionRecord;
      parentChild: ParentChildRecord | null;
      changeLogId: string;
      delta: BroadcastPayload;
    }
  | { ok: false; error: string }
> {
  try {
    const limitErr = await enforceRateLimit();
    if (limitErr) return { ok: false, error: limitErr };

    const parsed = addRelativeInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Data relasi belum valid.",
      };
    }

    const {
      anchorPersonId,
      relation,
      unionStatus,
      marriageYear,
      relationType,
      existingPersonId,
      actorLabel,
      data,
    } = parsed.data;

    const graph = await getFullActiveGraph();
    const anchor = graph.persons.find((p) => p.id === anchorPersonId);
    if (!anchor) {
      return { ok: false, error: "Anggota acuan tidak ditemukan." };
    }

    let targetPerson: PersonRecord;
    let mainChangeLogId = "";
    const createdPersons: PersonRecord[] = [];
    const createdUnions: UnionRecord[] = [];
    const createdLinks: ParentChildRecord[] = [];

    if (existingPersonId) {
      const existing = graph.persons.find((p) => p.id === existingPersonId);
      if (!existing) {
        return { ok: false, error: "Anggota yang dipilih tidak ditemukan." };
      }
      if (existing.id === anchorPersonId) {
        return { ok: false, error: "Tidak dapat menghubungkan seseorang dengan dirinya sendiri." };
      }
      targetPerson = existing;
    } else {
      if (!data) {
        return { ok: false, error: "Isi data anggota baru atau pilih anggota yang sudah ada." };
      }
      const created = await createPersonRepo(data, actorLabel);
      targetPerson = created.person;
      mainChangeLogId = created.changeLogId;
      createdPersons.push(targetPerson);
    }

    let resultUnion: UnionRecord;
    let resultPc: ParentChildRecord | null = null;

    if (relation === "spouse") {
      const res = await createUnionRepo(
        {
          partner1Id: anchorPersonId,
          partner2Id: targetPerson.id,
          status: unionStatus,
          marriageYear,
        },
        actorLabel
      );
      resultUnion = res.union;
      if (!mainChangeLogId) mainChangeLogId = res.changeLogId;
      createdUnions.push(resultUnion);
    } else if (relation === "child") {
      if (wouldCreateCycle([anchorPersonId], targetPerson.id, graph)) {
        return {
          ok: false,
          error: "Relasi ini akan membuat silsilah melingkar dan tidak diizinkan.",
        };
      }
      // Prefer existing paired union of anchor, else existing single union, else create single union
      const anchorUnions = graph.unions.filter(
        (u) => u.partner1Id === anchorPersonId || u.partner2Id === anchorPersonId
      );
      const preferred =
        anchorUnions.find((u) => u.partner2Id !== null) ?? anchorUnions[0];

      if (preferred) {
        resultUnion = preferred;
        const parentIds = [preferred.partner1Id, preferred.partner2Id].filter(
          (id): id is string => Boolean(id)
        );
        if (wouldCreateCycle(parentIds, targetPerson.id, graph)) {
          return {
            ok: false,
            error: "Relasi ini akan membuat silsilah melingkar dan tidak diizinkan.",
          };
        }
      } else {
        const resUnion = await createUnionRepo(
          {
            partner1Id: anchorPersonId,
            partner2Id: null,
            status: "UNKNOWN",
            marriageYear: null,
          },
          actorLabel
        );
        resultUnion = resUnion.union;
        createdUnions.push(resultUnion);
      }

      const resPc = await createParentChildRepo(
        {
          unionId: resultUnion.id,
          childId: targetPerson.id,
          relationType,
          birthOrder: null,
        },
        actorLabel
      );
      resultPc = resPc.parentChild;
      if (!mainChangeLogId) mainChangeLogId = resPc.changeLogId;
      createdLinks.push(resultPc);
    } else {
      // relation === "parent"
      if (wouldCreateCycle([targetPerson.id], anchorPersonId, graph)) {
        return {
          ok: false,
          error: "Relasi ini akan membuat silsilah melingkar dan tidak diizinkan.",
        };
      }

      const existingParentLink = graph.parentChild.find((pc) => pc.childId === anchorPersonId);
      if (existingParentLink) {
        const existingUnion = graph.unions.find((u) => u.id === existingParentLink.unionId);
        if (existingUnion && existingUnion.partner2Id === null && existingUnion.partner1Id !== targetPerson.id) {
          // Attach as second parent to existing single-parent union
          const updatedUnion = await createUnionRepo(
            {
              partner1Id: existingUnion.partner1Id,
              partner2Id: targetPerson.id,
              status: "MARRIED",
              marriageYear: null,
            },
            actorLabel
          );
          resultUnion = updatedUnion.union;
          createdUnions.push(resultUnion);
        } else {
          const newUnion = await createUnionRepo(
            {
              partner1Id: targetPerson.id,
              partner2Id: null,
              status: "UNKNOWN",
              marriageYear: null,
            },
            actorLabel
          );
          resultUnion = newUnion.union;
          createdUnions.push(resultUnion);
          const pcRes = await createParentChildRepo(
            {
              unionId: resultUnion.id,
              childId: anchorPersonId,
              relationType,
              birthOrder: null,
            },
            actorLabel
          );
          resultPc = pcRes.parentChild;
          if (!mainChangeLogId) mainChangeLogId = pcRes.changeLogId;
          createdLinks.push(resultPc);
        }
      } else {
        const newUnion = await createUnionRepo(
          {
            partner1Id: targetPerson.id,
            partner2Id: null,
            status: "UNKNOWN",
            marriageYear: null,
          },
          actorLabel
        );
        resultUnion = newUnion.union;
        createdUnions.push(resultUnion);
        const pcRes = await createParentChildRepo(
          {
            unionId: resultUnion.id,
            childId: anchorPersonId,
            relationType,
            birthOrder: null,
          },
          actorLabel
        );
        resultPc = pcRes.parentChild;
        if (!mainChangeLogId) mainChangeLogId = pcRes.changeLogId;
        createdLinks.push(resultPc);
      }
    }

    const delta: BroadcastPayload = {
      type: "GRAPH_DELTA",
      mutationId: crypto.randomUUID(),
      source: "server",
      persons: createdPersons.length > 0 ? createdPersons : undefined,
      unions: createdUnions.length > 0 ? createdUnions : undefined,
      parentChild: createdLinks.length > 0 ? createdLinks : undefined,
    };

    await broadcastGraphDeltaServer(delta);
    revalidatePath("/");

    return {
      ok: true,
      person: targetPerson,
      union: resultUnion,
      parentChild: resultPc,
      changeLogId: mainChangeLogId,
      delta,
    };
  } catch (err) {
    console.error("[addRelativeAction] failed:", err);
    const raw = err instanceof Error ? err.message : "";
    if (raw.startsWith("Failed query:")) {
      return {
        ok: false,
        error: "Koneksi ke database sedang sibuk. Tunggu sebentar lalu coba Simpan lagi.",
      };
    }
    return {
      ok: false,
      error: raw || "Gagal menambahkan relasi.",
    };
  }
}

const updateUnionStatusSchema = z.object({
  unionId: z.string().min(1),
  status: z.enum(["MARRIED", "DIVORCED", "WIDOWED"]),
});

export async function updateUnionStatusAction(
  unionId: string,
  status: UnionStatus,
  actorLabel: string | null = null
): Promise<
  | { ok: true; union: UnionRecord; changeLogId: string; delta: BroadcastPayload }
  | { ok: false; error: string }
> {
  try {
    const limitErr = await enforceRateLimit();
    if (limitErr) return { ok: false, error: limitErr };

    const parsed = updateUnionStatusSchema.safeParse({ unionId, status });
    if (!parsed.success) {
      return { ok: false, error: "Status pernikahan tidak valid." };
    }

    const { union, changeLogId } = await updateUnionStatusRepo(
      parsed.data.unionId,
      parsed.data.status,
      actorLabel
    );
    const delta: BroadcastPayload = {
      type: "GRAPH_DELTA",
      mutationId: crypto.randomUUID(),
      source: "server",
      unions: [union],
    };

    await broadcastGraphDeltaServer(delta);
    revalidatePath("/");
    return { ok: true, union, changeLogId, delta };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Gagal memperbarui status pernikahan.",
    };
  }
}

export async function unlinkParentChildAction(
  linkId: string,
  actorLabel: string | null = null
): Promise<
  | { ok: true; removedId: string; changeLogId: string; delta: BroadcastPayload }
  | { ok: false; error: string }
> {
  try {
    const limitErr = await enforceRateLimit();
    if (limitErr) return { ok: false, error: limitErr };

    const { removedId, changeLogId } = await softDeleteParentChildRepo(linkId, actorLabel);
    const delta: BroadcastPayload = {
      type: "GRAPH_DELTA",
      mutationId: crypto.randomUUID(),
      source: "server",
      removedParentChildIds: [removedId],
    };

    await broadcastGraphDeltaServer(delta);
    revalidatePath("/");
    return { ok: true, removedId, changeLogId, delta };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Gagal memutus relasi.",
    };
  }
}
