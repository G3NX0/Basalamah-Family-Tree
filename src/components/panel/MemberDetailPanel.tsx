"use client";

import { useEffect, useState } from "react";
import { IconClose } from "@/components/icons/Icons";
import { MemberDetailView } from "./MemberDetailView";
import { MemberQuickEditForm, type PersonFormValues } from "./MemberQuickEditForm";
import { softDeletePersonAction, updatePersonAction } from "@/actions/person.actions";
import { useFamilyStore } from "@/store/use-family-store";
import type { BroadcastPayload, RelativeRelationKind } from "@/types/family";

interface MemberDetailPanelProps {
  onDelta: (delta: BroadcastPayload) => void;
}

export function MemberDetailPanel({ onDelta }: MemberDetailPanelProps) {
  const persons = useFamilyStore((s) => s.persons);
  const selectedPersonId = useFamilyStore((s) => s.selectedPersonId);
  const panelMode = useFamilyStore((s) => s.panelMode);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const conflictState = useFamilyStore((s) => s.conflictState);
  const syncStatus = useFamilyStore((s) => s.syncStatus);
  const viewMode = useFamilyStore((s) => s.viewMode);

  const selectPerson = useFamilyStore((s) => s.selectPerson);
  const setPanelMode = useFamilyStore((s) => s.setPanelMode);
  const openQuickAdd = useFamilyStore((s) => s.openQuickAdd);
  const applyDelta = useFamilyStore((s) => s.applyDelta);
  const pushUndo = useFamilyStore((s) => s.pushUndo);
  const showToast = useFamilyStore((s) => s.showToast);
  const setConflictState = useFamilyStore((s) => s.setConflictState);
  const requestFocusPerson = useFamilyStore((s) => s.requestFocusPerson);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedMobile, setExpandedMobile] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const person = persons.find((p) => p.id === selectedPersonId) ?? null;
  const viewer = persons.find((p) => p.id === viewerPersonId) ?? null;
  const isOffline = syncStatus === "reconnecting";

  useEffect(() => {
    setError(null);
    setExpandedMobile(false);
  }, [selectedPersonId, panelMode]);

  useEffect(() => {
    if (!person || viewMode !== "canvas") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (panelMode === "edit") setPanelMode("view");
        else selectPerson(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [person, panelMode, selectPerson, setPanelMode, viewMode]);

  if (!person || viewMode !== "canvas") return null;

  const handleSave = async (values: PersonFormValues, forceOverwrite = false) => {
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await updatePersonAction({
        personId: person.id,
        expectedVersion: person.version,
        forceOverwrite,
        actorLabel: viewer?.nickname || viewer?.fullName || null,
        data: values,
      });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      if (res.conflict) {
        setConflictState({ personId: person.id, latest: res.latest });
        return;
      }

      applyDelta(res.delta, true);
      onDelta(res.delta);
      setConflictState(null);
      setPanelMode("view");
      if (res.changeLogId) {
        pushUndo({
          changeLogId: res.changeLogId,
          label: `Edit ${res.person.fullName}`,
          timestamp: Date.now(),
        });
      }
      showToast({
        message: `Data ${res.person.fullName} disimpan.`,
        undoChangeLogId: res.changeLogId || undefined,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSoftDelete = async () => {
    setIsSubmitting(true);
    try {
      const res = await softDeletePersonAction(
        person.id,
        viewer?.nickname || viewer?.fullName || null
      );
      if (!res.ok) {
        showToast({ message: res.error, tone: "error" });
        return;
      }
      applyDelta(res.delta, true);
      onDelta(res.delta);
      selectPerson(null);
      if (res.changeLogId) {
        pushUndo({
          changeLogId: res.changeLogId,
          label: `Hapus ${person.fullName}`,
          timestamp: Date.now(),
        });
      }
      showToast({
        message: `${person.fullName} dihapus dari kanvas.`,
        undoChangeLogId: res.changeLogId || undefined,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddRelative = (relation: RelativeRelationKind) => {
    openQuickAdd({ anchorPersonId: person.id, relation });
  };

  const handleLoadLatest = () => {
    if (!conflictState) return;
    applyDelta(
      {
        type: "GRAPH_DELTA",
        mutationId: `refresh-${Date.now()}`,
        source: "local",
        persons: [conflictState.latest],
      },
      true
    );
    setConflictState(null);
    setFormKey((k) => k + 1);
  };

  return (
    <aside
      aria-label={`Detail ${person.fullName}`}
      className={`fixed z-40 bg-primary hud-whisper border border-font/10 flex flex-col overflow-hidden transition-all duration-200
        left-0 right-0 bottom-0 rounded-t-[16px]
        max-lg:[@media(max-height:520px)]:left-auto max-lg:[@media(max-height:520px)]:top-[78px] max-lg:[@media(max-height:520px)]:right-3 max-lg:[@media(max-height:520px)]:bottom-3 max-lg:[@media(max-height:520px)]:w-[320px] max-lg:[@media(max-height:520px)]:h-auto max-lg:[@media(max-height:520px)]:rounded-[12px]
        lg:rounded-[12px] lg:left-auto lg:top-[76px] lg:right-5 lg:bottom-5 lg:w-[376px]
        ${expandedMobile ? "h-[90dvh]" : "h-[62dvh]"} lg:h-auto`}
    >
      {/* Mobile drag handle toggle */}
      <button
        type="button"
        aria-label={expandedMobile ? "Perkecil panel bawah" : "Perluas panel bawah"}
        onClick={() => setExpandedMobile((v) => !v)}
        className="lg:hidden max-lg:[@media(max-height:520px)]:hidden w-full py-2.5 flex items-center justify-center shrink-0"
      >
        <span className="w-10 h-1 rounded-full bg-font/20" aria-hidden="true" />
      </button>

      {/* Hairline Panel Header */}
      <div className="px-6 py-3 border-b hairline-divider flex items-center justify-between gap-2 shrink-0">
        <span className="text-[13px] font-medium text-on-surface-muted">
          {panelMode === "edit" ? "Sunting Data" : "Lembar Keluarga"}
        </span>
        <button
          type="button"
          aria-label="Tutup panel detail"
          onClick={() => selectPerson(null)}
          className="w-11 h-11 -mr-3 rounded-[8px] flex items-center justify-center text-font hover:bg-font/[0.05] transition-colors"
        >
          <IconClose size={17} />
        </button>
      </div>

      {/* Panel Body */}
      <div className="flex-1 overflow-y-auto px-6 py-5">
        {panelMode === "view" ? (
          <MemberDetailView
            person={person}
            isOffline={isOffline}
            onEdit={() => setPanelMode("edit")}
            onAddRelative={handleAddRelative}
            onSoftDelete={handleSoftDelete}
            onSelectPerson={(id) => requestFocusPerson(id)}
          />
        ) : (
          <MemberQuickEditForm
            key={`${person.id}-${formKey}`}
            initial={person}
            submitLabel="Simpan Perubahan"
            isSubmitting={isSubmitting}
            error={error}
            conflictLatest={
              conflictState?.personId === person.id ? conflictState.latest : null
            }
            onLoadLatest={handleLoadLatest}
            onForceOverwrite={(vals) => handleSave(vals, true)}
            onSubmit={(vals) => handleSave(vals, false)}
            onCancel={() => setPanelMode("view")}
          />
        )}
      </div>
    </aside>
  );
}
