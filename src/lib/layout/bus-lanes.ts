import type { PositionedUnion } from "@/lib/layout/tree-layout";

const BUS_LANE_OFFSETS = [-24, 0, 24] as const;

/**
 * Assigns staggered vertical bus-line offsets per union within each generation row
 * so neighboring families' horizontal child connectors never merge into one line.
 */
export function computeUnionBusOffsets(
  unions: PositionedUnion[],
  activeUnionIds: Set<string>
): Map<string, number> {
  const byRow = new Map<number, PositionedUnion[]>();

  for (const uItem of unions) {
    if (!activeUnionIds.has(uItem.union.id)) continue;
    const rowKey = Math.round(uItem.y / 80);
    const list = byRow.get(rowKey);
    if (list) list.push(uItem);
    else byRow.set(rowKey, [uItem]);
  }

  const offsets = new Map<string, number>();
  for (const rowUnions of byRow.values()) {
    if (rowUnions.length <= 1) {
      if (rowUnions[0]) offsets.set(rowUnions[0].union.id, 0);
      continue;
    }
    const sorted = [...rowUnions].sort((a, b) => a.x - b.x);
    sorted.forEach((uItem, idx) => {
      offsets.set(
        uItem.union.id,
        BUS_LANE_OFFSETS[idx % BUS_LANE_OFFSETS.length]
      );
    });
  }

  return offsets;
}
