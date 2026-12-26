"use client";

import { useCallback, useEffect, useState } from "react";
import { IconClose, IconUndo } from "@/components/icons/Icons";
import { MemberAvatar } from "@/components/shared/MemberAvatar";
import { useAnimatedUnmount } from "@/hooks/use-animated-unmount";
import { restorePersonAction } from "@/actions/person.actions";
import { executeUndoAction } from "@/actions/undo.actions";
import { formatLifespan } from "@/lib/utils/date-format";
import { getDeceasedHonorific } from "@/lib/utils/generation-cohort";
import { useFamilyStore } from "@/store/use-family-store";
import type { BroadcastPayload, ChangeLogRecord, PersonRecord } from "@/types/family";

interface HistoryDrawerProps {
  onDelta: (delta: BroadcastPayload) => void;
}

const ACTION_LABEL: Record<string, string> = {
  CREATE: "Tambah",
  UPDATE: "Ubah",
  SOFT_DELETE: "Hapus",
  RESTORE: "Pulihkan",
};

const ENTITY_LABEL: Record<string, string> = {
  person: "Anggota",
  union: "Pasangan",
  parent_child: "Relasi Anak",
};

function formatShortTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function HistoryDrawer({ onDelta }: HistoryDrawerProps) {
  const historyOpen = useFamilyStore((s) => s.historyOpen);
  const setHistoryOpen = useFamilyStore((s) => s.setHistoryOpen);
  const viewerPersonId = useFamilyStore((s) => s.viewerPersonId);
  const persons = useFamilyStore((s) => s.persons);
  const applyDelta = useFamilyStore((s) => s.applyDelta);
  const replaceGraph = useFamilyStore((s) => s.replaceGraph);
  const showToast = useFamilyStore((s) => s.showToast);
  const openPinModal = useFamilyStore((s) => s.openPinModal);

  const { mounted, isExiting } = useAnimatedUnmount(historyOpen, 210);

  const [tab, setTab] = useState<"deleted" | "logs">("deleted");
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<ChangeLogRecord[]>([]);
  const [deletedPersons, setDeletedPersons] = useState<PersonRecord[]>([]);

  const viewer = persons.find((p) => p.id === viewerPersonId) ?? null;
  const actorLabel = viewer?.nickname || viewer?.fullName || null;

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/history", { cache: "no-store" });
      if (!res.ok) throw new Error("Gagal memuat riwayat.");
      const data = (await res.json()) as {
        logs: ChangeLogRecord[];
        deletedPersons: PersonRecord[];
      };
      setLogs(data.logs ?? []);
      setDeletedPersons(data.deletedPersons ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat riwayat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!historyOpen) return;
    void fetchHistory();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setHistoryOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [historyOpen, fetchHistory, setHistoryOpen]);

  if (!mounted) return null;

  const handleRestorePerson = async (person: PersonRecord) => {
    setBusyId(person.id);
    try {
      const res = await restorePersonAction(person.id, actorLabel);
      if (!res.ok) {
        if (res.error === "PIN_REQUIRED") {
          openPinModal();
          showToast({ message: "Masukkan kode keluarga untuk memulihkan data." });
          return;
        }
        showToast({ message: res.error, tone: "error" });
        return;
      }
      applyDelta(res.delta, true);
      onDelta(res.delta);
      showToast({ message: `${res.person.fullName} berhasil dipulihkan.` });
      await fetchHistory();
    } finally {
      setBusyId(null);
    }
  };

  const handleUndoLog = async (logId: string) => {
    setBusyId(logId);
    try {
      const res = await executeUndoAction(logId);
      if (!res.ok) {
        if (res.error === "PIN_REQUIRED") {
          openPinModal();
          showToast({ message: "Masukkan kode keluarga untuk mengurungkan perubahan." });
          return;
        }
        showToast({ message: res.error, tone: "error" });
        return;
      }
      replaceGraph(res.graph);
      onDelta(res.delta);
      showToast({ message: res.restoredLabel });
      await fetchHistory();
    } finally {
      setBusyId(null);
    }
  };

  const getLogSubject = (log: ChangeLogRecord): string => {
    const snap = (log.afterSnapshot ?? log.beforeSnapshot) as { fullName?: string } | null;
    if (snap && typeof snap.fullName === "string" && snap.fullName.trim()) {
      return snap.fullName;
    }
    return ENTITY_LABEL[log.entityType] || log.entityType;
  };

  return (
    <div
      className={`${
        isExiting ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      } fixed inset-0 z-50 flex items-end lg:items-stretch lg:justify-end bg-font/35`}
      onClick={(e) => {
        if (e.target === e.currentTarget) setHistoryOpen(false);
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-drawer-title"
        className={`${
          isExiting ? "animate-sheet-out" : "animate-sheet-in"
        } w-full h-[78dvh] lg:h-full lg:w-[400px] rounded-t-[16px] lg:rounded-none lg:rounded-l-[12px] bg-primary hud-whisper border border-font/14 flex flex-col overflow-hidden`}
      >
        <div className="px-5 py-4 border-b hairline-divider flex items-center justify-between gap-2 shrink-0">
          <div>
            <h2
              id="history-drawer-title"
              className="font-display-editorial text-[20px] font-medium text-font"
            >
              Riwayat & Pemulihan
            </h2>
            <p className="text-[12.5px] text-on-surface-subtle mt-0.5">
              Pulihkan anggota terhapus atau urungkan 30 aktivitas terakhir.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup riwayat"
            onClick={() => setHistoryOpen(false)}
            className="w-10 h-10 -mr-1.5 rounded-[8px] flex items-center justify-center text-font hover:bg-btn-hover shrink-0"
          >
            <IconClose size={17} />
          </button>
        </div>

        <div className="px-5 pt-3 pb-2 shrink-0">
          <div className="grid grid-cols-2 p-0.5 rounded-[8px] bg-surface-subtle border border-font/12">
            <button
              type="button"
              aria-pressed={tab === "deleted"}
              onClick={() => setTab("deleted")}
              className={`min-h-[38px] rounded-[6px] text-[13px] font-medium transition-colors ${
                tab === "deleted"
                  ? "bg-primary text-font border border-font/12"
                  : "text-on-surface-muted hover:text-font"
              }`}
            >
              Data Terhapus ({deletedPersons.length})
            </button>
            <button
              type="button"
              aria-pressed={tab === "logs"}
              onClick={() => setTab("logs")}
              className={`min-h-[38px] rounded-[6px] text-[13px] font-medium transition-colors ${
                tab === "logs"
                  ? "bg-primary text-font border border-font/12"
                  : "text-on-surface-muted hover:text-font"
              }`}
            >
              Aktivitas Terbaru
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3 overscroll-contain">
          {loading ? (
            <p className="text-[14px] text-on-surface-subtle py-8 text-center">
              Memuat riwayat...
            </p>
          ) : error ? (
            <p role="alert" className="text-[14px] text-secondary py-6 text-center">
              {error}
            </p>
          ) : tab === "deleted" ? (
            deletedPersons.length === 0 ? (
              <p className="text-[14px] text-on-surface-subtle py-8 text-center">
                Tidak ada data anggota yang terhapus.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-font/[0.08]">
                {deletedPersons.map((p) => (
                  <li key={p.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MemberAvatar fullName={p.fullName} photoUrl={p.photoUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="font-display-editorial text-[15px] font-medium text-font truncate">
                          {!p.isAlive ? `${getDeceasedHonorific(p.gender)} ` : ""}
                          {p.fullName}
                        </p>
                        <p className="text-[12.5px] text-on-surface-subtle truncate tabular-nums">
                          {formatLifespan(p)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => void handleRestorePerson(p)}
                      className="min-h-[38px] px-3 rounded-[8px] bg-secondary text-on-secondary text-[12.5px] font-medium shrink-0 hover:opacity-92 disabled:opacity-50"
                    >
                      {busyId === p.id ? "Memulihkan..." : "Pulihkan"}
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : logs.length === 0 ? (
            <p className="text-[14px] text-on-surface-subtle py-8 text-center">
              Belum ada aktivitas perubahan tercatat.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-font/[0.08]">
              {logs.map((log) => (
                <li key={log.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-1.5 py-[2px] rounded-[4px] bg-font/[0.06] text-[11px] font-medium text-on-surface-muted leading-none">
                        {ACTION_LABEL[log.action] || log.action}
                      </span>
                      <span className="text-[14px] font-medium text-font truncate">
                        {getLogSubject(log)}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-on-surface-subtle mt-0.5 tabular-nums truncate">
                      {formatShortTime(log.createdAt)}
                      {log.actorLabel ? ` · oleh ${log.actorLabel}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === log.id}
                    onClick={() => void handleUndoLog(log.id)}
                    aria-label={`Urungkan ${getLogSubject(log)}`}
                    className="min-h-[36px] px-2.5 rounded-[8px] bg-btn-surface border border-font/12 text-[12.5px] font-medium text-font inline-flex items-center gap-1 hover:bg-btn-hover disabled:opacity-50 shrink-0"
                  >
                    <IconUndo size={13} />
                    <span>Urungkan</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
