"use client";

import { useEffect, useState } from "react";
import { IconClose } from "@/components/icons/Icons";
import { useAnimatedUnmount } from "@/hooks/use-animated-unmount";
import { useFamilyStore } from "@/store/use-family-store";

export function PinUnlockModal() {
  const pinModalOpen = useFamilyStore((s) => s.pinModalOpen);
  const closePinModal = useFamilyStore((s) => s.closePinModal);
  const setEditPinState = useFamilyStore((s) => s.setEditPinState);
  const showToast = useFamilyStore((s) => s.showToast);

  const { mounted, isExiting } = useAnimatedUnmount(pinModalOpen, 210);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!pinModalOpen) return;
    setPin("");
    setError(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePinModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pinModalOpen, closePinModal]);

  if (!mounted) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError("Masukkan kode keluarga terlebih dahulu.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/verify-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Kode keluarga tidak sesuai.");
        return;
      }
      setEditPinState(true, true);
      closePinModal();
      showToast({ message: "Akses edit dibuka untuk perangkat ini." });
    } catch {
      setError("Tidak dapat memverifikasi kode. Periksa koneksi Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`${
        isExiting ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      } fixed inset-0 z-[60] flex items-center justify-center p-4 bg-font/35`}
      onClick={(e) => {
        if (e.target === e.currentTarget) closePinModal();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pin-modal-title"
        className={`${
          isExiting ? "animate-modal-out" : "animate-modal-in"
        } w-full max-w-[360px] rounded-[12px] bg-primary hud-whisper border border-font/14 p-5 flex flex-col gap-4`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2
              id="pin-modal-title"
              className="font-display-editorial text-[20px] font-medium text-font"
            >
              Masukkan Kode Keluarga
            </h2>
            <p className="text-[13px] text-on-surface-muted mt-0.5 leading-[1.4]">
              Membaca silsilah tetap bebas. Kode ini hanya diminta sekali per perangkat untuk mengedit, menambah, atau menghapus data.
            </p>
          </div>
          <button
            type="button"
            aria-label="Tutup dialog kode keluarga"
            onClick={closePinModal}
            className="w-10 h-10 -mr-1.5 -mt-1 rounded-[8px] flex items-center justify-center text-font hover:bg-btn-hover shrink-0"
          >
            <IconClose size={17} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-[13px] font-medium text-font">Kode Keluarga</span>
            <input
              type="password"
              inputMode="text"
              autoComplete="off"
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Contoh: 123456"
              className="min-h-[44px] w-full px-3 rounded-[8px] bg-btn-surface border border-font/14 text-[15px] text-font placeholder:text-on-surface-subtle focus:border-secondary focus:outline-none"
            />
          </label>

          {error && (
            <p role="alert" className="text-[13px] font-medium text-secondary">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={closePinModal}
              className="min-h-[44px] px-4 rounded-[8px] border border-font/14 text-[14px] font-medium text-font hover:bg-btn-hover transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-4 rounded-[8px] bg-secondary text-on-secondary text-[14px] font-medium hover:opacity-92 disabled:opacity-50 transition-opacity"
            >
              {submitting ? "Memeriksa..." : "Buka Akses Edit"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
