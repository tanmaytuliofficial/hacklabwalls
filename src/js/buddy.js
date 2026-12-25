import gsap from 'gsap';
import { CATEGORIES } from './config.js';

const PARTICLE_COLORS = ['#3B5BFF', '#C8FF2E', '#FF4FA3', '#FFFFFF', '#009EFF'];
const PARTICLE_COUNT = 54;

/**
 * Buddy Particle Burst → Assemble-into-Dialogue-Box Wallpaper Finder
 * Step 1: Device (Desktop / Phone / Both)
 * Step 2: Style(s) (multi-select) + Extra Filters (Sort, Featured only, Keyword)
 */
export function initBuddyFinder({ getState, getMatchCount, onApply }) {
  const buddyBtn = document.getElementById('buddyBtn');
  const overlay = document.getElementById('buddyOverlay');
  const dialog = document.getElementById('buddyDialog');
  const particleLayer = document.getElementById('buddyParticleLayer');

  if (!buddyBtn || !overlay || !dialog || !particleLayer) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let isOpen = false;
  let isAnimating = false;
  let step = 1;
  let draft = {
    device: 'all',
    categories: [],
    sort: 'new',
    featuredOnly: false,
    search: '',
  };

  function getRectCenter(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, rect: r };
  }

  function spawnParticles(count) {
    particleLayer.innerHTML = '';
    const els = [];
    for (let i = 0; i < count; i++) {
      const p = document.createElement('span');
      const kind = i % 4; // 0: circle spark, 1: square chunk, 2: sharp shard, 3: tiny ember
      p.className = `buddy-particle buddy-particle--${kind}`;
      const size =
        kind === 3 ? 4 + Math.random() * 5 :
        kind === 2 ? 10 + Math.random() * 14 :
        kind === 1 ? 7 + Math.random() * 10 :
        6 + Math.random() * 11;
      const color = PARTICLE_COLORS[i % PARTICLE_COLORS.length];
      p.style.width = `${size}px`;
      p.style.height = kind === 2 ? `${size * 0.42}px` : `${size}px`;
      p.style.background = color;
      p.style.boxShadow = `0 0 ${Math.round(size * 1.4)}px ${color}`;
      particleLayer.appendChild(p);
      els.push(p);
    }
    return els;
  }

  function spawnBlastFx(origin) {
    const flash = document.createElement('span');
    flash.className = 'buddy-blast-flash';
    const ring1 = document.createElement('span');
    ring1.className = 'buddy-shockwave';
    const ring2 = document.createElement('span');
    ring2.className = 'buddy-shockwave buddy-shockwave--lime';
    particleLayer.appendChild(flash);
    particleLayer.appendChild(ring1);
    particleLayer.appendChild(ring2);

    gsap.set([flash, ring1, ring2], {
      x: origin.x,
      y: origin.y,
      xPercent: -50,
      yPercent: -50,
      scale: 0.1,
      opacity: 1,
    });

    gsap.to(flash, { scale: 2.8, opacity: 0, duration: 0.26, ease: 'power3.out' });
    gsap.to(ring1, { scale: 5.2, opacity: 0, duration: 0.48, ease: 'power3.out' });
    gsap.to(ring2, { scale: 3.6, opacity: 0, duration: 0.38, delay: 0.04, ease: 'power3.out' });

    // Micro screen shake for real impact punch
    const stage = document.querySelector('main');
    if (stage) {
      gsap
        .timeline()
        .to(stage, { x: -7, y: 4, duration: 0.04, ease: 'power1.inOut' })
        .to(stage, { x: 6, y: -5, duration: 0.04, ease: 'power1.inOut' })
        .to(stage, { x: -4, y: 3, duration: 0.04, ease: 'power1.inOut' })
        .to(stage, { x: 2, y: -2, duration: 0.04, ease: 'power1.inOut' })
        .to(stage, { x: 0, y: 0, duration: 0.06, ease: 'power2.out' });
    }
  }

  function renderDialog() {
    const matchCount = getMatchCount(draft);
    const matchLabel =
      matchCount === 1 ? '1 wall matches' : `${matchCount} walls match`;

    if (step === 1) {
      dialog.innerHTML = `
        <div class="buddy-dialog-head">
          <div class="buddy-avatar-badge">
            <span class="buddy-dot"></span>
            <span>Buddy Finder</span>
            <span class="buddy-step-tag">1 / 2</span>
          </div>
          <button type="button" class="buddy-close-btn" data-buddy-close aria-label="Close">×</button>
        </div>

        <h3 class="buddy-prompt">Which screen are we upgrading?</h3>
        <p class="buddy-hint">Pick a device — Buddy will filter the drop for you.</p>

        <div class="buddy-device-grid">
          <button type="button" class="buddy-device-card ${draft.device === 'desktop' ? 'is-selected' : ''}" data-pick-device="desktop">
            <span class="buddy-device-icon">
              <svg viewBox="0 0 48 34" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="2" width="44" height="24" rx="4" />
                <line x1="16" y1="32" x2="32" y2="32" />
                <line x1="24" y1="26" x2="24" y2="32" />
              </svg>
            </span>
            <span class="buddy-device-title">Desktop</span>
            <span class="buddy-device-sub">16:9 widescreen</span>
          </button>

          <button type="button" class="buddy-device-card ${draft.device === 'phone' ? 'is-selected' : ''}" data-pick-device="phone">
            <span class="buddy-device-icon buddy-device-icon--phone">
              <svg viewBox="0 0 28 42" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="2" width="22" height="38" rx="5" />
                <line x1="11" y1="34" x2="17" y2="34" />
              </svg>
            </span>
            <span class="buddy-device-title">Phone</span>
            <span class="buddy-device-sub">9:19 lock screen</span>
          </button>

          <button type="button" class="buddy-device-card ${draft.device === 'all' ? 'is-selected' : ''}" data-pick-device="all">
            <span class="buddy-device-icon">
              <svg viewBox="0 0 48 36" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="4" width="30" height="20" rx="3" />
                <rect x="30" y="10" width="16" height="24" rx="3" fill="#0B0B10" />
              </svg>
            </span>
            <span class="buddy-device-title">Both</span>
            <span class="buddy-device-sub">Show all sizes</span>
          </button>
        </div>

        <div class="buddy-dialog-foot">
          <span class="buddy-match-pill">${matchLabel}</span>
          <button type="button" class="buddy-next-btn" data-buddy-next>Next: Style & Filters →</button>
        </div>
      `;
    } else {
      const styleChips = CATEGORIES.map((cat) => {
        const active = draft.categories.includes(cat);
        return `<button type="button" class="buddy-chip ${active ? 'is-selected' : ''}" data-toggle-cat="${cat}">${cat}</button>`;
      }).join('');

      dialog.innerHTML = `
        <div class="buddy-dialog-head">
          <div class="buddy-avatar-badge">
            <span class="buddy-dot"></span>
            <span>Buddy Finder</span>
            <span class="buddy-step-tag">2 / 2</span>
          </div>
          <button type="button" class="buddy-close-btn" data-buddy-close aria-label="Close">×</button>
        </div>

        <h3 class="buddy-prompt">Pick your style & filters</h3>
        <p class="buddy-hint">Tap one or multiple vibes — stack as many as you want.</p>

        <div class="buddy-group">
          <div class="buddy-group-label">Styles (multi-select)</div>
          <div class="buddy-chip-row">
            <button type="button" class="buddy-chip ${draft.categories.length === 0 ? 'is-selected' : ''}" data-clear-cats>All Styles</button>
            ${styleChips}
          </div>
        </div>

        <div class="buddy-group">
          <div class="buddy-group-label">Sort & Extras</div>
          <div class="buddy-chip-row">
            <button type="button" class="buddy-chip ${draft.sort === 'new' ? 'is-selected' : ''}" data-pick-sort="new">Fresh Drop</button>
            <button type="button" class="buddy-chip ${draft.sort === 'popular' ? 'is-selected' : ''}" data-pick-sort="popular">Most Popular</button>
            <button type="button" class="buddy-chip buddy-chip--pink ${draft.featuredOnly ? 'is-selected' : ''}" data-toggle-featured>★ Featured Only</button>
          </div>
        </div>

        <div class="buddy-group">
          <label class="buddy-group-label" for="buddySearchInput">Keyword (optional)</label>
          <input
            id="buddySearchInput"
            class="buddy-search"
            type="search"
            placeholder="e.g. obsidian, code, minimal..."
            value="${draft.search.replace(/"/g, '&quot;')}"
          />
        </div>

        <div class="buddy-dialog-foot">
          <button type="button" class="buddy-back-btn" data-buddy-back>← Back</button>
          <div class="buddy-foot-right">
            <span class="buddy-match-pill">${matchLabel}</span>
            <button type="button" class="buddy-next-btn" data-buddy-apply>Show my walls →</button>
          </div>
        </div>
      `;
    }

    wireDialogEvents();
  }

  function wireDialogEvents() {
    dialog.querySelector('[data-buddy-close]')?.addEventListener('click', () => closeBuddy());

    dialog.querySelectorAll('[data-pick-device]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.device = btn.dataset.pickDevice;
        renderDialog();
        if (!prefersReducedMotion) {
          const picked = dialog.querySelector(`[data-pick-device="${draft.device}"]`);
          if (picked) {
            gsap.fromTo(picked, { scale: 0.92 }, { scale: 1, duration: 0.25, ease: 'back.out(2.2)' });
          }
        }
      });
    });

    dialog.querySelector('[data-buddy-next]')?.addEventListener('click', () => {
      step = 2;
      renderDialog();
      if (!prefersReducedMotion) {
        gsap.fromTo(dialog, { y: 12, opacity: 0.7 }, { y: 0, opacity: 1, duration: 0.28, ease: 'power3.out' });
      }
    });

    dialog.querySelector('[data-buddy-back]')?.addEventListener('click', () => {
      step = 1;
      renderDialog();
    });

    dialog.querySelector('[data-clear-cats]')?.addEventListener('click', () => {
      draft.categories = [];
      renderDialog();
    });

    dialog.querySelectorAll('[data-toggle-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.toggleCat;
        if (draft.categories.includes(cat)) {
          draft.categories = draft.categories.filter((c) => c !== cat);
        } else {
          draft.categories = [...draft.categories, cat];
        }
        renderDialog();
      });
    });

    dialog.querySelectorAll('[data-pick-sort]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.sort = btn.dataset.pickSort;
        renderDialog();
      });
    });

    dialog.querySelector('[data-toggle-featured]')?.addEventListener('click', () => {
      draft.featuredOnly = !draft.featuredOnly;
      renderDialog();
    });

    const input = dialog.querySelector('#buddySearchInput');
    if (input) {
      input.addEventListener('input', () => {
        draft.search = input.value;
        const count = getMatchCount(draft);
        const pill = dialog.querySelector('.buddy-match-pill');
        if (pill) pill.textContent = count === 1 ? '1 wall matches' : `${count} walls match`;
      });
    }

    dialog.querySelector('[data-buddy-apply]')?.addEventListener('click', () => {
      const chosen = { ...draft, categories: [...draft.categories] };
      closeBuddy(() => {
        onApply(chosen);
        document.getElementById('gallery')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  function openBuddy() {
    if (isOpen || isAnimating) return;
    isAnimating = true;

    const current = getState();
    draft = {
      device: current.device || 'all',
      categories: current.categories?.length
        ? [...current.categories]
        : current.category && current.category !== 'All'
          ? [current.category]
          : [],
      sort: current.sort || 'new',
      featuredOnly: Boolean(current.featuredOnly),
      search: current.search || '',
    };
    step = 1;
    renderDialog();

    overlay.hidden = false;
    overlay.classList.add('is-open');

    if (prefersReducedMotion) {
      gsap.set(buddyBtn, { opacity: 0, scale: 0.2 });
      gsap.set(overlay, { opacity: 1 });
      gsap.set(dialog, { opacity: 1, scale: 1, y: 0 });
      isOpen = true;
      isAnimating = false;
      return;
    }

    const origin = getRectCenter(buddyBtn);
    const particles = spawnParticles(PARTICLE_COUNT);

    // Measure final dialog box rectangle cleanly
    gsap.set(overlay, { opacity: 1 });
    gsap.set(dialog, { opacity: 0, scale: 0.86, y: 16 });
    const target = getRectCenter(dialog);

    // Precompute radial blast vectors so it feels like a real explosion
    const vectors = particles.map((_, i) => {
      const angle = (i / particles.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const speed = 130 + Math.random() * 290;
      const tx = Math.cos(angle) * speed;
      const ty = Math.sin(angle) * speed - 65; // slight upward lift on detonation
      return { angle, tx, ty };
    });

    // Place all particles at Buddy's center
    particles.forEach((p, i) => {
      gsap.set(p, {
        x: origin.x,
        y: origin.y,
        xPercent: -50,
        yPercent: -50,
        scale: 0.35,
        opacity: 0,
        rotation: (vectors[i].angle * 180) / Math.PI,
      });
    });

    const tl = gsap.timeline({
      onComplete: () => {
        particleLayer.innerHTML = '';
        isOpen = true;
        isAnimating = false;
      },
    });

    // 1. Buddy compresses & charges up right before detonating
    tl.to(buddyBtn, { scaleX: 1.24, scaleY: 0.72, duration: 0.09, ease: 'power2.out' })
      .to(buddyBtn, { scaleX: 0.82, scaleY: 1.32, duration: 0.07, ease: 'power2.in' })
      .add(() => spawnBlastFx(origin))
      .to(buddyBtn, { scale: 0, opacity: 0, duration: 0.05, ease: 'none' })
      // 2. High-velocity radial explosion + sharp hang-time
      .set(particles, { opacity: 1 })
      .to(
        particles,
        {
          x: (i) => origin.x + vectors[i].tx,
          y: (i) => origin.y + vectors[i].ty,
          scale: () => 0.9 + Math.random() * 1.15,
          rotation: (i) => (vectors[i].angle * 180) / Math.PI + (Math.random() - 0.5) * 420,
          duration: 0.34,
          ease: 'power4.out',
        },
        '<0.01'
      )
      // Brief gravity dip so shrapnel feels heavy & real before magnetic pull
      .to(
        particles,
        {
          y: '+=42',
          duration: 0.14,
          ease: 'power1.in',
        },
        '-=0.06'
      )
      // 3. Magnetic pull: all shards snap together along the dialogue box perimeter
      .to(
        particles,
        {
          x: (_, el) => {
            const idx = particles.indexOf(el);
            const t = idx / particles.length;
            const r = target.rect;
            const perim = t * 4;
            if (perim < 1) return r.left + r.width * perim;
            if (perim < 2) return r.right;
            if (perim < 3) return r.right - r.width * (perim - 2);
            return r.left;
          },
          y: (_, el) => {
            const idx = particles.indexOf(el);
            const t = idx / particles.length;
            const r = target.rect;
            const perim = t * 4;
            if (perim < 1) return r.top;
            if (perim < 2) return r.top + r.height * (perim - 1);
            if (perim < 3) return r.bottom;
            return r.bottom - r.height * (perim - 3);
          },
          scale: 0.7,
          rotation: 0,
          duration: 0.38,
          ease: 'expo.inOut',
          stagger: { amount: 0.06, from: 'random' },
        },
        '-=0.02'
      )
      // 4. Dialogue box punches into existence with a crisp snap
      .to(
        dialog,
        {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: 0.28,
          ease: 'back.out(1.9)',
        },
        '-=0.18'
      )
      .to(
        particles,
        {
          opacity: 0,
          scale: 0,
          duration: 0.18,
          ease: 'power2.in',
        },
        '-=0.16'
      );
  }

  function closeBuddy(afterClose) {
    if (!isOpen || isAnimating) return;
    isAnimating = true;

    if (prefersReducedMotion) {
      overlay.classList.remove('is-open');
      overlay.hidden = true;
      gsap.set(buddyBtn, { opacity: 1, scale: 1 });
      isOpen = false;
      isAnimating = false;
      afterClose?.();
      return;
    }

    const origin = getRectCenter(dialog);
    const dest = getRectCenter(buddyBtn);
    const particles = spawnParticles(PARTICLE_COUNT);

    particles.forEach((p, i) => {
      const t = i / particles.length;
      const r = origin.rect;
      const perim = t * 4;
      let sx = origin.x;
      let sy = origin.y;
      if (perim < 1) { sx = r.left + r.width * perim; sy = r.top; }
      else if (perim < 2) { sx = r.right; sy = r.top + r.height * (perim - 1); }
      else if (perim < 3) { sx = r.right - r.width * (perim - 2); sy = r.bottom; }
      else { sx = r.left; sy = r.bottom - r.height * (perim - 3); }

      gsap.set(p, {
        x: sx,
        y: sy,
        xPercent: -50,
        yPercent: -50,
        scale: 0.85,
        opacity: 1,
      });
    });

    const tl = gsap.timeline({
      onComplete: () => {
        particleLayer.innerHTML = '';
        overlay.classList.remove('is-open');
        overlay.hidden = true;
        isOpen = false;
        isAnimating = false;
        afterClose?.();
      },
    });

    // Dissolve dialog into particles with a small blast before flying back to Buddy
    tl.add(() => spawnBlastFx(origin))
      .to(dialog, { opacity: 0, scale: 0.8, duration: 0.16, ease: 'power2.in' })
      .to(
        particles,
        {
          x: dest.x,
          y: dest.y,
          scale: 0.45,
          rotation: () => (Math.random() - 0.5) * 360,
          duration: 0.4,
          ease: 'expo.inOut',
          stagger: { amount: 0.08, from: 'random' },
        },
        '-=0.1'
      )
      .to(overlay, { opacity: 0, duration: 0.18 }, '-=0.2')
      .to(
        particles,
        { opacity: 0, scale: 0, duration: 0.14 },
        '-=0.12'
      )
      .fromTo(
        buddyBtn,
        { opacity: 0, scale: 0.2 },
        { opacity: 1, scale: 1, scaleX: 1, scaleY: 1, duration: 0.34, ease: 'back.out(2.2)' },
        '-=0.16'
      );
  }

  buddyBtn.addEventListener('click', () => openBuddy());
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeBuddy();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) closeBuddy();
  });
}
