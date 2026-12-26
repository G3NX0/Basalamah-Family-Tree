"use client";

import { memo } from "react";
import { BaseEdge, getBezierPath, getStraightPath, type Edge, type EdgeProps } from "@xyflow/react";

export interface LineageEdgeData extends Record<string, unknown> {
  isActive: boolean;
  isDimmed: boolean;
  isDashed?: boolean;
  kind: "marriage" | "parent-child";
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

  const [edgePath] =
    kind === "marriage"
      ? getStraightPath({ sourceX, sourceY, targetX, targetY })
      : getBezierPath({
          sourceX,
          sourceY,
          sourcePosition,
          targetX,
          targetY,
          targetPosition,
          curvature: 0.45,
        });

  const stroke = isActive ? "#264A3B" : "rgba(20, 25, 23, 0.22)";

  return (
    <BaseEdge
      id={id}
      path={edgePath}
      style={{
        stroke,
        strokeWidth: isActive ? 2 : 1.5,
        strokeDasharray: isDashed ? "5 4" : undefined,
        opacity: isDimmed ? 0.14 : 1,
        transition: "opacity 200ms ease-out, stroke 150ms ease-out",
      }}
    />
  );
}

export const LineageEdge = memo(LineageEdgeComponent);
