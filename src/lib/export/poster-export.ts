import { LAYOUT_CONSTANTS } from "@/lib/constants/design-tokens";
import { findKinship } from "@/lib/kinship/relationship-engine";
import type { ComputedTreeLayout } from "@/lib/layout/tree-layout";
import { formatLifespan, getInitials } from "@/lib/utils/date-format";
import { getDeceasedHonorific } from "@/lib/utils/generation-cohort";
import type { FamilyGraph, KinshipLocale } from "@/types/family";

interface PosterOptions {
  theme: "dark" | "light";
  title?: string;
  activePovId?: string | null;
  kinshipLocale?: KinshipLocale;
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function truncateText(value: string, maxChars: number): string {
  if (value.length <= maxChars) return value;
  return `${value.slice(0, maxChars - 1).trimEnd()}...`;
}

/**
 * Builds a crisp, print-ready SVG poster directly from computed ELK layout coordinates.
 * Follows the exact 3-color design system palette in Dark or Light mode.
 */
export function buildFamilyPosterSvg(
  graph: FamilyGraph,
  layout: ComputedTreeLayout,
  options: PosterOptions
): { svg: string; width: number; height: number } {
  const isDark = options.theme === "dark";
  const palette = isDark
    ? {
        canvas: "#16171A",
        surface: "#1F2125",
        surfaceSubtle: "#2A2D33",
        ink: "#F4F4F5",
        muted: "#B4B6BA",
        subtle: "#96999F",
        accent: "#DF764A",
        onAccent: "#111315",
        dot: "rgba(255,255,255,0.12)",
        edge: "rgba(244,244,245,0.28)",
        border: "rgba(244,244,245,0.14)",
        borderDeceased: "rgba(244,244,245,0.28)",
      }
    : {
        canvas: "#EAE7E0",
        surface: "#FAF9F6",
        surfaceSubtle: "#EEEDE8",
        ink: "#111315",
        muted: "#4E5054",
        subtle: "#66686C",
        accent: "#9E4B28",
        onAccent: "#FFFFFF",
        dot: "rgba(17,19,21,0.18)",
        edge: "rgba(17,19,21,0.34)",
        border: "rgba(17,19,21,0.12)",
        borderDeceased: "rgba(17,19,21,0.28)",
      };

  const padX = 72;
  const headerH = 128;
  const padBottom = 72;
  const treeMinX = layout.bounds.minX;
  const treeMinY = layout.bounds.minY - 18;
  const treeW = Math.max(400, layout.bounds.maxX - treeMinX);
  const treeH = Math.max(240, layout.bounds.maxY - treeMinY);

  const width = Math.ceil(treeW + padX * 2);
  const height = Math.ceil(treeH + headerH + padBottom);
  const offsetX = padX - treeMinX;
  const offsetY = headerH - treeMinY;

  const title = options.title || "Basalamah Silsilah Keluarga";
  const povPerson = options.activePovId
    ? graph.persons.find((p) => p.id === options.activePovId) ?? null
    : null;
  const subtitle = `${graph.persons.length} Anggota${
    povPerson ? ` · Sudut pandang: ${povPerson.fullName}` : ""
  } · Dicetak ${new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })}`;

  const personPos = new Map(layout.persons.map((p) => [p.person.id, p]));
  const unionPos = new Map(layout.unions.map((u) => [u.union.id, u]));

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
  );
  parts.push(`<defs>
    <pattern id="dotGrid" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="12" cy="12" r="1.15" fill="${palette.dot}" />
    </pattern>
  </defs>`);

  // Canvas & dot grid
  parts.push(`<rect width="${width}" height="${height}" fill="${palette.canvas}" />`);
  parts.push(`<rect width="${width}" height="${height}" fill="url(#dotGrid)" />`);

  // Editorial header
  parts.push(
    `<text x="${padX}" y="62" font-family="Georgia, 'Times New Roman', serif" font-size="34" font-weight="600" fill="${palette.ink}">${escapeXml(title)}</text>`
  );
  parts.push(
    `<text x="${padX}" y="92" font-family="system-ui, -apple-system, sans-serif" font-size="14" fill="${palette.muted}">${escapeXml(subtitle)}</text>`
  );
  parts.push(
    `<line x1="${padX}" y1="108" x2="${width - padX}" y2="108" stroke="${palette.border}" stroke-width="1" />`
  );

