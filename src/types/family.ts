export type Gender = "M" | "F" | "OTHER";
export type UnionStatus = "MARRIED" | "DIVORCED" | "WIDOWED" | "UNKNOWN";
export type ParentChildRelationType = "BIOLOGICAL" | "ADOPTED" | "STEP";
export type KinshipLocale = "id" | "ar-id";
export type ChangeEntityType = "person" | "union" | "parent_child";
export type ChangeAction = "CREATE" | "UPDATE" | "SOFT_DELETE" | "RESTORE";

export interface PersonRecord {
  id: string;
  fullName: string;
  nickname: string | null;
  gender: Gender;
  photoUrl: string | null;
  birthYear: number | null;
  birthMonth: number | null;
  birthDay: number | null;
  isAlive: boolean;
  deathYear: number | null;
  deathMonth: number | null;
  deathDay: number | null;
  location: string | null;
  phone: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface UnionRecord {
  id: string;
  partner1Id: string;
  partner2Id: string | null;
  status: UnionStatus;
  marriageYear: number | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface ParentChildRecord {
  id: string;
  unionId: string;
  childId: string;
  relationType: ParentChildRelationType;
  birthOrder: number | null;
  createdAt: string;
  deletedAt: string | null;
}

export interface ChangeLogRecord {
  id: string;
  entityType: ChangeEntityType;
  entityId: string;
  action: ChangeAction;
  actorLabel: string | null;
  beforeSnapshot: Record<string, unknown> | null;
  afterSnapshot: Record<string, unknown> | null;
  createdAt: string;
}

export interface FamilyGraph {
  persons: PersonRecord[];
  unions: UnionRecord[];
  parentChild: ParentChildRecord[];
}

export type RelativeRelationKind = "parent" | "spouse" | "child";

export interface QuickAddContext {
  anchorPersonId: string | null;
  relation: RelativeRelationKind | null;
}

export type StorageMode = "supabase" | "local";

export type BroadcastPayload = {
  type: "GRAPH_DELTA";
  mutationId: string;
  source: "server" | "local";
  persons?: PersonRecord[];
  removedPersonIds?: string[];
  unions?: UnionRecord[];
  removedUnionIds?: string[];
  parentChild?: ParentChildRecord[];
  removedParentChildIds?: string[];
};

export interface UndoEntry {
  changeLogId: string;
  label: string;
  timestamp: number;
}
