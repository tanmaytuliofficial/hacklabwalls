import { CATEGORIES } from './config.js';
import { resolveAssetUrl } from './api.js';
import { escapeHtml, formatNumber } from './utils.js';

export function renderCollections(allWallpapers, onPickCategory) {
  const track = document.getElementById('collectionsTrack');
  if (!track) return;

  const fallbackImgs = {
    HackLab: '/samples/hacklab-desktop.svg',
    Money: '/samples/money-phone.svg',
    Luxury: '/samples/luxury-desktop.svg',
    Code: '/samples/code-desktop.svg',
    Minimal: '/samples/minimal-phone.svg',
  };

  track.innerHTML = CATEGORIES.map((cat) => {
    const items = allWallpapers.filter((w) => w.category === cat);
    const cover = items[0] ? resolveAssetUrl(items[0].thumb_path, true) : fallbackImgs[cat];
    const countLabel = `${items.length} ${items.length === 1 ? 'edition' : 'editions'}`;
    return `
      <button type="button" class="collection-panel" data-collection="${escapeHtml(cat)}">
        <img src="${escapeHtml(cover)}" alt="${escapeHtml(cat)} collection" loading="lazy" />
        <div class="collection-overlay">
          <span class="collection-name">${escapeHtml(cat)}</span>
          <span class="collection-meta">${escapeHtml(countLabel)}</span>
        </div>
      </button>
    `;
  }).join('');

  for (const btn of track.querySelectorAll('[data-collection]')) {
    btn.addEventListener('click', () => {
      onPickCategory(btn.dataset.collection);
      document.getElementById('gallery')?.scrollIntoView({ behavior: 'smooth' });
    });
  }
}

export function renderCategoryPills(activeCategory, onChange) {
  const container = document.getElementById('categoryFilters');
  if (!container) return;

  const list = ['All', ...CATEGORIES];
  container.innerHTML = list
    .map(
      (cat) => `
        <button
          type="button"
          class="pill ${activeCategory === cat ? 'is-active' : ''}"
          data-category="${escapeHtml(cat)}"
        >${escapeHtml(cat)}</button>
      `
    )
    .join('');

  for (const btn of container.querySelectorAll('[data-category]')) {
    btn.addEventListener('click', () => onChange(btn.dataset.category));
  }
}

export function renderGalleryLoading() {
  const out = document.getElementById('galleryOutput');
  if (!out) return;
  out.innerHTML = `
    <div class="skeleton-grid" aria-busy="true" aria-label="Loading wallpapers">
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
    </div>
  `;
}

export function renderGalleryError(message, onRetry) {
  const out = document.getElementById('galleryOutput');
  if (!out) return;
  out.innerHTML = `
    <div class="state-box" role="alert">
      <h3 class="state-title">Unable to load gallery</h3>
      <p class="state-text">${escapeHtml(message)}</p>
      <button type="button" class="btn-outline" style="width:auto;padding:0 1.75rem;" id="retryGalleryBtn">
        Retry
      </button>
    </div>
  `;
  document.getElementById('retryGalleryBtn')?.addEventListener('click', onRetry);
}

export function renderGalleryItems(items, onSelect, onReset) {
  const out = document.getElementById('galleryOutput');
  if (!out) return;

  if (!items.length) {
    out.innerHTML = `
      <div class="state-box">
        <h3 class="state-title">No matching wallpapers</h3>
        <p class="state-text">Try clearing your filters or searching another title.</p>
        <button type="button" class="btn-outline" style="width:auto;padding:0 1.75rem;" id="resetFiltersBtn">
          Reset Filters
        </button>
      </div>
    `;
    document.getElementById('resetFiltersBtn')?.addEventListener('click', onReset);
    return;
  }

  out.innerHTML = `
    <div class="masonry">
      ${items
        .map((w) => {
          const thumb = resolveAssetUrl(w.thumb_path, true);
          return `
            <button type="button" class="wall-item" data-slug="${escapeHtml(w.slug)}">
              <img src="${escapeHtml(thumb)}" alt="${escapeHtml(w.title)}" loading="lazy" decoding="async" />
              <div class="wall-caption">
                <span class="wall-title">${escapeHtml(w.title)}</span>
                <span class="wall-meta">${escapeHtml(w.device)} · ${formatNumber(w.downloads)}</span>
              </div>
            </button>
          `;
        })
        .join('')}
    </div>
  `;

  for (const el of out.querySelectorAll('[data-slug]')) {
    el.addEventListener('click', () => {
      const found = items.find((item) => item.slug === el.dataset.slug);
      if (found) onSelect(found);
    });
  }
}
