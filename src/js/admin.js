import {
  supabase,
  isSupabaseConfigured,
  BUCKET_PUBLIC,
  BUCKET_PRIVATE,
} from './config.js';
import {
  deleteWallpaperFiles,
  getSignedPrivateUrl,
  moveWallpaperVisibility,
  resolveAssetUrl,
} from './api.js';
import {
  escapeHtml,
  formatBytes,
  formatNumber,
  generateWebpThumbnail,
  readImageDimensions,
  slugify,
} from './utils.js';

const loginView = document.getElementById('loginView');
const dashboardView = document.getElementById('dashboardView');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');
const adminError = document.getElementById('adminError');
const signOutBtn = document.getElementById('signOutBtn');
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const uploadQueue = document.getElementById('uploadQueue');
const libraryWrap = document.getElementById('libraryWrap');
const editDialog = document.getElementById('editDialog');
const editForm = document.getElementById('editForm');

let rows = [];

function showError(el, msg) {
  if (!el) return;
  el.textContent = msg;
  el.hidden = !msg;
}

function setSignedInUI(signedIn) {
  loginView.hidden = signedIn;
  dashboardView.hidden = !signedIn;
  signOutBtn.hidden = !signedIn;
}

async function renderStats() {
  const total = rows.length;
  const totalDownloads = rows.reduce((sum, r) => sum + Number(r.downloads || 0), 0);
  document.getElementById('statTotal').textContent = formatNumber(total);
  document.getElementById('statDownloads').textContent = formatNumber(totalDownloads);

  const top5 = [...rows].sort((a, b) => (b.downloads || 0) - (a.downloads || 0)).slice(0, 5);
  const topEl = document.getElementById('statTop5');
  if (!top5.length) {
    topEl.innerHTML = '<li><span>No wallpapers yet</span></li>';
    return;
  }
  topEl.innerHTML = top5
    .map(
      (r) =>
        `<li><strong>${escapeHtml(r.title)}</strong><span>${formatNumber(r.downloads)}</span></li>`
    )
    .join('');
}

async function resolveAdminThumb(row) {
  if (row.published || row.thumb_path.startsWith('samples/')) {
    return resolveAssetUrl(row.thumb_path, true);
  }
  return getSignedPrivateUrl(row.thumb_path, 300);
}

async function renderLibrary() {
  if (!rows.length) {
    libraryWrap.innerHTML = `
      <div class="state-box">
        <h3 class="state-title">Library is empty</h3>
        <p class="state-text">Drop wallpapers above to upload your first edition.</p>
      </div>
    `;
    return;
  }

  const thumbUrls = await Promise.all(rows.map(resolveAdminThumb));

  libraryWrap.innerHTML = `
    <table class="admin-table">
      <thead>
        <tr>
          <th>Preview</th>
          <th>Title</th>
          <th>Category</th>
          <th>Device</th>
          <th>Resolution</th>
          <th>Size</th>
          <th>Downloads</th>
          <th>Status</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (r, i) => `
          <tr>
            <td><img class="thumb-mini" src="${escapeHtml(thumbUrls[i])}" alt="" loading="lazy" /></td>
            <td><strong>${escapeHtml(r.title)}</strong></td>
            <td>${escapeHtml(r.category)}</td>
            <td>${escapeHtml(r.device)}</td>
            <td>${r.width} × ${r.height}</td>
            <td>${formatBytes(r.size_bytes)}</td>
            <td>${formatNumber(r.downloads)}</td>
            <td>
              <span class="${r.published ? 'badge-gold' : 'badge-muted'}">
                ${r.published ? 'Published' : 'Private'}
              </span>
              ${r.featured ? '<span class="badge-gold" style="margin-left:0.3rem;">Featured</span>' : ''}
            </td>
            <td>
              <div class="row-actions">
                <button type="button" class="btn-xs" data-action="edit" data-id="${escapeHtml(r.id)}">Edit</button>
                <button type="button" class="btn-xs" data-action="toggle-pub" data-id="${escapeHtml(r.id)}">
                  ${r.published ? 'Unpublish' : 'Publish'}
                </button>
                <button type="button" class="btn-xs btn-xs--danger" data-action="delete" data-id="${escapeHtml(r.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;

  for (const btn of libraryWrap.querySelectorAll('[data-action]')) {
    btn.addEventListener('click', () => handleRowAction(btn.dataset.action, btn.dataset.id));
  }
}

async function loadAll() {
  if (!supabase) return;
  showError(adminError, '');
  const { data, error } = await supabase
    .from('wallpapers')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    showError(adminError, error.message);
    return;
  }
  rows = data || [];
  await renderStats();
  await renderLibrary();
}

async function handleRowAction(action, id) {
  const row = rows.find((r) => r.id === id);
  if (!row || !supabase) return;

  if (action === 'edit') {
    document.getElementById('editId').value = row.id;
    document.getElementById('editTitle').value = row.title;
    document.getElementById('editCategory').value = row.category;
    document.getElementById('editDevice').value = row.device;
    document.getElementById('editFeatured').checked = Boolean(row.featured);
    editDialog.hidden = false;
    return;
  }

  if (action === 'toggle-pub') {
    const nextPublished = !row.published;
    try {
      await moveWallpaperVisibility(row, nextPublished);
      const { error } = await supabase
        .from('wallpapers')
        .update({ published: nextPublished })
        .eq('id', row.id);
      if (error) throw error;
      await loadAll();
    } catch (err) {
      showError(adminError, err?.message || 'Could not change publish status.');
    }
    return;
  }

  if (action === 'delete') {
    const confirmed = window.confirm(`Delete "${row.title}" permanently? This cannot be undone.`);
    if (!confirmed) return;
    try {
      await deleteWallpaperFiles(row);
      const { error } = await supabase.from('wallpapers').delete().eq('id', row.id);
      if (error) throw error;
      await loadAll();
    } catch (err) {
      showError(adminError, err?.message || 'Could not delete wallpaper.');
    }
  }
}

