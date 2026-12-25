import {
  supabase,
  isSupabaseConfigured,
  BUCKET_PUBLIC,
  BUCKET_PRIVATE,
} from './config.js';

/**
 * Returns the browser URL for a wallpaper file path.
 * Local sample SVGs live in /samples/*.svg.
 * Published files live in `wallpapers-public`; unpublished drafts live in `wallpapers-private`.
 */
export function resolveAssetUrl(path, published = true) {
  if (!path) return '';
  if (path.startsWith('samples/')) return `/${path}`;
  if (path.startsWith('/') || /^https?:\/\//i.test(path)) return path;
  if (!supabase || !published) return '';
  const { data } = supabase.storage.from(BUCKET_PUBLIC).getPublicUrl(path);
  return data?.publicUrl || '';
}

export async function getSignedPrivateUrl(path, expiresIn = 300) {
  if (!supabase || !path) return '';
  if (path.startsWith('samples/')) return `/${path}`;
  const { data, error } = await supabase.storage
    .from(BUCKET_PRIVATE)
    .createSignedUrl(path, expiresIn);
  if (error) return '';
  return data?.signedUrl || '';
}

export async function fetchPublishedWallpapers({
  category = 'All',
  categories = [],
  device = 'all',
  featuredOnly = false,
  sort = 'new',
  search = '',
} = {}) {
  if (!isSupabaseConfigured || !supabase) {
    return { items: [], usingSamples: true, error: null };
  }

  let query = supabase
    .from('wallpapers')
    .select('*')
    .eq('published', true);

  if (Array.isArray(categories) && categories.length > 0) {
    query = query.in('category', categories);
  } else if (category && category !== 'All') {
    query = query.eq('category', category);
  }
  if (device && device !== 'all') query = query.eq('device', device);
  if (featuredOnly) query = query.eq('featured', true);
  if (search && search.trim()) {
    const safe = search.trim().replace(/[%_,]/g, '');
    if (safe) query = query.ilike('title', `%${safe}%`);
  }

  query =
    sort === 'popular'
      ? query.order('downloads', { ascending: false }).order('created_at', { ascending: false })
      : query.order('created_at', { ascending: false });

  const { data, error } = await query;
  if (error) return { items: [], usingSamples: false, error: error.message };
  return { items: data || [], usingSamples: false, error: null };
}

export async function fetchWallpaperBySlug(slug) {
  if (!isSupabaseConfigured || !supabase || !slug) return null;
  const { data, error } = await supabase
    .from('wallpapers')
    .select('*')
    .eq('slug', slug)
    .eq('published', true)
    .maybeSingle();
  if (error || !data) return null;
  return data;
}

export async function incrementDownloadCount(slug) {
  if (!isSupabaseConfigured || !supabase || !slug) return null;
  const { data, error } = await supabase.rpc('increment_wallpaper_download', {
    p_slug: slug,
  });
  if (error) return null;
  return typeof data === 'number' ? data : null;
}

/**
 * Moves a wallpaper's original + thumbnail between private and public buckets
 * whenever the admin toggles Published status (keeps unpublished files private).
 */
export async function moveWallpaperVisibility(row, nextPublished) {
  if (!supabase) throw new Error('Supabase not configured.');
  if (row.file_path.startsWith('samples/')) return;

  const fromBucket = nextPublished ? BUCKET_PRIVATE : BUCKET_PUBLIC;
  const toBucket = nextPublished ? BUCKET_PUBLIC : BUCKET_PRIVATE;

  const paths = [...new Set([row.file_path, row.thumb_path].filter(Boolean))];
  for (const p of paths) {
    const { data: blob, error: dlErr } = await supabase.storage.from(fromBucket).download(p);
    if (dlErr) {
      // Skip if already in destination bucket
      continue;
    }
    const { error: upErr } = await supabase.storage
      .from(toBucket)
      .upload(p, blob, { upsert: true, contentType: blob.type || undefined });
    if (upErr) throw upErr;
    await supabase.storage.from(fromBucket).remove([p]);
  }
}

export async function deleteWallpaperFiles(row) {
  if (!supabase || row.file_path.startsWith('samples/')) return;
  const paths = [...new Set([row.file_path, row.thumb_path].filter(Boolean))];
  const bucket = row.published ? BUCKET_PUBLIC : BUCKET_PRIVATE;
  await supabase.storage.from(bucket).remove(paths);
}
