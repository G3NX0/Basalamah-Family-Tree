import { create } from "zustand";
import { STORAGE_KEYS } from "@/lib/constants/design-tokens";
import type {
  BroadcastPayload,
  FamilyGraph,
  KinshipLocale,
  ParentChildRecord,
  PersonRecord,
  QuickAddContext,
  StorageMode,
  UndoEntry,
  UnionRecord,
} from "@/types/family";

export type ViewMode = "canvas" | "directory";
export type SyncStatus = "connected" | "reconnecting" | "local";
export type ThemeMode = "light" | "dark";

export interface ToastState {
  id: string;
  message: string;
  undoChangeLogId?: string;
  tone?: "default" | "error";
}

export interface ConflictState {
  personId: string;
  latest: PersonRecord;
}

interface FamilyStoreState {
  // Graph data
  persons: PersonRecord[];
  unions: UnionRecord[];
  parentChild: ParentChildRecord[];
  storageMode: StorageMode;
  isLoading: boolean;
  loadError: string | null;

  // UI & navigation state
  viewMode: ViewMode;
  selectedPersonId: string | null;
  panelMode: "view" | "edit";
  mobileDetailOpen: boolean;
  quickAddContext: QuickAddContext | null;
  directoryGenFilter: string;
  directorySearch: string;

  // Search Spotlight state (Canvas)
  searchQuery: string;
  searchMatchIds: string[];
  activeMatchIndex: number;
  rippleNonce: number;
  focusRequest: { personId: string; nonce: number } | null;

  // Viewer, Dual-Locale Kinship & Theme
  viewerPersonId: string | null;
  kinshipLocale: KinshipLocale;
  theme: ThemeMode;

  // Collaboration & Undo
  onlineCount: number;
  syncStatus: SyncStatus;
  undoStack: UndoEntry[];
  activeToast: ToastState | null;
  conflictState: ConflictState | null;
  seenMutationIds: string[];

  // Optional family edit PIN & onboarding picker
  editPinRequired: boolean;
  editPinUnlocked: boolean;
  pinModalOpen: boolean;
  viewerPickerNonce: number;

  // Phase 2: Branch collapse, drawers, compare modal, export poster
  collapsedUnionIds: string[];
  historyOpen: boolean;
  compareOpen: boolean;
  exportOpen: boolean;
  compareHighlight: { personAId: string; personBId: string } | null;

  // Actions
  hydrate: (graph: FamilyGraph, mode: StorageMode) => void;
  initClientPreferences: () => void;
  setViewMode: (mode: ViewMode) => void;
  selectPerson: (personId: string | null, panelMode?: "view" | "edit") => void;
  setPanelMode: (mode: "view" | "edit") => void;
  setMobileDetailOpen: (open: boolean) => void;
  openQuickAdd: (context: QuickAddContext) => void;
  closeQuickAdd: () => void;
  setDirectoryGenFilter: (filter: string) => void;
  setDirectorySearch: (query: string) => void;

  // Search spotlight actions
  setSearchQuery: (query: string) => void;
  nextMatch: () => void;
  prevMatch: () => void;
  clearSearch: () => void;
  requestFocusPerson: (personId: string) => void;

  // Preferences
  setViewerPersonId: (personId: string | null) => void;
  setKinshipLocale: (locale: KinshipLocale) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;

  // Data mutations & sync
  applyDelta: (delta: BroadcastPayload, isSelf?: boolean) => void;
  replaceGraph: (graph: FamilyGraph) => void;
  pushUndo: (entry: UndoEntry) => void;
  popUndo: () => UndoEntry | undefined;
  showToast: (toast: Omit<ToastState, "id">) => void;
  dismissToast: () => void;
  setConflictState: (conflict: ConflictState | null) => void;
  setOnlineCount: (count: number) => void;
  setSyncStatus: (status: SyncStatus) => void;
  setLoadError: (err: string | null) => void;
  setEditPinState: (required: boolean, unlocked: boolean) => void;
  openPinModal: () => void;
  closePinModal: () => void;
  triggerViewerPicker: () => void;
  toggleUnionCollapse: (unionId: string) => void;
  setCollapsedUnionIds: (unionIds: string[]) => void;
  expandAllBranches: () => void;
  setHistoryOpen: (open: boolean) => void;
  setCompareOpen: (open: boolean) => void;
  setExportOpen: (open: boolean) => void;
  setCompareHighlight: (pair: { personAId: string; personBId: string } | null) => void;
}

