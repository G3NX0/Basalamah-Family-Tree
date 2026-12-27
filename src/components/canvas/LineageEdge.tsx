"use client";

import { memo } from "react";
import {
  BaseEdge,
  getSmoothStepPath,
  getStraightPath,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";

export interface LineageEdgeData extends Record<string, unknown> {
  isActive: boolean;
  isDimmed: boolean;
  isDashed?: boolean;
  kind: "marriage" | "parent-child";
  busOffset?: number;
}

export type LineageFlowEdge = Edge<LineageEdgeData, "lineage">;

function LineageEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
}: EdgeProps<LineageFlowEdge>) {
  const isActive = data?.isActive ?? false;
  const isDimmed = data?.isDimmed ?? false;
  const isDashed = data?.isDashed ?? false;
  const kind = data?.kind ?? "parent-child";
  const busOffset = data?.busOffset ?? 0;

  const centerY =
    kind === "parent-child"
      ? Math.round((sourceY + targetY) / 2 + busOffset)
      : undefined;

  const [edgePath] =
    kind === "marriage"
      ? getStraightPath({ sourceX, sourceY, targetX, targetY })
      : getSmoothStepPath({
          sourceX,
          sourceY,
          sourcePosition,
          targetX,
          targetY,
          targetPosition,
          centerY,
          borderRadius: 12,
          offset: 16,
        });

  const stroke = isActive ? "var(--c-accent)" : "var(--c-edge)";

  return (
    <BaseEdge
      id={id}
      path={edgePath}
      style={{
        stroke,
        strokeWidth: isActive ? 2 : 1.5,
        strokeDasharray: isDashed ? "5 4" : undefined,
        opacity: isDimmed ? 0.12 : 1,
        transition: "opacity 200ms ease-out, stroke 150ms ease-out",
      }}
    />
  );
}

export const LineageEdge = memo(LineageEdgeComponent);
