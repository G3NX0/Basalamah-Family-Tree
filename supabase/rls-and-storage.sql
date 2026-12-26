-- Jalankan skrip ini di Supabase SQL Editor setelah migrasi Drizzle selesai.
-- Prinsip Zero-Login Defense-in-Depth:
-- Role `anon` TIDAK diberi izin INSERT, UPDATE, atau DELETE langsung.
-- Seluruh mutasi berjalan melalui Next.js Server Actions (Drizzle / Service Role)
-- yang memvalidasi Zod, rate limit, anti-cycle guard, optimistic locking, dan soft delete.

-- 1. Aktifkan Row Level Security (RLS) di seluruh tabel
ALTER TABLE public.persons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.unions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_child ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.change_logs ENABLE ROW LEVEL SECURITY;

-- 2. Hapus policy lama jika ada agar idempoten
DROP POLICY IF EXISTS "allow_anon_read_persons" ON public.persons;
DROP POLICY IF EXISTS "allow_anon_read_unions" ON public.unions;
DROP POLICY IF EXISTS "allow_anon_read_parent_child" ON public.parent_child;

-- 3. Opsional: Izinkan read-only untuk baris aktif (bila dibutuhkan query klien)
--    change_logs sengaja TIDAK dibuka ke anon.
CREATE POLICY "allow_anon_read_persons"
  ON public.persons
  FOR SELECT
  TO anon
  USING (deleted_at IS NULL);

CREATE POLICY "allow_anon_read_unions"
  ON public.unions
  FOR SELECT
  TO anon
  USING (deleted_at IS NULL);

CREATE POLICY "allow_anon_read_parent_child"
  ON public.parent_child
  FOR SELECT
  TO anon
  USING (deleted_at IS NULL);

-- 4. GIN full-text index untuk pencarian server-side jika anggota > 1.000 orang
CREATE INDEX IF NOT EXISTS idx_persons_search
  ON public.persons
  USING gin (
    to_tsvector(
      'simple',
      coalesce(full_name, '') || ' ' || coalesce(nickname, '') || ' ' || coalesce(location, '')
    )
  )
  WHERE deleted_at IS NULL;

-- 5. Bucket Storage untuk foto anggota (public read, write hanya via signed URL dari server)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'member-photos',
  'member-photos',
  true,
  524288, -- 512 KB max setelah kompresi WebP client-side
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "allow_public_read_member_photos" ON storage.objects;
CREATE POLICY "allow_public_read_member_photos"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'member-photos');
