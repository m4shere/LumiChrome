/* ============================================================
   LUMICHROME — Dedicated Brand Color Archive UI
   Searchable, filterable, provenance-aware brand palette archive
   connected to Color Intelligence and Specimen Cabinet.
   ============================================================ */

import { escapeHtml } from '../export.js';
import { UI_ICONS } from '../assets.js';
import { hexToRgb, rgbToHsl } from '../color.js';
import {
  BRAND_ARCHIVE,
  BRAND_ARCHIVE_CATEGORIES,
  BRAND_SOURCE_TYPES,
  brandDistanceToHex
} from './brand-archive-data.js';

const BADGE_CLASS_BY_TYPE = {
  official: 'is-official',
  secondary: 'is-secondary',
  sampled: 'is-sampled',
  approximate: 'is-approx'
};

export function initBrandArchiveUI({
  mount,
  getActiveHex,
  copy,
  toast,
  openSave,
  onInspectInIntelligence
}) {
  if (!mount) return null;

  const state = {
    search: '',
    category: 'all',
    sourceType: 'all',
    sort: 'alpha', // 'alpha' | 'alpha-desc' | 'category' | 'verification' | 'closest'
    focusedBrandId: null
  };

  mount.innerHTML = `
    <div class="brand-arch-shell">
      <div class="brand-arch-header">
        <div>
          <p class="eyebrow">08 / DEDICATED LIBRARY · PROVENANCE DOCUMENTED</p>
          <h2>Brand Color Archive</h2>
          <p class="muted" style="margin:6px 0 0;max-width:66ch;font-size:14px;line-height:1.55;">
            Explore verified primary, secondary and accent brand colour systems with documented colour roles, RGB values, guideline links, and historical transitions — separate from Palette Library and Duo Archive.
          </p>
        </div>
        <div class="brand-arch-stats" id="brandArchStats">
          <span class="brand-stat-pill">${BRAND_ARCHIVE.length} Documented Brands</span>
          <span class="brand-stat-pill is-official">${BRAND_ARCHIVE.filter(b => b.sourceType === 'official').length} Official Guidelines</span>
          <span class="brand-stat-pill is-secondary">${BRAND_ARCHIVE.filter(b => b.sourceType === 'secondary').length} Secondary Refs</span>
        </div>
      </div>

      <div class="brand-arch-provenance-legend" role="note" aria-label="Verification status key">
        ${Object.values(BRAND_SOURCE_TYPES).map(t => `
          <div class="brand-legend-item">
            <span class="brand-ver-badge ${BADGE_CLASS_BY_TYPE[t.id] || ''}">${escapeHtml(t.shortLabel)}</span>
            <span>${escapeHtml(t.description)}</span>
          </div>
        `).join('')}
      </div>

      <div class="brand-arch-controls">
        <div class="brand-arch-search-wrap">
          <input type="search" id="brandArchSearch" class="painter-input" placeholder="Search brand name, HEX (#5865F2), role or category..." aria-label="Search brands or HEX colours">
          <button type="button" class="small-button hidden" id="brandArchClearFocus">Show all brands</button>
        </div>
        <div class="brand-arch-selects">
          <select id="brandArchSourceFilter" aria-label="Filter by provenance type">
            <option value="all">All verification types</option>
            <option value="official">Official guidelines only</option>
            <option value="secondary">Published secondary refs only</option>
            <option value="sampled">Logo / website sampled only</option>
            <option value="approximate">Approximate only</option>
          </select>
          <select id="brandArchSort" aria-label="Sort brands">
            <option value="alpha">Sort: Brand Name (A–Z)</option>
            <option value="alpha-desc">Sort: Brand Name (Z–A)</option>
            <option value="category">Sort: Category</option>
            <option value="verification">Sort: Official Guidelines First</option>
            <option value="closest">Sort: Closest to Active Color (OKLab ΔE)</option>
          </select>
        </div>
      </div>

      <div class="brand-arch-cats" id="brandArchCats" role="tablist" aria-label="Filter by brand category">
        <button type="button" class="lib-cat-chip active" data-bcat="all">All Categories (${BRAND_ARCHIVE.length})</button>
        ${BRAND_ARCHIVE_CATEGORIES.map(cat => {
          const count = BRAND_ARCHIVE.filter(b => b.category === cat).length;
          return `<button type="button" class="lib-cat-chip" data-bcat="${escapeHtml(cat)}">${escapeHtml(cat)} (${count})</button>`;
        }).join('')}
      </div>

      <div class="brand-arch-meta-row">
        <span class="micro-label" id="brandArchCount"></span>
        <span class="muted" id="brandArchActiveHint" style="font-size:12px;"></span>
      </div>

      <div class="brand-arch-grid" id="brandArchGrid"></div>
    </div>
  `;

  const searchInp = mount.querySelector('#brandArchSearch');
  const sourceSel = mount.querySelector('#brandArchSourceFilter');
  const sortSel = mount.querySelector('#brandArchSort');
  const catsWrap = mount.querySelector('#brandArchCats');
  const clearFocusBtn = mount.querySelector('#brandArchClearFocus');
  const grid = mount.querySelector('#brandArchGrid');
  const countEl = mount.querySelector('#brandArchCount');
  const hintEl = mount.querySelector('#brandArchActiveHint');

  function getFiltered() {
    const rawQ = state.search.trim().toLowerCase();
    const hexQ = rawQ.replace(/^#/, '');
    const activeHex = getActiveHex?.() || '#6628A4';

    let list = BRAND_ARCHIVE.filter(b => {
      if (state.category !== 'all' && b.category !== state.category) return false;
      if (state.sourceType !== 'all' && b.sourceType !== state.sourceType) return false;
      if (rawQ) {
        if (!b.searchIndex.includes(rawQ) && !b.searchIndex.includes(hexQ)) return false;
      }
      return true;
    });

    const sourceRank = { official: 0, secondary: 1, sampled: 2, approximate: 3 };

    if (state.sort === 'alpha') {
      list = [...list].sort((a, b) => a.brand.localeCompare(b.brand));
    } else if (state.sort === 'alpha-desc') {
      list = [...list].sort((a, b) => b.brand.localeCompare(a.brand));
    } else if (state.sort === 'category') {
      list = [...list].sort((a, b) => a.category.localeCompare(b.category) || a.brand.localeCompare(b.brand));
    } else if (state.sort === 'verification') {
      list = [...list].sort((a, b) => (sourceRank[a.sourceType] ?? 9) - (sourceRank[b.sourceType] ?? 9) || a.brand.localeCompare(b.brand));
    } else if (state.sort === 'closest') {
      list = [...list].sort((a, b) => brandDistanceToHex(a, activeHex) - brandDistanceToHex(b, activeHex));
    }

    // If user jumped to a specific brand, keep it pinned to the front when filters didn't exclude it
    if (state.focusedBrandId) {
      const idx = list.findIndex(b => b.id === state.focusedBrandId);
      if (idx > 0) {
        const [item] = list.splice(idx, 1);
        list.unshift(item);
      }
    }

    return list;
  }

  function render() {
    const activeHex = getActiveHex?.() || '#6628A4';
    const items = getFiltered();
    if (clearFocusBtn) clearFocusBtn.classList.toggle('hidden', !state.focusedBrandId);
    if (countEl) countEl.textContent = `${items.length} BRAND${items.length === 1 ? '' : 'S'} SHOWN`;
    if (hintEl) {
      hintEl.textContent = state.sort === 'closest'
        ? `Ranked by perceptual OKLab ΔE proximity to ${activeHex}`
        : `Click any colour chip to copy HEX · Active specimen: ${activeHex}`;
    }

    catsWrap.querySelectorAll('[data-bcat]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.bcat === state.category);
    });

    if (!items.length) {
      grid.innerHTML = `
        <div class="lib-empty" style="grid-column:1/-1;">
          <h3>No matching brands found.</h3>
          <p>Try clearing your search filter, category selection, or provenance filter.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = items.map(b => {
      const badgeCls = BADGE_CLASS_BY_TYPE[b.sourceType] || 'is-secondary';
      const isFocused = b.id === state.focusedBrandId;
      const dist = brandDistanceToHex(b, activeHex);
      const isExact = dist === 0;
      return `
        <article class="brand-arch-card${isFocused ? ' is-focused' : ''}" data-brand-card="${escapeHtml(b.id)}" style="--card-hue:${b.hue}">
          <div class="brand-arch-accent"></div>
          <div class="brand-arch-card-head">
            <div>
              <div class="brand-arch-title-row">
                <h3>${escapeHtml(b.brand)}</h3>
                <span class="brand-cat-tag">${escapeHtml(b.category)}</span>
              </div>
              <div class="brand-prov-row">
                <span class="brand-ver-badge ${badgeCls}">${escapeHtml(b.sourceMeta.shortLabel)}</span>
                <span class="brand-ver-date">Verified ${escapeHtml(b.lastVerified)}</span>
                ${state.sort === 'closest' || isFocused ? `<span class="brand-dist-pill ${isExact ? 'is-exact' : ''}">${isExact ? 'Exact Match ΔE 0.0' : `Nearest ΔE ${dist}`}</span>` : ''}
              </div>
            </div>
          </div>

          <div class="brand-swatch-strip">
            ${b.colors.map(c => {
              const lum = rgbToHsl(hexToRgb(c.hex)).l;
              const ink = lum < 54 ? '#FFFFFF' : '#171717';
              return `
                <button type="button" class="brand-swatch-chip" style="background:${c.hex};color:${ink}" data-brand-copy-hex="${c.hex}" title="Copy ${c.hex} · ${escapeHtml(c.name)} (${escapeHtml(c.role)})">
                  <strong>${c.hex}</strong>
                  <small>${escapeHtml(c.role)}</small>
                </button>
              `;
            }).join('')}
          </div>

          <div class="brand-color-table">
            ${b.colors.map(c => `
              <div class="brand-color-row">
                <span class="brand-color-dot" style="background:${c.hex}"></span>
                <span class="brand-color-name">${escapeHtml(c.name)}</span>
                <span class="brand-color-role">${escapeHtml(c.role)}</span>
                <button type="button" class="brand-hex-inline" data-brand-copy-hex="${c.hex}" title="Copy HEX">${c.hex}</button>
                <span class="brand-rgb-inline">${escapeHtml(c.rgb)}</span>
              </div>
            `).join('')}
          </div>

          ${b.notes ? `<p class="brand-arch-notes">${escapeHtml(b.notes)}</p>` : ''}

          ${b.historical.length ? `
            <div class="brand-history-box">
              ${b.historical.map(h => `
                <div class="brand-history-row">
                  <span class="micro-label">${escapeHtml(h.era)}:</span>
                  ${h.colors.map(hc => `
                    <button type="button" class="brand-hist-chip" data-brand-copy-hex="${hc.hex}" title="Historical ${escapeHtml(hc.name)} · Click to copy ${hc.hex}">
                      <i style="background:${hc.hex}"></i>
                      <span>${hc.hex} · ${escapeHtml(hc.name)}</span>
                    </button>
                  `).join('')}
                </div>
              `).join('')}
            </div>
          ` : ''}

          <div class="brand-arch-source-line">
            <span>Source: ${escapeHtml(b.sourceLabel)}</span>
            <a href="${escapeHtml(b.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="brand-src-link">Open source ↗</a>
          </div>

          <div class="brand-arch-actions">
            <button type="button" class="small-button" data-brand-copy-pal="${escapeHtml(b.id)}">
              <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.copy}</span>
              <span>Copy Palette</span>
            </button>
            <button type="button" class="small-button" data-brand-cabinet="${escapeHtml(b.id)}">
              <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.save}</span>
              <span>Cabinet</span>
            </button>
            <button type="button" class="small-button button-dark" data-brand-inspect="${escapeHtml(b.primaryColor)}">
              <span>Inspect in Intelligence ↗</span>
            </button>
          </div>
        </article>
      `;
    }).join('');

    grid.querySelectorAll('[data-brand-copy-hex]').forEach(el => {
      el.addEventListener('click', () => copy(el.dataset.brandCopyHex));
    });

    grid.querySelectorAll('[data-brand-copy-pal]').forEach(el => {
      el.addEventListener('click', () => {
        const entry = BRAND_ARCHIVE.find(x => x.id === el.dataset.brandCopyPal);
        if (!entry) return;
        const formatted = `${entry.brand} (${entry.category})\n` +
          entry.colors.map(c => `${c.role}: ${c.name} — ${c.hex} (${c.rgb})`).join('\n');
        copy(formatted);
      });
    });

    grid.querySelectorAll('[data-brand-cabinet]').forEach(el => {
      el.addEventListener('click', () => {
        const entry = BRAND_ARCHIVE.find(x => x.id === el.dataset.brandCabinet);
        if (!entry) return;
        openSave?.({
          type: 'palette',
          colors: [...entry.hexList],
          method: 'brand-archive',
          defaultName: `${entry.brand} Brand Palette`,
          source: entry.sourceType,
          brandId: entry.id
        });
      });
    });

    grid.querySelectorAll('[data-brand-inspect]').forEach(el => {
      el.addEventListener('click', () => {
        onInspectInIntelligence?.(el.dataset.brandInspect);
      });
    });
  }

  searchInp?.addEventListener('input', e => {
    state.search = e.target.value;
    state.focusedBrandId = null;
    render();
  });
  sourceSel?.addEventListener('change', e => {
    state.sourceType = e.target.value;
    render();
  });
  sortSel?.addEventListener('change', e => {
    state.sort = e.target.value;
    render();
  });
  catsWrap?.addEventListener('click', e => {
    const btn = e.target.closest('[data-bcat]');
    if (!btn) return;
    state.category = btn.dataset.bcat;
    render();
  });
  clearFocusBtn?.addEventListener('click', () => {
    state.focusedBrandId = null;
    state.search = '';
    if (searchInp) searchInp.value = '';
    render();
  });

  function focusBrand(brandId) {
    const found = BRAND_ARCHIVE.find(b => b.id === brandId);
    if (!found) return;
    state.category = 'all';
    state.sourceType = 'all';
    state.search = '';
    if (searchInp) searchInp.value = '';
    if (sourceSel) sourceSel.value = 'all';
    state.focusedBrandId = brandId;
    render();
    requestAnimationFrame(() => {
      const card = grid.querySelector(`[data-brand-card="${CSS.escape(brandId)}"]`);
      card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    toast?.(`Focused ${found.brand} in Brand Color Archive.`);
  }

  render();
  return { render, focusBrand };
}
