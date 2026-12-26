"use client";

import { useEffect, useState } from "react";
import { IconClose } from "@/components/icons/Icons";
import { useAnimatedUnmount, useRetainedValue } from "@/hooks/use-animated-unmount";
import { MemberQuickEditForm, type PersonFormValues } from "./MemberQuickEditForm";
import { createPersonAction } from "@/actions/person.actions";
import { addRelativeAction } from "@/actions/relation.actions";
import { useFamilyStore } from "@/store/use-family-store";
import type { BroadcastPayload, RelativeRelationKind, UnionStatus } from "@/types/family";

interface QuickAddModalProps {
  onDelta: (delta: BroadcastPayload) => void;
}

const RELATION_TITLE: Record<RelativeRelationKind, string> = {
  parent: "Tambah Orang Tua",
  spouse: "Tambah Pasangan",
  child: "Tambah Anak",
};

export function QuickAddModal({ onDelta }: QuickAddModalProps) {
  const quickAddContext = useFamilyStore((s) => s.quickAddContext);
  const persons = useFamilyStore((s) => s.persons);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);

  const closeQuickAdd = useFamilyStore((s) => s.closeQuickAdd);
  const openPinModal = useFamilyStore((s) => s.openPinModal);
  const applyDelta = useFamilyStore((s) => s.applyDelta);
  const pushUndo = useFamilyStore((s) => s.pushUndo);
  const showToast = useFamilyStore((s) => s.showToast);
  const requestFocusPerson = useFamilyStore((s) => s.requestFocusPerson);

  const { mounted, isExiting } = useAnimatedUnmount(Boolean(quickAddContext), 210);
  const activeContext = useRetainedValue(quickAddContext, mounted);

  const [tab, setTab] = useState<"new" | "existing">("new");
  const [relation, setRelation] = useState<RelativeRelationKind>("child");
  const [existingId, setExistingId] = useState("");
  const [unionStatus, setUnionStatus] = useState<UnionStatus>("MARRIED");
  const [relationType, setRelationType] = useState<"BIOLOGICAL" | "ADOPTED" | "STEP">("BIOLOGICAL");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!quickAddContext) return;
    setTab("new");
    setRelation(quickAddContext.relation ?? "child");
    setExistingId("");
    setUnionStatus("MARRIED");
    setRelationType("BIOLOGICAL");
    setError(null);
  }, [quickAddContext]);

  useEffect(() => {
    if (!quickAddContext) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeQuickAdd();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [quickAddContext, closeQuickAdd]);

  if (!mounted || !activeContext) return null;

  const anchor = activeContext.anchorPersonId
    ? persons.find((p) => p.id === activeContext.anchorPersonId) ?? null
    : null;
  const viewer = persons.find((p) => p.id === viewerPersonId) ?? null;
  const actorLabel = viewer?.nickname || viewer?.fullName || null;

  const availableExisting = persons
    .filter((p) => p.id !== anchor?.id)
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "id"));

  const handleSubmitNew = async (values: PersonFormValues) => {
    setIsSubmitting(true);
    setError(null);
    try {
      if (!anchor) {
        const res = await createPersonAction(values, actorLabel);
        if (!res.ok) {
          if (res.error === "PIN_REQUIRED") {
            openPinModal();
            setError("Masukkan kode keluarga terlebih dahulu untuk menambahkan anggota.");
            return;
          }
          setError(res.error);
          return;
        }
        applyDelta(res.delta, true);
        onDelta(res.delta);
        if (res.changeLogId) {
          pushUndo({
            changeLogId: res.changeLogId,
            label: `Tambah ${res.person.fullName}`,
            timestamp: Date.now(),
          });
        }
        closeQuickAdd();
        requestFocusPerson(res.person.id);
        showToast({
          message: `${res.person.fullName} ditambahkan ke kanvas.`,
          undoChangeLogId: res.changeLogId || undefined,
        });
        return;
      }

      const res = await addRelativeAction({
        anchorPersonId: anchor.id,
        relation,
        unionStatus,
        relationType,
        actorLabel,
        data: values,
      });

      if (!res.ok) {
        if (res.error === "PIN_REQUIRED") {
          openPinModal();
          setError("Masukkan kode keluarga terlebih dahulu untuk menambahkan relasi.");
          return;
        }
        setError(res.error);
        return;
      }
      applyDelta(res.delta, true);
      onDelta(res.delta);
      if (res.changeLogId) {
        pushUndo({
          changeLogId: res.changeLogId,
          label: `Tambah ${res.person.fullName}`,
          timestamp: Date.now(),
        });
      }
      closeQuickAdd();
      requestFocusPerson(res.person.id);
      showToast({
        message: `${res.person.fullName} terhubung ke ${anchor.fullName}.`,
        undoChangeLogId: res.changeLogId || undefined,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConnectExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!anchor || !existingId) {
      setError("Pilih anggota keluarga terlebih dahulu.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await addRelativeAction({
        anchorPersonId: anchor.id,
        relation,
        unionStatus,
        relationType,
        existingPersonId: existingId,
        actorLabel,
      });
      if (!res.ok) {
        if (res.error === "PIN_REQUIRED") {
          openPinModal();
          setError("Masukkan kode keluarga terlebih dahulu untuk menambahkan relasi.");
          return;
        }
        setError(res.error);
        return;
      }
      applyDelta(res.delta, true);
      onDelta(res.delta);
      if (res.changeLogId) {
        pushUndo({
          changeLogId: res.changeLogId,
          label: `Hubungkan ${res.person.fullName}`,
          timestamp: Date.now(),
        });
      }
      closeQuickAdd();
      showToast({
        message: `${res.person.fullName} berhasil dihubungkan.`,
        undoChangeLogId: res.changeLogId || undefined,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`${
        isExiting ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      } fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-5 bg-font/35`}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeQuickAdd();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-add-title"
        className={`${
          isExiting ? "animate-modal-out" : "animate-modal-in"
        } w-full sm:max-w-[460px] max-h-[90dvh] rounded-t-[16px] sm:rounded-[12px] bg-primary hud-whisper border border-font/14 flex flex-col overflow-hidden`}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-font/16 flex items-start justify-between gap-3 shrink-0">
          <div>
            <p className="text-[13px] text-on-surface-subtle">
              {anchor ? `Relasi dari ${anchor.fullName}` : "Kolaborasi Terbuka"}
            </p>
            <h2
              id="quick-add-title"
              className="font-display-editorial text-[20px] font-medium text-font"
            >
              {anchor ? RELATION_TITLE[relation] : "Tambah Anggota Keluarga"}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Tutup form tambah anggota"
            onClick={closeQuickAdd}
            className="w-11 h-11 -mr-2 -mt-1 rounded-[8px] flex items-center justify-center text-font hover:bg-surface-subtle"
          >
            <IconClose size={18} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {anchor && (
            <>
              <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Jenis relasi">
                {(["parent", "spouse", "child"] as RelativeRelationKind[]).map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    role="radio"
                    aria-checked={relation === kind}
                    onClick={() => setRelation(kind)}
                    className={`min-h-[44px] rounded-[8px] border text-[13px] font-medium transition-colors ${
                      relation === kind
                        ? "bg-secondary text-on-secondary border-secondary"
                        : "bg-primary text-font border-font/16 hover:bg-surface-subtle"
                    }`}
                  >
                    {kind === "parent" ? "Orang Tua" : kind === "spouse" ? "Pasangan" : "Anak"}
                  </button>
                ))}
              </div>

              {relation === "spouse" && (
                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-medium text-font">Status Pasangan</span>
                  <select
                    value={unionStatus}
                    onChange={(e) => setUnionStatus(e.target.value as UnionStatus)}
                    className="select-field min-h-[44px] w-full px-3 rounded-[8px] border border-font/14 text-[14px] text-font"
                  >
                    <option value="MARRIED">Menikah</option>
                    <option value="DIVORCED">Bercerai</option>
                    <option value="WIDOWED">Ditinggal Wafat</option>
                    <option value="UNKNOWN">Belum diketahui</option>
                  </select>
                </label>
              )}

              {(relation === "child" || relation === "parent") && (
                <label className="flex flex-col gap-1">
                  <span className="text-[13px] font-medium text-font">Status Kekerabatan</span>
                  <select
                    value={relationType}
                    onChange={(e) =>
                      setRelationType(e.target.value as "BIOLOGICAL" | "ADOPTED" | "STEP")
                    }
                    className="select-field min-h-[44px] w-full px-3 rounded-[8px] border border-font/14 text-[14px] text-font"
                  >
                    <option value="BIOLOGICAL">Kandung</option>
                    <option value="ADOPTED">Angkat</option>
                    <option value="STEP">Tiri</option>
                  </select>
                </label>
              )}

              <div className="grid grid-cols-2 p-0.5 rounded-[8px] bg-surface-subtle border border-font/16">
                <button
                  type="button"
                  aria-pressed={tab === "new"}
                  onClick={() => setTab("new")}
                  className={`min-h-[40px] rounded-[6px] text-[13px] font-medium ${
                    tab === "new" ? "bg-primary text-font border border-font/16" : "text-on-surface-muted"
                  }`}
                >
                  Buat Baru
                </button>
                <button
                  type="button"
                  aria-pressed={tab === "existing"}
                  onClick={() => setTab("existing")}
                  className={`min-h-[40px] rounded-[6px] text-[13px] font-medium ${
                    tab === "existing" ? "bg-primary text-font border border-font/16" : "text-on-surface-muted"
                  }`}
                >
                  Pilih yang Ada
                </button>
              </div>
            </>
          )}

          {anchor && tab === "existing" ? (
            <form onSubmit={handleConnectExisting} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="text-[14px] font-medium text-font">Pilih Anggota</span>
                <select
                  required
                  value={existingId}
                  onChange={(e) => setExistingId(e.target.value)}
                  className="select-field min-h-[44px] w-full px-3 rounded-[8px] border border-font/14 text-[14px] text-font"
                >
                  <option value="">Pilih nama...</option>
                  {availableExisting.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName}
                    </option>
                  ))}
                </select>
              </label>

              {error && (
                <p role="alert" className="text-[13px] font-medium text-secondary">
                  {error}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-font/16">
                <button
                  type="button"
                  onClick={closeQuickAdd}
                  className="min-h-[44px] px-4 rounded-[8px] border border-font/16 text-[14px] font-medium text-font"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-[44px] px-5 rounded-[8px] bg-secondary text-on-secondary text-[14px] font-medium disabled:opacity-50"
                >
                  {isSubmitting ? "Menghubungkan..." : "Hubungkan"}
                </button>
              </div>
            </form>
          ) : (
            <MemberQuickEditForm
              submitLabel={anchor ? "Simpan & Hubungkan" : "Simpan ke Kanvas"}
              isSubmitting={isSubmitting}
              error={error}
              onSubmit={handleSubmitNew}
              onCancel={closeQuickAdd}
            />
          )}
        </div>
      </div>
    </div>
  );
}
