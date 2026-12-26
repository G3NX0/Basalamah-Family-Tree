"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-[100dvh] w-full bg-primary flex items-center justify-center p-6">
      <div className="w-full max-w-[400px] rounded-[12px] border border-font/16 bg-primary p-6 flex flex-col gap-3">
        <h1 className="font-display-editorial text-[24px] font-medium text-font">
          Terjadi Gangguan
        </h1>
        <p className="text-[14px] text-on-surface-muted leading-[1.5]">
          {error.message || "Gagal memuat halaman silsilah keluarga."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="min-h-[44px] px-4 py-2 rounded-[8px] bg-secondary text-on-secondary text-[14px] font-medium"
        >
          Coba Lagi
        </button>
      </div>
    </main>
  );
}
