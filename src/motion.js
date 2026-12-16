/**
 * EXML Motion Engine — Lumas-inspired Scroll Choreography & Tactile Physics
 * Zero-dependency rAF scroll scrubber, velocity skew, 3D tilt, magnetic CTAs,
 * split-word reveals, and monochrome difference-blend cursor.
 */

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;

function progressBetween(el, startRatio, endRatio) {
  const rect = el.getBoundingClientRect();
  const vh = window.innerHeight || 1;
  const startY = vh * startRatio;
  const endY = vh * endRatio;
  // Scroll progress from when rect.top hits startY until rect.bottom/top reaches endY
  const span = Math.max(1, rect.height + (startY - endY));
  return clamp((startY - rect.top) / span, 0, 1);
}

function progressTopToTop(el, startVh, endVh) {
  const rect = el.getBoundingClientRect();
  const vh = window.innerHeight || 1;
  const start = vh * startVh;
  const end = vh * endVh;
  return clamp((start - rect.top) / Math.max(1, start - end), 0, 1);
}

/**
 * Split section headlines into overflow-clipped word spans for staggered upward reveal.
 */
function prepareSplitHeadlines() {
  const nodes = document.querySelectorAll('[data-split-headline]');
  for (const el of nodes) {
    if (el.dataset.splitReady === 'true') continue;
    const text = (el.textContent || '').trim();
    if (!text) continue;
    el.setAttribute('aria-label', text);
    el.textContent = '';

    const words = text.split(/\s+/);
    words.forEach((word, idx) => {
      const outer = document.createElement('span');
      outer.className = 'split-word-mask';
      const inner = document.createElement('span');
      inner.className = 'split-word-inner';
      inner.style.transitionDelay = `${idx * 42}ms`;
      inner.textContent = word;
      outer.appendChild(inner);
      el.appendChild(outer);
      if (idx < words.length - 1) {
        el.appendChild(document.createTextNode(' '));
      }
    });
    el.dataset.splitReady = 'true';
  }
}

/**
 * Monochrome precision dot + trailing spring ring cursor (desktop fine pointer only).
 */
function initCustomCursor() {
  if (!window.matchMedia('(pointer: fine)').matches) return () => {};
  const dot = document.getElementById('customCursorDot');
  const ring = document.getElementById('customCursorRing');
  const wrap = document.getElementById('customCursorWrap');
  if (!dot || !ring || !wrap) return () => {};

  let targetX = -100;
  let targetY = -100;
  let ringX = -100;
  let ringY = -100;
  let visible = false;
  let rafId = null;

  const tick = () => {
    ringX = lerp(ringX, targetX, 0.22);
    ringY = lerp(ringY, targetY, 0.22);
    dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;
    ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
    rafId = requestAnimationFrame(tick);
  };

  const onMove = (e) => {
    targetX = e.clientX;
    targetY = e.clientY;
    if (!visible) {
      visible = true;
      ringX = targetX;
      ringY = targetY;
      wrap.hidden = false;
      rafId = requestAnimationFrame(tick);
    }
    const interactive = e.target?.closest?.('a, button, [role="tab"], [data-cursor="expand"]');
    ring.classList.toggle('is-expanded', Boolean(interactive));
  };

  const onLeave = () => {
    visible = false;
    wrap.hidden = true;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
  };

  window.addEventListener('mousemove', onMove, { passive: true });
  document.addEventListener('mouseleave', onLeave);

  return () => {
    window.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseleave', onLeave);
    if (rafId) cancelAnimationFrame(rafId);
  };
}

/**
 * Magnetic pointer pull for primary/secondary buttons.
 */
function initMagneticElements() {
  if (!window.matchMedia('(pointer: fine)').matches) return;
  const targets = document.querySelectorAll('.btn-monochrome');
  for (const el of targets) {
    el.addEventListener('mousemove', (e) => {
      const rect = el.getBoundingClientRect();
      const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.2;
      const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.2;
      el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    });
    el.addEventListener('mouseleave', () => {
      el.style.transform = '';
    });
  }
}

/**
 * 3D perspective pointer tilt on Bento cards.
 */
function initTiltCards() {
  if (!window.matchMedia('(pointer: fine)').matches) return;
  const cards = document.querySelectorAll('[data-tilt-card]');
  for (const card of cards) {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width - 0.5;
      const py = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `perspective(1000px) rotateX(${(-py * 6).toFixed(2)}deg) rotateY(${(px * 6).toFixed(2)}deg) translateY(-3px)`;
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
    });
  }
}

