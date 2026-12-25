import { fetchPublishedWallpapers, fetchWallpaperBySlug, resolveAssetUrl } from './api.js';
import { SAMPLE_WALLPAPERS } from './samples.js';
import { runIntro } from './intro.js';
import { initCollectionsScroll, initHeroAnimations } from './animations.js';
import {
  renderCategoryPills,
  renderCollections,
  renderGalleryError,
  renderGalleryItems,
  renderGalleryLoading,
} from './gallery.js';
import { initPreviewModal } from './preview.js';

const state = {
  category: 'All',
  device: 'all',
  sort: 'new',
  search: '',
  allItems: [],
  usingSamples: false,
};

function applyHeroFeatured(items) {
  if (!items || !items.length) return;
  const topRow = document.getElementById('heroRowTop');
  const bottomRow = document.getElementById('heroRowBottom');
  if (!topRow || !bottomRow) return;

  const doubled = [...items, ...items];
  const makeCards = (list) =>
    list
      .map(
        (w) =>
          `<button type="button" class="marquee-card" data-hero-slug="${w.slug}"><img src="${resolveAssetUrl(
            w.thumb_path,
            true
          )}" alt="${w.title.replace(/"/g, '&quot;')}" loading="lazy" /></button>`
      )
      .join('');

  topRow.innerHTML = makeCards(doubled);
  bottomRow.innerHTML = makeCards([...doubled].reverse());
}

function filterSamples() {
  const q = state.search.trim().toLowerCase();
  return SAMPLE_WALLPAPERS.filter((w) => {
    if (state.category !== 'All' && w.category !== state.category) return false;
    if (state.device !== 'all' && w.device !== state.device) return false;
    if (q && !w.title.toLowerCase().includes(q)) return false;
    return true;
  }).sort((a, b) =>
    state.sort === 'popular'
      ? b.downloads - a.downloads
      : new Date(b.created_at) - new Date(a.created_at)
  );
}

async function boot() {
  runIntro();
  initHeroAnimations();

  const preview = initPreviewModal({
    onDownloadUpdated: (id, count) => {
      const target = state.allItems.find((w) => w.id === id);
      if (target) target.downloads = count;
    },
  });

  const sampleNotice = document.getElementById('sampleNotice');
  const sortSelect = document.getElementById('sortSelect');
  const searchInput = document.getElementById('searchInput');
  const deviceBtns = Array.from(document.querySelectorAll('[data-device]'));

  const resetFilters = () => {
    state.category = 'All';
    state.device = 'all';
    state.sort = 'new';
    state.search = '';
    sortSelect.value = 'new';
    searchInput.value = '';
    for (const b of deviceBtns) b.classList.toggle('is-active', b.dataset.device === 'all');
    renderCategoryPills(state.category, handleCategoryChange);
    void loadGallery();
  };

  const handleCategoryChange = (cat) => {
    state.category = cat;
    renderCategoryPills(state.category, handleCategoryChange);
    void loadGallery();
  };

  async function loadGallery() {
    renderGalleryLoading();
    const res = await fetchPublishedWallpapers({
      category: state.category,
      device: state.device,
      sort: state.sort,
      search: state.search,
    });

    if (res.error) {
      renderGalleryError(res.error, () => void loadGallery());
      return;
    }

    if (res.usingSamples) {
      state.usingSamples = true;
      state.allItems = SAMPLE_WALLPAPERS;
      if (sampleNotice) sampleNotice.hidden = false;
      renderGalleryItems(filterSamples(), (w) => preview.open(w), resetFilters);
    } else if (res.items.length === 0 && state.category === 'All' && state.device === 'all' && !state.search) {
      // Supabase is connected, no real wallpapers uploaded yet -> show clearly marked samples
      state.usingSamples = true;
      state.allItems = SAMPLE_WALLPAPERS;
      if (sampleNotice) sampleNotice.hidden = false;
      renderGalleryItems(filterSamples(), (w) => preview.open(w), resetFilters);
    } else {
      state.usingSamples = false;
      if (sampleNotice) sampleNotice.hidden = true;
      if (state.category === 'All' && state.device === 'all' && !state.search) {
        state.allItems = res.items;
      }
      renderGalleryItems(res.items, (w) => preview.open(w), resetFilters);
    }

    applyHeroFeatured(state.allItems);
    renderCollections(state.allItems, handleCategoryChange);
    initCollectionsScroll();
  }

  renderCategoryPills(state.category, handleCategoryChange);

  for (const btn of deviceBtns) {
    btn.addEventListener('click', () => {
      state.device = btn.dataset.device;
      for (const b of deviceBtns) b.classList.toggle('is-active', b === btn);
      void loadGallery();
    });
  }

  sortSelect.addEventListener('change', () => {
    state.sort = sortSelect.value;
    void loadGallery();
  });

  let searchTimer = null;
  searchInput.addEventListener('input', () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(() => {
      state.search = searchInput.value;
      void loadGallery();
    }, 220);
  });

  await loadGallery();

  // Direct shareable wallpaper link (/w/:slug)
  const openFromPath = async () => {
    const match = /^\/w\/([^/?#]+)/.exec(window.location.pathname);
    if (!match) return;
    const slug = decodeURIComponent(match[1]);
    const localMatch =
      state.allItems.find((w) => w.slug === slug) ||
      SAMPLE_WALLPAPERS.find((w) => w.slug === slug);
    if (localMatch) {
      preview.open(localMatch, false);
      return;
    }
    const remote = await fetchWallpaperBySlug(slug);
    if (remote) preview.open(remote, false);
  };

  void openFromPath();
  window.addEventListener('popstate', () => {
    if (window.location.pathname.startsWith('/w/')) {
      void openFromPath();
    } else {
      preview.close();
    }
  });
}

void boot();
