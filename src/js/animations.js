import gsap from 'gsap';
import { prefersReducedMotion } from './utils.js';

/**
 * Springy hero entrance + draggable stickers (zero overlap with headline!).
 */
export function initHeroAnimations() {
  if (!prefersReducedMotion()) {
    const tl = gsap.timeline({ defaults: { ease: 'back.out(1.6)' } });
    tl.from('.hero-drop-pill', { y: -18, opacity: 0, duration: 0.45 })
      .from('.hero-title', { y: 26, opacity: 0, duration: 0.55 }, '-=0.25')
      .from('.hero-sub', { y: 16, opacity: 0, duration: 0.4, ease: 'power3.out' }, '-=0.25')
      .from('.btn-steal', { scale: 0.85, opacity: 0, duration: 0.45 }, '-=0.2')
      .from('.hero-marquee-wrap', { y: 36, opacity: 0, duration: 0.6, ease: 'power3.out' }, '-=0.25');
  }

  // Make stickers draggable
  const stickers = document.querySelectorAll('[data-draggable]');
  for (const el of stickers) {
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let offsetX = 0;
    let offsetY = 0;

    el.addEventListener('pointerdown', (e) => {
      dragging = true;
      startX = e.clientX - offsetX;
      startY = e.clientY - offsetY;
      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      offsetX = e.clientX - startX;
      offsetY = e.clientY - startY;
      el.style.transform = `translate(${offsetX}px, ${offsetY}px) rotate(${offsetX > 0 ? 6 : -6}deg)`;
    });

    const end = () => {
      dragging = false;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
}

export function initCollectionsScroll() {
  // Full horizontal/bento redesign waits for user OK on the Hero
}