export function initLumasMotion({ isHomeActive, onSelectPillar }) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  prepareSplitHeadlines();

  if (reduced) {
    document.querySelectorAll('[data-split-headline], [data-reveal]').forEach((el) => {
      el.classList.add('is-revealed');
    });
    return;
  }

  initCustomCursor();
  initMagneticElements();
  initTiltCards();

  // Reveal observer for split headlines & cards
  const revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          revealObserver.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
  );

  document.querySelectorAll('[data-split-headline], [data-reveal]').forEach((el) => {
    if (el.hasAttribute('data-immediate')) {
      requestAnimationFrame(() => el.classList.add('is-revealed'));
    } else {
      revealObserver.observe(el);
    }
  });

  // Scroll-scrubbed references
  const heroSection = document.querySelector('.home-hero');
  const heroGrid = document.querySelector('.home-hero-grid');
  const heroCopy = document.querySelector('.home-hero-copy');
  const heroDeckCards = Array.from(document.querySelectorAll('.hero-fan-card'));
  const deckTargets = [
    { restRotate: -1.8, toX: -48, toY: -26, toRotate: -7 },
    { restRotate: 1.5, toX: 44, toY: -8, toRotate: 6 },
    { restRotate: -1.2, toX: -38, toY: 12, toRotate: -6 },
    { restRotate: 1.6, toX: 48, toY: 28, toRotate: 7 },
  ];

  const workbenchSection = document.getElementById('workbench-preview');
  const wsFrame = document.querySelector('.home-stage-frame');

  const manifestoSection = document.getElementById('manifestoSection');
  const manifestoRow1 = document.getElementById('manifestoRow1');
  const manifestoRow2 = document.getElementById('manifestoRow2');

  const pillarsList = document.getElementById('pillarsList');
  const bentoGrid = document.querySelector('.bento-grid');
  const bentoCards = Array.from(document.querySelectorAll('.bento-parallax-cell'));
  const footerWord = document.querySelector('.footer-wordmark');

  let lastScrollY = window.scrollY;
  let lastTime = performance.now();
  let currentSkew = 0;
  let activePillarIdx = 0;
  let rafScheduled = false;

  const updateScrollEffects = () => {
    rafScheduled = false;
    if (!isHomeActive()) return;

    const now = performance.now();
    const dt = Math.max(8, now - lastTime);
    const dy = window.scrollY - lastScrollY;
    lastScrollY = window.scrollY;
    lastTime = now;

    const desktop = window.innerWidth >= 980;

    // 1. Hero Parallax & 4-Card Fan-Out
    if (heroSection && desktop) {
      const p = clamp(window.scrollY / Math.max(1, heroSection.offsetHeight), 0, 1);
      if (heroGrid) heroGrid.style.transform = `translate3d(0, ${(p * 96).toFixed(1)}px, 0)`;
      if (heroCopy) heroCopy.style.transform = `translate3d(0, ${(p * 42).toFixed(1)}px, 0)`;
      heroDeckCards.forEach((card, i) => {
        if (card.matches(':hover')) return;
        const spec = deckTargets[i];
        if (!spec) return;
        const x = lerp(0, spec.toX, p);
        const y = lerp(0, spec.toY, p);
        const rot = lerp(spec.restRotate, spec.toRotate, p);
        const sc = lerp(1, 1.03, p);
        card.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
      });
    }

    // 2. Workbench 3D Perspective Rise
    if (workbenchSection && wsFrame && desktop) {
      const p = progressTopToTop(workbenchSection, 0.94, 0.24);
      const scale = lerp(0.88, 1, p);
      const y = lerp(54, 0, p);
      const rx = lerp(10, 0, p);
      const op = lerp(0.5, 1, p);
      wsFrame.style.transform = `perspective(1300px) translate3d(0, ${y.toFixed(1)}px, 0) rotateX(${rx.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      wsFrame.style.opacity = op.toFixed(3);
    } else if (wsFrame) {
      wsFrame.style.transform = '';
      wsFrame.style.opacity = '1';
    }

    // 3. Opposing Manifesto Horizontal Scrub + Velocity Skew
    if (manifestoSection && manifestoRow1 && manifestoRow2) {
      const p = progressBetween(manifestoSection, 1.0, 0.0);
      const x1 = lerp(2, -20, p);
      const x2 = lerp(-20, 2, p);

      const velocity = (dy / dt) * 16;
      const targetSkew = clamp(-velocity * 0.16, -5, 5);
      currentSkew = lerp(currentSkew, targetSkew, 0.22);

      manifestoRow1.style.transform = `translate3d(${x1.toFixed(2)}%, 0, 0) skewX(${currentSkew.toFixed(2)}deg)`;
      manifestoRow2.style.transform = `translate3d(${x2.toFixed(2)}%, 0, 0) skewX(${(-currentSkew).toFixed(2)}deg)`;

      if (Math.abs(currentSkew) > 0.05) {
        requestAnimationFrame(() => {
          currentSkew = lerp(currentSkew, 0, 0.15);
          manifestoRow1.style.transform = `translate3d(${x1.toFixed(2)}%, 0, 0) skewX(${currentSkew.toFixed(2)}deg)`;
          manifestoRow2.style.transform = `translate3d(${x2.toFixed(2)}%, 0, 0) skewX(${(-currentSkew).toFixed(2)}deg)`;
        });
      }
    }

    // 4. Sticky Pillars Scroll Sync
    if (pillarsList && desktop) {
      const p = progressBetween(pillarsList, 0.55, 0.45);
      const nextIdx = clamp(Math.floor(p * 4), 0, 3);
      if (nextIdx !== activePillarIdx) {
        activePillarIdx = nextIdx;
        onSelectPillar(nextIdx);
      }
    }

    // 5. Bento Opposing Scroll Parallax
    if (bentoGrid && desktop) {
      const p = progressBetween(bentoGrid, 1.0, 0.0);
      bentoCards.forEach((cell, idx) => {
        const range = idx % 2 === 0 ? -18 : 18;
        const y = lerp(-range, range, p);
        cell.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
      });
    }

    // 6. Giant EXML Footer Wordmark Scrub
    if (footerWord) {
      const p = progressTopToTop(footerWord, 0.99, 0.72);
      const y = lerp(48, 0, p);
      const sc = lerp(0.9, 1, p);
      const op = lerp(0.03, 0.12, p);
      footerWord.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
      footerWord.style.opacity = op.toFixed(3);
    }
  };

  const scheduleUpdate = () => {
    if (rafScheduled) return;
    rafScheduled = true;
    requestAnimationFrame(updateScrollEffects);
  };

  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate, { passive: true });
  requestAnimationFrame(updateScrollEffects);
}
