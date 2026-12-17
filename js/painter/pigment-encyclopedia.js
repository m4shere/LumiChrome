/* ============================================================
   LUMICHROME — PAINTER'S LAB: COLOUR SET & PIGMENT ENCYCLOPEDIA
   Shows ALL documented pigments & commercial collections at default,
   strictly grouped by category, with per-category sorting:
     1. Traditional Pigments & Materials (3 categories, 18 C.I. pigments)
     2. Commercial Colour Collections (8 art-supply categories, 30 sets)
   ============================================================ */

import { hexToRgb, rgbToHsl, relativeLuminance } from '../color.js';
import {
  PIGMENT_CATEGORIES,
  PIGMENT_CATALOG,
  loadPigmentInventory,
  addPigmentToInventory
} from './pigment-data.js';
import {
  ART_SUPPLY_CATEGORIES,
  VALUE_SOURCE_META,
  COMMERCIAL_SETS,
  COMMERCIAL_COLOURS,
  getCommercialSetById,
  getSetColours,
  searchCommercialCatalogue,
  colourToInventoryPaint
} from './colour-sets-data.js';
import { escapeHtml } from '../export.js';
import { UI_ICONS } from '../assets.js';

const SORT_MODES = [
  { id: 'default', label: 'Default Order' },
  { id: 'hue', label: 'Hue Spectrum' },
  { id: 'light-dark', label: 'Value (Light → Dark)' },
  { id: 'dark-light', label: 'Value (Dark → Light)' },
  { id: 'name-asc', label: 'Name (A → Z)' },
  { id: 'name-desc', label: 'Name (Z → A)' },
  { id: 'code-asc', label: 'Code / C.I.' }
];

function sortByMode(items, sortMode, getMeta) {
  if (!sortMode || sortMode === 'default') return items;
  return [...items].sort((a, b) => {
    const ma = getMeta(a);
    const mb = getMeta(b);
    if (sortMode === 'name-asc') return String(ma.name).localeCompare(String(mb.name));
    if (sortMode === 'name-desc') return String(mb.name).localeCompare(String(ma.name));
    if (sortMode === 'code-asc') {
      return String(ma.code || ma.name).localeCompare(String(mb.code || mb.name), undefined, { numeric: true, sensitivity: 'base' });
    }
    if (sortMode === 'light-dark') {
      return relativeLuminance(mb.hex) - relativeLuminance(ma.hex) || String(ma.name).localeCompare(String(mb.name));
    }
    if (sortMode === 'dark-light') {
      return relativeLuminance(ma.hex) - relativeLuminance(mb.hex) || String(ma.name).localeCompare(String(mb.name));
    }
    if (sortMode === 'hue') {
      const rgbA = hexToRgb(ma.hex) || { r: 128, g: 128, b: 128 };
      const rgbB = hexToRgb(mb.hex) || { r: 128, g: 128, b: 128 };
      const hslA = rgbToHsl(rgbA);
      const hslB = rgbToHsl(rgbB);
      const neutA = hslA.s < 11 || hslA.l <= 5 || hslA.l >= 96 ? 1 : 0;
      const neutB = hslB.s < 11 || hslB.l <= 5 || hslB.l >= 96 ? 1 : 0;
      if (neutA !== neutB) return neutA - neutB;
      if (neutA === 1) return hslB.l - hslA.l;
      return (hslA.h - hslB.h) || (hslB.l - hslA.l);
    }
    return 0;
  });
}

