"use client";

import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import type { UnionStatus } from "@/types/family";

export interface UnionNodeData extends Record<string, unknown> {
  status: UnionStatus;
  isPair: boolean;
  isActive: boolean;
  isDimmed: boolean;
}

export type UnionFlowNode = Node<UnionNodeData, "union">;

function UnionNodeComponent({ data }: NodeProps<UnionFlowNode>) {
  const { status, isPair, isActive, isDimmed } = data;
  const stroke = isActive ? "var(--c-accent)" : "var(--c-union-ring)";
  const dash = status === "DIVORCED" ? "2 2" : undefined;

  return (
    <div
      aria-hidden="true"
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
    </div>
  );
}

export const UnionNode = memo(UnionNodeComponent);
