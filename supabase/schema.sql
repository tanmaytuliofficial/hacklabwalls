-- =============================================================================
-- HackLab Wallpapers — Database Schema, RLS, RPC & Storage Policies
-- Run once in Supabase SQL Editor.
-- Admin email: career.tanmaytuli@gmail.com
-- =============================================================================

-- 1. Admin Allowlist Table (no client spoofing; managed via SQL only)
CREATE TABLE IF NOT EXISTS public.wallpaper_admins (
  email      TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.wallpaper_admins (email)
VALUES ('career.tanmaytuli@gmail.com')
ON CONFLICT (email) DO NOTHING;

ALTER TABLE public.wallpaper_admins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read own admin row" ON public.wallpaper_admins;
CREATE POLICY "Admins can read own admin row"
  ON public.wallpaper_admins FOR SELECT TO authenticated
  USING (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- 2. Security-definer helper checking admin identity from verified JWT
CREATE OR REPLACE FUNCTION public.is_wallpaper_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.wallpaper_admins
    WHERE lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- 3. Wallpapers Table
CREATE TABLE IF NOT EXISTS public.wallpapers (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  slug        TEXT NOT NULL UNIQUE,
  category    TEXT NOT NULL CHECK (category IN ('HackLab', 'Money', 'Luxury', 'Code', 'Minimal')),
  device      TEXT NOT NULL CHECK (device IN ('desktop', 'phone')),
  width       INTEGER NOT NULL CHECK (width > 0),
  height      INTEGER NOT NULL CHECK (height > 0),
  size_bytes  BIGINT NOT NULL CHECK (size_bytes >= 0),
  file_path   TEXT NOT NULL,
  thumb_path  TEXT NOT NULL,
  featured    BOOLEAN NOT NULL DEFAULT false,
  published   BOOLEAN NOT NULL DEFAULT false,
  downloads   INTEGER NOT NULL DEFAULT 0 CHECK (downloads >= 0),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wallpapers_pub_created_idx
  ON public.wallpapers (published, created_at DESC);
CREATE INDEX IF NOT EXISTS wallpapers_pub_downloads_idx
  ON public.wallpapers (published, downloads DESC);
CREATE INDEX IF NOT EXISTS wallpapers_category_device_idx
  ON public.wallpapers (category, device);
CREATE INDEX IF NOT EXISTS wallpapers_featured_idx
  ON public.wallpapers (published, featured);

-- 4. Row Level Security on wallpapers
ALTER TABLE public.wallpapers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public reads published wallpapers" ON public.wallpapers;
CREATE POLICY "Public reads published wallpapers"
  ON public.wallpapers FOR SELECT TO anon, authenticated
  USING (published = true OR public.is_wallpaper_admin());

DROP POLICY IF EXISTS "Admin inserts wallpapers" ON public.wallpapers;
CREATE POLICY "Admin inserts wallpapers"
  ON public.wallpapers FOR INSERT TO authenticated
  WITH CHECK (public.is_wallpaper_admin());

DROP POLICY IF EXISTS "Admin updates wallpapers" ON public.wallpapers;
CREATE POLICY "Admin updates wallpapers"
  ON public.wallpapers FOR UPDATE TO authenticated
  USING (public.is_wallpaper_admin())
  WITH CHECK (public.is_wallpaper_admin());

DROP POLICY IF EXISTS "Admin deletes wallpapers" ON public.wallpapers;
CREATE POLICY "Admin deletes wallpapers"
  ON public.wallpapers FOR DELETE TO authenticated
  USING (public.is_wallpaper_admin());

-- 5. Restricted Download Counter Function
-- Public can increment downloads ONLY on published rows (cannot write other columns).
CREATE OR REPLACE FUNCTION public.increment_wallpaper_download(p_slug TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  new_count INTEGER;
BEGIN
  UPDATE public.wallpapers
  SET downloads = downloads + 1
  WHERE slug = p_slug
    AND published = true
  RETURNING downloads INTO new_count;

  RETURN coalesce(new_count, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.increment_wallpaper_download(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_wallpaper_download(TEXT) TO anon, authenticated;

-- 6. Storage Buckets & Matching Policies
-- wallpapers-public  -> published originals & WebP thumbnails (public read)
-- wallpapers-private -> unpublished drafts (admin-only read/write)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('wallpapers-public', 'wallpapers-public', true, 26214400, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('wallpapers-private', 'wallpapers-private', false, 26214400, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
ON CONFLICT (id) DO NOTHING;

-- wallpapers-public policies
DROP POLICY IF EXISTS "Public can view published wallpaper files" ON storage.objects;
CREATE POLICY "Public can view published wallpaper files"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'wallpapers-public');

DROP POLICY IF EXISTS "Admin can upload published wallpaper files" ON storage.objects;
CREATE POLICY "Admin can upload published wallpaper files"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'wallpapers-public' AND public.is_wallpaper_admin());

DROP POLICY IF EXISTS "Admin can update published wallpaper files" ON storage.objects;
CREATE POLICY "Admin can update published wallpaper files"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'wallpapers-public' AND public.is_wallpaper_admin())
  WITH CHECK (bucket_id = 'wallpapers-public' AND public.is_wallpaper_admin());

DROP POLICY IF EXISTS "Admin can delete published wallpaper files" ON storage.objects;
CREATE POLICY "Admin can delete published wallpaper files"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'wallpapers-public' AND public.is_wallpaper_admin());

-- wallpapers-private policies (admin-only, keeps unpublished files completely private)
DROP POLICY IF EXISTS "Admin can view private wallpaper files" ON storage.objects;
CREATE POLICY "Admin can view private wallpaper files"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'wallpapers-private' AND public.is_wallpaper_admin());

DROP POLICY IF EXISTS "Admin can upload private wallpaper files" ON storage.objects;
CREATE POLICY "Admin can upload private wallpaper files"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'wallpapers-private' AND public.is_wallpaper_admin());

DROP POLICY IF EXISTS "Admin can update private wallpaper files" ON storage.objects;
CREATE POLICY "Admin can update private wallpaper files"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'wallpapers-private' AND public.is_wallpaper_admin())
  WITH CHECK (bucket_id = 'wallpapers-private' AND public.is_wallpaper_admin());

DROP POLICY IF EXISTS "Admin can delete private wallpaper files" ON storage.objects;
CREATE POLICY "Admin can delete private wallpaper files"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'wallpapers-private' AND public.is_wallpaper_admin());