export function initPigmentEncyclopedia(ctx) {
  const mount = document.getElementById('pigmentEncyclopediaMount');
  if (!mount) return {};

  const state = {
    activeSection: 'all', // 'all' | 'pigments' | 'collections'
    sortMode: 'default',
    // Section 1: Traditional Pigments
    pigQuery: '',
    pigFamily: 'All',
    pigTrans: 'All',
    // Section 2: Commercial Collections ('all' keeps every category visible by default)
    colCategory: 'All',
    colBrand: 'All',
    colSize: 'All',
    colQuery: '',
    selectedSetId: 'all',
    combineSetIds: new Set()
  };

  const uniqueBrands = [...new Set(COMMERCIAL_SETS.map(s => s.brand))];
  const uniqueSizes = [...new Set(COMMERCIAL_SETS.filter(s => !s.isFullRange).map(s => s.setSize))].sort((a, b) => a - b);

  mount.innerHTML = `
    <div style="display:grid;gap:20px;">
      <div class="enc-top-toolbar">
        <div class="enc-section-tabs" id="encSectionTabs" role="tablist" aria-label="Encyclopedia sections">
          <button type="button" class="enc-section-tab active" data-enc-section="all" role="tab" aria-selected="true">
            All By Category <span class="painter-badge is-brand">${PIGMENT_CATALOG.length} + ${COMMERCIAL_SETS.length} sets</span>
          </button>
          <button type="button" class="enc-section-tab" data-enc-section="pigments" role="tab" aria-selected="false">
            Traditional Pigments <span class="painter-badge">${PIGMENT_CATALOG.length}</span>
          </button>
          <button type="button" class="enc-section-tab" data-enc-section="collections" role="tab" aria-selected="false">
            Commercial Sets <span class="painter-badge">${COMMERCIAL_SETS.length} sets</span>
          </button>
        </div>

        <div class="enc-sort-wrap">
          <div style="position:relative;flex:1;min-width:210px;">
            <input type="search" class="painter-input" id="encGlobalSearch" placeholder="Search all sets, marker codes (YR209), C.I. pigments (PB29)..." aria-label="Search pigments and commercial sets">
          </div>
          <label for="encSortSelect" class="eyebrow" style="margin:0;">SORT</label>
          <select class="painter-select" id="encSortSelect" style="width:auto;" aria-label="Sort order within each category">
            ${SORT_MODES.map(m => `<option value="${m.id}">${escapeHtml(m.label)}</option>`).join('')}
          </select>
          <button type="button" class="small-button" id="encSortBtn" title="Cycle sort order while preserving categories">
            <span class="lumi-icon lumi-icon-sm" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 8 4-4 4 4"/><path d="M7 4v16"/><path d="m21 16-4 4-4-4"/><path d="M17 20V4"/></svg></span>
            <span id="encSortBtnLabel">Sort: Default Order</span>
          </button>
        </div>
      </div>

      <!-- SECTION 1: TRADITIONAL PIGMENTS & MATERIALS (ALL SHOWN AT DEFAULT, BY CATEGORY) -->
      <section id="encPigmentsSection" style="display:grid;gap:16px;">
        <div class="painter-panel" style="padding:16px 20px;display:grid;gap:10px;">
          <div class="painter-row" style="justify-content:space-between;">
            <div>
              <span class="eyebrow">SECTION 1 / COLOUR INDEX PIGMENT REFERENCE</span>
              <h2 style="margin:2px 0 0;font-size:20px;">Traditional Pigments &amp; Materials</h2>
            </div>
            <div class="painter-row">
              ${ctx.termBtn('pigment-properties', 'Pigment Properties & C.I.')}
              <span class="painter-badge" id="encCountBadge"></span>
            </div>
          </div>
          <div class="painter-row" style="justify-content:space-between;">
            <div class="painter-row" style="flex:1;">
              <input type="search" class="painter-input" id="encSearch" placeholder="Search pigment name, Colour Index (PB29, PBr7) or behaviour..." style="max-width:340px;">
              <select class="painter-select" id="encFamily" style="width:auto;">
                <option value="All">All families</option>
                <option value="Blue">Blue</option>
                <option value="Yellow">Yellow</option>
                <option value="Red">Red</option>
                <option value="Green">Green</option>
                <option value="Earth">Earth</option>
                <option value="Neutral">Neutral</option>
              </select>
              <select class="painter-select" id="encTrans" style="width:auto;">
                <option value="All">All transparency</option>
                <option value="Transparent">Transparent</option>
                <option value="Semi-Transparent">Semi-Transparent</option>
                <option value="Semi-Opaque">Semi-Opaque</option>
                <option value="Opaque">Opaque</option>
              </select>
            </div>
          </div>
          <p class="muted" style="margin:0;font-size:12.5px;">Single-pigment mineral &amp; modern references grouped by palette category; actual working properties vary by binder and oil/water dilution.</p>
        </div>

        <div id="encGrid" class="enc-cat-stack"></div>
      </section>

      <!-- SECTION 2: COMMERCIAL COLOUR COLLECTIONS (ALL 8 CATEGORIES SHOWN AT DEFAULT, GROUPED BY CATEGORY) -->
      <section id="encCollectionsSection" style="display:grid;gap:16px;">
        <div class="painter-panel" style="padding:16px 20px;display:grid;gap:12px;">
          <div class="painter-row" style="justify-content:space-between;">
            <div>
              <span class="eyebrow">SECTION 2 / COMMERCIAL ART-SUPPLY SETS</span>
              <h2 style="margin:2px 0 0;font-size:20px;">Real brand colour sets &amp; codes</h2>
            </div>
            <div class="painter-row">
              <span class="val-src-badge is-official" title="${escapeHtml(VALUE_SOURCE_META.official.description)}">● Official HEX</span>
              <span class="val-src-badge is-estimated" title="${escapeHtml(VALUE_SOURCE_META.estimated.description)}">◐ Estimated Swatch</span>
              <span class="painter-badge is-brand" id="encSetCountBadge"></span>
            </div>
          </div>

          <div class="painter-row">
            <select class="painter-select" id="encColCat" aria-label="Filter by art medium category" style="width:auto;">
              <option value="All">All 8 Media Categories</option>
              ${ART_SUPPLY_CATEGORIES.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}
            </select>
            <select class="painter-select" id="encColBrand" aria-label="Filter by brand" style="width:auto;">
              <option value="All">All Brands</option>
              ${uniqueBrands.map(b => `<option value="${escapeHtml(b)}">${escapeHtml(b)}</option>`).join('')}
            </select>
            <select class="painter-select" id="encColSize" aria-label="Filter by set size" style="width:auto;">
              <option value="All">All Set Sizes</option>
              ${uniqueSizes.map(n => `<option value="${n}">${n} colours</option>`).join('')}
              <option value="Full Range">Open-Stock / Full Charts</option>
            </select>
            <input type="search" class="painter-input" id="encColSearch" placeholder="Search colour name, code, old code (e.g. YR209, 346, Crimson)..." style="flex:1;min-width:220px;">
          </div>

          <div class="painter-field">
            <div class="painter-field-head">
              <label for="encSetSelect">View Scope / Specific Box</label>
              <span class="muted" style="font-size:11.5px;" id="encFilteredSetsHint"></span>
            </div>
            <select class="painter-select" id="encSetSelect"></select>
          </div>

          <div class="enc-set-dir" id="encSetDirectory" aria-label="Quick set directory"></div>
        </div>

        <div id="encCombineTray" class="enc-combine-bar hidden"></div>
        <div id="encSetHeaderCard" class="enc-set-header hidden"></div>
        <div id="encCollectionGrid" class="enc-cat-stack"></div>
      </section>
      <dialog class="lumi-detail-modal" id="encDetailModal" aria-labelledby="encModalTitle">
        <div class="lumi-detail-modal-inner" id="encDetailBody"></div>
      </dialog>
    </div>
  `;

  function updateSectionTabs() {
    mount.querySelectorAll('[data-enc-section]').forEach(btn => {
      const isAct = btn.dataset.encSection === state.activeSection;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });
    const colSec = mount.querySelector('#encCollectionsSection');
    const pigSec = mount.querySelector('#encPigmentsSection');
    const showPig = state.activeSection === 'all' || state.activeSection === 'pigments';
    const showCol = state.activeSection === 'all' || state.activeSection === 'collections';
    pigSec.classList.toggle('hidden', !showPig);
    pigSec.style.display = showPig ? 'grid' : 'none';
    colSec.classList.toggle('hidden', !showCol);
    colSec.style.display = showCol ? 'grid' : 'none';
  }

  function updateSortUi() {
    const sel = mount.querySelector('#encSortSelect');
    const btnLbl = mount.querySelector('#encSortBtnLabel');
    const modeInfo = SORT_MODES.find(m => m.id === state.sortMode) || SORT_MODES[0];
    if (sel) sel.value = modeInfo.id;
    if (btnLbl) btnLbl.textContent = `Sort: ${modeInfo.label}`;
  }

  function renderCommercialCardHtml(c, inventoryIds) {
    const inInv = inventoryIds.has(c.id);
    const cMeta = VALUE_SOURCE_META[c.valueSource] || VALUE_SOURCE_META.estimated;
    const codeHtml = c.oldCode
      ? `<div class="enc-dual-code"><span class="mod-card-tag">${escapeHtml(c.code)}</span><span class="mod-card-tag">Old: ${escapeHtml(c.oldCode)}</span></div>`
      : (c.code ? `<span class="mod-card-tag">${escapeHtml(c.code)}</span>` : `<span class="mod-card-tag">${escapeHtml(c.brand)}</span>`);

    return `
      <article class="painter-panel enc-clean-card" style="padding:0;overflow:hidden;gap:0;">
        <div style="height:78px;background:${escapeHtml(c.hex)};padding:10px 12px;display:flex;justify-content:space-between;align-items:flex-end;gap:6px;">
          ${codeHtml}
          <span class="mod-card-tag">${escapeHtml(c.hex)}</span>
        </div>
        <div style="padding:12px 14px;display:grid;gap:8px;">
          <div>
            <h4 style="margin:0;font-size:15px;">${escapeHtml(c.name)}</h4>
            <span class="muted" style="font-size:11.5px;">${escapeHtml(c.brand)} · ${escapeHtml(c.medium)}</span>
          </div>
          <div class="painter-row" style="margin-top:2px;justify-content:space-between;">
            <button type="button" class="small-button" data-col-add="${escapeHtml(c.id)}" ${inInv ? 'disabled' : ''}>
              ${inInv ? 'In Mixer' : 'Add to Mixer'}
            </button>
            <button type="button" class="tiny-action" data-enc-detail-col="${escapeHtml(c.id)}">Details</button>
          </div>
        </div>
      </article>
    `;
  }

  function renderPigments() {
    const inventoryIds = new Set(loadPigmentInventory().filter(p => p.enabled !== false).map(p => p.id));
    const q = state.pigQuery.trim().toLowerCase();
    const list = PIGMENT_CATALOG.filter(p => {
      if (state.pigFamily !== 'All' && p.family !== state.pigFamily) return false;
      if (state.pigTrans !== 'All' && p.transparency !== state.pigTrans) return false;
      if (q) {
        const hay = `${p.name} ${p.ci} ${p.family} ${p.category} ${p.mixingNotes} ${p.transparency}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    mount.querySelector('#encCountBadge').textContent = `${list.length} pigments`;

    const grid = mount.querySelector('#encGrid');
    const groupedHtml = PIGMENT_CATEGORIES.map(cat => {
      const inCat = list.filter(p => (p.category || 'Additional Colours') === cat);
      if (!inCat.length) return '';
      const sorted = sortByMode(inCat, state.sortMode, p => ({ name: p.name, hex: p.swatch, code: p.ci }));
      return `
        <details open class="enc-cat-group" data-pig-cat="${escapeHtml(cat)}">
          <summary class="enc-cat-summary">
            <h3 class="enc-cat-title">
              <span class="enc-cat-caret">▸</span>
              ${escapeHtml(cat)}
            </h3>
            <span class="painter-badge">${sorted.length} pigment${sorted.length === 1 ? '' : 's'}</span>
          </summary>
          <div class="enc-cards-grid">
            ${sorted.map(p => {
              const inInv = inventoryIds.has(p.id);
              return `
                <article class="painter-panel enc-clean-card" style="padding:0;overflow:hidden;gap:0;">
                  <div style="height:82px;background:${escapeHtml(p.swatch)};padding:10px 12px;display:flex;justify-content:space-between;align-items:flex-end;">
                    <span class="mod-card-tag">${escapeHtml(p.ci)}</span>
                    <span class="mod-card-tag">${escapeHtml(p.swatch)}</span>
                  </div>
                  <div style="padding:12px 14px;display:grid;gap:8px;">
                    <div>
                      <h4 style="margin:0;font-size:15.5px;">${escapeHtml(p.name)}</h4>
                      <span class="muted" style="font-size:11.5px;">${escapeHtml(p.family)} · ${escapeHtml(p.transparency)}</span>
                    </div>
                    <div class="painter-row" style="margin-top:2px;justify-content:space-between;">
                      <button type="button" class="small-button" data-enc-add="${escapeHtml(p.id)}" ${inInv ? 'disabled' : ''}>
                        ${inInv ? 'In Mixer' : 'Add to Mixer'}
                      </button>
                      <button type="button" class="tiny-action" data-enc-detail-pig="${escapeHtml(p.id)}">Details</button>
                    </div>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </details>
      `;
    }).join('');

    grid.innerHTML = groupedHtml || '<p class="muted">No pigments match your filters.</p>';

    grid.querySelectorAll('[data-enc-add]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pig = PIGMENT_CATALOG.find(x => x.id === btn.dataset.encAdd);
        if (!pig) return;
        const res = addPigmentToInventory(pig);
        if (res.added) ctx.toast(`Added ${pig.name} (${pig.ci}) to Pigment Mixer inventory.`);
        renderPigments();
      });
    });

    grid.querySelectorAll('[data-enc-mix]').forEach(btn => {
      btn.addEventListener('click', () => {
        ctx.navigateTo(`#pigment-mixer?target=${encodeURIComponent(btn.dataset.encMix)}`);
      });
    });

    grid.querySelectorAll('[data-enc-detail-pig]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = PIGMENT_CATALOG.find(x => x.id === btn.dataset.encDetailPig);
        if (p) openEncDetailModal(p, 'pigment');
      });
    });
  }

  function renderCollections() {
    const filteredSets = searchCommercialCatalogue({
      category: state.colCategory,
      brand: state.colBrand,
      setSize: state.colSize,
      query: state.colQuery
    });

    if (state.selectedSetId !== 'all' && filteredSets.length && !filteredSets.some(s => s.id === state.selectedSetId)) {
      state.selectedSetId = 'all';
    }

    const activeSet = state.selectedSetId === 'all'
      ? null
      : (getCommercialSetById(state.selectedSetId) || filteredSets[0] || null);

    const hintEl = mount.querySelector('#encFilteredSetsHint');
    if (hintEl) {
      hintEl.textContent = `${filteredSets.length} matching set${filteredSets.length === 1 ? '' : 's'}`;
    }

    // Populate Set Select dropdown ('All Collections' default + sets grouped by category)
    const setSel = mount.querySelector('#encSetSelect');
    if (setSel) {
      const byCat = {};
      filteredSets.forEach(s => {
        (byCat[s.category] = byCat[s.category] || []).push(s);
      });
      setSel.innerHTML = `
        <option value="all" ${!activeSet ? 'selected' : ''}>All Matching Collections (${filteredSets.length} sets — Grouped by Category)</option>
        ${Object.entries(byCat).map(([cat, list]) => `
          <optgroup label="${escapeHtml(cat)}">
            ${list.map(s => `<option value="${escapeHtml(s.id)}" ${s.id === activeSet?.id ? 'selected' : ''}>${escapeHtml(s.setName)} (${s.setSize} colours)</option>`).join('')}
          </optgroup>
        `).join('')}
      `;
    }

    // Quick directory chips
    const dirEl = mount.querySelector('#encSetDirectory');
    if (dirEl) {
      const allChip = `
        <button type="button" class="enc-dir-chip ${!activeSet ? 'active' : ''}" data-enc-pick-set="all">
          <span>All Categories</span>
          <span class="painter-val">${filteredSets.length} sets</span>
        </button>
      `;
      dirEl.innerHTML = (filteredSets.length ? allChip : '') + (filteredSets.map(s => `
        <button type="button" class="enc-dir-chip ${s.id === activeSet?.id ? 'active' : ''}" data-enc-pick-set="${escapeHtml(s.id)}">
          <span>${escapeHtml(s.brand)} · ${escapeHtml(s.setName.replace(s.brand + ' ', ''))}</span>
          <span class="painter-val">${s.setSize}</span>
        </button>
      `).join('') || '<span class="muted" style="font-size:12px;">Try broadening your filters or search query.</span>');

      dirEl.querySelectorAll('[data-enc-pick-set]').forEach(b => {
        b.addEventListener('click', () => {
          state.selectedSetId = b.dataset.encPickSet;
          renderCollections();
        });
      });
    }

    // Combine tray
    const trayEl = mount.querySelector('#encCombineTray');
    if (trayEl) {
      if (!state.combineSetIds.size) {
        trayEl.classList.add('hidden');
      } else {
        trayEl.classList.remove('hidden');
        const chosen = [...state.combineSetIds].map(getCommercialSetById).filter(Boolean);
        trayEl.innerHTML = `
          <div style="display:grid;gap:4px;">
            <strong style="font-size:13px;">Combine Tray (${chosen.length} set${chosen.length === 1 ? '' : 's'} queued)</strong>
            <span class="muted" style="font-size:12px;">${chosen.map(s => escapeHtml(s.setName)).join(' + ')}</span>
          </div>
          <div class="painter-row">
            <button type="button" class="small-button" id="encLoadCombinedBtn">
              <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.upload}</span>
              <span>Combine &amp; Load in Mixer</span>
            </button>
            <button type="button" class="tiny-action" id="encClearCombineBtn">Clear</button>
          </div>
        `;
        trayEl.querySelector('#encLoadCombinedBtn')?.addEventListener('click', () => {
          const idsParam = [...state.combineSetIds].join(',');
          ctx.navigateTo(`#pigment-mixer?sets=${encodeURIComponent(idsParam)}`);
        });
        trayEl.querySelector('#encClearCombineBtn')?.addEventListener('click', () => {
          state.combineSetIds.clear();
          renderCollections();
        });
      }
    }

    const countBadge = mount.querySelector('#encSetCountBadge');
    const headerCard = mount.querySelector('#encSetHeaderCard');
    const grid = mount.querySelector('#encCollectionGrid');
    const q = state.colQuery.trim().toLowerCase();
    const inventoryIds = new Set(loadPigmentInventory().filter(p => p.enabled !== false).map(p => p.id));

    if (!filteredSets.length) {
      countBadge.textContent = '0 colours';
      headerCard.classList.add('hidden');
      headerCard.innerHTML = '';
      grid.innerHTML = '<p class="muted" style="margin:0;">No commercial colour sets match your current filters.</p>';
      return;
    }

    const matchesColourQuery = (col, parentSet = null) => {
      if (!q) return true;
      if (parentSet && (
        parentSet.setName.toLowerCase().includes(q) ||
        parentSet.brand.toLowerCase().includes(q) ||
        parentSet.category.toLowerCase().includes(q)
      )) return true;
      return (
        col.name.toLowerCase().includes(q) ||
        col.brand.toLowerCase().includes(q) ||
        col.category.toLowerCase().includes(q) ||
        (col.code && col.code.toLowerCase().includes(q)) ||
        (col.oldCode && col.oldCode.toLowerCase().includes(q))
      );
    };

    if (activeSet) {
      // Single-set focused view, still keeping Category group heading intact
      const allColours = getSetColours(activeSet.id);
      const matchingColours = allColours.filter(c => matchesColourQuery(c, activeSet));
      const sortedColours = sortByMode(matchingColours, state.sortMode, c => ({ name: c.name, hex: c.hex, code: c.code || c.oldCode }));
      countBadge.textContent = `${sortedColours.length} of ${allColours.length} shades`;

      const srcMeta = VALUE_SOURCE_META[activeSet.valueSource] || VALUE_SOURCE_META.estimated;
      const isQueued = state.combineSetIds.has(activeSet.id);

      headerCard.classList.remove('hidden');
      headerCard.innerHTML = `
        <div class="painter-row" style="justify-content:space-between;align-items:flex-start;">
          <div style="display:grid;gap:4px;">
            <div class="painter-row">
              <span class="painter-badge is-brand">${escapeHtml(activeSet.category)}</span>
              <span class="painter-badge">${escapeHtml(activeSet.medium)}</span>
              <span class="val-src-badge is-${escapeHtml(activeSet.valueSource)}" title="${escapeHtml(srcMeta.description)}">${escapeHtml(activeSet.valueSourceLabel || srcMeta.label)}</span>
            </div>
            <h3 style="margin:4px 0 0;font-size:20px;">${escapeHtml(activeSet.setName)}</h3>
            <span class="muted" style="font-size:12.5px;">Brand: <strong>${escapeHtml(activeSet.brand)}</strong> · Range: <strong>${escapeHtml(activeSet.rangeName)}</strong> · ${allColours.length} documented shades</span>
          </div>
          <div class="painter-row">
            <button type="button" class="small-button" id="encLoadSetBtn">
              <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.upload}</span>
              <span>Load Set in Mixer</span>
            </button>
            <button type="button" class="tiny-action" id="encToggleCombineBtn">
              <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.plus}</span>
              <span>${isQueued ? 'Queued to Combine' : 'Add to Combine'}</span>
            </button>
            <button type="button" class="tiny-action" id="encShowAllCatsBtn">All Categories</button>
            <a href="${escapeHtml(activeSet.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="tiny-action" style="text-decoration:none;">Source ↗</a>
          </div>
        </div>
        <div class="painter-note" style="margin:0;">
          <strong>Medium &amp; Accuracy Note:</strong> ${escapeHtml(activeSet.mediumMixingNote)} ${escapeHtml(activeSet.limitations)}
        </div>
      `;

      headerCard.querySelector('#encLoadSetBtn')?.addEventListener('click', () => {
        ctx.navigateTo(`#pigment-mixer?set=${encodeURIComponent(activeSet.id)}`);
      });
      headerCard.querySelector('#encToggleCombineBtn')?.addEventListener('click', () => {
        if (state.combineSetIds.has(activeSet.id)) state.combineSetIds.delete(activeSet.id);
        else state.combineSetIds.add(activeSet.id);
        renderCollections();
      });
      headerCard.querySelector('#encShowAllCatsBtn')?.addEventListener('click', () => {
        state.selectedSetId = 'all';
        renderCollections();
      });

      grid.innerHTML = sortedColours.length ? `
        <details open class="enc-cat-group" data-col-cat="${escapeHtml(activeSet.category)}">
          <summary class="enc-cat-summary">
            <h3 class="enc-cat-title"><span class="enc-cat-caret">▸</span>${escapeHtml(activeSet.category)}</h3>
            <span class="painter-badge">${sortedColours.length} colour${sortedColours.length === 1 ? '' : 's'}</span>
          </summary>
          <div class="enc-cards-grid">
            ${sortedColours.map(c => renderCommercialCardHtml(c, inventoryIds)).join('')}
          </div>
        </details>
      ` : '<p class="muted">No colours in this set match your filter.</p>';
    } else {
      // Show ALL matching sets & colours grouped strictly by the 8 ART_SUPPLY_CATEGORIES
      headerCard.classList.add('hidden');
      headerCard.innerHTML = '';

      let totalShown = 0;
      const categoryBlocks = ART_SUPPLY_CATEGORIES.map(cat => {
        const setsInCat = filteredSets.filter(s => s.category === cat);
        if (!setsInCat.length) return '';

        const seen = new Set();
        const catColours = [];
        setsInCat.forEach(s => {
          s.colourIds.forEach(cid => {
            if (seen.has(cid)) return;
            const col = COMMERCIAL_COLOURS[cid];
            if (!col) return;
            if (!matchesColourQuery(col, s)) return;
            seen.add(cid);
            catColours.push(col);
          });
        });
        if (!catColours.length) return '';

        const sorted = sortByMode(catColours, state.sortMode, c => ({ name: c.name, hex: c.hex, code: c.code || c.oldCode }));
        totalShown += sorted.length;

        const leadSet = setsInCat[0];
        return `
          <details open class="enc-cat-group" data-col-cat="${escapeHtml(cat)}">
            <summary class="enc-cat-summary">
              <div class="painter-row">
                <h3 class="enc-cat-title"><span class="enc-cat-caret">▸</span>${escapeHtml(cat)}</h3>
                <span class="painter-badge is-brand">${sorted.length} colour${sorted.length === 1 ? '' : 's'}</span>
                <span class="painter-badge">${setsInCat.length} set${setsInCat.length === 1 ? '' : 's'}</span>
              </div>
              <div class="painter-row">
                ${setsInCat.slice(0, 4).map(s => `<button type="button" class="tiny-action" data-enc-cat-set="${escapeHtml(s.id)}">${escapeHtml(s.setName.replace(s.brand + ' ', '').slice(0, 26))} (${s.setSize})</button>`).join('')}
                <button type="button" class="tiny-action" data-enc-cat-load="${escapeHtml(leadSet.id)}">Load ${escapeHtml(leadSet.brand)} ↗</button>
              </div>
            </summary>
            <div class="enc-cards-grid">
              ${sorted.map(c => renderCommercialCardHtml(c, inventoryIds)).join('')}
            </div>
          </details>
        `;
      }).join('');

      countBadge.textContent = `${totalShown} colours across ${filteredSets.length} sets`;
      grid.innerHTML = categoryBlocks || '<p class="muted">No commercial colours match your current filters.</p>';

      grid.querySelectorAll('[data-enc-cat-set]').forEach(b => {
        b.addEventListener('click', e => {
          e.preventDefault();
          e.stopPropagation();
          state.selectedSetId = b.dataset.encCatSet;
          renderCollections();
        });
      });
      grid.querySelectorAll('[data-enc-cat-load]').forEach(b => {
        b.addEventListener('click', e => {
          e.preventDefault();
          e.stopPropagation();
          ctx.navigateTo(`#pigment-mixer?set=${encodeURIComponent(b.dataset.encCatLoad)}`);
        });
      });
    }

    grid.querySelectorAll('[data-col-add]').forEach(btn => {
      btn.addEventListener('click', () => {
        const col = COMMERCIAL_COLOURS[btn.dataset.colAdd];
        if (!col) return;
        const paint = colourToInventoryPaint(col, activeSet);
        const res = addPigmentToInventory(paint);
        if (res.added) ctx.toast(`Added ${col.name}${col.code ? ` (${col.code})` : ''} to Pigment Mixer inventory.`);
        renderCollections();
      });
    });

    grid.querySelectorAll('[data-enc-mix]').forEach(btn => {
      btn.addEventListener('click', () => {
        ctx.navigateTo(`#pigment-mixer?target=${encodeURIComponent(btn.dataset.encMix)}`);
      });
    });

    grid.querySelectorAll('[data-enc-detail-col]').forEach(btn => {
      btn.addEventListener('click', () => {
        const c = COMMERCIAL_COLOURS[btn.dataset.encDetailCol];
        if (c) openEncDetailModal(c, 'commercial');
      });
    });
  }

  function openEncDetailModal(item, kind) {
    const modal = mount.querySelector('#encDetailModal');
    const body = mount.querySelector('#encDetailBody');
    if (!modal || !body) return;
    const isPig = kind === 'pigment';
    const hex = isPig ? item.swatch : item.hex;
    const code = isPig ? item.ci : (item.code || item.brand);
    const meta = !isPig ? (VALUE_SOURCE_META[item.valueSource] || VALUE_SOURCE_META.estimated) : null;
    body.innerHTML = `
      <div class="lumi-detail-head">
        <div style="display:flex;align-items:center;gap:12px;">
          <span style="width:46px;height:46px;border-radius:12px;background:${escapeHtml(hex)};border:1px solid var(--line);flex-shrink:0;"></span>
          <div>
            <span class="mod-card-tag">${escapeHtml(code)} · ${escapeHtml(hex)}</span>
            <h2 id="encModalTitle" style="margin:4px 0 0;">${escapeHtml(item.name)}</h2>
          </div>
        </div>
        <button type="button" class="small-button" id="encModalClose">Close</button>
      </div>
      <div class="enc-card-meta">
        ${isPig ? `
          <div><span class="muted">Colour Index:</span><br><strong>${escapeHtml(item.ci)}</strong></div>
          <div><span class="muted">Lightfastness:</span><br><strong>${escapeHtml(item.lightfastness)}</strong></div>
          <div><span class="muted">Transparency:</span><br><strong>${escapeHtml(item.transparency)}</strong></div>
          <div><span class="muted">Tinting Strength:</span><br><strong>${escapeHtml(item.tintingStrength)}</strong></div>
          <div><span class="muted">Granulation:</span><br><strong>${escapeHtml(item.granulation)}</strong></div>
          <div><span class="muted">Staining:</span><br><strong>${escapeHtml(item.staining)}</strong></div>
        ` : `
          <div><span class="muted">Brand / Range:</span><br><strong>${escapeHtml(item.brand)} · ${escapeHtml(item.range)}</strong></div>
          <div><span class="muted">Medium:</span><br><strong>${escapeHtml(item.medium)}</strong></div>
          <div><span class="muted">Transparency:</span><br><strong>${escapeHtml(item.transparency)}</strong></div>
          <div><span class="muted">Value Source:</span><br><strong>${escapeHtml(meta?.shortLabel || item.valueSource)}</strong></div>
        `}
      </div>
      <p class="muted" style="margin:0;font-size:13px;line-height:1.5;">${escapeHtml(isPig ? item.mixingNotes : item.notes)}</p>
      <div class="painter-row">
        <button type="button" class="small-button" id="encModalAdd">Add to Pigment Mixer</button>
        <button type="button" class="small-button button-dark" id="encModalTarget">Target in Mixer ↗</button>
      </div>
    `;
    body.querySelector('#encModalClose')?.addEventListener('click', () => modal.close());
    body.querySelector('#encModalAdd')?.addEventListener('click', () => {
      const paint = isPig ? item : colourToInventoryPaint(item, null);
      const res = addPigmentToInventory(paint);
      if (res.added) ctx.toast(`Added ${item.name} to Pigment Mixer.`);
      modal.close();
      renderAll();
    });
    body.querySelector('#encModalTarget')?.addEventListener('click', () => {
      modal.close();
      ctx.navigateTo(`#pigment-mixer?target=${encodeURIComponent(hex)}`);
    });
    modal.showModal();
  }

  function syncEncCollectionFilterOptions() {
    const catSel = mount.querySelector('#encColCat');
    const brandSel = mount.querySelector('#encColBrand');
    const sizeSel = mount.querySelector('#encColSize');
    const match = ({ igCat = false, igBrand = false, igSize = false } = {}) => COMMERCIAL_SETS.filter(s => {
      if (!igCat && state.colCategory !== 'All' && s.category !== state.colCategory) return false;
      if (!igBrand && state.colBrand !== 'All' && s.brand !== state.colBrand) return false;
      if (!igSize && state.colSize !== 'All') {
        if (state.colSize === 'Full Range') { if (!s.isFullRange) return false; }
        else if (s.setSize !== Number(state.colSize)) return false;
      }
      return true;
    });
    if (catSel) {
      const cats = [...new Set(match({ igCat: true }).map(s => s.category))];
      if (state.colCategory !== 'All' && !cats.includes(state.colCategory)) state.colCategory = 'All';
      catSel.innerHTML = `<option value="All">All Media (${cats.length})</option>` + cats.map(c => `<option value="${escapeHtml(c)}" ${c === state.colCategory ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('');
    }
    if (brandSel) {
      const brands = [...new Set(match({ igBrand: true }).map(s => s.brand))].sort();
      if (state.colBrand !== 'All' && !brands.includes(state.colBrand)) state.colBrand = 'All';
      brandSel.innerHTML = `<option value="All">All Brands (${brands.length})</option>` + brands.map(b => `<option value="${escapeHtml(b)}" ${b === state.colBrand ? 'selected' : ''}>${escapeHtml(b)}</option>`).join('');
    }
    if (sizeSel) {
      const sets = match({ igSize: true });
      const sizes = [...new Set(sets.filter(s => !s.isFullRange).map(s => s.setSize))].sort((a, b) => a - b);
      const hasFull = sets.some(s => s.isFullRange);
      if (state.colSize !== 'All' && state.colSize !== 'Full Range' && !sizes.includes(Number(state.colSize))) state.colSize = 'All';
      if (state.colSize === 'Full Range' && !hasFull) state.colSize = 'All';
      sizeSel.innerHTML = `<option value="All">All Sizes</option>` + sizes.map(n => `<option value="${n}" ${String(n) === String(state.colSize) ? 'selected' : ''}>${n} colours</option>`).join('') + (hasFull ? `<option value="Full Range" ${state.colSize === 'Full Range' ? 'selected' : ''}>Open-Stock / Full Charts</option>` : '');
    }
  }

  function renderAll() {
    updateSectionTabs();
    updateSortUi();
    syncEncCollectionFilterOptions();
    renderPigments();
    renderCollections();
  }

  mount.querySelectorAll('[data-enc-section]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeSection = btn.dataset.encSection;
      renderAll();
    });
  });

  mount.querySelector('#encSortSelect')?.addEventListener('change', e => {
    state.sortMode = e.target.value;
    renderAll();
  });

  mount.querySelector('#encSortBtn')?.addEventListener('click', () => {
    const idx = SORT_MODES.findIndex(m => m.id === state.sortMode);
    const next = SORT_MODES[(idx + 1) % SORT_MODES.length];
    state.sortMode = next.id;
    renderAll();
    ctx.toast(`Sorted within each category by ${next.label}.`);
  });

  const CHECK_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  const PLUS_SVG = UI_ICONS.plus;

  mount.querySelector('#encGlobalSearch')?.addEventListener('input', e => {
    const val = e.target.value;
    state.pigQuery = val;
    state.colQuery = val;
    if (mount.querySelector('#encSearch')) mount.querySelector('#encSearch').value = val;
    if (mount.querySelector('#encColSearch')) mount.querySelector('#encColSearch').value = val;
    renderAll();
  });

  mount.querySelector('#encColCat')?.addEventListener('change', e => { state.colCategory = e.target.value; renderCollections(); });
  mount.querySelector('#encColBrand')?.addEventListener('change', e => { state.colBrand = e.target.value; renderCollections(); });
  mount.querySelector('#encColSize')?.addEventListener('change', e => { state.colSize = e.target.value; renderCollections(); });
  mount.querySelector('#encColSearch')?.addEventListener('input', e => { state.colQuery = e.target.value; renderCollections(); });
  mount.querySelector('#encSetSelect')?.addEventListener('change', e => { state.selectedSetId = e.target.value; renderCollections(); });

  mount.querySelector('#encSearch')?.addEventListener('input', e => { state.pigQuery = e.target.value; renderPigments(); });
  mount.querySelector('#encFamily')?.addEventListener('change', e => { state.pigFamily = e.target.value; renderPigments(); });
  mount.querySelector('#encTrans')?.addEventListener('change', e => { state.pigTrans = e.target.value; renderPigments(); });

  renderAll();
  return {
    onEnter: hashStr => {
      const qIdx = String(hashStr || '').indexOf('?');
      if (qIdx !== -1) {
        const params = new URLSearchParams(hashStr.slice(qIdx + 1));
        if (params.get('section') === 'pigments') state.activeSection = 'pigments';
        else if (params.get('set')) {
          state.activeSection = 'collections';
          state.selectedSetId = params.get('set');
        }
      }
      renderAll();
    }
  };
}