function computeMatches(persons: PersonRecord[], query: string): string[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!q) return [];
  return persons
    .filter((p) => {
      const hay = `${p.fullName} ${p.nickname ?? ""} ${p.location ?? ""}`
        .toLowerCase()
        .replace(/\s+/g, " ");
      return hay.includes(q);
    })
    .map((p) => p.id);
}

export const useFamilyStore = create<FamilyStoreState>((set, get) => ({
  persons: [],
  unions: [],
  parentChild: [],
  storageMode: "local",
  isLoading: false,
  loadError: null,

  viewMode: "canvas",
  selectedPersonId: null,
  panelMode: "view",
  mobileDetailOpen: false,
  quickAddContext: null,
  directoryGenFilter: "all",
  directorySearch: "",

  searchQuery: "",
  searchMatchIds: [],
  activeMatchIndex: 0,
  rippleNonce: 0,
  focusRequest: null,

  viewerPersonId: null,
  kinshipLocale: "ar-id",
  theme: "dark",

  onlineCount: 1,
  syncStatus: "local",
  undoStack: [],
  activeToast: null,
  conflictState: null,
  seenMutationIds: [],

  editPinRequired: false,
  editPinUnlocked: true,
  pinModalOpen: false,
  viewerPickerNonce: 0,

  collapsedUnionIds: [],
  historyOpen: false,
  compareOpen: false,
  exportOpen: false,
  compareHighlight: null,

  hydrate: (graph, mode) =>
    set({
      persons: graph.persons,
      unions: graph.unions,
      parentChild: graph.parentChild,
      storageMode: mode,
      syncStatus: mode === "supabase" ? "connected" : "local",
      isLoading: false,
      loadError: null,
    }),

  initClientPreferences: () => {
    if (typeof window === "undefined") return;
    try {
      const savedViewer = window.localStorage.getItem(STORAGE_KEYS.VIEWER_ID);
      const savedLocale = window.localStorage.getItem(STORAGE_KEYS.KINSHIP_LOCALE);
      const savedTheme = window.localStorage.getItem(STORAGE_KEYS.THEME);
      const { persons } = get();
      const validViewer =
        savedViewer && persons.some((p) => p.id === savedViewer)
          ? savedViewer
          : null;
      const validLocale: KinshipLocale =
        savedLocale === "id" || savedLocale === "ar-id" ? savedLocale : "ar-id";

      const resolvedTheme: ThemeMode =
        savedTheme === "light" || savedTheme === "dark"
          ? savedTheme
          : window.matchMedia &&
            window.matchMedia("(prefers-color-scheme: light)").matches
          ? "light"
          : "dark";

      document.documentElement.classList.toggle("dark", resolvedTheme === "dark");

      set({
        viewerPersonId: validViewer,
        kinshipLocale: validLocale,
        theme: resolvedTheme,
      });
    } catch {
      // Ignore storage access errors in private browsing
    }
  },

  setViewMode: (viewMode) => set({ viewMode }),

  selectPerson: (selectedPersonId, panelMode = "view") =>
    set((s) => {
      if (!selectedPersonId) {
        return {
          selectedPersonId: null,
          panelMode: "view",
          mobileDetailOpen: false,
          compareHighlight: null,
          conflictState: null,
        };
      }
      if (selectedPersonId === s.selectedPersonId) {
        return {
          panelMode,
          mobileDetailOpen: true,
          conflictState: null,
        };
      }
      return {
        selectedPersonId,
        panelMode,
        mobileDetailOpen: panelMode === "edit",
        conflictState: null,
      };
    }),

  setPanelMode: (panelMode) => set({ panelMode, conflictState: null }),

  setMobileDetailOpen: (mobileDetailOpen) => set({ mobileDetailOpen }),

  openQuickAdd: (quickAddContext) => set({ quickAddContext }),
  closeQuickAdd: () => set({ quickAddContext: null }),

  setDirectoryGenFilter: (directoryGenFilter) => set({ directoryGenFilter }),
  setDirectorySearch: (directorySearch) => set({ directorySearch }),

  setSearchQuery: (searchQuery) => {
    const matches = computeMatches(get().persons, searchQuery);
    set((s) => ({
      searchQuery,
      searchMatchIds: matches,
      activeMatchIndex: 0,
      rippleNonce: matches.length > 0 ? s.rippleNonce + 1 : s.rippleNonce,
    }));
  },

  nextMatch: () =>
    set((s) => {
      if (s.searchMatchIds.length === 0) return s;
      return {
        activeMatchIndex: (s.activeMatchIndex + 1) % s.searchMatchIds.length,
        rippleNonce: s.rippleNonce + 1,
      };
    }),

  prevMatch: () =>
    set((s) => {
      if (s.searchMatchIds.length === 0) return s;
      return {
        activeMatchIndex:
          (s.activeMatchIndex - 1 + s.searchMatchIds.length) %
          s.searchMatchIds.length,
        rippleNonce: s.rippleNonce + 1,
      };
    }),

  clearSearch: () =>
    set({
      searchQuery: "",
      searchMatchIds: [],
      activeMatchIndex: 0,
    }),

  requestFocusPerson: (personId) =>
    set((s) => ({
      viewMode: "canvas",
      selectedPersonId: personId,
      panelMode: "view",
      mobileDetailOpen: false,
      focusRequest: { personId, nonce: (s.focusRequest?.nonce ?? 0) + 1 },
      rippleNonce: s.rippleNonce + 1,
    })),

  setViewerPersonId: (viewerPersonId) => {
    if (typeof window !== "undefined") {
      try {
        if (viewerPersonId) {
          window.localStorage.setItem(STORAGE_KEYS.VIEWER_ID, viewerPersonId);
        } else {
          window.localStorage.removeItem(STORAGE_KEYS.VIEWER_ID);
        }
      } catch {
        // Ignore storage errors
      }
    }
    set({ viewerPersonId });
  },

  setKinshipLocale: (kinshipLocale) => {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEYS.KINSHIP_LOCALE, kinshipLocale);
      } catch {
        // Ignore storage errors
      }
    }
    set({ kinshipLocale });
  },

  setTheme: (theme) => {
    if (typeof window !== "undefined") {
      document.documentElement.classList.toggle("dark", theme === "dark");
      try {
        window.localStorage.setItem(STORAGE_KEYS.THEME, theme);
      } catch {
        // Ignore storage errors
      }
    }
    set({ theme });
  },

  toggleTheme: () => {
    const next: ThemeMode = get().theme === "dark" ? "light" : "dark";
    get().setTheme(next);
  },

  applyDelta: (delta, isSelf = false) =>
    set((s) => {
      if (!isSelf && s.seenMutationIds.includes(delta.mutationId)) {
        return s;
      }

      const nextPersons = new Map(s.persons.map((p) => [p.id, p]));
      for (const p of delta.persons ?? []) {
        if (p.deletedAt) nextPersons.delete(p.id);
        else nextPersons.set(p.id, p);
      }
      for (const id of delta.removedPersonIds ?? []) {
        nextPersons.delete(id);
      }

      const nextUnions = new Map(s.unions.map((u) => [u.id, u]));
      for (const u of delta.unions ?? []) {
        if (u.deletedAt) nextUnions.delete(u.id);
        else nextUnions.set(u.id, u);
      }
      for (const id of delta.removedUnionIds ?? []) {
        nextUnions.delete(id);
      }

      const nextPc = new Map(s.parentChild.map((pc) => [pc.id, pc]));
      for (const pc of delta.parentChild ?? []) {
        if (pc.deletedAt) nextPc.delete(pc.id);
        else nextPc.set(pc.id, pc);
      }
      for (const id of delta.removedParentChildIds ?? []) {
        nextPc.delete(id);
      }

      const personsArr = [...nextPersons.values()];
      const matches = s.searchQuery ? computeMatches(personsArr, s.searchQuery) : [];
      const selectedStillExists = s.selectedPersonId
        ? nextPersons.has(s.selectedPersonId)
        : false;

      return {
        persons: personsArr,
        unions: [...nextUnions.values()],
        parentChild: [...nextPc.values()],
        searchMatchIds: matches,
        activeMatchIndex: Math.min(s.activeMatchIndex, Math.max(0, matches.length - 1)),
        selectedPersonId: selectedStillExists ? s.selectedPersonId : null,
        mobileDetailOpen: selectedStillExists ? s.mobileDetailOpen : false,
        seenMutationIds: [...s.seenMutationIds.slice(-49), delta.mutationId],
      };
    }),

  replaceGraph: (graph) =>
    set((s) => {
      const selectedStillExists =
        s.selectedPersonId && graph.persons.some((p) => p.id === s.selectedPersonId);
      return {
        persons: graph.persons,
        unions: graph.unions,
        parentChild: graph.parentChild,
        searchMatchIds: s.searchQuery ? computeMatches(graph.persons, s.searchQuery) : [],
        selectedPersonId: selectedStillExists ? s.selectedPersonId : null,
        mobileDetailOpen: selectedStillExists ? s.mobileDetailOpen : false,
      };
    }),

  pushUndo: (entry) =>
    set((s) => ({
      undoStack: [entry, ...s.undoStack].slice(0, 15),
    })),

  popUndo: () => {
    const stack = get().undoStack;
    if (stack.length === 0) return undefined;
    const [top, ...rest] = stack;
    set({ undoStack: rest });
    return top;
  },

  showToast: (toast) =>
    set({
      activeToast: {
        ...toast,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      },
    }),

  dismissToast: () => set({ activeToast: null }),
  setConflictState: (conflictState) => set({ conflictState }),
  setOnlineCount: (onlineCount) => set({ onlineCount }),
  setSyncStatus: (syncStatus) => set({ syncStatus }),
  setLoadError: (loadError) => set({ loadError }),
  setEditPinState: (editPinRequired, editPinUnlocked) =>
    set({ editPinRequired, editPinUnlocked }),
  openPinModal: () => set({ pinModalOpen: true }),
  closePinModal: () => set({ pinModalOpen: false }),
  triggerViewerPicker: () =>
    set((s) => ({ viewerPickerNonce: s.viewerPickerNonce + 1 })),
  toggleUnionCollapse: (unionId) =>
    set((s) => {
      const exists = s.collapsedUnionIds.includes(unionId);
      return {
        collapsedUnionIds: exists
          ? s.collapsedUnionIds.filter((id) => id !== unionId)
          : [...s.collapsedUnionIds, unionId],
      };
    }),
  setCollapsedUnionIds: (collapsedUnionIds) => set({ collapsedUnionIds }),
  expandAllBranches: () => set({ collapsedUnionIds: [] }),
  setHistoryOpen: (historyOpen) => set({ historyOpen }),
  setCompareOpen: (compareOpen) => set({ compareOpen }),
  setExportOpen: (exportOpen) => set({ exportOpen }),
  setCompareHighlight: (compareHighlight) => set({ compareHighlight }),
}));
