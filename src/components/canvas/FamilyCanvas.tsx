"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useViewport,
  type Edge,
  type Node,
} from "@xyflow/react";
import { PersonNode, type PersonFlowNode } from "./PersonNode";
import { UnionNode, type UnionFlowNode } from "./UnionNode";
import { LineageEdge, type LineageFlowEdge } from "./LineageEdge";
import { IconPlus } from "@/components/icons/Icons";
import { LAYOUT_CONSTANTS } from "@/lib/constants/design-tokens";
import { findKinship } from "@/lib/kinship/relationship-engine";
import { computeTreeLayout, type ComputedTreeLayout } from "@/lib/layout/tree-layout";
import { useFamilyStore } from "@/store/use-family-store";
import type { RelativeRelationKind } from "@/types/family";

const nodeTypes = {
  person: PersonNode,
  union: UnionNode,
};

const edgeTypes = {
  lineage: LineageEdge,
};

interface CanvasInnerProps {
  onZoomChange: (zoom: number) => void;
  onControlsReady: (api: {
    zoomIn: () => void;
    zoomOut: () => void;
    fitAll: () => void;
    focusPerson: (personId: string) => void;
  }) => void;
}

function FamilyCanvasInner({ onZoomChange, onControlsReady }: CanvasInnerProps) {
  const { fitView, setCenter, zoomIn, zoomOut } = useReactFlow();
  const { zoom } = useViewport();

  const persons = useFamilyStore((s) => s.persons);
  const unions = useFamilyStore((s) => s.unions);
  const parentChild = useFamilyStore((s) => s.parentChild);
  const selectedPersonId = useFamilyStore((s) => s.selectedPersonId);
  const searchQuery = useFamilyStore((s) => s.searchQuery);
  const searchMatchIds = useFamilyStore((s) => s.searchMatchIds);
  const activeMatchIndex = useFamilyStore((s) => s.activeMatchIndex);
  const rippleNonce = useFamilyStore((s) => s.rippleNonce);
  const focusRequest = useFamilyStore((s) => s.focusRequest);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const kinshipLocale = useFamilyStore((s) => s.kinshipLocale);
  const selectPerson = useFamilyStore((s) => s.selectPerson);
  const openQuickAdd = useFamilyStore((s) => s.openQuickAdd);

  const [layout, setLayout] = useState<ComputedTreeLayout | null>(null);
  const [layoutError, setLayoutError] = useState<string | null>(null);
  const hasInitialFit = useRef(false);

  // Structural hash so pan/zoom/search/selection never trigger re-layout
  const structureHash = useMemo(() => {
    const pIds = persons.map((p) => `${p.id}:${p.gender}:${p.birthYear ?? ""}`).sort().join("|");
    const uIds = unions.map((u) => `${u.id}:${u.partner1Id}:${u.partner2Id ?? ""}:${u.status}`).sort().join("|");
    const pcIds = parentChild.map((pc) => `${pc.id}:${pc.unionId}:${pc.childId}:${pc.birthOrder ?? ""}`).sort().join("|");
    return `${pIds}#${uIds}#${pcIds}`;
  }, [persons, unions, parentChild]);

  useEffect(() => {
    let cancelled = false;
    computeTreeLayout({ persons, unions, parentChild })
      .then((res) => {
        if (cancelled) return;
        setLayout(res);
        setLayoutError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setLayoutError(err instanceof Error ? err.message : "Gagal menghitung tata letak pohon.");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [structureHash]);

  useEffect(() => {
    onZoomChange(zoom);
  }, [zoom, onZoomChange]);

  const positionByPersonId = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    if (!layout) return map;
    for (const p of layout.persons) {
      map.set(p.person.id, { x: p.x, y: p.y });
    }
    return map;
  }, [layout]);

  const focusPerson = useCallback(
    (personId: string) => {
      const pos = positionByPersonId.get(personId);
      if (!pos) return;
      const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;
      const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
      // Offset slightly so selected node is not hidden by right side panel or bottom sheet
      const offsetX = isDesktop && selectedPersonId ? 140 : 0;
      const offsetY = isMobile ? 90 : 0;
      void setCenter(
        pos.x + LAYOUT_CONSTANTS.NODE_WIDTH / 2 + offsetX,
        pos.y + LAYOUT_CONSTANTS.NODE_HEIGHT / 2 + offsetY,
        { zoom: isMobile ? 0.9 : 1.02, duration: 420 }
      );
    },
    [positionByPersonId, selectedPersonId, setCenter]
  );

  const fitAll = useCallback(() => {
    void fitView({ padding: 0.22, duration: 360, maxZoom: 1.15 });
  }, [fitView]);

  useEffect(() => {
    onControlsReady({
      zoomIn: () => void zoomIn({ duration: 180 }),
      zoomOut: () => void zoomOut({ duration: 180 }),
      fitAll,
      focusPerson,
    });
  }, [fitAll, focusPerson, onControlsReady, zoomIn, zoomOut]);

  // Fit once after initial layout calculation
  useEffect(() => {
    if (layout && layout.persons.length > 0 && !hasInitialFit.current) {
      hasInitialFit.current = true;
      const timer = window.setTimeout(() => {
        void fitView({ padding: 0.2, duration: 0, maxZoom: 1 });
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [layout, fitView]);

  // Search Spotlight auto-pan with 220ms debounce
  const activeMatchId = searchMatchIds[activeMatchIndex] ?? null;
  useEffect(() => {
    if (!activeMatchId || !positionByPersonId.has(activeMatchId)) return;
    const timer = window.setTimeout(() => {
      const pos = positionByPersonId.get(activeMatchId);
      if (!pos) return;
      const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
      void setCenter(
        pos.x + LAYOUT_CONSTANTS.NODE_WIDTH / 2,
        pos.y + LAYOUT_CONSTANTS.NODE_HEIGHT / 2 + (isMobile ? 60 : 0),
        { zoom: isMobile ? 0.95 : 1.05, duration: 420 }
      );
    }, 220);
    return () => window.clearTimeout(timer);
  }, [activeMatchId, positionByPersonId, setCenter]);

  // External focus requests (e.g. from Directory "Fokus di Kanvas" or "Fokus Saya")
  useEffect(() => {
    if (!focusRequest) return;
    const timer = window.setTimeout(() => {
      focusPerson(focusRequest.personId);
    }, 80);
    return () => window.clearTimeout(timer);
  }, [focusRequest, focusPerson]);

  // Active kinship path between viewer and selected node
  const activeKinship = useMemo(() => {
    if (!viewerPersonId || !selectedPersonId) return null;
    return findKinship(
      viewerPersonId,
      selectedPersonId,
      { persons, unions, parentChild },
      kinshipLocale
    );
  }, [viewerPersonId, selectedPersonId, persons, unions, parentChild, kinshipLocale]);

  const pathPersonSet = useMemo(
    () => new Set(activeKinship?.pathPersonIds ?? []),
    [activeKinship]
  );
  const pathUnionSet = useMemo(
    () => new Set(activeKinship?.pathUnionIds ?? []),
    [activeKinship]
  );

  const handleSelectNode = useCallback(
    (personId: string) => {
      selectPerson(personId, "view");
    },
    [selectPerson]
  );

  const handleQuickAdd = useCallback(
    (personId: string, relation: RelativeRelationKind) => {
      openQuickAdd({ anchorPersonId: personId, relation });
    },
    [openQuickAdd]
  );

  const isSearchActive = searchQuery.trim().length > 0;
  const searchMatchSet = useMemo(() => new Set(searchMatchIds), [searchMatchIds]);

  const nodes: Node[] = useMemo(() => {
    if (!layout) return [];
    const personNodes: PersonFlowNode[] = layout.persons.map((item) => {
      const p = item.person;
      const isSelected = selectedPersonId === p.id;
      const isSearchMatch = isSearchActive && searchMatchSet.has(p.id);
      const isActiveSearchMatch = isSearchMatch && activeMatchId === p.id;
      return {
        id: p.id,
        type: "person",
        position: { x: item.x, y: item.y },
        draggable: false,
        selectable: false,
        data: {
          person: p,
          isSelected,
          isSearchActive,
          isSearchMatch,
          isActiveSearchMatch,
          rippleNonce,
          isInKinshipPath: pathPersonSet.has(p.id),
          isViewer: viewerPersonId === p.id,
          kinshipLabel: isSelected ? activeKinship?.label ?? null : null,
          onSelect: handleSelectNode,
          onQuickAdd: handleQuickAdd,
        },
      };
    });

    const unionNodes: UnionFlowNode[] = layout.unions.map((uItem) => {
      const u = uItem.union;
      const isActive = pathUnionSet.has(u.id);
      const involvesMatch =
        isSearchMatchInUnion(u.partner1Id, u.partner2Id, searchMatchSet);
      return {
        id: `union:${u.id}`,
        type: "union",
        position: { x: uItem.x, y: uItem.y },
        draggable: false,
        selectable: false,
        data: {
          status: u.status,
          isPair: uItem.isPair,
          isActive,
          isDimmed: isSearchActive && !involvesMatch,
        },
      };
    });

    return [...unionNodes, ...personNodes];
  }, [
    layout,
    selectedPersonId,
    isSearchActive,
    searchMatchSet,
    activeMatchId,
    rippleNonce,
    pathPersonSet,
    pathUnionSet,
    viewerPersonId,
    activeKinship,
    handleSelectNode,
    handleQuickAdd,
  ]);

  const edges: Edge[] = useMemo(() => {
    if (!layout) return [];
    const personPos = new Map(layout.persons.map((p) => [p.person.id, p]));
    const out: LineageFlowEdge[] = [];

    for (const uItem of layout.unions) {
      const u = uItem.union;
      const p1 = personPos.get(u.partner1Id);
      const p2 = u.partner2Id ? personPos.get(u.partner2Id) : undefined;
      const isActive = pathUnionSet.has(u.id);
      const isDashed = u.status === "DIVORCED" || u.status === "WIDOWED";
      const touchesMatch =
        searchMatchSet.has(u.partner1Id) ||
        Boolean(u.partner2Id && searchMatchSet.has(u.partner2Id));
      const isDimmed = isSearchActive && !touchesMatch;

      if (p1 && p2) {
        const p1Left = p1.x <= p2.x;
        const leftId = p1Left ? u.partner1Id : u.partner2Id!;
        const rightId = p1Left ? u.partner2Id! : u.partner1Id;

        out.push({
          id: `e-m1:${u.id}`,
          type: "lineage",
          source: leftId,
          sourceHandle: "right-s",
          target: `union:${u.id}`,
          targetHandle: "left",
          data: { isActive, isDimmed, isDashed, kind: "marriage" },
        });
        out.push({
          id: `e-m2:${u.id}`,
          type: "lineage",
          source: rightId,
          sourceHandle: "left-s",
          target: `union:${u.id}`,
          targetHandle: "right",
          data: { isActive, isDimmed, isDashed, kind: "marriage" },
        });
      } else if (p1) {
        out.push({
          id: `e-ms:${u.id}`,
          type: "lineage",
          source: u.partner1Id,
          sourceHandle: "bottom",
          target: `union:${u.id}`,
          targetHandle: "top",
          data: { isActive, isDimmed, isDashed: false, kind: "marriage" },
        });
      }
    }

    for (const pc of parentChild) {
      const union = layout.unions.find((u) => u.union.id === pc.unionId)?.union;
      if (!union) continue;
      if (!personPos.has(pc.childId)) continue;
      const isActive = pathUnionSet.has(union.id) && pathPersonSet.has(pc.childId);
      const touchesMatch =
        searchMatchSet.has(pc.childId) ||
        searchMatchSet.has(union.partner1Id) ||
        Boolean(union.partner2Id && searchMatchSet.has(union.partner2Id));
      const isDimmed = isSearchActive && !touchesMatch;

      out.push({
        id: `e-pc:${pc.id}`,
        type: "lineage",
        source: `union:${union.id}`,
        sourceHandle: "bottom",
        target: pc.childId,
        targetHandle: "top",
        data: {
          isActive,
          isDimmed,
          isDashed: pc.relationType === "ADOPTED",
          kind: "parent-child",
        },
      });
    }

    return out;
  }, [layout, parentChild, pathUnionSet, pathPersonSet, isSearchActive, searchMatchSet]);

  if (persons.length === 0) {
    return (
      <div className="w-full h-full canvas-dot-surface flex items-center justify-center p-6">
        <div className="w-full max-w-[380px] rounded-[12px] bg-primary border border-font/16 p-6 flex flex-col gap-4">
          <h2 className="font-display-editorial text-[24px] font-medium leading-[1.2] text-font">
            Mulai Pohon Keluarga
          </h2>
          <p className="text-[15px] leading-[1.5] text-on-surface-muted">
            Belum ada anggota yang tercatat. Tambahkan satu anggota pertama untuk mulai menyusun silsilah bersama keluarga besar.
          </p>
          <button
            type="button"
            onClick={() => openQuickAdd({ anchorPersonId: null, relation: null })}
            className="min-h-[48px] px-4 py-2.5 rounded-[8px] bg-secondary text-primary font-medium text-[15px] inline-flex items-center justify-center gap-2 hover:opacity-92 transition-opacity"
          >
            <IconPlus size={18} />
            <span>Tambah Anggota Pertama</span>
          </button>
        </div>
      </div>
    );
  }

  if (layoutError) {
    return (
      <div className="w-full h-full canvas-dot-surface flex items-center justify-center p-6">
        <div className="w-full max-w-[400px] rounded-[12px] bg-primary border border-font/16 p-6 flex flex-col gap-3">
          <h2 className="font-display-editorial text-[22px] font-medium text-font">
            Gagal Menata Pohon
          </h2>
          <p className="text-[14px] text-on-surface-muted">{layoutError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-4 py-2 rounded-[8px] bg-secondary text-primary text-[14px] font-medium"
          >
            Muat Ulang Halaman
          </button>
        </div>
      </div>
    );
  }

  if (!layout) {
    return (
      <div
        role="status"
        aria-label="Memuat kanvas silsilah"
        className="w-full h-full canvas-dot-surface flex flex-col items-center justify-center gap-8 p-6"
      >
        <div className="w-[224px] h-[92px] rounded-[12px] bg-surface-subtle border border-font/16" />
        <div className="flex flex-col sm:flex-row gap-6">
          <div className="w-[224px] h-[92px] rounded-[12px] bg-surface-subtle border border-font/16" />
          <div className="hidden sm:block w-[224px] h-[92px] rounded-[12px] bg-surface-subtle border border-font/16" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full canvas-dot-surface">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        minZoom={0.25}
        maxZoom={2}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        onPaneClick={() => selectPerson(null)}
        panOnDrag
        zoomOnScroll
        zoomOnPinch
        preventScrolling
        proOptions={{ hideAttribution: true }}
      />
    </div>
  );
}

function isSearchMatchInUnion(
  p1: string,
  p2: string | null,
  matchSet: Set<string>
): boolean {
  return matchSet.has(p1) || Boolean(p2 && matchSet.has(p2));
}

export interface FamilyCanvasProps {
  onZoomChange: (zoom: number) => void;
  onControlsReady: (api: {
    zoomIn: () => void;
    zoomOut: () => void;
    fitAll: () => void;
    focusPerson: (personId: string) => void;
  }) => void;
}

export function FamilyCanvas(props: FamilyCanvasProps) {
  return (
    <ReactFlowProvider>
      <FamilyCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