async function uploadSingleFile(file) {
  const category = document.getElementById('upCategory').value;
  const device = document.getElementById('upDevice').value;
  const featured = document.getElementById('upFeatured').checked;
  const published = document.getElementById('upPublished').checked;
  const title = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'Untitled';
  const slug = slugify(title);

  const itemEl = document.createElement('div');
  itemEl.className = 'queue-item';
  itemEl.innerHTML = `
    <div>
      <div class="queue-name">${escapeHtml(title)}</div>
      <div class="queue-meta">Preparing...</div>
    </div>
    <span class="queue-status badge-muted">0%</span>
    <div class="progress-track"><div class="progress-bar"></div></div>
  `;
  uploadQueue.prepend(itemEl);

  const metaEl = itemEl.querySelector('.queue-meta');
  const statusEl = itemEl.querySelector('.queue-status');
  const barEl = itemEl.querySelector('.progress-bar');
  const setProgress = (pct, label) => {
    barEl.style.width = `${pct}%`;
    statusEl.textContent = `${pct}%`;
    if (label) metaEl.textContent = label;
  };

  try {
    if (!supabase) throw new Error('Supabase not configured.');
    setProgress(15, 'Reading dimensions...');
    const { width, height } = await readImageDimensions(file);

    setProgress(35, 'Generating WebP thumbnail...');
    const thumbBlob = await generateWebpThumbnail(file, 720, 0.8);

    const ext = (file.name.split('.').pop() || 'png').toLowerCase();
    const filePath = `originals/${slug}.${ext}`;
    const thumbPath = `thumbs/${slug}.webp`;
    const bucket = published ? BUCKET_PUBLIC : BUCKET_PRIVATE;

    setProgress(55, 'Uploading original...');
    const { error: origErr } = await supabase.storage
      .from(bucket)
      .upload(filePath, file, { upsert: true, contentType: file.type });
    if (origErr) throw origErr;

    setProgress(80, 'Uploading thumbnail...');
    const { error: thumbErr } = await supabase.storage
      .from(bucket)
      .upload(thumbPath, thumbBlob, { upsert: true, contentType: 'image/webp' });
    if (thumbErr) throw thumbErr;

    setProgress(92, 'Saving record...');
    const { error: dbErr } = await supabase.from('wallpapers').insert({
      title,
      slug,
      category,
      device,
      width,
      height,
      size_bytes: file.size,
      file_path: filePath,
      thumb_path: thumbPath,
      featured,
      published,
    });
    if (dbErr) throw dbErr;

    setProgress(100, `${width} × ${height} · ${formatBytes(file.size)} · Uploaded`);
    statusEl.className = 'queue-status badge-gold';
    statusEl.textContent = 'Done';
    await loadAll();
  } catch (err) {
    barEl.style.width = '100%';
    barEl.classList.add('is-failed');
    statusEl.textContent = 'Failed';
    metaEl.textContent = err?.message || 'Upload failed.';
  }
}

function handleFiles(fileList) {
  const valid = Array.from(fileList || []).filter((f) =>
    ['image/png', 'image/jpeg', 'image/webp'].includes(f.type)
  );
  if (!valid.length) return;
  for (const file of valid) {
    void uploadSingleFile(file);
  }
}

function initAdminEvents() {
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener('change', () => handleFiles(fileInput.files));

  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('is-dragover');
  });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('is-dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-dragover');
    handleFiles(e.dataTransfer?.files);
  });

  document.getElementById('refreshBtn').addEventListener('click', () => void loadAll());
  document.getElementById('editCancelBtn').addEventListener('click', () => {
    editDialog.hidden = true;
  });

  editForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!supabase) return;
    const id = document.getElementById('editId').value;
    const { error } = await supabase
      .from('wallpapers')
      .update({
        title: document.getElementById('editTitle').value.trim(),
        category: document.getElementById('editCategory').value,
        device: document.getElementById('editDevice').value,
        featured: document.getElementById('editFeatured').checked,
      })
      .eq('id', id);
    if (error) {
      showError(adminError, error.message);
      return;
    }
    editDialog.hidden = true;
    await loadAll();
  });

  signOutBtn.addEventListener('click', async () => {
    if (supabase) await supabase.auth.signOut();
    setSignedInUI(false);
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showError(loginError, '');
    if (!isSupabaseConfigured || !supabase) {
      showError(loginError, 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.');
      return;
    }
    const email = document.getElementById('emailInput').value.trim();
    const password = document.getElementById('passwordInput').value;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      showError(loginError, error.message);
      return;
    }
    setSignedInUI(true);
    await loadAll();
  });
}

async function boot() {
  initAdminEvents();
  if (!isSupabaseConfigured || !supabase) {
    showError(loginError, 'Configure .env (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY) before signing in.');
    return;
  }
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session) {
    setSignedInUI(true);
    await loadAll();
  }
}

void boot();
