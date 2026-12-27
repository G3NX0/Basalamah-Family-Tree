"use client";

import { useRef, useState } from "react";
import { IconUpload } from "@/components/icons/Icons";
import { MemberAvatar } from "@/components/shared/MemberAvatar";
import { uploadMemberPhoto } from "@/lib/utils/upload-photo";
import { useFamilyStore } from "@/store/use-family-store";
import type { Gender, PersonRecord } from "@/types/family";

export interface PersonFormValues {
  fullName: string;
  nickname: string | null;
  gender: Gender;
  photoUrl: string | null;
  birthYear: number | null;
  birthMonth: number | null;
  birthDay: number | null;
  isAlive: boolean;
  deathYear: number | null;
  deathMonth: number | null;
  deathDay: number | null;
  location: string | null;
  phone: string | null;
}

interface MemberQuickEditFormProps {
  initial?: PersonRecord;
  submitLabel: string;
  isSubmitting: boolean;
  error: string | null;
  conflictLatest?: PersonRecord | null;
  onLoadLatest?: () => void;
  onForceOverwrite?: (values: PersonFormValues) => void;
  onSubmit: (values: PersonFormValues) => void;
  onCancel: () => void;
}

const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

function parseOptionalInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isInteger(n) ? n : null;
}

export function MemberQuickEditForm({
  initial,
  submitLabel,
  isSubmitting,
  error,
  conflictLatest,
  onLoadLatest,
  onForceOverwrite,
  onSubmit,
  onCancel,
}: MemberQuickEditFormProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const openPinModal = useFamilyStore((s) => s.openPinModal);

  const [fullName, setFullName] = useState(initial?.fullName ?? "");
  const [nickname, setNickname] = useState(initial?.nickname ?? "");
  const [gender, setGender] = useState<Gender>(initial?.gender ?? "M");
  const [photoUrl, setPhotoUrl] = useState<string | null>(initial?.photoUrl ?? null);
  const [isAlive, setIsAlive] = useState(initial?.isAlive ?? true);
  const [birthYear, setBirthYear] = useState(initial?.birthYear?.toString() ?? "");
  const [birthMonth, setBirthMonth] = useState(initial?.birthMonth?.toString() ?? "");
  const [birthDay, setBirthDay] = useState(initial?.birthDay?.toString() ?? "");
  const [deathYear, setDeathYear] = useState(initial?.deathYear?.toString() ?? "");
  const [deathMonth, setDeathMonth] = useState(initial?.deathMonth?.toString() ?? "");
  const [deathDay, setDeathDay] = useState(initial?.deathDay?.toString() ?? "");
  const [location, setLocation] = useState(initial?.location ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const buildValues = (): PersonFormValues => ({
    fullName: fullName.trim(),
    nickname: nickname.trim() || null,
    gender,
    photoUrl,
    isAlive,
    birthYear: parseOptionalInt(birthYear),
    birthMonth: parseOptionalInt(birthMonth),
    birthDay: parseOptionalInt(birthDay),
    deathYear: isAlive ? null : parseOptionalInt(deathYear),
    deathMonth: isAlive ? null : parseOptionalInt(deathMonth),
    deathDay: isAlive ? null : parseOptionalInt(deathDay),
    location: location.trim() || null,
    phone: phone.trim() || null,
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const url = await uploadMemberPhoto(file);
      setPhotoUrl(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Gagal mengunggah foto.";
      if (msg === "PIN_REQUIRED") {
        openPinModal();
        setUploadError("Masukkan kode keluarga terlebih dahulu untuk mengunggah foto.");
      } else {
        setUploadError(msg);
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(buildValues());
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {/* Optimistic Lock Conflict Banner */}
      {conflictLatest && (
        <div
          role="alert"
          className="rounded-[8px] border border-secondary bg-surface-subtle p-3 flex flex-col gap-2"
        >
          <p className="text-[13px] font-medium text-font">
            Data baru saja diperbarui anggota lain.
          </p>
          <div className="flex flex-wrap gap-2">
            {onLoadLatest && (
              <button
                type="button"
                onClick={onLoadLatest}
                className="min-h-[44px] px-3 rounded-[8px] bg-primary border border-font/16 text-[13px] font-medium text-font hover:bg-surface-subtle"
              >
                Muat Versi Terbaru
              </button>
            )}
            {onForceOverwrite && (
              <button
                type="button"
                onClick={() => onForceOverwrite(buildValues())}
                className="min-h-[44px] px-3 rounded-[8px] bg-secondary text-on-secondary text-[13px] font-medium"
              >
                Timpa dengan Perubahan Saya
              </button>
            )}
          </div>
        </div>
      )}

      {/* Photo Upload or Blank Default */}
      <div className="flex items-center gap-3.5 p-3 rounded-[8px] bg-surface-subtle/60 border border-font/16">
        <MemberAvatar
          fullName={fullName || "A"}
          photoUrl={photoUrl}
          size="md"
        />
        <div className="flex flex-col gap-1.5 min-w-0">
          <span className="text-[13px] font-medium text-font">
            Foto Profil (Opsional)
          </span>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="sr-only"
              aria-label="Pilih file foto profil"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="min-h-[44px] px-3 rounded-[8px] bg-btn-surface border border-font/14 text-[13px] font-medium text-font inline-flex items-center gap-1.5 hover:bg-btn-hover disabled:opacity-50 transition-colors"
            >
              <IconUpload size={14} />
              <span>{uploading ? "Mengompresi..." : "Upload Foto"}</span>
            </button>
            {photoUrl && (
              <button
                type="button"
                onClick={() => setPhotoUrl(null)}
                className="min-h-[44px] px-3 rounded-[8px] text-[13px] font-medium text-on-surface-muted hover:text-font hover:bg-surface-subtle"
              >
                Kosongkan
              </button>
            )}
          </div>
          {uploadError && (
            <p className="text-[13px] text-secondary">{uploadError}</p>
          )}
        </div>
      </div>

      {/* Full Name */}
      <label className="flex flex-col gap-1">
        <span className="text-[14px] font-medium text-font">Nama Lengkap</span>
        <input
          type="text"
          required
          maxLength={120}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Contoh: Ahmad Al-Haddad"
          className="min-h-[44px] w-full px-3 py-2 rounded-[8px] bg-primary border border-font/16 text-[15px] text-font placeholder:text-on-surface-subtle focus:border-secondary"
        />
      </label>

      {/* Nickname & Gender */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-[14px] font-medium text-font">
            Panggilan <span className="text-on-surface-subtle font-normal">(opsional)</span>
          </span>
          <input
            type="text"
            maxLength={60}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="Mis. Azam / Ami Fauzi"
            className="min-h-[44px] w-full px-3 py-2 rounded-[8px] bg-btn-surface border border-font/14 text-[15px] text-font placeholder:text-on-surface-subtle focus:border-secondary"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[14px] font-medium text-font">Jenis Kelamin</span>
          <select
            value={gender}
            onChange={(e) => setGender(e.target.value as Gender)}
            className="select-field min-h-[44px] w-full px-3 py-2 rounded-[8px] border border-font/14 text-[15px] text-font focus:border-secondary"
          >
            <option value="M">Laki-laki</option>
            <option value="F">Perempuan</option>
            <option value="OTHER">Belum diisi</option>
          </select>
        </label>
      </div>

      {/* Status */}
      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-[14px] font-medium text-font mb-1">Status</legend>
        <div className="grid grid-cols-2 gap-2">
          <label
            className={`min-h-[44px] px-3 py-2 rounded-[8px] border flex items-center gap-2 text-[14px] font-medium ${
              isAlive
                ? "border-secondary bg-secondary/10 text-font"
                : "border-font/16 bg-primary text-on-surface-muted hover:bg-surface-subtle"
            }`}
          >
            <input
              type="radio"
              name="isAlive"
              checked={isAlive}
              onChange={() => setIsAlive(true)}
              className="accent-secondary"
            />
            <span>Masih Hidup</span>
          </label>
          <label
            className={`min-h-[44px] px-3 py-2 rounded-[8px] border flex items-center gap-2 text-[14px] font-medium ${
              !isAlive
                ? "border-secondary bg-secondary/10 text-font"
                : "border-font/16 bg-primary text-on-surface-muted hover:bg-surface-subtle"
            }`}
          >
            <input
              type="radio"
              name="isAlive"
              checked={!isAlive}
              onChange={() => setIsAlive(false)}
              className="accent-secondary"
            />
            <span>Telah Berpulang</span>
          </label>
        </div>
      </fieldset>

      {/* Partial Birth Date */}
      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-[14px] font-medium text-font mb-1">
          Tanggal Lahir <span className="text-on-surface-subtle font-normal">(boleh tahun saja)</span>
        </legend>
        <div className="grid grid-cols-3 gap-2">
          <input
            type="number"
            min={1}
            max={31}
            value={birthDay}
            onChange={(e) => setBirthDay(e.target.value)}
            placeholder="Tgl"
            aria-label="Tanggal lahir (1 sampai 31)"
            className="min-h-[44px] w-full px-2.5 rounded-[8px] bg-primary border border-font/16 text-[14px] text-font tabular-nums placeholder:text-on-surface-subtle focus:border-secondary"
          />
          <select
            value={birthMonth}
            onChange={(e) => setBirthMonth(e.target.value)}
            aria-label="Bulan lahir"
            className="select-field min-h-[44px] w-full px-2.5 rounded-[8px] border border-font/14 text-[14px] text-font focus:border-secondary"
          >
            <option value="">Bulan</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1800}
            max={2100}
            value={birthYear}
            onChange={(e) => setBirthYear(e.target.value)}
            placeholder="Tahun"
            aria-label="Tahun lahir"
            className="min-h-[44px] w-full px-2.5 rounded-[8px] bg-primary border border-font/16 text-[14px] text-font tabular-nums placeholder:text-on-surface-subtle focus:border-secondary"
          />
        </div>
      </fieldset>

      {/* Partial Death Date */}
      {!isAlive && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="text-[14px] font-medium text-font mb-1">
            Tanggal Wafat <span className="text-on-surface-subtle font-normal">(opsional)</span>
          </legend>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              min={1}
              max={31}
              value={deathDay}
              onChange={(e) => setDeathDay(e.target.value)}
              placeholder="Tgl"
              aria-label="Tanggal wafat"
              className="min-h-[44px] w-full px-2.5 rounded-[8px] bg-primary border border-font/16 text-[14px] text-font tabular-nums placeholder:text-on-surface-subtle focus:border-secondary"
            />
            <select
              value={deathMonth}
              onChange={(e) => setDeathMonth(e.target.value)}
              aria-label="Bulan wafat"
              className="select-field min-h-[44px] w-full px-2.5 rounded-[8px] border border-font/14 text-[14px] text-font focus:border-secondary"
            >
              <option value="">Bulan</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1800}
              max={2100}
              value={deathYear}
              onChange={(e) => setDeathYear(e.target.value)}
              placeholder="Tahun"
              aria-label="Tahun wafat"
              className="min-h-[44px] w-full px-2.5 rounded-[8px] bg-primary border border-font/16 text-[14px] text-font tabular-nums placeholder:text-on-surface-subtle focus:border-secondary"
            />
          </div>
        </fieldset>
      )}

      {/* Location */}
      <label className="flex flex-col gap-1">
        <span className="text-[14px] font-medium text-font">
          Tempat Tinggal <span className="text-on-surface-subtle font-normal">(opsional)</span>
        </span>
        <input
          type="text"
          maxLength={120}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Mis. Bandung, Jawa Barat"
          className="min-h-[44px] w-full px-3 py-2 rounded-[8px] bg-primary border border-font/16 text-[15px] text-font placeholder:text-on-surface-subtle focus:border-secondary"
        />
      </label>

      {/* Phone */}
      <label className="flex flex-col gap-1">
        <span className="text-[14px] font-medium text-font">
          Nomor Telepon <span className="text-on-surface-subtle font-normal">(opsional)</span>
        </span>
        <input
          type="tel"
          inputMode="tel"
          maxLength={30}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+62 812-xxxx-xxxx"
          className="min-h-[44px] w-full px-3 py-2 rounded-[8px] bg-primary border border-font/16 text-[15px] text-font placeholder:text-on-surface-subtle focus:border-secondary"
        />
      </label>

      {error && (
        <p role="alert" className="text-[13px] font-medium text-secondary">
          {error}
        </p>
      )}

      {/* Actions */}
      <div className="flex items-center justify-end gap-2 pt-3 border-t border-font/16">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] px-4 rounded-[8px] bg-btn-surface border border-font/14 text-[14px] font-medium text-font hover:bg-btn-hover transition-colors"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={isSubmitting || uploading}
          className="min-h-[44px] px-5 rounded-[8px] bg-secondary text-on-secondary text-[14px] font-medium hover:opacity-92 disabled:opacity-50"
        >
          {isSubmitting ? "Menyimpan..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
