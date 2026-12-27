"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useViewport,
  type Edge,
  type Node,
} from "@xyflow/react";
import { PersonNode, type PersonFlowNode, type PortalSpouseLink } from "./PersonNode";
import { UnionNode, type UnionFlowNode } from "./UnionNode";
import { LineageEdge, type LineageFlowEdge } from "./LineageEdge";
import { IconPlus } from "@/components/icons/Icons";
import { LAYOUT_CONSTANTS, STORAGE_KEYS } from "@/lib/constants/design-tokens";
import { findKinship } from "@/lib/kinship/relationship-engine";
import { computeCollapsedGraph } from "@/lib/layout/branch-collapse";
import { computeUnionBusOffsets } from "@/lib/layout/bus-lanes";
import {
  findPrimaryHubBranches,
  isDescendantOfUnion,
} from "@/lib/layout/hub-branches";
import { type ComputedTreeLayout } from "@/lib/layout/tree-layout";
import { computeTreeLayoutOffThread } from "@/lib/layout/tree-layout-client";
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
  const { setCenter, setViewport, zoomIn, zoomOut } = useReactFlow();
  const { zoom } = useViewport();
  const isCompactZoom = zoom < 0.42;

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
  const theme = useFamilyStore((s) => s.theme);
  const selectPerson = useFamilyStore((s) => s.selectPerson);
  const openQuickAdd = useFamilyStore((s) => s.openQuickAdd);
  const collapsedUnionIds = useFamilyStore((s) => s.collapsedUnionIds);
  const toggleUnionCollapse = useFamilyStore((s) => s.toggleUnionCollapse);
  const setCollapsedUnionIds = useFamilyStore((s) => s.setCollapsedUnionIds);
  const expandAllBranches = useFamilyStore((s) => s.expandAllBranches);
  const compareHighlight = useFamilyStore((s) => s.compareHighlight);

  const [layout, setLayout] = useState<ComputedTreeLayout | null>(null);
  const [layoutError, setLayoutError] = useState<string | null>(null);
  const hasInitialFit = useRef(false);
  const hasInitialSmartCollapse = useRef(false);

  const graph = useMemo(
    () => ({ persons, unions, parentChild }),
    [persons, unions, parentChild]
  );

  const hubBranches = useMemo(() => findPrimaryHubBranches(graph), [graph]);

  // Smart default collapse (once on initial load) so 3-wife trees start readable instead of 7,600px wide.
  useEffect(() => {
    if (hasInitialSmartCollapse.current || hubBranches.length < 3) return;
    hasInitialSmartCollapse.current = true;

    let preferredUnionId: string | null = null;
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const targetId = params.get("focus") || params.get("pov") || viewerPersonId;
      if (targetId) {
        const match = hubBranches.find((b) =>
          isDescendantOfUnion(graph, b.unionId, targetId)
        );
        if (match) preferredUnionId = match.unionId;
      }
    }

    if (!preferredUnionId) {
      const largest = [...hubBranches].sort(
        (a, b) => b.descendantCount - a.descendantCount
      )[0];
      preferredUnionId = largest.unionId;
    }

    const toCollapse = hubBranches
      .filter((b) => b.unionId !== preferredUnionId)
      .map((b) => b.unionId);
    setCollapsedUnionIds(toCollapse);
  }, [graph, hubBranches, viewerPersonId, setCollapsedUnionIds]);

  const { visibleGraph, hiddenCountByUnionId, childCountByUnionId } = useMemo(
    () => computeCollapsedGraph(graph, new Set(collapsedUnionIds)),
    [graph, collapsedUnionIds]
  );

  // Structural hash so pan/zoom/search/selection never trigger re-layout
  const structureHash = useMemo(() => {
    const pIds = visibleGraph.persons.map((p) => `${p.id}:${p.gender}:${p.birthYear ?? ""}`).sort().join("|");
    const uIds = visibleGraph.unions.map((u) => `${u.id}:${u.partner1Id}:${u.partner2Id ?? ""}:${u.status}`).sort().join("|");
    const pcIds = visibleGraph.parentChild.map((pc) => `${pc.id}:${pc.unionId}:${pc.childId}:${pc.birthOrder ?? ""}`).sort().join("|");
    return `${pIds}#${uIds}#${pcIds}`;
  }, [visibleGraph]);

  useEffect(() => {
    let cancelled = false;
    const delayMs = hasInitialFit.current ? 150 : 0;
    const timer = window.setTimeout(() => {
      computeTreeLayoutOffThread(visibleGraph)
        .then((res) => {
          if (cancelled) return;
          setLayout(res);
          setLayoutError(null);
        })
        .catch((err) => {
          if (cancelled) return;
          setLayoutError(
            err instanceof Error ? err.message : "Gagal menghitung tata letak pohon."
          );
        });
    }, delayMs);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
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
      if (!p.isGhost) {
        map.set(p.person.id, { x: p.x, y: p.y });
      }
    }
    return map;
  }, [layout]);

  const focusPerson = useCallback(
    (personId: string) => {
      const pos = positionByPersonId.get(personId);
      if (!pos) return;
      const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;
      const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
      // Offset slightly so selected node is not hidden by right side panel or bottom peek bar
      const offsetX = isDesktop && selectedPersonId ? 150 : 0;
      const offsetY = isMobile ? 40 : 0;
      void setCenter(
        pos.x + LAYOUT_CONSTANTS.NODE_WIDTH / 2 + offsetX,
        pos.y + LAYOUT_CONSTANTS.NODE_HEIGHT / 2 + offsetY,
        { zoom: isMobile ? 0.72 : 0.95, duration: 420 }
      );
    },
    [positionByPersonId, selectedPersonId, setCenter]
  );

  const fitAll = useCallback(() => {
    if (!layout || layout.persons.length === 0) return;
    const vw = typeof window !== "undefined" ? window.innerWidth : 1440;
    const vh = typeof window !== "undefined" ? window.innerHeight : 900;
    const isShortLandscape = vh < 520;
    const topPad = isShortLandscape ? 68 : vw < 1024 ? 76 : 96;
    const bottomPad = isShortLandscape ? 72 : vw < 768 ? 84 : 96;
    const sidePad = vw < 768 ? 16 : 48;
    const availW = Math.max(100, vw - sidePad * 2);
    const availH = Math.max(100, vh - topPad - bottomPad);
    const minY = layout.bounds.minY - 18;
    const treeW = Math.max(1, layout.bounds.maxX - layout.bounds.minX);
    const treeH = Math.max(1, layout.bounds.maxY - minY);
    const targetZoom = Math.max(0.22, Math.min(0.95, availW / treeW, availH / treeH));
    const x = sidePad + (availW - treeW * targetZoom) / 2 - layout.bounds.minX * targetZoom;
    const y = topPad + (availH - treeH * targetZoom) / 2 - minY * targetZoom;
    void setViewport({ x, y, zoom: targetZoom }, { duration: 360 });
  }, [layout, setViewport]);

  useEffect(() => {
    onControlsReady({
      zoomIn: () => void zoomIn({ duration: 180 }),
      zoomOut: () => void zoomOut({ duration: 180 }),
      fitAll,
      focusPerson,
    });
  }, [fitAll, focusPerson, onControlsReady, zoomIn, zoomOut]);

  // Fit once after initial layout calculation into exact HUD safe zone
  useEffect(() => {
    if (layout && layout.persons.length > 0 && !hasInitialFit.current) {
      hasInitialFit.current = true;
      const computeAndSet = (duration: number, preferSavedPov = false) => {
        const vw = typeof window !== "undefined" ? window.innerWidth : 1440;
        const vh = typeof window !== "undefined" ? window.innerHeight : 900;
        const isShortLandscape = vh < 520;
        const isMobilePortrait = vw < 768 && !isShortLandscape;

        if (preferSavedPov) {
          let savedPovId = viewerPersonId;
          if (!savedPovId && typeof window !== "undefined") {
            try {
              savedPovId = window.localStorage.getItem(STORAGE_KEYS.VIEWER_ID);
            } catch {
              savedPovId = null;
            }
          }
          const povNode = savedPovId
            ? layout.persons.find((item) => item.person.id === savedPovId)
            : undefined;
          if (povNode) {
            const povZoom = isMobilePortrait ? 0.82 : 0.95;
            void setCenter(
              povNode.x + LAYOUT_CONSTANTS.NODE_WIDTH / 2,
              povNode.y + LAYOUT_CONSTANTS.NODE_HEIGHT / 2,
              { zoom: povZoom, duration }
            );
            return;
          }
        }

        const topPad = isShortLandscape ? 68 : vw < 1024 ? 76 : 96;
        const bottomPad = isShortLandscape ? 72 : vw < 768 ? 84 : 96;
        const sidePad = vw < 768 ? 16 : 48;
        const availW = Math.max(100, vw - sidePad * 2);
        const availH = Math.max(100, vh - topPad - bottomPad);
        const minY = layout.bounds.minY - 18;
        const treeW = Math.max(1, layout.bounds.maxX - layout.bounds.minX);
        const treeH = Math.max(1, layout.bounds.maxY - minY);
        const fitZoom = Math.min(0.95, availW / treeW, availH / treeH);
        const targetZoom = isMobilePortrait
          ? Math.max(0.78, fitZoom)
          : Math.max(0.22, fitZoom);
        const x = isMobilePortrait
          ? vw / 2 - ((layout.bounds.minX + layout.bounds.maxX) / 2) * targetZoom
          : sidePad + (availW - treeW * targetZoom) / 2 - layout.bounds.minX * targetZoom;
        const y = isMobilePortrait && treeH * targetZoom > availH
          ? topPad + 12 - minY * targetZoom
          : topPad + (availH - treeH * targetZoom) / 2 - minY * targetZoom;
        void setViewport({ x, y, zoom: targetZoom }, { duration });
      };
      const timer = window.setTimeout(() => computeAndSet(0, true), 40);
      const onOrientation = () => computeAndSet(240, false);
      window.addEventListener("orientationchange", onOrientation);
      return () => {
        window.clearTimeout(timer);
        window.removeEventListener("orientationchange", onOrientation);
      };
    }
  }, [layout, setCenter, setViewport, viewerPersonId]);

  // Search Spotlight auto-pan with 220ms debounce + auto-expand if match sits inside a collapsed branch
  const activeMatchId = searchMatchIds[activeMatchIndex] ?? null;
  useEffect(() => {
    if (!activeMatchId) return;
    if (collapsedUnionIds.length > 0 && hubBranches.length > 0) {
      const hiddenBranch = hubBranches.find(
        (b) =>
          collapsedUnionIds.includes(b.unionId) &&
          isDescendantOfUnion(graph, b.unionId, activeMatchId)
      );
      if (hiddenBranch) {
        setCollapsedUnionIds(
          collapsedUnionIds.filter((id) => id !== hiddenBranch.unionId)
        );
        return;
      }
    }
    if (!positionByPersonId.has(activeMatchId)) return;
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
  }, [activeMatchId, positionByPersonId, setCenter, collapsedUnionIds, hubBranches, graph, setCollapsedUnionIds]);

  // External focus requests (Directory "Fokus" or Dock "Fokus") + auto-expand if collapsed
  useEffect(() => {
    if (!focusRequest) return;
    if (collapsedUnionIds.length > 0 && hubBranches.length > 0) {
      const hiddenBranch = hubBranches.find(
        (b) =>
          collapsedUnionIds.includes(b.unionId) &&
          isDescendantOfUnion(graph, b.unionId, focusRequest.personId)
      );
      if (hiddenBranch) {
        setCollapsedUnionIds(
          collapsedUnionIds.filter((id) => id !== hiddenBranch.unionId)
        );
        return;
      }
    }
    const timer = window.setTimeout(() => {
      focusPerson(focusRequest.personId);
    }, 80);
    return () => window.clearTimeout(timer);
  }, [focusRequest, focusPerson, collapsedUnionIds, hubBranches, graph, setCollapsedUnionIds]);

  // Effective POV: manual lock if chosen, otherwise dynamically follows the clicked card.
  // When neither is set, NO kinship labels appear (clean default).
  const activePovId = viewerPersonId ?? selectedPersonId;

  // Precompute concise kinship labels for all cards when an active POV exists
  const kinshipLabelsByPersonId = useMemo(() => {
    const map = new Map<string, string>();
    if (!activePovId) return map;
    for (const p of persons) {
      if (p.id === activePovId) continue;
      const res = findKinship(activePovId, p.id, graph, kinshipLocale);
      if (res && res.label && res.label !== "Kerabat Jauh") {
        map.set(p.id, res.label);
      }
    }
    return map;
  }, [activePovId, persons, graph, kinshipLocale]);

  // Active kinship path: compareHighlight takes precedence over locked viewer selection
  const activeKinship = useMemo(() => {
    if (compareHighlight) {
      return findKinship(
        compareHighlight.personAId,
        compareHighlight.personBId,
        graph,
        kinshipLocale
      );
    }
    if (!viewerPersonId || !selectedPersonId) return null;
    return findKinship(viewerPersonId, selectedPersonId, graph, kinshipLocale);
  }, [compareHighlight, viewerPersonId, selectedPersonId, graph, kinshipLocale]);

  const { pathPersonSet, pathUnionSet } = useMemo(() => {
    if (activeKinship) {
      return {
        pathPersonSet: new Set(activeKinship.pathPersonIds),
        pathUnionSet: new Set(activeKinship.pathUnionIds),
      };
    }
    // Dynamic POV mode: highlight the selected person's immediate family unions (parents, spouse, children)
    if (!viewerPersonId && selectedPersonId) {
      const uIds = new Set<string>();
      const pIds = new Set<string>([selectedPersonId]);
      for (const u of unions) {
        if (u.partner1Id === selectedPersonId || u.partner2Id === selectedPersonId) {
          uIds.add(u.id);
          pIds.add(u.partner1Id);
          if (u.partner2Id) pIds.add(u.partner2Id);
        }
      }
      for (const pc of parentChild) {
        if (pc.childId === selectedPersonId) {
          uIds.add(pc.unionId);
          const u = unions.find((x) => x.id === pc.unionId);
          if (u) {
            pIds.add(u.partner1Id);
            if (u.partner2Id) pIds.add(u.partner2Id);
          }
        } else if (uIds.has(pc.unionId)) {
          pIds.add(pc.childId);
        }
      }
      return { pathPersonSet: pIds, pathUnionSet: uIds };
    }
    return { pathPersonSet: new Set<string>(), pathUnionSet: new Set<string>() };
  }, [activeKinship, viewerPersonId, selectedPersonId, unions, parentChild]);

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

  const portalUnionSet = useMemo(
    () => new Set(layout?.portalUnionIds ?? []),
    [layout]
  );

  const portalLinksByPersonId = useMemo(() => {
    const map = new Map<string, PortalSpouseLink[]>();
    if (!layout || portalUnionSet.size === 0) return map;
    const personById = new Map(persons.map((p) => [p.id, p]));
    const pushLink = (ownerId: string, spouseId: string) => {
      const spouse = personById.get(spouseId);
      if (!spouse) return;
      const role = spouse.gender === "M" ? "Suami" : spouse.gender === "F" ? "Istri" : "Pasangan";
      const shortName = spouse.nickname?.trim() || spouse.fullName.split(" ")[0];
      const list = map.get(ownerId) ?? [];
      list.push({ spouseId, label: `${role}: ${shortName}` });
      map.set(ownerId, list);
    };
    for (const u of visibleGraph.unions) {
      if (!portalUnionSet.has(u.id) || !u.partner2Id) continue;
      // Only show bottom portal link on partner2 (original card); partner1 already has the side-by-side ghost spouse card!
      pushLink(u.partner2Id, u.partner1Id);
    }
    return map;
  }, [layout, portalUnionSet, persons, visibleGraph.unions]);

  const nodes: Node[] = useMemo(() => {
    if (!layout) return [];
    const personNodes: PersonFlowNode[] = layout.persons.map((item) => {
      const p = item.person;
      const isGhost = Boolean(item.isGhost);
      const isSelected = !isGhost && selectedPersonId === p.id;
      const isSearchMatch = !isGhost && isSearchActive && searchMatchSet.has(p.id);
      const isActiveSearchMatch = isSearchMatch && activeMatchId === p.id;
      return {
        id: item.nodeId,
        type: "person",
        position: { x: item.x, y: item.y },
        draggable: false,
        selectable: false,
        zIndex: isActiveSearchMatch || isSelected ? 20 : 10,
        data: {
          person: p,
          isSelected,
          isSearchActive,
          isSearchMatch,
          isActiveSearchMatch,
          rippleNonce,
          isInKinshipPath: pathPersonSet.has(p.id),
          isViewer: !isGhost && activePovId === p.id,
          kinshipLabel: kinshipLabelsByPersonId.get(p.id) ?? null,
          spouseOrderLabel: item.spouseOrderLabel,
          isCompactZoom,
          isGhost,
          portalLinks: isGhost ? [] : (portalLinksByPersonId.get(p.id) ?? []),
          onSelect: isGhost
            ? (targetId: string) => {
                selectPerson(targetId, "view");
                focusPerson(targetId);
              }
            : handleSelectNode,
          onFocusPerson: (id: string) => {
            selectPerson(id, "view");
            focusPerson(id);
          },
          onQuickAdd: handleQuickAdd,
        },
      };
    });

    const unionNodes: UnionFlowNode[] = layout.unions.map((uItem) => {
      const u = uItem.union;
      const isActive = pathUnionSet.has(u.id);
      const involvesMatch =
        searchMatchSet.has(u.partner1Id) ||
        Boolean(u.partner2Id && searchMatchSet.has(u.partner2Id));
      return {
        id: `union:${u.id}`,
        type: "union",
        position: { x: uItem.x, y: uItem.y },
        draggable: false,
        selectable: false,
        zIndex: isActive ? 25 : 22,
        data: {
          unionId: u.id,
          status: u.status,
          isPair: uItem.isPair,
          isActive,
          isDimmed: isSearchActive && !involvesMatch,
          childCount: childCountByUnionId.get(u.id) ?? 0,
          isCollapsed: collapsedUnionIds.includes(u.id),
          hiddenCount: hiddenCountByUnionId.get(u.id) ?? 0,
          onToggleCollapse: toggleUnionCollapse,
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
    activePovId,
    kinshipLabelsByPersonId,
    isCompactZoom,
    portalLinksByPersonId,
    selectPerson,
    focusPerson,
    childCountByUnionId,
    collapsedUnionIds,
    hiddenCountByUnionId,
    toggleUnionCollapse,
    handleSelectNode,
    handleQuickAdd,
  ]);

  const edges: Edge[] = useMemo(() => {
    if (!layout) return [];
    const personPos = new Map(layout.persons.map((p) => [p.nodeId, p]));
    const out: LineageFlowEdge[] = [];

    for (const uItem of layout.unions) {
      const u = uItem.union;
      const p2Key =
        u.partner2Id && portalUnionSet.has(u.id)
          ? `ghost:${u.id}:${u.partner2Id}`
          : u.partner2Id;
      const p1 = personPos.get(u.partner1Id);
      const p2 = p2Key ? personPos.get(p2Key) : undefined;
      const isActive = pathUnionSet.has(u.id);
      const isDashed = u.status === "DIVORCED" || u.status === "WIDOWED";
      const touchesMatch =
        searchMatchSet.has(u.partner1Id) ||
        Boolean(u.partner2Id && searchMatchSet.has(u.partner2Id));
      const isDimmed = isSearchActive && !touchesMatch;

      if (uItem.isTieredSpouse && p1 && p2 && p2Key) {
        // Hub person sits on the row above the spouse; spouse heads their own branch below.
        const hubIsTop = p1.y <= p2.y;
        const hubId = hubIsTop ? u.partner1Id : p2Key;
        const spouseId = hubIsTop ? p2Key : u.partner1Id;
        out.push({
          id: `e-m1:${u.id}`,
          type: "lineage",
          source: hubId,
          sourceHandle: "bottom",
          target: spouseId,
          targetHandle: "top",
          zIndex: isActive ? 10 : 1,
          data: { isActive, isDimmed, isDashed, kind: "marriage" },
        });
        out.push({
          id: `e-m2:${u.id}`,
          type: "lineage",
          source: spouseId,
          sourceHandle: "bottom",
          target: `union:${u.id}`,
          targetHandle: "top",
          zIndex: isActive ? 10 : 1,
          data: { isActive, isDimmed, isDashed: false, kind: "marriage" },
        });
      } else if (p1 && p2 && p2Key) {
        const p1Left = p1.x <= p2.x;
        const leftId = p1Left ? u.partner1Id : p2Key;
        const rightId = p1Left ? p2Key : u.partner1Id;

        out.push({
          id: `e-m1:${u.id}`,
          type: "lineage",
          source: leftId,
          sourceHandle: "right-s",
          target: `union:${u.id}`,
          targetHandle: "left",
          zIndex: isActive ? 10 : 1,
          data: { isActive, isDimmed, isDashed, kind: "marriage" },
        });
        out.push({
          id: `e-m2:${u.id}`,
          type: "lineage",
          source: rightId,
          sourceHandle: "left-s",
          target: `union:${u.id}`,
          targetHandle: "right",
          zIndex: isActive ? 10 : 1,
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
          zIndex: isActive ? 10 : 1,
          data: { isActive, isDimmed, isDashed: false, kind: "marriage" },
        });
      }
    }

    const activeParentUnionIds = new Set(
      visibleGraph.parentChild.map((pc) => pc.unionId)
    );
    const busOffsets = computeUnionBusOffsets(layout.unions, activeParentUnionIds);

    for (const pc of visibleGraph.parentChild) {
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
        zIndex: isActive ? 10 : 1,
        data: {
          isActive,
          isDimmed,
          isDashed: pc.relationType === "ADOPTED",
          kind: "parent-child",
          busOffset: busOffsets.get(union.id) ?? 0,
        },
      });
    }

    return out;
  }, [layout, visibleGraph.parentChild, portalUnionSet, pathUnionSet, pathPersonSet, isSearchActive, searchMatchSet]);

  const activeHubFilter = useMemo(() => {
    if (hubBranches.length < 3) return null;
    const openBranches = hubBranches.filter(
      (b) => !collapsedUnionIds.includes(b.unionId)
    );
    if (openBranches.length === hubBranches.length) return "all";
    if (openBranches.length === 1) return openBranches[0].unionId;
    return "custom";
  }, [hubBranches, collapsedUnionIds]);

  const handleSelectHubBranch = useCallback(
    (target: "all" | string) => {
      if (target === "all") {
        expandAllBranches();
        return;
      }
      const toCollapse = hubBranches
        .filter((b) => b.unionId !== target)
        .map((b) => b.unionId);
      setCollapsedUnionIds(toCollapse);
      const selectedBranch = hubBranches.find((b) => b.unionId === target);
      if (selectedBranch) {
        window.setTimeout(() => {
          focusPerson(selectedBranch.spouseId);
        }, 220);
      }
    },
    [expandAllBranches, hubBranches, setCollapsedUnionIds, focusPerson]
  );

  if (persons.length === 0) {
    return (
      <div className="w-full h-full infinity-canvas-bg flex items-center justify-center p-6">
        <div className="w-full max-w-[380px] rounded-[12px] bg-primary border border-font/14 p-7 flex flex-col gap-4">
          <h2 className="font-display-editorial text-[26px] font-medium leading-[1.2] tracking-[-0.015em] text-font">
            Mulai Pohon Keluarga
          </h2>
          <p className="text-[15px] leading-[1.55] text-on-surface-muted">
            Belum ada anggota yang tercatat. Tambahkan satu anggota pertama untuk mulai menyusun silsilah bersama keluarga besar.
          </p>
          <button
            type="button"
            onClick={() => openQuickAdd({ anchorPersonId: null, relation: null })}
            className="min-h-[48px] px-4 py-2.5 rounded-[8px] bg-secondary text-on-secondary font-medium text-[15px] inline-flex items-center justify-center gap-2 hover:opacity-92 transition-opacity"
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
      <div className="w-full h-full infinity-canvas-bg flex items-center justify-center p-6">
        <div className="w-full max-w-[400px] rounded-[12px] bg-primary border border-font/14 p-6 flex flex-col gap-3">
          <h2 className="font-display-editorial text-[22px] font-medium text-font">
            Gagal Menata Pohon
          </h2>
          <p className="text-[14px] text-on-surface-muted">{layoutError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-4 py-2 rounded-[8px] bg-secondary text-on-secondary text-[14px] font-medium"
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
        className="w-full h-full infinity-canvas-bg flex flex-col items-center justify-center gap-10 p-6"
      >
        <div className="w-[184px] h-[132px] rounded-[12px] bg-primary tile-whisper border border-font/10" />
        <div className="flex flex-row gap-6">
          <div className="w-[184px] h-[132px] rounded-[12px] bg-primary tile-whisper border border-font/10" />
          <div className="hidden sm:block w-[184px] h-[132px] rounded-[12px] bg-primary tile-whisper border border-font/10" />
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full infinity-canvas-bg">
      {hubBranches.length >= 3 && (
        <div
          role="group"
          aria-label="Filter cabang istri"
          className={`fixed bottom-[76px] lg:bottom-[82px] left-1/2 -translate-x-1/2 ${
            selectedPersonId ? "lg:left-[calc(50%-188px)]" : ""
          } z-20 max-w-[calc(100vw-24px)] overflow-x-auto no-scrollbar transition-all duration-200`}
        >
          <div className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-primary hud-whisper border border-font/14 whitespace-nowrap">
            <button
              type="button"
              aria-pressed={activeHubFilter === "all"}
              onClick={() => handleSelectHubBranch("all")}
              className={`min-h-[34px] px-2.5 rounded-[7px] text-[12px] font-medium transition-colors cursor-pointer ${
                activeHubFilter === "all"
                  ? "bg-secondary text-on-secondary"
                  : "text-on-surface-muted hover:text-font hover:bg-font/[0.06]"
              }`}
            >
              Semua
            </button>
            {hubBranches.map((b) => {
              const isSelected = activeHubFilter === b.unionId;
              return (
                <button
                  key={b.unionId}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectHubBranch(b.unionId)}
                  className={`min-h-[34px] px-2.5 rounded-[7px] text-[12px] font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    isSelected
                      ? "bg-secondary text-on-secondary"
                      : "text-on-surface-muted hover:text-font hover:bg-font/[0.06]"
                  }`}
                >
                  <span>
                    {b.orderLabel}
                    <span className="hidden sm:inline"> · {b.shortSpouseName}</span>
                  </span>
                  <span
                    className={`text-[10.5px] tabular-nums ${
                      isSelected ? "text-on-secondary/75" : "text-on-surface-subtle"
                    }`}
                  >
                    {b.directChildCount}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <ReactFlow
        className={theme}
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        minZoom={0.22}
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
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={theme === "dark" ? 1.15 : 1.3}
          color={theme === "dark" ? "rgba(255, 255, 255, 0.16)" : "rgba(17, 19, 21, 0.28)"}
        />
      </ReactFlow>
    </div>
  );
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
