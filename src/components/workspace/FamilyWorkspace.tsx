"use client";

import { useCallback, useEffect, useRef } from "react";
import { FamilyCanvas } from "@/components/canvas/FamilyCanvas";
import { DirectoryView } from "@/components/directory/DirectoryView";
import { MemberDetailPanel } from "@/components/panel/MemberDetailPanel";
import { QuickAddModal } from "@/components/panel/QuickAddModal";
import { PinUnlockModal } from "@/components/modals/PinUnlockModal";
import { HistoryDrawer } from "@/components/modals/HistoryDrawer";
import { KinshipCompareModal } from "@/components/modals/KinshipCompareModal";
import { ExportPosterModal } from "@/components/modals/ExportPosterModal";
import { FloatingBottomDock } from "./FloatingBottomDock";
import { FloatingTopBar } from "./FloatingTopBar";
import { OnboardingHint } from "./OnboardingHint";
import { UndoToast } from "./UndoToast";
import { executeUndoAction } from "@/actions/undo.actions";
import { useRealtimeSync } from "@/hooks/use-realtime-sync";
import { useFamilyStore } from "@/store/use-family-store";
import type { BroadcastPayload, FamilyGraph, StorageMode } from "@/types/family";
import { useState } from "react";

interface FamilyWorkspaceProps {
  initialGraph: FamilyGraph;
  storageMode: StorageMode;
}

export function FamilyWorkspace({ initialGraph, storageMode }: FamilyWorkspaceProps) {
  const hydrate = useFamilyStore((s) => s.hydrate);
  const initClientPreferences = useFamilyStore((s) => s.initClientPreferences);
  const viewMode = useFamilyStore((s) => s.viewMode);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const personsCount = useFamilyStore((s) => s.persons.length);
  const requestFocusPerson = useFamilyStore((s) => s.requestFocusPerson);
  const replaceGraph = useFamilyStore((s) => s.replaceGraph);
  const popUndo = useFamilyStore((s) => s.popUndo);
  const showToast = useFamilyStore((s) => s.showToast);
  const setEditPinState = useFamilyStore((s) => s.setEditPinState);
  const openPinModal = useFamilyStore((s) => s.openPinModal);
  const setViewerPersonId = useFamilyStore((s) => s.setViewerPersonId);

  const [isHydrated, setIsHydrated] = useState(false);
  const [zoom, setZoom] = useState(1);

  const canvasApiRef = useRef<{
    zoomIn: () => void;
    zoomOut: () => void;
    fitAll: () => void;
    focusPerson: (personId: string) => void;
  } | null>(null);

  useEffect(() => {
    hydrate(initialGraph, storageMode);
    initClientPreferences();
    setIsHydrated(true);

    // Hydrate shareable deep-link (?focus=<id>&pov=<id>)
    try {
      const params = new URLSearchParams(window.location.search);
      const povParam = params.get("pov");
      const focusParam = params.get("focus");
      if (povParam && initialGraph.persons.some((p) => p.id === povParam)) {
        setViewerPersonId(povParam);
      }
      if (focusParam && initialGraph.persons.some((p) => p.id === focusParam)) {
        window.setTimeout(() => {
          requestFocusPerson(focusParam);
        }, 120);
      }
    } catch {
      // Ignore invalid URL query params
    }

    fetch("/api/verify-pin")
      .then((r) => r.json())
      .then((data: { required?: boolean; unlocked?: boolean }) => {
        setEditPinState(Boolean(data.required), Boolean(data.unlocked));
      })
      .catch(() => {
        // Keep default unlocked state if check fails
      });
  }, [
    hydrate,
    initClientPreferences,
    initialGraph,
    storageMode,
    setEditPinState,
    setViewerPersonId,
    requestFocusPerson,
  ]);

  const { emitLocalDelta } = useRealtimeSync();

  const handleDelta = useCallback(
    (delta: BroadcastPayload) => {
      emitLocalDelta(delta);
    },
    [emitLocalDelta]
  );

  const handleControlsReady = useCallback(
    (api: {
      zoomIn: () => void;
      zoomOut: () => void;
      fitAll: () => void;
      focusPerson: (personId: string) => void;
    }) => {
      canvasApiRef.current = api;
    },
    []
  );

  const handleUndo = useCallback(
    async (explicitChangeLogId?: string) => {
      const targetId = explicitChangeLogId ?? popUndo()?.changeLogId;
      if (!targetId) {
        showToast({ message: "Tidak ada aksi yang bisa diurungkan." });
        return;
      }
      const res = await executeUndoAction(targetId);
      if (!res.ok) {
        if (res.error === "PIN_REQUIRED") {
          openPinModal();
          showToast({ message: "Masukkan kode keluarga untuk mengurungkan perubahan." });
          return;
        }
        showToast({ message: res.error, tone: "error" });
        return;
      }
      replaceGraph(res.graph);
      handleDelta(res.delta);
      showToast({ message: res.restoredLabel });
    },
    [handleDelta, popUndo, replaceGraph, showToast]
  );

  const handleFocusMe = useCallback(() => {
    if (!viewerPersonId) {
      showToast({
        message: "Pilih nama di 'Sudut Pandang' kanan atas untuk mengunci posisi Anda.",
      });
      return;
    }
    requestFocusPerson(viewerPersonId);
  }, [requestFocusPerson, showToast, viewerPersonId]);

  return (
    <div className="relative w-full h-[100dvh] bg-primary overflow-hidden">
      <FloatingTopBar />
      <OnboardingHint />

      {viewMode === "canvas" ? (
        <main className="w-full h-full">
          {!isHydrated && personsCount === 0 && initialGraph.persons.length > 0 ? (
            <div
              role="status"
              aria-label="Memuat kanvas silsilah"
              className="w-full h-full infinity-canvas-bg flex flex-col items-center justify-center gap-10 p-6"
            >
              <div className="w-[184px] h-[132px] rounded-[12px] bg-primary tile-whisper border border-font/10" />
              <div className="flex flex-row gap-6">
                <div className="w-[184px] h-[132px] rounded-[12px] bg-primary tile-whisper border border-font/10" />
                <div className="hidden sm:block w-[184px] h-[132px] rounded-[12px] bg-primary tile-whisper border border-font/10" />
              </div>
            </div>
          ) : (
            <FamilyCanvas
              onZoomChange={setZoom}
              onControlsReady={handleControlsReady}
            />
          )}
        </main>
      ) : (
        <div className="w-full h-full overflow-y-auto">
          <DirectoryView />
        </div>
      )}

      {viewMode === "canvas" && (
        <FloatingBottomDock
          zoom={zoom}
          onZoomIn={() => canvasApiRef.current?.zoomIn()}
          onZoomOut={() => canvasApiRef.current?.zoomOut()}
          onFitAll={() => canvasApiRef.current?.fitAll()}
          onFocusMe={handleFocusMe}
          onUndo={() => void handleUndo()}
        />
      )}

      <MemberDetailPanel onDelta={handleDelta} />
      <QuickAddModal onDelta={handleDelta} />
      <HistoryDrawer onDelta={handleDelta} />
      <KinshipCompareModal />
      <ExportPosterModal />
      <PinUnlockModal />
      <UndoToast onUndo={(id) => void handleUndo(id)} />
    </div>
  );
}
