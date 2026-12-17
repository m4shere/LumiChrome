/* ============================================================
   LUMICHROME — Interactive Laboratory Homepage & Scroll Engine
   ============================================================ */

import { FEATURE_PREVIEW_SLOTS } from './thumbnail-manifest.js';

let sharedObserver = null;

export function observeReveals(container, selector = '.reveal-item', stepMs = 35, maxDelayMs = 280) {
  if (!container) return;
  const items = [...container.querySelectorAll(selector)];
  if (!items.length) return;

  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    items.forEach(el => {
      el.classList.add('is-revealed', 'is-visible');
    });
    return;
  }

  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed', 'is-visible');
          sharedObserver.unobserve(entry.target);
        }
      }
    }, { rootMargin: '0px 0px -24px 0px', threshold: 0.12 });
  }

  items.forEach((el, idx) => {
    el.style.setProperty('--reveal-delay', `${Math.min(idx * stepMs, maxDelayMs)}ms`);
    sharedObserver.observe(el);
  });
}

export function initHomeExperience() {
  const topbar = document.querySelector('.topbar');
  const homePage = document.getElementById('page-home');
  const splash = document.getElementById('lumiSplash');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Dismiss initial logo-only splash cleanly once first frame is ready
  if (splash) {
    requestAnimationFrame(() => {
      setTimeout(() => splash.classList.add('is-done'), reducedMotion ? 0 : 180);
    });
  }

  // Gentle scroll atmosphere (--scroll-hue) + floating topbar state (no continuous pointermove RAF loop)
  let scrollRaf = 0;
  function syncScrollState() {
    scrollRaf = 0;
    if (topbar) {
      topbar.classList.toggle('is-scrolled', window.scrollY >= 24);
    }
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    document.documentElement.style.setProperty('--scroll-hue', (progress * 72).toFixed(1));
  }

  window.addEventListener('scroll', () => {
    if (!scrollRaf) scrollRaf = requestAnimationFrame(syncScrollState);
  }, { passive: true });
  window.addEventListener('hashchange', syncScrollState);
  syncScrollState();

  // Library & Tools cascading dropdowns (desktop + mobile touch safe)
  function bindDropdown(wrapId, btnId) {
    const wrap = document.getElementById(wrapId);
    const btn = document.getElementById(btnId);
    if (!wrap || !btn) return;
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const willOpen = !wrap.classList.contains('is-open');
      document.querySelectorAll('.nav-dropdown.is-open').forEach(other => {
        if (other !== wrap) {
          other.classList.remove('is-open');
          other.querySelector('.nav-dropdown-trigger')?.setAttribute('aria-expanded', 'false');
        }
      });
      wrap.classList.toggle('is-open', willOpen);
      btn.setAttribute('aria-expanded', String(willOpen));
    });
    document.addEventListener('click', e => {
      if (!wrap.contains(e.target)) {
        wrap.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  }
  bindDropdown('navLibraryWrap', 'navLibraryBtn');
  bindDropdown('navToolsWrap', 'navToolsBtn');
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.nav-dropdown.is-open').forEach(d => {
        d.classList.remove('is-open');
        d.querySelector('.nav-dropdown-trigger')?.setAttribute('aria-expanded', 'false');
      });
    }
  });

  const megaLabels = {
    gen: 'CREATION & GENERATION',
    util: 'UTILITY & EXPERIMENTS',
    theory: 'THEORY & LEARNING',
    painter: "PAINTER'S LAB"
  };
  document.querySelectorAll('#navToolsWrap [data-mega-cat]').forEach(catBtn => {
    const activate = () => {
      const key = catBtn.dataset.megaCat;
      document.querySelectorAll('#navToolsWrap [data-mega-cat]').forEach(b => {
        const active = b === catBtn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('#navToolsWrap [data-mega-panel]').forEach(p => {
        p.classList.toggle('active', p.dataset.megaPanel === key);
      });
      const subTitle = document.getElementById('megaSubTitle');
      if (subTitle) subTitle.textContent = megaLabels[key] || 'TOOLS';
    };
    catBtn.addEventListener('mouseenter', () => {
      if (window.innerWidth > 820) activate();
    });
    catBtn.addEventListener('focus', activate);
    catBtn.addEventListener('click', e => { e.stopPropagation(); activate(); });
  });

  // Hydrate replaceable product showcase image slots when image assets are configured
  document.querySelectorAll('[data-feature-slot]').forEach(slotEl => {
    const key = slotEl.dataset.featureSlot;
    const cfg = FEATURE_PREVIEW_SLOTS[key];
    if (cfg && cfg.src) {
      slotEl.classList.add('has-image');
      slotEl.innerHTML = `<img src="${cfg.src}" alt="${cfg.alt || cfg.title || ''}" loading="lazy">`;
    }
  });

  // Progressive reveal for homepage showcase sections
  if (homePage) {
    observeReveals(homePage, '.home-feature-row, .home-col-card', 45, 220);
  }
}
