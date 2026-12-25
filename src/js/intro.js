import gsap from 'gsap';
import { prefersReducedMotion } from './utils.js';

const INTRO_KEY = 'hl_wallpapers_intro_seen_v1';

/**
 * Plays a crisp <1.5s logo reveal once per browser session.
 */
export function runIntro() {
  const el = document.getElementById('intro');
  if (!el) return;

  try {
    if (sessionStorage.getItem(INTRO_KEY) || prefersReducedMotion()) {
      return;
    }
    sessionStorage.setItem(INTRO_KEY, '1');
  } catch {
    return;
  }

  el.classList.remove('is-hidden');
  el.setAttribute('aria-hidden', 'false');

  const wordmark = el.querySelector('.intro-wordmark');
  const rule = el.querySelector('.intro-rule');
  const sub = el.querySelector('.intro-sub');

  const tl = gsap.timeline({
    onComplete: () => {
      el.classList.add('is-hidden');
      el.setAttribute('aria-hidden', 'true');
    },
  });

  tl.fromTo(wordmark, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.42, ease: 'power3.out' })
    .fromTo(rule, { scaleX: 0 }, { scaleX: 1, duration: 0.36, ease: 'power2.out' }, '-=0.18')
    .fromTo(sub, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out' }, '-=0.16')
    .to(el, { opacity: 0, duration: 0.32, ease: 'power2.in' }, '+=0.18');
}