  // Lineage edges (marriage + orthogonal parent-child)
  for (const uItem of layout.unions) {
    const u = uItem.union;
    const p1 = personPos.get(u.partner1Id);
    const p2 = u.partner2Id ? personPos.get(u.partner2Id) : undefined;
    const ux = uItem.x + LAYOUT_CONSTANTS.UNION_SIZE / 2 + offsetX;
    const uy = uItem.y + LAYOUT_CONSTANTS.UNION_SIZE / 2 + offsetY;
    const dash = u.status === "DIVORCED" || u.status === "WIDOWED" ? ' stroke-dasharray="4 4"' : "";

    if (p1 && p2) {
      const p1Left = p1.x <= p2.x;
      const left = p1Left ? p1 : p2;
      const right = p1Left ? p2 : p1;
      const lx = left.x + LAYOUT_CONSTANTS.NODE_WIDTH + offsetX;
      const ly = left.y + LAYOUT_CONSTANTS.NODE_HEIGHT / 2 + offsetY;
      const rx = right.x + offsetX;
      const ry = right.y + LAYOUT_CONSTANTS.NODE_HEIGHT / 2 + offsetY;
      parts.push(
        `<path d="M ${lx} ${ly} L ${rx} ${ry}" fill="none" stroke="${palette.edge}" stroke-width="1.6"${dash} />`
      );
    } else if (p1) {
      const sx = p1.x + LAYOUT_CONSTANTS.NODE_WIDTH / 2 + offsetX;
      const sy = p1.y + LAYOUT_CONSTANTS.NODE_HEIGHT + offsetY;
      parts.push(
        `<path d="M ${sx} ${sy} L ${ux} ${uy}" fill="none" stroke="${palette.edge}" stroke-width="1.6" />`
      );
    }
  }

  for (const pc of graph.parentChild) {
    const uItem = unionPos.get(pc.unionId);
    const child = personPos.get(pc.childId);
    if (!uItem || !child) continue;
    const sx = uItem.x + LAYOUT_CONSTANTS.UNION_SIZE / 2 + offsetX;
    const sy = uItem.y + LAYOUT_CONSTANTS.UNION_SIZE + offsetY;
    const tx = child.x + LAYOUT_CONSTANTS.NODE_WIDTH / 2 + offsetX;
    const ty = child.y + offsetY;
    const midY = Math.round((sy + ty) / 2);
    const dash = pc.relationType === "ADOPTED" ? ' stroke-dasharray="4 4"' : "";
    parts.push(
      `<path d="M ${sx} ${sy} L ${sx} ${midY} L ${tx} ${midY} L ${tx} ${ty}" fill="none" stroke="${palette.edge}" stroke-width="1.5"${dash} />`
    );
  }

  // Union rings
  for (const uItem of layout.unions) {
    const cx = uItem.x + LAYOUT_CONSTANTS.UNION_SIZE / 2 + offsetX;
    const cy = uItem.y + LAYOUT_CONSTANTS.UNION_SIZE / 2 + offsetY;
    const dash = uItem.union.status === "DIVORCED" ? ' stroke-dasharray="2 2"' : "";
    if (uItem.isPair) {
      parts.push(
        `<circle cx="${cx - 2}" cy="${cy}" r="3.6" fill="${palette.surface}" stroke="${palette.edge}" stroke-width="1.4"${dash} />`
      );
      parts.push(
        `<circle cx="${cx + 2}" cy="${cy}" r="3.6" fill="${palette.surface}" stroke="${palette.edge}" stroke-width="1.4"${dash} />`
      );
    } else {
      parts.push(
        `<path d="M ${cx} ${cy - 3.5} L ${cx + 3.5} ${cy} L ${cx} ${cy + 3.5} L ${cx - 3.5} ${cy} Z" fill="${palette.surface}" stroke="${palette.edge}" stroke-width="1.4" />`
      );
    }
  }

