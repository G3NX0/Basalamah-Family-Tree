"use client";

import { memo } from "react";
import { Handle, Position, type NodeProps, type Node } from "@xyflow/react";
import { IconPlus } from "@/components/icons/Icons";
import { MemberAvatar } from "@/components/shared/MemberAvatar";
import { formatLifespan } from "@/lib/utils/date-format";
import type { PersonRecord, RelativeRelationKind } from "@/types/family";

export interface PersonNodeData extends Record<string, unknown> {
  person: PersonRecord;
  isSelected: boolean;
  isSearchActive: boolean;
  isSearchMatch: boolean;
  isActiveSearchMatch: boolean;
  rippleNonce: number;
  isInKinshipPath: boolean;
  isViewer: boolean;
  kinshipLabel: string | null;
  onSelect: (personId: string) => void;
  onQuickAdd: (personId: string, relation: RelativeRelationKind) => void;
}

export type PersonFlowNode = Node<PersonNodeData, "person">;

function PersonNodeComponent({ data }: NodeProps<PersonFlowNode>) {
  const {
    person,
    isSelected,
    isSearchActive,
    isSearchMatch,
    isActiveSearchMatch,
    rippleNonce,
    isInKinshipPath,
    isViewer,
    kinshipLabel,
    onSelect,
    onQuickAdd,
  } = data;

  const isDimmed = isSearchActive && !isSearchMatch;
  const isHighlighted = isSearchMatch || isSelected;
  const lifespan = formatLifespan(person);

  const borderClass = isHighlighted
    ? "border-2 border-secondary"
    : isInKinshipPath
    ? "border border-secondary"
    : !person.isAlive
    ? "border border-dashed border-font/25"
    : "border border-font/16";

  const staticMatchRing =
    isSearchMatch && !isActiveSearchMatch
      ? { boxShadow: "0 0 0 4px rgba(38, 74, 59, 0.18)" }
      : isActiveSearchMatch
      ? { boxShadow: "0 0 0 4px rgba(38, 74, 59, 0.18)" }
      : undefined;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(person.id);
    }
  };

  const quickAddBtn = (
    relation: RelativeRelationKind,
    label: string,
    posClass: string
  ) => (
    <button
      type="button"
      aria-label={`${label} untuk ${person.fullName}`}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onQuickAdd(person.id, relation);
      }}
      className={`nodrag nopan absolute ${posClass} w-11 h-11 flex items-center justify-center z-20 transition-opacity duration-150 ${
        isSelected
          ? "opacity-100"
          : "opacity-0 group-hover/node:opacity-100 focus:opacity-100"
      }`}
    >
      <span
        className={`w-6 h-6 rounded-full bg-primary border flex items-center justify-center transition-colors duration-150 ${
          isSelected
            ? "border-secondary text-secondary hover:bg-secondary hover:text-primary"
            : "border-font/25 text-on-surface-muted hover:border-secondary hover:text-secondary"
        }`}
      >
        <IconPlus size={14} />
      </span>
    </button>
  );

  return (
    <div
      className="group/node relative transition-opacity duration-200 ease-out"
      style={{
        width: 224,
        height: 92,
        opacity: isDimmed ? 0.22 : 1,
        filter: isDimmed ? "saturate(0.4)" : undefined,
      }}
    >
      {/* Hidden React Flow handles for exact edge routing */}
      <Handle type="target" position={Position.Top} id="top" />
      <Handle type="source" position={Position.Bottom} id="bottom" />
      <Handle type="target" position={Position.Left} id="left-t" />
      <Handle type="source" position={Position.Left} id="left-s" />
      <Handle type="target" position={Position.Right} id="right-t" />
      <Handle type="source" position={Position.Right} id="right-s" />

      {/* Main Card Surface (radius 12px) */}
      <div
        key={isActiveSearchMatch ? `ripple-${rippleNonce}` : "normal"}
        role="button"
        tabIndex={0}
        aria-label={`${person.fullName}, ${lifespan}${person.location ? `, ${person.location}` : ""}`}
        aria-pressed={isSelected}
        onClick={() => onSelect(person.id)}
        onKeyDown={handleKeyDown}
        style={staticMatchRing}
        className={`nodrag w-full h-full px-3.5 py-2.5 rounded-[12px] bg-primary ${borderClass} ${
          isActiveSearchMatch ? "spotlight-active-ripple" : ""
        } flex items-center gap-3 hover:bg-surface-subtle transition-colors duration-150 cursor-pointer`}
      >
        <MemberAvatar fullName={person.fullName} photoUrl={person.photoUrl} size="md" />

        <div className="min-w-0 flex-1 flex flex-col justify-center gap-0.5">
          {(isViewer || (kinshipLabel && isSelected)) && (
            <span className="inline-flex self-start px-1.5 py-0.5 mb-0.5 rounded-[4px] bg-surface-subtle border border-font/16 text-[11px] font-medium text-secondary leading-none">
              {isViewer ? "Anda" : kinshipLabel}
            </span>
          )}
          <h2 className="font-display-editorial text-[15px] font-medium leading-[1.25] text-font line-clamp-2">
            {person.fullName}
          </h2>
          <p className="text-[13px] leading-[1.25] text-on-surface-subtle tabular-nums truncate">
            {lifespan}
          </p>
        </div>
      </div>

      {/* Figma-style '+' quick-add handles (44x44px hit area) */}
      {!isDimmed && (
        <>
          {quickAddBtn("parent", "Tambah Orang Tua", "-top-6 left-1/2 -translate-x-1/2")}
          {quickAddBtn("spouse", "Tambah Pasangan", "top-1/2 -right-6 -translate-y-1/2")}
          {quickAddBtn("child", "Tambah Anak", "-bottom-6 left-1/2 -translate-x-1/2")}
        </>
      )}
    </div>
  );
}

export const PersonNode = memo(PersonNodeComponent);
