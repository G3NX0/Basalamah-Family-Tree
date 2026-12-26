export const LAYOUT_CONSTANTS = {
  NODE_WIDTH: 224,
  NODE_HEIGHT: 92,
  UNION_SIZE: 12,
  COUPLE_GAP: 40,
  LAYER_GAP: 112,
  BRANCH_GAP: 52,
  COMPONENT_GAP: 120,
} as const;

export const STORAGE_BUCKET =
  process.env.NEXT_PUBLIC_SUPABASE_STORAGE_BUCKET || "member-photos";

export const REALTIME_CHANNEL = "family-tree:main";
export const LOCAL_BROADCAST_CHANNEL = "silsilah-keluarga-sync";

export const STORAGE_KEYS = {
  VIEWER_ID: "silsilah:viewerPersonId",
  KINSHIP_LOCALE: "silsilah:kinshipLocale",
  SESSION_ID: "silsilah:sessionId",
} as const;
