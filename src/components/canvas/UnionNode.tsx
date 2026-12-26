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
  const { status, isActive, isDimmed } = data;
  const isDashed = status === "DIVORCED";

  return (
    <div
      aria-hidden="true"
      className="relative flex items-center justify-center transition-opacity duration-200"
      style={{
        width: 12,
        height: 12,
        opacity: isDimmed ? 0.14 : 1,
      }}
    >
      <Handle type="target" position={Position.Left} id="left" />
      <Handle type="target" position={Position.Right} id="right" />
      <Handle type="target" position={Position.Top} id="top" />
      <Handle type="source" position={Position.Bottom} id="bottom" />

      <span
        className={`w-2.5 h-2.5 rounded-full border ${
          isActive
            ? "bg-secondary border-secondary"
            : isDashed
            ? "bg-primary border-dashed border-font/35"
            : "bg-primary border-font/30"
        }`}
      />
    </div>
  );
}

export const UnionNode = memo(UnionNodeComponent);
