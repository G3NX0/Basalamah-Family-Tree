-- Basalamah Silsilah Keluarga - Complete Idempotent Supabase Setup SQL
-- Jalankan file ini 1x di Supabase Dashboard -> SQL Editor untuk membuat seluruh
-- tabel, relasi foreign key, CHECK constraint, index, RLS, GIN search index,
-- dan bucket Storage member-photos sekaligus.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Tabel persons (data anggota tanpa biografi, mendukung partial date & soft delete)
CREATE TABLE IF NOT EXISTS public.persons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name varchar(120) NOT NULL,
  nickname varchar(60),
  gender varchar(10) NOT NULL DEFAULT 'OTHER',
  photo_url text,
  birth_year smallint,
  birth_month smallint,
  birth_day smallint,
  is_alive boolean NOT NULL DEFAULT true,
  death_year smallint,
  death_month smallint,
  death_day smallint,
  location varchar(120),
  phone varchar(30),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT chk_persons_gender CHECK (gender IN ('M', 'F', 'OTHER')),
  CONSTRAINT chk_persons_birth_year CHECK (birth_year IS NULL OR (birth_year BETWEEN 1800 AND 2100)),
  CONSTRAINT chk_persons_birth_month CHECK (birth_month IS NULL OR (birth_month BETWEEN 1 AND 12)),
  CONSTRAINT chk_persons_birth_day CHECK (birth_day IS NULL OR (birth_day BETWEEN 1 AND 31)),
  CONSTRAINT chk_persons_birth_month_req_year CHECK (birth_month IS NULL OR birth_year IS NOT NULL),
  CONSTRAINT chk_persons_birth_day_req_month CHECK (birth_day IS NULL OR birth_month IS NOT NULL),
  CONSTRAINT chk_persons_death_year CHECK (death_year IS NULL OR (death_year BETWEEN 1800 AND 2100)),
  CONSTRAINT chk_persons_death_month CHECK (death_month IS NULL OR (death_month BETWEEN 1 AND 12)),
  CONSTRAINT chk_persons_death_day CHECK (death_day IS NULL OR (death_day BETWEEN 1 AND 31)),
  CONSTRAINT chk_persons_death_month_req_year CHECK (death_month IS NULL OR death_year IS NOT NULL),
  CONSTRAINT chk_persons_death_day_req_month CHECK (death_day IS NULL OR death_month IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_persons_active
  ON public.persons (id)
  WHERE deleted_at IS NULL;

-- 2. Tabel unions (relasi pernikahan / pasangan / orang tua tunggal)
CREATE TABLE IF NOT EXISTS public.unions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner1_id uuid NOT NULL REFERENCES public.persons(id),
  partner2_id uuid REFERENCES public.persons(id),
  status varchar(20) NOT NULL DEFAULT 'MARRIED',
  marriage_year smallint,
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT chk_unions_status CHECK (status IN ('MARRIED', 'DIVORCED', 'WIDOWED', 'UNKNOWN')),
  CONSTRAINT chk_unions_distinct_partners CHECK (partner2_id IS NULL OR partner1_id <> partner2_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unions_unique_pair
  ON public.unions (LEAST(partner1_id, partner2_id), GREATEST(partner1_id, partner2_id))
  WHERE partner2_id IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_unions_p1
  ON public.unions (partner1_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_unions_p2
  ON public.unions (partner2_id)
  WHERE deleted_at IS NULL;

-- 3. Tabel parent_child (relasi union -> anak: kandung / angkat / tiri)
CREATE TABLE IF NOT EXISTS public.parent_child (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  union_id uuid NOT NULL REFERENCES public.unions(id),
  child_id uuid NOT NULL REFERENCES public.persons(id),
  relation_type varchar(20) NOT NULL DEFAULT 'BIOLOGICAL',
  birth_order smallint,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CONSTRAINT chk_pc_relation_type CHECK (relation_type IN ('BIOLOGICAL', 'ADOPTED', 'STEP'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_parent_child_unique
  ON public.parent_child (union_id, child_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_pc_union
  ON public.parent_child (union_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_pc_child
  ON public.parent_child (child_id)
  WHERE deleted_at IS NULL;

-- 4. Tabel change_logs (audit log ringan & dukungan Undo / Riwayat Perubahan)
CREATE TABLE IF NOT EXISTS public.change_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type varchar(20) NOT NULL,
  entity_id uuid NOT NULL,
  action varchar(20) NOT NULL,
  actor_label varchar(80),
  before_snapshot jsonb,
  after_snapshot jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_change_logs_entity_type CHECK (entity_type IN ('person', 'union', 'parent_child')),
  CONSTRAINT chk_change_logs_action CHECK (action IN ('CREATE', 'UPDATE', 'SOFT_DELETE', 'RESTORE'))
);

CREATE INDEX IF NOT EXISTS idx_change_logs_recent
  ON public.change_logs (created_at DESC);

-- 5. Aktifkan Row Level Security (RLS) - Zero-Login Defense-in-Depth
-- Role anon HANYA boleh SELECT baris aktif; mutasi wajib lewat Next.js Server Actions.
ALTER TABLE public.persons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.unions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_child ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.change_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_anon_read_persons" ON public.persons;
DROP POLICY IF EXISTS "allow_anon_read_unions" ON public.unions;
DROP POLICY IF EXISTS "allow_anon_read_parent_child" ON public.parent_child;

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

-- 6. GIN full-text index untuk pencarian server-side jika anggota > 1.000 orang
CREATE INDEX IF NOT EXISTS idx_persons_search
  ON public.persons
  USING gin (
    to_tsvector(
      'simple',
      coalesce(full_name, '') || ' ' || coalesce(nickname, '') || ' ' || coalesce(location, '')
    )
  )
  WHERE deleted_at IS NULL;

-- 7. Bucket Storage untuk foto anggota (public read, write hanya via signed URL dari server)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'member-photos',
  'member-photos',
  true,
  524288,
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
