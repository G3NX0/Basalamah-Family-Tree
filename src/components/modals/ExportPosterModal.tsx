"use client";

import { useEffect, useState } from "react";
import { IconClose, IconDownload } from "@/components/icons/Icons";
import { useAnimatedUnmount } from "@/hooks/use-animated-unmount";
import {
  buildFamilyPosterSvg,
  downloadSvgPoster,
  downloadUltraHdPngPoster,
} from "@/lib/export/poster-export";
import { computeCollapsedGraph } from "@/lib/layout/branch-collapse";
import { computeTreeLayout } from "@/lib/layout/tree-layout";
import { useFamilyStore } from "@/store/use-family-store";

export function ExportPosterModal() {
  const exportOpen = useFamilyStore((s) => s.exportOpen);
  const setExportOpen = useFamilyStore((s) => s.setExportOpen);
  const theme = useFamilyStore((s) => s.theme);
  const persons = useFamilyStore((s) => s.persons);
  const unions = useFamilyStore((s) => s.unions);
  const parentChild = useFamilyStore((s) => s.parentChild);
  const collapsedUnionIds = useFamilyStore((s) => s.collapsedUnionIds);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const kinshipLocale = useFamilyStore((s) => s.kinshipLocale);
  const showToast = useFamilyStore((s) => s.showToast);

  const { mounted, isExiting } = useAnimatedUnmount(exportOpen, 210);

  const [posterTheme, setPosterTheme] = useState<"dark" | "light">(theme);
  const [title, setTitle] = useState("Basalamah Silsilah Keluarga");
  const [busy, setBusy] = useState<"png" | "svg" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!exportOpen) return;
    setPosterTheme(theme);
    setError(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exportOpen, theme, setExportOpen]);

  if (!mounted) return null;

  const generatePoster = async () => {
    const fullGraph = { persons, unions, parentChild };
    const { visibleGraph } = computeCollapsedGraph(
      fullGraph,
      new Set(collapsedUnionIds)
    );
    const layout = await computeTreeLayout(visibleGraph);
    return buildFamilyPosterSvg(visibleGraph, layout, {
      theme: posterTheme,
      title: title.trim() || "Basalamah Silsilah Keluarga",
      activePovId: viewerPersonId,
      kinshipLocale,
    });
  };

  const handleExportSvg = async () => {
    setBusy("svg");
    setError(null);
    try {
      const { svg } = await generatePoster();
      downloadSvgPoster(svg, `silsilah-basalamah-${posterTheme}.svg`);
      showToast({ message: "Poster SVG vektor siap dicetak dan di-zoom tanpa batas." });
      setExportOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekspor SVG.");
    } finally {
      setBusy(null);
    }
  };

  const handleExportPng = async () => {
    setBusy("png");
    setError(null);
    try {
      const { svg, width, height } = await generatePoster();
      const result = await downloadUltraHdPngPoster(
        svg,
        width,
        height,
        `silsilah-basalamah-${posterTheme}-ultrahd.png`,
        4
      );
      const mb = (result.sizeBytes / (1024 * 1024)).toFixed(1);
      showToast({
        message: `Poster PNG Ultra-HD (${result.width}x${result.height}, ${mb} MB) diunduh.`,
      });
      setExportOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengekspor PNG.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      className={`${
        isExiting ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      } fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-5 bg-font/35`}
      onClick={(e) => {
        if (e.target === e.currentTarget) setExportOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
        className={`${
          isExiting ? "animate-modal-out" : "animate-modal-in"
        } w-full sm:max-w-[420px] rounded-t-[16px] sm:rounded-[12px] bg-primary hud-whisper border border-font/14 p-5 flex flex-col gap-4`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2
              id="export-modal-title"
              className="font-display-editorial text-[20px] font-medium text-font"
            >
              Ekspor Poster Silsilah
            </h2>
            <p className="text-[13px] text-on-surface-muted mt-0.5 leading-[1.4]">
              Dirender langsung dari struktur vektor pohon agar tetap tajam saat di-zoom atau dicetak.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup ekspor poster"
            onClick={() => setExportOpen(false)}
            className="w-10 h-10 -mr-1.5 -mt-1 rounded-[8px] flex items-center justify-center text-font hover:bg-btn-hover shrink-0"
          >
            <IconClose size={17} />
          </button>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[13px] font-medium text-font">Judul Header Poster</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={60}
            className="min-h-[44px] w-full px-3 rounded-[8px] bg-btn-surface border border-font/14 text-[14px] text-font focus:border-secondary focus:outline-none"
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-font">Tema Warna</span>
          <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Tema poster">
            <button
              type="button"
              role="radio"
              aria-checked={posterTheme === "dark"}
              onClick={() => setPosterTheme("dark")}
              className={`min-h-[42px] rounded-[8px] border text-[13.5px] font-medium transition-colors ${
                posterTheme === "dark"
                  ? "bg-secondary text-on-secondary border-secondary"
                  : "bg-btn-surface text-font border-font/14 hover:bg-btn-hover"
              }`}
            >
              Tema Gelap
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={posterTheme === "light"}
              onClick={() => setPosterTheme("light")}
              className={`min-h-[42px] rounded-[8px] border text-[13.5px] font-medium transition-colors ${
                posterTheme === "light"
                  ? "bg-secondary text-on-secondary border-secondary"
                  : "bg-btn-surface text-font border-font/14 hover:bg-btn-hover"
              }`}
            >
              Tema Terang (Cetak)
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-[13px] font-medium text-secondary">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2 pt-2 border-t hairline-divider">
          <button
            type="button"
            disabled={busy !== null || persons.length === 0}
            onClick={() => void handleExportPng()}
            className="min-h-[46px] w-full px-4 rounded-[8px] bg-secondary text-on-secondary text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:opacity-92 disabled:opacity-50"
          >
            <IconDownload size={16} />
            <span>{busy === "png" ? "Merender Ultra-HD..." : "Unduh PNG Ultra-HD (4x)"}</span>
          </button>
          <button
            type="button"
            disabled={busy !== null || persons.length === 0}
            onClick={() => void handleExportSvg()}
            className="min-h-[44px] w-full px-4 rounded-[8px] bg-btn-surface border border-font/14 text-font text-[14px] font-medium inline-flex items-center justify-center gap-2 hover:bg-btn-hover disabled:opacity-50"
          >
            <IconDownload size={16} />
            <span>{busy === "svg" ? "Menyiapkan SVG..." : "Unduh SVG Vektor (Lossless)"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
