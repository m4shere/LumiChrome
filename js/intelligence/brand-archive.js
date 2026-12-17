/* ============================================================
   LUMICHROME — Brand Color Archive Page Controller (Lazy-Loaded)
   Dedicated directory view for documented brand palettes with
   search, category filtering, verification provenance badges,
   and OKLab ΔE proximity sorting.
   ============================================================ */

import { hexToRgb, normalizeHex, rgbString } from '../color.js';
import {
  BRAND_ARCHIVE,
  BRAND_ARCHIVE_CATEGORIES,
  BRAND_SOURCE_TYPES,
  brandDistanceToHex,
  getBrandById
} from './brand-archive-data.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function verBadgeClass(sourceType) {
  if (sourceType === 'official') return 'is-official';
  if (sourceType === 'secondary') return 'is-secondary';
  if (sourceType === 'sampled') return 'is-sampled';
  return 'is-approx';
}

export function initBrandArchiveUI({
  mount,
  getActiveHex = () => '#3157D5',
  copy,
  toast,
  openSave,
  onInspectInIntelligence,
  onLoadToGenerator
}) {
  if (!mount) return null;

  const state = {
    query: '',
    category: 'all',
    sourceFilter: 'all',
    sort: 'alpha', // 'alpha' | 'category' | 'distance'
    focusedBrandId: null
  };

  const officialCount = BRAND_ARCHIVE.filter(b => b.sourceType === 'official').length;
  const secondaryCount = BRAND_ARCHIVE.filter(b => b.sourceType === 'secondary').length;

  mount.innerHTML = `
    <div class="brand-arch-shell">
      <div class="brand-arch-header">
        <div>
          <p class="eyebrow">DOCUMENTED IDENTITIES / PROVENANCE ARCHIVE</p>
          <h2>${BRAND_ARCHIVE.length} Documented Brand Palettes</h2>
        </div>
        <div class="brand-arch-stats">
          <span class="brand-stat-pill is-official">${officialCount} Official Guidelines</span>
          <span class="brand-stat-pill is-secondary">${secondaryCount} Published Secondary Refs</span>
          <span class="brand-stat-pill">${BRAND_ARCHIVE_CATEGORIES.length} Categories</span>
        </div>
      </div>

      <div class="brand-arch-provenance-legend">
        ${Object.values(BRAND_SOURCE_TYPES).slice(0, 2).map(meta => `
          <div class="brand-legend-item">
            <span class="brand-ver-badge ${verBadgeClass(meta.id)}">${escapeHtml(meta.shortLabel)}</span>
            <span>${escapeHtml(meta.description)}</span>
          </div>
        `).join('')}
      </div>

      <div class="brand-arch-controls">
        <div class="brand-arch-search-wrap">
          <input type="search" id="brandArchSearch" placeholder="Search brands, HEX codes, categories (e.g. Spotify, #5865F2, Fintech)..." aria-label="Search Brand Color Archive">
        </div>
        <div class="brand-arch-selects">
          <select id="brandArchSourceSelect" aria-label="Filter by provenance source">
            <option value="all">All Sources (${BRAND_ARCHIVE.length})</option>
            <option value="official">Official Guidelines (${officialCount})</option>
            <option value="secondary">Secondary References (${secondaryCount})</option>
          </select>
          <select id="brandArchSortSelect" aria-label="Sort brand archive">
            <option value="alpha">Sort: Brand A–Z</option>
            <option value="category">Sort: Category</option>
            <option value="distance">Sort: Closest to Reference Color</option>
          </select>
        </div>
      </div>

      <div class="brand-arch-cats" id="brandArchCatPills" role="tablist" aria-label="Brand categories">
        <button type="button" class="small-button active" data-brand-cat="all" role="tab" aria-selected="true">All (${BRAND_ARCHIVE.length})</button>
        ${BRAND_ARCHIVE_CATEGORIES.map(cat => {
          const count = BRAND_ARCHIVE.filter(b => b.category === cat).length;
          return `<button type="button" class="small-button" data-brand-cat="${escapeHtml(cat)}" role="tab" aria-selected="false">${escapeHtml(cat)} (${count})</button>`;
        }).join('')}
      </div>

      <div class="brand-arch-meta-row">
        <span class="micro-label" id="brandArchCountLabel">Showing ${BRAND_ARCHIVE.length} of ${BRAND_ARCHIVE.length} brands</span>
        <span class="micro-label" id="brandArchActiveRef"></span>
      </div>

      <div class="brand-arch-grid" id="brandArchGrid"></div>
      <dialog class="lumi-detail-modal" id="brandDetailModal" aria-labelledby="brandModalTitle">
        <div class="lumi-detail-modal-inner" id="brandDetailBody"></div>
      </dialog>
    </div>
  `;

  const searchInp = mount.querySelector('#brandArchSearch');
  const sourceSel = mount.querySelector('#brandArchSourceSelect');
  const sortSel = mount.querySelector('#brandArchSortSelect');
  const catWrap = mount.querySelector('#brandArchCatPills');
  const countLabel = mount.querySelector('#brandArchCountLabel');
  const activeRefLabel = mount.querySelector('#brandArchActiveRef');
  const grid = mount.querySelector('#brandArchGrid');

  function filteredBrands(refHex) {
    const q = state.query.trim().toLowerCase();
    const list = BRAND_ARCHIVE.filter(entry => {
      if (state.category !== 'all' && entry.category !== state.category) return false;
      if (state.sourceFilter !== 'all' && entry.sourceType !== state.sourceFilter) return false;
      if (q && !entry.searchIndex.includes(q)) return false;
      return true;
    }).map(entry => ({
      entry,
      dist: brandDistanceToHex(entry, refHex)
    }));

    if (state.sort === 'distance') {
      list.sort((a, b) => a.dist - b.dist || a.entry.brand.localeCompare(b.entry.brand));
    } else if (state.sort === 'category') {
      list.sort((a, b) => a.entry.category.localeCompare(b.entry.category) || a.entry.brand.localeCompare(b.entry.brand));
    } else {
      list.sort((a, b) => a.entry.brand.localeCompare(b.entry.brand));
    }
    return list;
  }

  function render() {
    const refHex = normalizeHex(getActiveHex?.()) || '#3157D5';
    const items = filteredBrands(refHex);

    if (countLabel) {
      countLabel.textContent = `Showing ${items.length} of ${BRAND_ARCHIVE.length} documented brands`;
    }
    if (activeRefLabel) {
      activeRefLabel.textContent = `Proximity reference: ${refHex}`;
    }

    if (!grid) return;
    if (!items.length) {
      grid.innerHTML = `<div class="intel-brand-loading">No documented brands matched your current filters. Clear search or choose All Categories.</div>`;
      return;
    }

    grid.innerHTML = items.map(({ entry, dist }) => {
      const focused = state.focusedBrandId === entry.id;
      const isExact = dist === 0;
      const keySwatches = entry.colors.slice(0, 5);

      return `
        <article class="brand-arch-card brand-card-clean${focused ? ' is-focused' : ''}" data-brand-card="${escapeHtml(entry.id)}" style="--card-hue:${entry.hue || 215}">
          <span class="brand-arch-accent" aria-hidden="true"></span>
          <div class="brand-arch-title-row">
            <h3>${escapeHtml(entry.brand)}</h3>
            <span class="brand-cat-tag">${escapeHtml(entry.category)}</span>
          </div>

          <div class="brand-swatch-strip">
            ${keySwatches.map(c => {
              const rgb = hexToRgb(c.hex);
              const lum = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
              const ink = lum < 0.56 ? '#FFFFFF' : '#171717';
              return `
                <button type="button" class="brand-swatch-chip" style="background:${c.hex};color:${ink}" data-arch-copy="${c.hex}" title="Copy ${escapeHtml(c.name)} (${c.hex})">
                  <strong>${c.hex}</strong>
                </button>
              `;
            }).join('')}
          </div>

          ${entry.notes ? `<p class="brand-arch-notes brand-notes-clamp">${escapeHtml(entry.notes)}</p>` : ''}

          <div class="brand-card-foot">
            <span class="brand-dist-pill ${isExact ? 'is-exact' : ''}">${isExact ? 'Exact ΔE 0.0' : `ΔE ${dist}`}</span>
            <button type="button" class="small-button" data-brand-detail="${escapeHtml(entry.id)}">Details</button>
          </div>
        </article>
      `;
    }).join('');

    const modal = mount.querySelector('#brandDetailModal');
    const modalBody = mount.querySelector('#brandDetailBody');

    const openBrandModal = brandId => {
      const item = items.find(x => x.entry.id === brandId) || { entry: getBrandById(brandId), dist: brandDistanceToHex(getBrandById(brandId), refHex) };
      const entry = item?.entry;
      if (!entry || !modal || !modalBody) return;
      const badgeCls = verBadgeClass(entry.sourceType);
      const badgeText = entry.sourceMeta?.shortLabel || entry.verificationStatus;
      const isExact = item.dist === 0;
      modalBody.innerHTML = `
        <div class="lumi-detail-head">
          <div>
            <span class="brand-cat-tag">${escapeHtml(entry.category)}</span>
            <h2 id="brandModalTitle" style="margin:6px 0 4px;">${escapeHtml(entry.brand)}</h2>
            <div class="brand-prov-row">
              <span class="brand-ver-badge ${badgeCls}">${escapeHtml(badgeText)}</span>
              <span class="brand-dist-pill ${isExact ? 'is-exact' : ''}">${isExact ? 'Exact ΔE 0.0' : `Nearest ΔE ${item.dist}`}</span>
              <span class="brand-ver-date">Audited ${escapeHtml(entry.lastVerified)}</span>
            </div>
          </div>
          <button type="button" class="small-button" id="brandModalClose" aria-label="Close brand details">Close</button>
        </div>

        <div class="brand-color-table">
          ${entry.colors.map(c => {
            const rgb = rgbString(hexToRgb(c.hex));
            return `
              <div class="brand-color-row">
                <span class="brand-color-dot" style="background:${c.hex}"></span>
                <span class="brand-color-name">${escapeHtml(c.name)}</span>
                <span class="brand-color-role">${escapeHtml(c.role)}</span>
                <button type="button" class="brand-hex-inline" data-modal-copy="${c.hex}">${c.hex}</button>
                <span class="brand-rgb-inline">rgb(${rgb})</span>
              </div>
            `;
          }).join('')}
        </div>

        ${entry.notes ? `<p class="brand-arch-notes">${escapeHtml(entry.notes)}</p>` : ''}

        ${Array.isArray(entry.historical) && entry.historical.length ? `
          <div class="brand-history-box">
            <span class="micro-label">HISTORICAL PALETTE TRANSITIONS</span>
            ${entry.historical.map(h => `
              <div class="brand-history-row">
                <span class="micro-label">${escapeHtml(h.era)}:</span>
                ${h.colors.map(hc => `
                  <button type="button" class="brand-hist-chip" data-modal-copy="${hc.hex}">
                    <i style="background:${hc.hex}"></i>
                    <span>${hc.hex} · ${escapeHtml(hc.name)}</span>
                  </button>
                `).join('')}
              </div>
            `).join('')}
          </div>
        ` : ''}

        <div class="brand-arch-source-line">
          <span>Source: ${entry.sourceUrl ? `<a class="brand-src-link" href="${escapeHtml(entry.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(entry.sourceLabel)} ↗</a>` : escapeHtml(entry.sourceLabel)}</span>
        </div>

        <div class="brand-arch-actions">
          ${onInspectInIntelligence ? `<button type="button" class="small-button" data-modal-inspect="${entry.primaryColor}">Inspect in Intelligence ↗</button>` : ''}
          ${onLoadToGenerator ? `<button type="button" class="small-button" data-modal-load="${escapeHtml(entry.id)}">Load to Generator</button>` : ''}
          ${openSave ? `<button type="button" class="small-button button-dark" data-modal-save="${escapeHtml(entry.id)}">Save to Cabinet</button>` : ''}
        </div>
      `;
      modalBody.querySelector('#brandModalClose')?.addEventListener('click', () => modal.close());
      modalBody.querySelectorAll('[data-modal-copy]').forEach(b => b.addEventListener('click', () => copy?.(b.dataset.modalCopy)));
      modalBody.querySelector('[data-modal-inspect]')?.addEventListener('click', e => { modal.close(); onInspectInIntelligence?.(e.currentTarget.dataset.modalInspect); });
      modalBody.querySelector('[data-modal-load]')?.addEventListener('click', () => { modal.close(); onLoadToGenerator?.(entry.hexList, `${entry.brand} Brand Palette`); });
      modalBody.querySelector('[data-modal-save]')?.addEventListener('click', () => {
        openSave?.({ type: entry.hexList.length > 1 ? 'palette' : 'color', colors: entry.hexList, defaultName: `${entry.brand} (${entry.category})` });
      });
      modal.showModal();
    };

    grid.querySelectorAll('[data-arch-copy]').forEach(btn => {
      btn.addEventListener('click', e => { e.stopPropagation(); copy?.(btn.dataset.archCopy); });
    });
    grid.querySelectorAll('[data-brand-detail]').forEach(btn => {
      btn.addEventListener('click', () => openBrandModal(btn.dataset.brandDetail));
    });

    if (state.focusedBrandId) {
      const card = grid.querySelector(`[data-brand-card="${CSS.escape(state.focusedBrandId)}"]`);
      card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function focusBrand(brandId) {
    const found = getBrandById(brandId);
    state.focusedBrandId = found ? found.id : null;
    if (found) {
      state.category = 'all';
      state.sourceFilter = 'all';
      state.query = '';
      if (searchInp) searchInp.value = '';
      if (sourceSel) sourceSel.value = 'all';
      catWrap?.querySelectorAll('[data-brand-cat]').forEach(btn => {
        const isAll = btn.dataset.brandCat === 'all';
        btn.classList.toggle('active', isAll);
        btn.setAttribute('aria-selected', String(isAll));
      });
    }
    render();
  }

  searchInp?.addEventListener('input', e => {
    state.query = e.target.value;
    state.focusedBrandId = null;
    render();
  });
  sourceSel?.addEventListener('change', e => {
    state.sourceFilter = e.target.value;
    state.focusedBrandId = null;
    render();
  });
  sortSel?.addEventListener('change', e => {
    state.sort = e.target.value;
    render();
  });
  catWrap?.querySelectorAll('[data-brand-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.category = btn.dataset.brandCat;
      state.focusedBrandId = null;
      catWrap.querySelectorAll('[data-brand-cat]').forEach(x => {
        const active = x === btn;
        x.classList.toggle('active', active);
        x.setAttribute('aria-selected', String(active));
      });
      render();
    });
  });

  render();
  return { render, focusBrand, toast };
}
