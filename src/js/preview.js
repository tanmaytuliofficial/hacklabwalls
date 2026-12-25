import { incrementDownloadCount, resolveAssetUrl } from './api.js';
import { formatBytes, formatNumber } from './utils.js';

let activeWallpaper = null;

export function initPreviewModal({ onDownloadUpdated } = {}) {
  const modal = document.getElementById('previewModal');
  const frame = document.getElementById('mockupFrame');
  const img = document.getElementById('previewImg');
  const titleEl = document.getElementById('previewTitle');
  const catEl = document.getElementById('previewCategory');
  const resEl = document.getElementById('previewRes');
  const sizeEl = document.getElementById('previewSize');
  const devEl = document.getElementById('previewDevice');
  const dlEl = document.getElementById('previewDownloads');
  const closeBtn = document.getElementById('previewClose');
  const downloadBtn = document.getElementById('downloadBtn');
  const shareBtn = document.getElementById('shareBtn');
  const mockupBtns = Array.from(document.querySelectorAll('[data-mockup]'));

  const setMockup = (mode) => {
    frame.classList.remove('mockup-frame--desktop', 'mockup-frame--phone');
    frame.classList.add(`mockup-frame--${mode}`);
    for (const b of mockupBtns) {
      b.classList.toggle('is-active', b.dataset.mockup === mode);
    }
  };

  for (const btn of mockupBtns) {
    btn.addEventListener('click', () => setMockup(btn.dataset.mockup));
  }

  const close = () => {
    modal.classList.remove('is-open');
    window.setTimeout(() => {
      modal.hidden = true;
      img.src = '';
    }, 260);
    activeWallpaper = null;
    if (window.location.pathname.startsWith('/w/')) {
      window.history.pushState({}, '', '/');
    }
  };

  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) close();
  });

  downloadBtn.addEventListener('click', async () => {
    if (!activeWallpaper) return;
    const originalUrl = resolveAssetUrl(activeWallpaper.file_path, true);
    if (!originalUrl) return;

    downloadBtn.disabled = true;
    const prevLabel = downloadBtn.textContent;
    downloadBtn.textContent = 'Preparing...';

    try {
      // Trigger download of original file only when user clicks Download
      const res = await fetch(originalUrl);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const ext = activeWallpaper.file_path.split('.').pop() || 'png';
      a.href = blobUrl;
      a.download = `${activeWallpaper.slug}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);

      if (!activeWallpaper.isSample) {
        const updated = await incrementDownloadCount(activeWallpaper.slug);
        if (typeof updated === 'number') {
          activeWallpaper.downloads = updated;
          dlEl.textContent = formatNumber(updated);
          if (onDownloadUpdated) onDownloadUpdated(activeWallpaper.id, updated);
        }
      }
    } catch {
      window.open(originalUrl, '_blank', 'noopener,noreferrer');
    } finally {
      downloadBtn.disabled = false;
      downloadBtn.textContent = prevLabel;
    }
  });

  shareBtn.addEventListener('click', async () => {
    if (!activeWallpaper) return;
    const shareUrl = `${window.location.origin}/w/${encodeURIComponent(activeWallpaper.slug)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      shareBtn.textContent = 'Link Copied';
      window.setTimeout(() => {
        shareBtn.textContent = 'Copy Share Link';
      }, 1800);
    } catch {
      window.prompt('Copy share link:', shareUrl);
    }
  });

  return {
    open(wallpaper, updateUrl = true) {
      activeWallpaper = wallpaper;
      const thumbUrl = resolveAssetUrl(wallpaper.thumb_path, true);
      img.src = thumbUrl;
      img.alt = wallpaper.title;
      titleEl.textContent = wallpaper.title;
      catEl.textContent = `${wallpaper.category}${wallpaper.isSample ? ' · Sample' : ''}`;
      resEl.textContent = `${wallpaper.width} × ${wallpaper.height}`;
      sizeEl.textContent = formatBytes(wallpaper.size_bytes);
      devEl.textContent = wallpaper.device === 'phone' ? 'Phone' : 'Desktop';
      dlEl.textContent = formatNumber(wallpaper.downloads);

      setMockup(wallpaper.device === 'phone' ? 'phone' : 'desktop');

      modal.hidden = false;
      window.requestAnimationFrame(() => {
        modal.classList.add('is-open');
      });

      if (updateUrl) {
        window.history.pushState({ slug: wallpaper.slug }, '', `/w/${encodeURIComponent(wallpaper.slug)}`);
      }
    },
    close,
  };
}
