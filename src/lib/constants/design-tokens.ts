export const LAYOUT_CONSTANTS = {
  NODE_WIDTH: 184,
  NODE_HEIGHT: 132,
  UNION_SIZE: 16,
  COUPLE_GAP: 38,
  LAYER_GAP: 132,
  BRANCH_GAP: 44,
  COMPONENT_GAP: 120,
} as const;

export const STORAGE_BUCKET =
  process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET || "member-photos";

export const REALTIME_CHANNEL = "family-tree:main";
export const LOCAL_BROADCAST_CHANNEL = "silsilah-keluarga-sync";

export const STORAGE_KEYS = {
  VIEWER_ID: "silsilah:lockedPovId",
  KINSHIP_LOCALE: "silsilah:kinshipLocale",
  SESSION_ID: "silsilah:sessionId",
  THEME: "silsilah:theme",
  HINT_DISMISSED: "silsilah:hintDismissed",
} as const;
