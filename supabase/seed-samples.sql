-- =============================================================================
-- Clearly marked SAMPLE wallpapers for testing layout before uploading real art.
-- Safe to delete once real wallpapers are uploaded in /admin.
-- =============================================================================

INSERT INTO public.wallpapers (
  title, slug, category, device, width, height, size_bytes,
  file_path, thumb_path, featured, published, downloads
)
VALUES
  ('Sample — Obsidian Monolith', 'sample-obsidian-monolith', 'HackLab', 'desktop', 3840, 2160, 1843200,
   'samples/hacklab-desktop.svg', 'samples/hacklab-desktop.svg', true, true, 42),
  ('Sample — Sovereign Gold', 'sample-sovereign-gold', 'Luxury', 'desktop', 3840, 2160, 1620000,
   'samples/luxury-desktop.svg', 'samples/luxury-desktop.svg', true, true, 31),
  ('Sample — Quiet Capital', 'sample-quiet-capital', 'Money', 'phone', 1440, 3200, 920000,
   'samples/money-phone.svg', 'samples/money-phone.svg', true, true, 27),
  ('Sample — Midnight Syntax', 'sample-midnight-syntax', 'Code', 'desktop', 3840, 2160, 1410000,
   'samples/code-desktop.svg', 'samples/code-desktop.svg', false, true, 19),
  ('Sample — Ivory Void', 'sample-ivory-void', 'Minimal', 'phone', 1440, 3200, 740000,
   'samples/minimal-phone.svg', 'samples/minimal-phone.svg', false, true, 14)
ON CONFLICT (slug) DO NOTHING;
