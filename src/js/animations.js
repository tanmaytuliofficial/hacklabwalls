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

  // Make stickers + "fix it." + "steal these" freely draggable (preserving clicks if barely moved)
  const draggables = document.querySelectorAll('[data-draggable]');
  for (const el of draggables) {
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let offsetX = 0;
    let offsetY = 0;
    let downX = 0;
    let downY = 0;

    el.addEventListener('pointerdown', (e) => {
      dragging = true;
      moved = false;
      downX = e.clientX;
      downY = e.clientY;
      startX = e.clientX - offsetX;
      startY = e.clientY - offsetY;
      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) {
        moved = true;
      }
      offsetX = e.clientX - startX;
      offsetY = e.clientY - startY;
      const tilt = offsetX > 0 ? 5 : -5;
      el.style.transform = `translate(${offsetX}px, ${offsetY}px) rotate(${tilt}deg)`;
    });

    const end = () => {
      dragging = false;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);

    // Prevent link navigation if user actually dragged the button
    el.addEventListener('click', (e) => {
      if (moved) {
        e.preventDefault();
        moved = false;
      }
    });
  }
}

export function initCollectionsScroll() {
  // Full horizontal/bento redesign waits for user OK on the Hero
}
