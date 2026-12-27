"use client";

import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { UnionStatus } from "@/types/family";

export interface UnionNodeData extends Record<string, unknown> {
  unionId: string;
  status: UnionStatus;
  isPair: boolean;
  isActive: boolean;
  isDimmed: boolean;
  childCount: number;
  isCollapsed: boolean;
  hiddenCount: number;
  onToggleCollapse: (unionId: string) => void;
}

export type UnionFlowNode = Node<UnionNodeData, "union">;

function UnionNodeComponent({ data }: NodeProps<UnionFlowNode>) {
  const {
    unionId,
    status,
    isPair,
    isActive,
    isDimmed,
    childCount,
    isCollapsed,
    hiddenCount,
    onToggleCollapse,
  } = data;
  const stroke = isActive ? "var(--c-accent)" : "var(--c-union-ring)";
  const dash = status === "DIVORCED" ? "2 2" : undefined;

  return (
    <div
      className="relative flex items-center justify-center transition-opacity duration-200"
      style={{
        width: 16,
        height: 16,
        opacity: isDimmed ? 0.12 : 1,
      }}
    >
      <Handle type="target" position={Position.Left} id="left" />
      <Handle type="target" position={Position.Right} id="right" />
      <Handle type="target" position={Position.Top} id="top" />
      <Handle type="source" position={Position.Bottom} id="bottom" />

      {isPair ? (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle
            cx="6"
            cy="8"
            r="3.5"
            fill="var(--c-surface)"
            stroke={stroke}
            strokeWidth="1.4"
            strokeDasharray={dash}
          />
          <circle
            cx="10"
            cy="8"
            r="3.5"
            fill={isActive ? "var(--c-ring)" : "var(--c-surface)"}
            stroke={stroke}
            strokeWidth="1.4"
            strokeDasharray={dash}
          />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M8 4.5 11.5 8 8 11.5 4.5 8 8 4.5Z"
            fill={isActive ? "var(--c-accent)" : "var(--c-surface)"}
            stroke={stroke}
            strokeWidth="1.4"
          />
        </svg>
      )}

      {childCount > 0 && !isDimmed && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleCollapse(unionId);
          }}
          aria-label={
            isCollapsed
              ? `Buka cabang (${hiddenCount} anggota tersembunyi)`
              : "Lipat cabang keluarga"
          }
          title={isCollapsed ? `Buka cabang (+${hiddenCount})` : "Lipat cabang"}
          className={`nodrag nopan pointer-events-auto absolute top-[18px] left-1/2 -translate-x-1/2 z-30 min-w-[20px] h-[18px] px-1 rounded-[4px] border text-[10.5px] font-semibold leading-none items-center justify-center transition-colors cursor-pointer ${
            isCollapsed
              ? "inline-flex bg-secondary text-on-secondary border-secondary hover:opacity-90"
              : isActive
              ? "inline-flex bg-primary text-on-surface-muted border-font/18 hover:border-secondary hover:text-secondary"
              : "hidden md:inline-flex bg-primary text-on-surface-muted border-font/18 hover:border-secondary hover:text-secondary"
          }`}
        >
          {isCollapsed ? `+${hiddenCount}` : "−"}
        </button>
      )}
    </div>
  );
}

export const UnionNode = memo(UnionNodeComponent);