  // Person cards
  const locale: KinshipLocale = options.kinshipLocale ?? "ar-id";
  for (const item of layout.persons) {
    const p = item.person;
    const x = item.x + offsetX;
    const y = item.y + offsetY;
    const w = LAYOUT_CONSTANTS.NODE_WIDTH;
    const h = LAYOUT_CONSTANTS.NODE_HEIGHT;
    const cx = x + w / 2;

    const kinshipLabel =
      options.activePovId && options.activePovId !== p.id
        ? findKinship(options.activePovId, p.id, graph, locale)?.label ?? null
        : options.activePovId === p.id
        ? "Anda"
        : null;

    const isViewer = options.activePovId === p.id;
    const borderStroke = isViewer
      ? palette.accent
      : !p.isAlive
      ? palette.borderDeceased
      : palette.border;
    const borderDash = !p.isAlive && !isViewer ? ' stroke-dasharray="4 3"' : "";
    const borderW = isViewer ? 2 : 1;

    parts.push(
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${palette.surface}" stroke="${borderStroke}" stroke-width="${borderW}"${borderDash} />`
    );

    if (kinshipLabel && kinshipLabel !== "Kerabat Jauh") {
      const badgeW = Math.min(168, Math.max(48, kinshipLabel.length * 6.8 + 16));
      const bx = cx - badgeW / 2;
      const by = y - 10;
      parts.push(
        `<rect x="${bx}" y="${by}" width="${badgeW}" height="18" rx="4" fill="${
          isViewer ? palette.accent : palette.surface
        }" stroke="${isViewer ? palette.accent : palette.border}" stroke-width="1" />`
      );
      parts.push(
        `<text x="${cx}" y="${by + 12.5}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="10.5" font-weight="600" fill="${
          isViewer ? palette.onAccent : palette.accent
        }">${escapeXml(truncateText(kinshipLabel, 24))}</text>`
      );
    }

    // Avatar monogram circle
    const initials = getInitials(p.fullName);
    parts.push(
      `<circle cx="${cx}" cy="${y + 42}" r="22" fill="${palette.surfaceSubtle}" stroke="${palette.border}" stroke-width="1" />`
    );
    parts.push(
      `<text x="${cx}" y="${y + 47}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="14" font-weight="600" fill="${palette.ink}">${escapeXml(initials)}</text>`
    );

    // Name + Alm./Almh.
    const prefix = !p.isAlive ? `${getDeceasedHonorific(p.gender)} ` : "";
    const displayName = truncateText(`${prefix}${p.fullName}`, 24);
    parts.push(
      `<text x="${cx}" y="${y + 84}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="13.5" font-weight="600" fill="${palette.ink}">${escapeXml(displayName)}</text>`
    );

    // Lifespan + city
    const shortCity = p.location ? p.location.split(",")[0].trim() : null;
    const meta = truncateText(
      `${formatLifespan(p)}${shortCity ? ` · ${shortCity}` : ""}`,
      28
    );
    parts.push(
      `<text x="${cx}" y="${y + 106}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="11.5" fill="${palette.muted}">${escapeXml(meta)}</text>`
    );
  }

  parts.push(`</svg>`);
  return { svg: parts.join("\n"), width, height };
}

export function downloadSvgPoster(svg: string, filename: string): void {
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadUltraHdPngPoster(
  svg: string,
  width: number,
  height: number,
  filename: string,
  targetScale = 4
): Promise<{ width: number; height: number; sizeBytes: number }> {
  const maxDim = Math.max(width, height, 1);
  const safeScale = Math.max(2, Math.min(targetScale, Math.floor(11000 / maxDim) || 2));
  const outW = Math.round(width * safeScale);
  const outH = Math.round(height * safeScale);

  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal merender gambar poster."));
      el.src = svgUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D tidak tersedia pada browser ini.");
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, outW, outH);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Gagal menghasilkan file PNG."));
        },
        "image/png",
        1
      );
    });

    const dlUrl = URL.createObjectURL(pngBlob);
    const link = document.createElement("a");
    link.href = dlUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(dlUrl), 2000);

    return { width: outW, height: outH, sizeBytes: pngBlob.size };
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
