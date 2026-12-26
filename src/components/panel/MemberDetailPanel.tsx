"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { IconClose } from "@/components/icons/Icons";
import { MemberAvatar } from "@/components/shared/MemberAvatar";
import { useAnimatedUnmount, useRetainedValue } from "@/hooks/use-animated-unmount";
import { findKinship } from "@/lib/kinship/relationship-engine";
import { formatLifespan } from "@/lib/utils/date-format";
import { getDeceasedHonorific } from "@/lib/utils/generation-cohort";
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
  const unions = useFamilyStore((s) => s.unions);
  const parentChild = useFamilyStore((s) => s.parentChild);
  const selectedPersonId = useFamilyStore((s) => s.selectedPersonId);
  const panelMode = useFamilyStore((s) => s.panelMode);
  const mobileDetailOpen = useFamilyStore((s) => s.mobileDetailOpen);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const kinshipLocale = useFamilyStore((s) => s.kinshipLocale);
  const conflictState = useFamilyStore((s) => s.conflictState);
  const syncStatus = useFamilyStore((s) => s.syncStatus);
  const viewMode = useFamilyStore((s) => s.viewMode);

  const selectPerson = useFamilyStore((s) => s.selectPerson);
  const setPanelMode = useFamilyStore((s) => s.setPanelMode);
  const setMobileDetailOpen = useFamilyStore((s) => s.setMobileDetailOpen);
  const openQuickAdd = useFamilyStore((s) => s.openQuickAdd);
  const openPinModal = useFamilyStore((s) => s.openPinModal);
  const applyDelta = useFamilyStore((s) => s.applyDelta);
  const pushUndo = useFamilyStore((s) => s.pushUndo);
  const showToast = useFamilyStore((s) => s.showToast);
  const setConflictState = useFamilyStore((s) => s.setConflictState);
  const requestFocusPerson = useFamilyStore((s) => s.requestFocusPerson);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedMobile, setExpandedMobile] = useState(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const dragStartY = useRef<number | null>(null);
  const dragMoved = useRef(false);

  const livePerson = persons.find((p) => p.id === selectedPersonId) ?? null;
  const isOpen = Boolean(livePerson && viewMode === "canvas");
  const { mounted, isExiting } = useAnimatedUnmount(isOpen, 210);
  const person = useRetainedValue(livePerson, mounted);

  const peekOpen = isOpen && !mobileDetailOpen;
  const { mounted: peekMounted, isExiting: peekExiting } = useAnimatedUnmount(peekOpen, 190);

  const viewer = persons.find((p) => p.id === viewerPersonId) ?? null;
  const isOffline = syncStatus === "reconnecting";

  const graph = useMemo(
    () => ({ persons, unions, parentChild }),
    [persons, unions, parentChild]
  );

  const peekKinshipText = useMemo(() => {
    if (!person || !viewerPersonId || viewerPersonId === person.id) return null;
    const res = findKinship(viewerPersonId, person.id, graph, kinshipLocale);
    if (!res) return null;
    if (res.pathPersonIds.length >= 3) {
      const middleId = res.pathPersonIds[1];
      const middle = persons.find((p) => p.id === middleId);
      const via = middle ? middle.nickname?.trim() || middle.fullName.split(" ")[0] : null;
      return via ? `${res.label} · lewat ${via}` : res.label;
    }
    return res.label;
  }, [person, viewerPersonId, graph, kinshipLocale, persons]);

  useEffect(() => {
    setError(null);
    setExpandedMobile(false);
    setDragOffsetY(0);
    setIsDragging(false);
  }, [selectedPersonId, panelMode]);

  useEffect(() => {
    if (!livePerson || viewMode !== "canvas") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (panelMode === "edit") setPanelMode("view");
        else if (mobileDetailOpen) setMobileDetailOpen(false);
        else selectPerson(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [livePerson, panelMode, mobileDetailOpen, selectPerson, setPanelMode, setMobileDetailOpen, viewMode]);

  if (!mounted || !person) return null;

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
        if (res.error === "PIN_REQUIRED") {
          openPinModal();
          setError("Masukkan kode keluarga terlebih dahulu untuk menyimpan perubahan.");
          return;
        }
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
        if (res.error === "PIN_REQUIRED") {
          openPinModal();
          showToast({ message: "Masukkan kode keluarga untuk menghapus data." });
          return;
        }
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

  // Real interactive touch/pointer drag on mobile bottom sheet handle
  const onHandlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartY.current = e.clientY;
    dragMoved.current = false;
    setIsDragging(true);
  };

  const onHandlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartY.current === null) return;
    const dy = e.clientY - dragStartY.current;
    if (Math.abs(dy) > 6) dragMoved.current = true;
    // Allow dragging downward freely to dismiss, slight upward resistance
    setDragOffsetY(dy > 0 ? dy : Math.max(-48, dy * 0.4));
  };

  const onHandlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartY.current === null) return;
    const dy = e.clientY - dragStartY.current;
    dragStartY.current = null;
    setIsDragging(false);

    if (!dragMoved.current) {
      // Simple tap toggles expanded / default height
      setExpandedMobile((v) => !v);
    } else if (dy > 75) {
      if (expandedMobile) setExpandedMobile(false);
      else selectPerson(null);
    } else if (dy < -40) {
      setExpandedMobile(true);
    }
    setDragOffsetY(0);
  };

  const shortCity = person.location ? person.location.split(",")[0].trim() : null;
  const peekMeta = `${formatLifespan(person)}${shortCity ? ` · ${shortCity}` : ""}`;
  const peekSubtitle = peekKinshipText ? `${peekKinshipText} · ${peekMeta}` : peekMeta;

  return (
    <>
      {/* Mobile Portrait Mini Peek Bar (keeps canvas & lineage lines visible) */}
      {peekMounted && (
        <div
          role="region"
          aria-label={`Ringkasan ${person.fullName}`}
          className={`lg:hidden max-lg:[@media(max-height:520px)]:hidden fixed bottom-4 left-3 right-3 z-40 rounded-[12px] bg-primary hud-whisper border border-font/14 px-3.5 py-2.5 flex items-center gap-3 ${
            peekExiting ? "animate-sheet-out pointer-events-none" : "animate-sheet-in"
          }`}
        >
          <MemberAvatar
            fullName={person.fullName}
            photoUrl={person.photoUrl}
            size="sm"
            className={!person.isAlive ? "opacity-85" : ""}
          />
          <button
            type="button"
            onClick={() => setMobileDetailOpen(true)}
            className="flex-1 min-w-0 text-left flex flex-col gap-0.5 py-0.5"
          >
            <span className="font-display-editorial text-[16px] font-semibold leading-[1.2] text-font truncate">
              {!person.isAlive && (
                <span className="text-on-surface-muted font-normal mr-1">
                  {getDeceasedHonorific(person.gender)}
                </span>
              )}
              {person.fullName}
            </span>
            <span className="text-[13px] leading-[1.2] text-on-surface-muted tabular-nums truncate">
              {peekSubtitle}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileDetailOpen(true)}
            className="min-h-[40px] px-3.5 rounded-[8px] bg-secondary text-on-secondary text-[13.5px] font-medium shrink-0 hover:opacity-92 transition-opacity"
          >
            Detail
          </button>
          <button
            type="button"
            aria-label="Tutup pilihan"
            onClick={() => selectPerson(null)}
            className="w-10 h-10 -mr-1 rounded-[8px] flex items-center justify-center text-font hover:bg-btn-hover transition-colors shrink-0"
          >
            <IconClose size={17} />
          </button>
        </div>
      )}

      <aside
        key={person.id}
        aria-label={`Detail ${person.fullName}`}
        style={{
          transform: dragOffsetY !== 0 ? `translate3d(0, ${dragOffsetY}px, 0)` : undefined,
          transition: isDragging ? "none" : "height 260ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        className={`${
          isExiting ? "animate-sheet-out pointer-events-none" : "animate-sheet-in"
        } fixed z-40 bg-primary hud-whisper border border-font/12 ${
          mobileDetailOpen ? "flex" : "hidden lg:flex max-lg:[@media(max-height:520px)]:flex"
        } flex-col overflow-hidden
          left-0 right-0 bottom-0 rounded-t-[16px]
          max-lg:[@media(max-height:520px)]:left-auto max-lg:[@media(max-height:520px)]:top-[78px] max-lg:[@media(max-height:520px)]:right-3 max-lg:[@media(max-height:520px)]:bottom-3 max-lg:[@media(max-height:520px)]:w-[320px] max-lg:[@media(max-height:520px)]:h-auto max-lg:[@media(max-height:520px)]:rounded-[12px]
          lg:rounded-[12px] lg:left-auto lg:top-[76px] lg:right-5 lg:bottom-5 lg:w-[376px]
          ${expandedMobile ? "h-[90dvh]" : "h-[60dvh]"} lg:h-auto`}
      >
      {/* Interactive Mobile Drag Handle (drag down to close, drag up to expand) */}
      <div
        role="button"
        tabIndex={0}
        aria-label={
          expandedMobile
            ? "Geser ke bawah untuk memperkecil atau menutup panel"
            : "Geser ke atas untuk memperluas atau ke bawah untuk menutup panel"
        }
        onPointerDown={onHandlePointerDown}
        onPointerMove={onHandlePointerMove}
        onPointerUp={onHandlePointerUp}
        onPointerCancel={onHandlePointerUp}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setExpandedMobile((v) => !v);
          }
        }}
        className="lg:hidden max-lg:[@media(max-height:520px)]:hidden w-full pt-3 pb-1.5 flex items-center justify-center shrink-0 touch-none cursor-grab active:cursor-grabbing"
      >
        <span className="w-10 h-1.5 rounded-full bg-font/24" aria-hidden="true" />
      </div>

      {/* Hairline Panel Header (single Close button on desktop & landscape; minimal header on mobile portrait) */}
      <div className="px-5 sm:px-6 py-2.5 lg:py-3 border-b hairline-divider flex items-center justify-between gap-2 shrink-0">
        <span className="text-[13px] font-medium text-on-surface-muted">
          {panelMode === "edit" ? "Sunting Data" : "Lembar Keluarga"}
        </span>
        <button
          type="button"
          aria-label="Tutup panel detail"
          onClick={() => selectPerson(null)}
          className="w-10 h-10 -mr-2 rounded-[8px] flex items-center justify-center text-font hover:bg-btn-hover transition-colors"
        >
          <IconClose size={17} />
        </button>
      </div>

      {/* Panel Body with sleek custom scrollbar */}
      <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 sm:py-5 overscroll-contain">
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
    </>
  );
}
