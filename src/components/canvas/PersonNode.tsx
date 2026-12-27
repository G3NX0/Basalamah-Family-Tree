"use client";

import { memo } from "react";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { IconPlus } from "@/components/icons/Icons";
import { MemberAvatar } from "@/components/shared/MemberAvatar";
import { LAYOUT_CONSTANTS } from "@/lib/constants/design-tokens";
import { formatLifespan } from "@/lib/utils/date-format";
import { getDeceasedHonorific } from "@/lib/utils/generation-cohort";
import type { PersonRecord, RelativeRelationKind } from "@/types/family";

export interface PortalSpouseLink {
  spouseId: string;
  label: string;
}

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
  spouseOrderLabel?: string;
  isCompactZoom: boolean;
  isGhost?: boolean;
  portalLinks: PortalSpouseLink[];
  onSelect: (personId: string) => void;
  onFocusPerson: (personId: string) => void;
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
    spouseOrderLabel,
    isCompactZoom,
    isGhost = false,
    portalLinks,
    onSelect,
    onFocusPerson,
    onQuickAdd,
  } = data;

  const isDimmed = isSearchActive && !isSearchMatch;
  const isHighlighted = isSearchMatch || isSelected;
  const lifespan = formatLifespan(person);
  const shortCity = person.location ? person.location.split(",")[0].trim() : null;

  const borderClass = isHighlighted
    ? "border-2 border-secondary"
    : isInKinshipPath
    ? "border border-secondary"
    : isGhost
    ? "border border-dashed border-secondary/60"
    : !person.isAlive
    ? "border border-dashed border-font/22"
    : "border border-font/10";

  const matchRing = isSearchMatch
    ? { boxShadow: "0 0 0 4px var(--c-ring)" }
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
      className={`nodrag nopan absolute ${posClass} hidden md:flex w-11 h-11 items-center justify-center z-20 transition-opacity duration-150 ${
        isSelected
          ? "opacity-100 pointer-events-auto"
          : "opacity-0 pointer-events-none group-hover/node:opacity-100 group-hover/node:pointer-events-auto focus:opacity-100 focus:pointer-events-auto"
      }`}
    >
      <span
        className={`w-6 h-6 rounded-full bg-primary border flex items-center justify-center transition-colors duration-150 ${
          isSelected
            ? "border-secondary text-secondary hover:bg-secondary hover:text-on-secondary"
            : "border-font/22 text-on-surface-muted hover:border-secondary hover:text-secondary"
        }`}
      >
        <IconPlus size={13} />
      </span>
    </button>
  );

  const badgeText = isGhost
    ? "Pasangan ↗"
    : isViewer
    ? "Anda"
    : kinshipLabel ?? spouseOrderLabel ?? null;
  const hasTopBadge = Boolean(badgeText && !isDimmed);
  const hasBottomPortal = !isGhost && portalLinks.length > 0 && !isDimmed && !isCompactZoom;

  return (
    <div
      className="group/node relative transition-opacity duration-200 ease-out"
      style={{
        width: LAYOUT_CONSTANTS.NODE_WIDTH,
        height: LAYOUT_CONSTANTS.NODE_HEIGHT,
        opacity: isDimmed ? 0.16 : 1,
        filter: isDimmed ? "grayscale(0.5)" : undefined,
      }}
    >
      {/* Hidden React Flow handles aligned on exact symmetry axes */}
      <Handle type="target" position={Position.Top} id="top" />
      <Handle type="source" position={Position.Bottom} id="bottom" />
      <Handle type="target" position={Position.Left} id="left-t" />
      <Handle type="source" position={Position.Left} id="left-s" />
      <Handle type="target" position={Position.Right} id="right-t" />
      <Handle type="source" position={Position.Right} id="right-s" />

      {/* Centered kinship micro-tag riding the top border */}
      {badgeText && !isDimmed && (
        <span
          className={`pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 px-2 py-[2px] rounded-[4px] text-[11px] font-medium leading-none whitespace-nowrap border ${
            isViewer || isSelected
              ? "bg-secondary text-on-secondary border-secondary"
              : "bg-primary text-secondary border-font/12"
          }`}
        >
          {badgeText}
        </span>
      )}

      {/* Portrait Tile Card (184 x 132px, pure white over alabaster infinity space) */}
      <div
        key={isActiveSearchMatch ? `ripple-${rippleNonce}` : "normal"}
        role="button"
        tabIndex={0}
        aria-label={`${person.fullName}${badgeText ? ` (${badgeText})` : ""}, ${lifespan}${person.location ? `, ${person.location}` : ""}`}
        aria-pressed={isSelected}
        onClick={() => onSelect(person.id)}
        onKeyDown={handleKeyDown}
        style={matchRing}
        className={`nodrag pointer-events-auto w-full h-full px-3 pt-3.5 pb-2.5 rounded-[12px] bg-primary tile-whisper ${borderClass} ${
          isActiveSearchMatch ? "spotlight-active-ripple" : ""
        } flex flex-col items-center justify-center text-center gap-2 hover:border-font/25 transition-colors duration-150 cursor-pointer`}
      >
        <MemberAvatar
          fullName={person.fullName}
          photoUrl={person.photoUrl}
          size="md"
          className={!person.isAlive ? "opacity-85" : ""}
        />

        <div className="w-full min-w-0 flex flex-col items-center gap-0.5">
          <h2
            className={`font-display-editorial font-semibold tracking-[-0.01em] text-font line-clamp-2 w-full ${
              isCompactZoom
                ? "text-[18px] leading-[1.12]"
                : "text-[16px] leading-[1.15]"
            }`}
          >
            {!person.isAlive && (
              <span className="text-on-surface-muted font-normal mr-1">
                {getDeceasedHonorific(person.gender)}
              </span>
            )}
            {person.fullName}
          </h2>
          {!isCompactZoom && (
            <p className="text-[13px] font-medium leading-[1.2] text-on-surface-muted tabular-nums truncate w-full">
              {lifespan}
              {shortCity ? ` · ${shortCity}` : ""}
            </p>
          )}
        </div>
      </div>

      {/* Cross-branch marriage portal badge (shown only on original Gen 3 card, never overlapping '-' button) */}
      {!isGhost && portalLinks.length > 0 && !isDimmed && !isCompactZoom && (
        <div className="nodrag nopan pointer-events-auto absolute -bottom-7 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 whitespace-nowrap">
          {portalLinks.map((link) => (
            <button
              key={link.spouseId}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onFocusPerson(link.spouseId);
              }}
              title={`Lihat pasangan: ${link.label}`}
              className="px-2 py-[2px] rounded-[4px] bg-primary border border-secondary/70 text-[10.5px] font-medium text-secondary hover:bg-secondary hover:text-on-secondary transition-colors cursor-pointer"
            >
              {link.label} ↗
            </button>
          ))}
        </div>
      )}

      {/* Contextual '+' quick-add handles (44x44px touch target, hidden on ghost mirror cards) */}
      {!isDimmed && !isGhost && (
        <>
          {quickAddBtn(
            "parent",
            "Tambah Orang Tua",
            hasTopBadge
              ? "-top-[48px] left-1/2 -translate-x-1/2"
              : "-top-6 left-1/2 -translate-x-1/2"
          )}
          {quickAddBtn("spouse", "Tambah Pasangan", "top-1/2 -right-6 -translate-y-1/2")}
          {quickAddBtn(
            "child",
            "Tambah Anak",
            hasBottomPortal
              ? "-bottom-[66px] left-1/2 -translate-x-1/2"
              : "-bottom-6 left-1/2 -translate-x-1/2"
          )}
        </>
      )}
    </div>
  );
}

export const PersonNode = memo(PersonNodeComponent);
