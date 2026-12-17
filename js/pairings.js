/* ============================================================
   LUMICHROME — Duo Archive (Colour Pairings Tool)
   ============================================================ */

import {
  colorFormats,
  colorName,
  contrastRatio,
  hexToRgb,
  normalizeHex,
  randomContrastPair,
  rgbToHsl,
  rgbToOklch
} from './color.js';
import {
  ALL_PAIRINGS,
  PAIRING_CATEGORY_GROUPS,
  classifyPairingRelationships
} from './pairings-data.js';
import { buildExportAsset, downloadBlob, escapeHtml, palettePrompt } from './export.js';
import { iconSlot, hydrateIcons } from './icons.js';

const FAV_KEY = 'lumichrome-pairings-favs';
const SAVED_KEY = 'lumichrome-pairings-saved';

export const PAIRING_LAYOUTS = [
  { id: 'pigment', label: 'Pigment' },
  { id: '2colors', label: '2Colors' },
  { id: 'typography', label: 'Specimen Aa' },
  { id: 'poster', label: 'A4 Poster' },
  { id: 'dynamic', label: 'Dynamic Content' },
  { id: 'image', label: 'Image' }
];

function loadFavs() {
  try { return new Set(JSON.parse(localStorage.getItem(FAV_KEY) || '[]')); }
  catch { return new Set(); }
}

function saveFavs(set) {
  localStorage.setItem(FAV_KEY, JSON.stringify([...set]));
}

function loadSavedPairings() {
  try {
    const arr = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function persistSavedPairings(arr) {
  localStorage.setItem(SAVED_KEY, JSON.stringify(arr));
}

function isWarm(h) {
  return h <= 65 || h >= 300;
}

export function wcagBadge(ratio) {
  if (ratio >= 7) return { grade: 'AAA', label: 'AAA (Normal & Large Text)' };
  if (ratio >= 4.5) return { grade: 'AA', label: 'AA (Normal & Large Text)' };
  if (ratio >= 3) return { grade: 'AA Large', label: 'AA Large Text / UI (3:1+)' };
  return { grade: 'Decorative', label: 'Below 3:1 (Decorative / Graphic)' };
}

/**
 * Resolves a pairing's display name across existing fields (`title`, `name`, `label`)
 * and falls back cleanly to dataset color metadata or 'Untitled Pairing' instead of undefined.
 */
export function getPairingTitle(p) {
  if (!p) return 'Untitled Pairing';
  const explicit = [p.title, p.name, p.label].find(v => typeof v === 'string' && v.trim().length > 0);
  if (explicit) return explicit.trim();
  if (Array.isArray(p.colorNames) && p.colorNames.length) {
    const cleanNames = p.colorNames.map(n => (typeof n === 'string' ? n.trim() : '')).filter(Boolean);
    if (cleanNames.length) {
      return p.number ? `Wada № ${String(p.number).padStart(3, '0')} · ${cleanNames.join(' / ')}` : cleanNames.join(' / ');
    }
  }
  if (Array.isArray(p.colors) && p.colors.length) {
    const derived = p.colors.map(c => normalizeHex(c)).filter(Boolean).map(c => colorName(c));
    if (derived.length) return derived.join(' / ');
  }
  return 'Untitled Pairing';
}

export function analyzePairingDynamics([hexA, hexB]) {
  const hslA = rgbToHsl(hexToRgb(hexA));
  const hslB = rgbToHsl(hexToRgb(hexB));
  const okA = rgbToOklch(hexToRgb(hexA));
  const okB = rgbToOklch(hexToRgb(hexB));
  const rawHue = Math.abs(hslA.h - hslB.h);
  const hueDist = Math.round(Math.min(rawHue, 360 - rawHue));
  const avgSat = Math.round((hslA.s + hslB.s) / 2);
  const avgChroma = ((okA.C + okB.C) / 2).toFixed(3);
  const lightDiff = Math.round(Math.abs(hslA.l - hslB.l));
  const okLDiff = Math.round(Math.abs(okA.L - okB.L) * 100);
  const ratio = Number(contrastRatio(hexA, hexB).toFixed(2));

  let intensityNote = 'Balanced chromatic presence.';
  if (avgSat >= 70) intensityNote = 'High-intensity pairing with strong chromatic energy.';
  else if (avgSat <= 32) intensityNote = 'Low-intensity, restrained pairing suited for quiet surfaces.';

  let hueNote = 'Moderate angular separation.';
  if (hslA.s < 10 || hslB.s < 10) hueNote = 'Includes an achromatic neutral anchor.';
  else if (hueDist >= 145) hueNote = 'Near-opposite hues creating lively chromatic tension.';
  else if (hueDist <= 40) hueNote = 'Adjacent hues sharing a cohesive spectral neighbourhood.';

  let lightNote = 'Mid-range tonal separation.';
  if (lightDiff >= 45) lightNote = 'Strong light-dark polarity for clear figure-ground hierarchy.';
  else if (lightDiff <= 15) lightNote = 'Close tonal values creating subtle, atmospheric vibration.';

  const tempA = hslA.s < 12 ? 'Neutral' : isWarm(hslA.h) ? 'Warm' : 'Cool';
  const tempB = hslB.s < 12 ? 'Neutral' : isWarm(hslB.h) ? 'Warm' : 'Cool';
  const tempRelation = tempA === tempB ? `Unified ${tempA.toLowerCase()} temperature` : `${tempA} paired with ${tempB.toLowerCase()}`;

  const satDiff = Math.round(hslA.s - hslB.s);
  const relSat = Math.abs(satDiff) < 12
    ? 'Similar saturation levels'
    : `${satDiff > 0 ? 'Colour 1' : 'Colour 2'} is ${Math.abs(satDiff)}% more saturated`;

  const lDiffSigned = Math.round(hslA.l - hslB.l);
  const relLight = Math.abs(lDiffSigned) < 10
    ? 'Nearly equal lightness'
    : `${lDiffSigned > 0 ? 'Colour 1' : 'Colour 2'} is ${Math.abs(lDiffSigned)}% lighter`;

  return {
    intensity: { avgSat, avgChroma, note: intensityNote },
    hueDistance: { degrees: hueDist, note: hueNote },
    lightDark: { lightDiff, okLDiff, ratio, note: lightNote },
    tempRelation,
    relSat,
    relLight
  };
}

export function renderPairingPreview([c1, c2], layout = 'pigment', names = [], large = false) {
  const n1 = names[0] || colorName(c1);
  const n2 = names[1] || colorName(c2);
  const ink1 = rgbToHsl(hexToRgb(c1)).l < 54 ? '#FFFFFF' : '#171717';
  const ink2 = rgbToHsl(hexToRgb(c2)).l < 54 ? '#FFFFFF' : '#171717';
  const sizeClass = large ? ' is-large' : '';
  const logoSrc = document.getElementById('brandLogo')?.getAttribute('src') || 'assets/lumichrome-mark.svg';

  if (layout === '2colors') {
    return `
      <div class="duo-preview duo-prev-2colors${sizeClass}" style="background:${c1};color:${c2}">
        <span class="duo-2c-brand">LUMICHROME</span>
        <div class="duo-2c-badge">
          <span>BG: <b>${c1}</b></span>
          <span>FG: <b>${c2}</b></span>
        </div>
      </div>
    `;
  }

  if (layout === 'typography') {
    return `
      <div class="duo-preview duo-prev-aa${sizeClass}">
        <div class="duo-aa-tile" style="background:${c1};color:${c2}">
          <span class="duo-aa-glyph">Aa</span>
          <span class="duo-aa-name">${escapeHtml(n1)}</span>
          <span class="duo-aa-pill" style="background:${c2};color:${c1}">Text preview</span>
        </div>
        <div class="duo-aa-tile" style="background:${c2};color:${c1}">
          <div class="duo-aa-top">
            <span class="duo-aa-glyph">Aa</span>
            <span class="duo-brand-mark" style="color:${c1}" aria-label="LUMICHROME"></span>
          </div>
          <span class="duo-aa-name">${escapeHtml(n2)}</span>
          <span class="duo-aa-pill" style="background:${c1};color:${c2}">Text preview</span>
        </div>
      </div>
    `;
  }

  if (layout === 'poster') {
    return `
      <div class="duo-preview duo-prev-a4-wrap${sizeClass}">
        <div class="duo-a4-sheet" style="background:${c1};color:${c2}">
          <div class="duo-a4-head" style="border-color:${c2}">
            <span class="duo-a4-brand"><span class="duo-brand-mark" style="color:${c2}" aria-hidden="true"></span> LUMICHROME</span>
            <span>A4 · ${c1} / ${c2}</span>
          </div>
          <div class="duo-a4-hero">
            <span class="duo-a4-kicker">EXHIBITION SPECIMEN</span>
            <h4>Chromatic<br>Tension.</h4>
          </div>
          <p class="duo-a4-copy">Testing editorial hierarchy, line weight and figure-ground legibility in ${escapeHtml(n2)} over ${escapeHtml(n1)}.</p>
          <div class="duo-a4-foot" style="background:${c2};color:${c1}">
            <span>${escapeHtml(n1)}</span>
            <span>${escapeHtml(n2)}</span>
          </div>
        </div>
      </div>
    `;
  }

  if (layout === 'dynamic') {
    return `
      <div class="duo-preview duo-prev-dynamic${sizeClass}" style="background:${c1};color:${c2}">
        <div class="duo-dyn-top">
          <span class="duo-dyn-badge" style="background:${c2};color:${c1}">LIVE UI</span>
          <span class="duo-a4-brand"><span class="duo-brand-mark" style="color:${c2}" aria-hidden="true"></span> ${c1} · ${c2}</span>
        </div>
        <h4 class="duo-dyn-title">Dynamic Content Test</h4>
        <p class="duo-dyn-body">Evaluate how headings, secondary labels, dividers and interactive buttons pop together.</p>
        <div class="duo-dyn-row" style="border-color:${c2}">
          <span class="duo-dyn-chip" style="border-color:${c2}">${escapeHtml(n1)}</span>
          <span class="duo-dyn-chip" style="border-color:${c2}">${escapeHtml(n2)}</span>
          <span class="duo-dyn-cta" style="background:${c2};color:${c1}">Explore ↗</span>
        </div>
      </div>
    `;
  }

  if (layout === 'image') {
    return `
      <div class="duo-preview duo-prev-image${sizeClass}" style="background:${c2}">
        <img src="assets/tool-thumbnails/Sample-images/Duo-color-test-image.webp" alt="" loading="lazy">
        <div class="duo-img-wash" style="background:${c1}"></div>
        <div class="duo-img-accent" style="background:${c2};color:${ink2}">${c1} + ${c2}</div>
      </div>
    `;
  }

  // Default: Pigment-style circle field + split HEX bar
  return `
    <div class="duo-preview duo-prev-pigment${sizeClass}">
      <div class="duo-pigment-field" style="background:${c1}">
        <span class="duo-pigment-dot" style="background:${c2}"></span>
      </div>
      <div class="duo-pigment-bar">
        <span style="background:${c1};color:${ink1}">${c1}</span>
        <span style="background:${c2};color:${ink2}">${c2}</span>
      </div>
    </div>
  `;
}

export function initColourPairings({
  copy,
  toast,
  openSave,
  openExportModal,
  onLoadToGenerator,
  onLoadToBlender,
  onLoadToGradient
}) {
  const root = document.getElementById('page-pairings');
  if (!root) return null;

  const modal = document.getElementById('pairingDetailModal');
  const state = {
    search: '',
    selectedCategories: new Set(),
    favoritesOnly: false,
    sourceFilter: 'all',
    contrastFilter: 'all',
    tempFilter: 'all',
    lightFilter: 'all',
    sort: 'curated',
    layout: 'pigment',
    viewMode: 'detailed',
    favs: loadFavs(),
    saved: loadSavedPairings(),
    swappedIds: new Set(),
    activeId: null,
    detailLayout: 'poster',
    detailColors: null,
    studioColors: ['#D8F20A', '#171717'],
    studioLayout: 'poster',
    studioName: 'Custom Duo Study'
  };

  function getAllPairings() {
    return [...state.saved, ...ALL_PAIRINGS];
  }

  function findPairing(id) {
    return getAllPairings().find(p => p.id === id);
  }

  function effectiveColors(p) {
    return state.swappedIds.has(p.id) ? [p.colors[1], p.colors[0]] : [...p.colors];
  }

  function effectiveNames(p) {
    const names = p.colorNames || p.colors.map(c => colorName(c));
    return state.swappedIds.has(p.id) ? [names[1], names[0]] : [...names];
  }

  function toggleFav(id) {
    if (state.favs.has(id)) {
      state.favs.delete(id);
      toast('Removed pairing from favorites.');
    } else {
      state.favs.add(id);
      toast('Added pairing to favorites.');
    }
    saveFavs(state.favs);
    renderAll();
    if (state.activeId === id) renderDetailModal(id);
  }

  function swapPairing(id) {
    if (state.swappedIds.has(id)) state.swappedIds.delete(id);
    else state.swappedIds.add(id);
    renderAll();
    if (state.activeId === id && state.detailColors) {
      state.detailColors = [state.detailColors[1], state.detailColors[0]];
      renderDetailModal(id);
    }
  }

  function matchesTemp([c1, c2], filter) {
    if (filter === 'all') return true;
    const a = rgbToHsl(hexToRgb(c1));
    const b = rgbToHsl(hexToRgb(c2));
    const tA = a.s < 12 ? 'neutral' : isWarm(a.h) ? 'warm' : 'cool';
    const tB = b.s < 12 ? 'neutral' : isWarm(b.h) ? 'warm' : 'cool';
    if (filter === 'warm-cool') return tA !== tB && tA !== 'neutral' && tB !== 'neutral';
    if (filter === 'warm') return tA === 'warm' && tB === 'warm';
    if (filter === 'cool') return tA === 'cool' && tB === 'cool';
    if (filter === 'neutral') return tA === 'neutral' || tB === 'neutral';
    return true;
  }

  function matchesLight([c1, c2], filter) {
    if (filter === 'all') return true;
    const a = rgbToHsl(hexToRgb(c1));
    const b = rgbToHsl(hexToRgb(c2));
    const avgL = (a.l + b.l) / 2;
    const diff = Math.abs(a.l - b.l);
    if (filter === 'high-contrast') return diff >= 40;
    if (filter === 'light') return avgL >= 62;
    if (filter === 'dark') return avgL <= 38;
    return true;
  }

  function filteredCatalog() {
    const q = state.search.trim().toLowerCase();
    const list = getAllPairings().filter(p => {
      if (state.favoritesOnly && !state.favs.has(p.id)) return false;
      if (state.sourceFilter !== 'all' && p.sourceType !== state.sourceFilter) return false;
      if (state.selectedCategories.size) {
        for (const cat of state.selectedCategories) {
          if (!(p.categories || []).includes(cat)) return false;
        }
      }
      const ratio = contrastRatio(p.colors[0], p.colors[1]);
      if (state.contrastFilter === 'aaa' && ratio < 7) return false;
      if (state.contrastFilter === 'aa' && ratio < 4.5) return false;
      if (state.contrastFilter === 'aa-large' && ratio < 3) return false;
      if (!matchesTemp(p.colors, state.tempFilter)) return false;
      if (!matchesLight(p.colors, state.lightFilter)) return false;
      if (q) {
        const computedNames = p.colors.map(c => colorName(c)).join(' ');
        const displayTitle = getPairingTitle(p);
        const hay = `${displayTitle} ${p.description || ''} ${p.source || ''} ${(p.categories || []).join(' ')} ${(p.colorNames || []).join(' ')} ${computedNames} ${p.colors.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (state.sort === 'alpha') return [...list].sort((a, b) => getPairingTitle(a).localeCompare(getPairingTitle(b)));
    if (state.sort === 'newest') return [...list].sort((a, b) => (b.createdOrder || 0) - (a.createdOrder || 0));
    if (state.sort === 'random') {
      const copyList = [...list];
      for (let i = copyList.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copyList[i], copyList[j]] = [copyList[j], copyList[i]];
      }
      return copyList;
    }
    return [...list].sort((a, b) => (a.curatedOrder || 999) - (b.curatedOrder || 999));
  }

  function cardHtml(p, historicalBadge = false, idx = 0) {
    const colors = effectiveColors(p);
    const names = effectiveNames(p);
    const displayTitle = getPairingTitle(p);
    const isFav = state.favs.has(p.id);
    const ratio = contrastRatio(colors[0], colors[1]).toFixed(1);
    const tags = (p.categories || []).slice(0, 3);
    const numLabel = p.number ? String(p.number).padStart(2, '0') : String(idx + 1).padStart(2, '0');
    return `
      <article class="duo-card${historicalBadge ? ' is-historical' : ''}${state.viewMode === 'compact' ? ' is-compact' : ''}" data-duo-id="${p.id}">
        <div class="duo-card-visual" data-duo-open="${p.id}" role="button" tabindex="0" aria-label="Open ${escapeHtml(displayTitle)}">
          ${renderPairingPreview(colors, state.layout, names, false, numLabel)}
        </div>
        <div class="duo-card-body">
          <div class="duo-card-head">
            <div>
              <span class="duo-card-meta">
                ${p.number ? `WADA № ${String(p.number).padStart(3, '0')} · ` : ''}${colors[0]} + ${colors[1]} · ${ratio}:1
              </span>
              <h3>${escapeHtml(displayTitle)}</h3>
            </div>
            <button type="button" class="lib-fav-btn${isFav ? ' active' : ''}" data-duo-fav="${p.id}" aria-label="Favorite">${isFav ? '♥' : '♡'}</button>
          </div>
          ${state.viewMode === 'detailed' ? `
            <div class="duo-card-tags">
              ${tags.map(t => `<span class="duo-tag">${escapeHtml(t)}</span>`).join('')}
            </div>
          ` : ''}
          <div class="duo-card-actions">
            <button type="button" class="small-button" data-duo-copy="${colors[0]} / ${colors[1]}">Copy</button>
            <button type="button" class="small-button" data-duo-swap="${p.id}" title="Swap colours">⇄ Swap</button>
            <button type="button" class="small-button" data-duo-open="${p.id}">Details ↗</button>
          </div>
        </div>
      </article>
    `;
  }

  function bindCards(container) {
    if (!container) return;
    container.querySelectorAll('[data-duo-copy]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      copy(b.dataset.duoCopy);
    }));
    container.querySelectorAll('[data-duo-fav]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      toggleFav(b.dataset.duoFav);
    }));
    container.querySelectorAll('[data-duo-swap]').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation();
      swapPairing(b.dataset.duoSwap);
    }));
    container.querySelectorAll('[data-duo-open]').forEach(el => {
      el.addEventListener('click', () => openDetailModal(el.dataset.duoOpen));
      if (el.getAttribute('role') === 'button') {
        el.addEventListener('keydown', e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openDetailModal(el.dataset.duoOpen);
          }
        });
      }
    });
  }

  function renderCategoryFilters() {
    const nav = document.getElementById('pairingsCategoryNav');
    if (nav) {
      const allActive = state.selectedCategories.size === 0;
      nav.innerHTML = `
        <div class="lib-cat-top">
          <button type="button" class="lib-cat-chip${allActive ? ' active' : ''}" data-duo-cat="__all">All pairings (${getAllPairings().length})</button>
          ${!allActive ? '<button type="button" class="tiny-action" id="duoClearCats">Clear categories</button>' : ''}
        </div>
        <div class="lib-cat-groups">
          ${PAIRING_CATEGORY_GROUPS.map(g => `
            <div class="lib-cat-group">
              <span class="micro-label">${escapeHtml(g.label.toUpperCase())}</span>
              <div class="lib-cat-row">
                ${g.categories.map(cat => `<button type="button" class="lib-cat-chip${state.selectedCategories.has(cat) ? ' active' : ''}" data-duo-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `;
      nav.querySelectorAll('[data-duo-cat]').forEach(btn => btn.addEventListener('click', () => {
        const cat = btn.dataset.duoCat;
        if (cat === '__all') state.selectedCategories.clear();
        else if (state.selectedCategories.has(cat)) state.selectedCategories.delete(cat);
        else state.selectedCategories.add(cat);
        renderCategoryFilters();
        renderCatalog();
      }));
      document.getElementById('duoClearCats')?.addEventListener('click', () => {
        state.selectedCategories.clear();
        renderCategoryFilters();
        renderCatalog();
      });
    }
  }

  function renderCatalog() {
    const grid = document.getElementById('pairingsCatalogGrid');
    const count = document.getElementById('pairingsResultCount');
    if (!grid) return;
    const items = filteredCatalog();
    if (count) count.textContent = `${items.length} PAIRING${items.length === 1 ? '' : 'S'}`;
    if (!items.length) {
      grid.innerHTML = `<div class="lib-empty"><h3>No matching pairings.</h3><p>Try clearing a category or contrast filter.</p></div>`;
      return;
    }
    grid.innerHTML = items.map((p, i) => cardHtml(p, p.sourceType === 'historical', i)).join('');
    bindCards(grid);
  }

  function renderStudio() {
    const preview = document.getElementById('studioPreviewStage');
    const contrastBox = document.getElementById('studioContrastReadout');
    const c1 = normalizeHex(state.studioColors[0]) || '#D8F20A';
    const c2 = normalizeHex(state.studioColors[1]) || '#171717';
    if (preview) {
      preview.innerHTML = renderPairingPreview([c1, c2], state.studioLayout, [colorName(c1), colorName(c2)], true);
    }
    if (contrastBox) {
      const ratio = contrastRatio(c1, c2).toFixed(2);
      const badge = wcagBadge(Number(ratio));
      contrastBox.innerHTML = `<strong>${ratio}:1</strong> · <span>${badge.label}</span>`;
    }
    const c1Input = document.getElementById('studioColor1');
    const c2Input = document.getElementById('studioColor2');
    const h1Input = document.getElementById('studioHex1');
    const h2Input = document.getElementById('studioHex2');
    if (c1Input) c1Input.value = c1;
    if (c2Input) c2Input.value = c2;
    if (h1Input && document.activeElement !== h1Input) h1Input.value = c1;
    if (h2Input && document.activeElement !== h2Input) h2Input.value = c2;
  }

  function renderAll() {
    renderCatalog();
    renderStudio();
  }

  function buildShareUrl(colors, title) {
    const base = `${location.origin}${location.pathname}`;
    const q = new URLSearchParams({ c1: colors[0], c2: colors[1], title });
    return `${base}#pairings?${q.toString()}`;
  }

  function renderDetailModal(id) {
    const p = findPairing(id);
    if (!p || !modal) return;
    state.activeId = id;
    if (!state.detailColors) state.detailColors = effectiveColors(p);
    const colors = state.detailColors;
    const names = colors.map((c, idx) => (c === p.colors[idx] && p.colorNames?.[idx]) ? p.colorNames[idx] : colorName(c));
    const ratio = Number(contrastRatio(colors[0], colors[1]).toFixed(2));
    const wcag = wcagBadge(ratio);
    const dyn = analyzePairingDynamics(colors);
    const isFav = state.favs.has(p.id);
    const body = document.getElementById('pairingDetailBody');
    if (!body) return;

    const related = ALL_PAIRINGS
      .filter(x => x.id !== p.id && (x.categories || []).some(c => (p.categories || []).includes(c)))
      .slice(0, 4);

    const displayTitle = getPairingTitle(p);
    body.innerHTML = `
      <div class="lib-detail-head">
        <div>
          <span class="micro-label">${p.sourceType === 'historical' ? `HISTORICAL ARCHIVE · WADA № ${String(p.number).padStart(3, '0')}` : escapeHtml(p.source || 'DUO ARCHIVE')}</span>
          <h2>${escapeHtml(displayTitle)}</h2>
          <p>${escapeHtml(p.description || '')}</p>
        </div>
        <div class="lib-detail-head-actions">
          <button type="button" class="button button-dark duo-swap-highlight" id="duoDetailSwap"><span class="lumi-icon lumi-icon-sm" data-icon="swap" aria-hidden="true"></span><span>Swap colours</span></button>
          <button type="button" class="small-button lib-fav-btn${isFav ? ' active' : ''}" id="duoDetailFav">${isFav ? '♥ Favorited' : '♡ Favorite'}</button>
        </div>
      </div>

      <div class="duo-detail-layouts">
        ${PAIRING_LAYOUTS.map(l => `<button type="button" class="lib-cat-chip${state.detailLayout === l.id ? ' active' : ''}" data-duo-dlayout="${l.id}">${l.label}</button>`).join('')}
      </div>

      <div class="duo-detail-stage">
        ${renderPairingPreview(colors, state.detailLayout, names, true)}
      </div>

      <div class="duo-detail-contrast">
        <span>WCAG CONTRAST RATIO</span>
        <strong>${ratio}:1 · ${wcag.label}</strong>
      </div>

      <div class="lib-detail-swatches">
        ${colors.map((c, idx) => {
          const f = colorFormats(c);
          const dark = rgbToHsl(hexToRgb(c)).l < 55;
          return `
            <div class="lib-detail-swatch" style="background:${c};color:${dark ? '#fff' : '#171717'}">
              <div class="lib-detail-swatch-top">
                <div>
                  <strong>${c}</strong>
                  <span class="lib-detail-cname">${escapeHtml(names[idx])}</span>
                </div>
                <button type="button" class="lib-swatch-tool" data-duo-edit-btn="${idx}" title="Edit colour" aria-label="Edit colour ${idx + 1}">${iconSlot('edit', 'sm')}</button>
                <input type="color" value="${c}" data-duo-edit="${idx}" hidden>
              </div>
              <div class="lib-detail-formats">
                <button type="button" data-duo-dcopy="${escapeHtml(f.HEX)}">HEX: ${escapeHtml(f.HEX)}</button>
                <button type="button" data-duo-dcopy="${escapeHtml(f.RGB)}">${escapeHtml(f.RGB)}</button>
                <button type="button" data-duo-dcopy="${escapeHtml(f.HSL)}">${escapeHtml(f.HSL)}</button>
                <button type="button" data-duo-dcopy="${escapeHtml(f.OKLCH)}">${escapeHtml(f.OKLCH)}</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div class="duo-dynamics-panel">
        <span class="micro-label">PAIRING DYNAMICS · EXPLORATORY COLOUR ANALYSIS</span>
        <div class="duo-dynamics-grid">
          <div class="duo-dyn-card">
            <b>1. Overall Intensity</b>
            <strong>${dyn.intensity.avgSat}% avg saturation · C* ${dyn.intensity.avgChroma}</strong>
            <p>${dyn.intensity.note}</p>
          </div>
          <div class="duo-dyn-card">
            <b>2. Hue Distance</b>
            <strong>${dyn.hueDistance.degrees}° separation</strong>
            <p>${dyn.hueDistance.note}</p>
          </div>
          <div class="duo-dyn-card">
            <b>3. Light–Dark Contrast</b>
            <strong>ΔL ${dyn.lightDark.lightDiff}% · ${dyn.lightDark.ratio}:1</strong>
            <p>${dyn.lightDark.note}</p>
          </div>
          <div class="duo-dyn-card">
            <b>4. Temperature &amp; Balance</b>
            <strong>${dyn.tempRelation}</strong>
            <p>${dyn.relSat} · ${dyn.relLight}.</p>
          </div>
        </div>
      </div>

      <div class="duo-detail-meta-row">
        <div>
          <span class="micro-label">SUGGESTED APPLICATIONS</span>
          <div class="duo-card-tags">${(p.applications || p.categories || []).slice(0, 5).map(a => `<span class="duo-tag">${escapeHtml(a)}</span>`).join('')}</div>
        </div>
        <div>
          <span class="micro-label">ALTERNATIVE ARRANGEMENTS</span>
          <div class="duo-alt-row">
            ${renderPairingPreview([colors[1], colors[0]], 'typography', [names[1], names[0]], false)}
            ${renderPairingPreview(colors, 'pigment', names, false)}
          </div>
        </div>
      </div>

      ${p.attribution ? `<div class="lib-detail-attribution"><span>Attribution: ${escapeHtml(p.attribution)}</span><span class="lib-badge">${escapeHtml(p.license || 'Open')}</span></div>` : ''}

      <div class="lib-detail-actions">
        <button type="button" class="button button-dark" id="duoDetailBlend">Send to Colour Mixer ↗</button>
        <button type="button" class="button button-dark" id="duoDetailGrad">Send to Gradient ↗</button>
        <button type="button" class="button button-outline" id="duoDetailGen">Open in Generator ↗</button>
        <button type="button" class="small-button" id="duoDetailCopyBoth">Copy both HEX</button>
        <button type="button" class="small-button" id="duoDetailSaveCab">＋ Save to Cabinet</button>
        <button type="button" class="small-button" id="duoDetailShare">Share link</button>
        <button type="button" class="small-button" id="duoDetailAI">Copy AI prompt</button>
        <button type="button" class="small-button" data-duo-exp="css">Export CSS</button>
        <button type="button" class="small-button" data-duo-exp="svg">Export SVG</button>
        <button type="button" class="small-button" data-duo-exp="png">Export PNG</button>
        <button type="button" class="small-button" data-duo-exp="jpg">Export JPG</button>
        <button type="button" class="small-button" id="duoDetailAllExports">All formats ↓</button>
      </div>

      ${related.length ? `
        <div class="duo-related">
          <span class="micro-label">RELATED PAIRINGS</span>
          <div class="duo-related-grid">
            ${related.map(r => `
              <button type="button" class="duo-related-item" data-duo-rel="${r.id}">
                <span class="duo-rel-chips"><i style="background:${r.colors[0]}"></i><i style="background:${r.colors[1]}"></i></span>
                <span>${escapeHtml(getPairingTitle(r))}</span>
              </button>
            `).join('')}
          </div>
        </div>
      ` : ''}
    `;

    body.querySelectorAll('[data-duo-dlayout]').forEach(b => b.addEventListener('click', () => {
      state.detailLayout = b.dataset.duoDlayout;
      renderDetailModal(id);
    }));
    body.querySelectorAll('[data-duo-dcopy]').forEach(b => b.addEventListener('click', () => copy(b.dataset.duoDcopy)));
    body.querySelectorAll('[data-duo-edit-btn]').forEach(btn => btn.addEventListener('click', () => {
      body.querySelector(`[data-duo-edit="${btn.dataset.duoEditBtn}"]`)?.click();
    }));
    body.querySelectorAll('[data-duo-edit]').forEach(inp => inp.addEventListener('change', e => {
      const idx = Number(inp.dataset.duoEdit);
      state.detailColors[idx] = normalizeHex(e.target.value) || state.detailColors[idx];
      renderDetailModal(id);
    }));
    document.getElementById('duoDetailSwap')?.addEventListener('click', () => swapPairing(id));
    document.getElementById('duoDetailFav')?.addEventListener('click', () => toggleFav(id));
    document.getElementById('duoDetailCopyBoth')?.addEventListener('click', () => copy(`${colors[0]}\n${colors[1]}`));
    document.getElementById('duoDetailShare')?.addEventListener('click', () => copy(buildShareUrl(colors, displayTitle)));
    document.getElementById('duoDetailAI')?.addEventListener('click', () => copy(palettePrompt(colors, displayTitle)));
    document.getElementById('duoDetailSaveCab')?.addEventListener('click', () => {
      modal.close();
      openSave({
        type: 'palette',
        colors: [...colors],
        method: 'duo-archive',
        defaultName: displayTitle,
        source: p.sourceType
      });
    });
    document.getElementById('duoDetailBlend')?.addEventListener('click', () => {
      modal.close();
      onLoadToBlender?.([...colors], displayTitle);
    });
    document.getElementById('duoDetailGrad')?.addEventListener('click', () => {
      modal.close();
      onLoadToGradient?.([...colors], displayTitle);
    });
    document.getElementById('duoDetailGen')?.addEventListener('click', () => {
      modal.close();
      onLoadToGenerator?.([...colors], displayTitle);
    });
    document.getElementById('duoDetailAllExports')?.addEventListener('click', () => {
      modal.close();
      openExportModal([...colors]);
    });
    body.querySelectorAll('[data-duo-exp]').forEach(b => b.addEventListener('click', async () => {
      const asset = buildExportAsset(b.dataset.duoExp, colors, displayTitle);
      if (!asset) return;
      const blob = await asset.getBlob();
      downloadBlob(blob, asset.filename);
      toast(`Downloaded ${asset.filename}`);
    }));
    body.querySelectorAll('[data-duo-rel]').forEach(b => b.addEventListener('click', () => openDetailModal(b.dataset.duoRel)));
    hydrateIcons(body);
  }

  function openDetailModal(id) {
    state.detailColors = null;
    renderDetailModal(id);
    modal?.showModal();
  }

  // Bind page controls
  const runSearch = () => {
    const inp = document.getElementById('pairingsSearch');
    state.search = inp ? inp.value : '';
    renderCatalog();
  };
  document.getElementById('pairingsSearch')?.addEventListener('input', runSearch);
  document.getElementById('pairingsSearch')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); runSearch(); }
  });
  document.getElementById('pairingsSearchBtn')?.addEventListener('click', runSearch);
  document.getElementById('pairingsFavFilter')?.addEventListener('click', e => {
    state.favoritesOnly = !state.favoritesOnly;
    e.currentTarget.classList.toggle('active', state.favoritesOnly);
    renderCatalog();
  });
  document.getElementById('pairingsSourceFilter')?.addEventListener('change', e => {
    state.sourceFilter = e.target.value;
    renderCatalog();
  });
  document.getElementById('pairingsContrastFilter')?.addEventListener('change', e => {
    state.contrastFilter = e.target.value;
    renderCatalog();
  });
  document.getElementById('pairingsTempFilter')?.addEventListener('change', e => {
    state.tempFilter = e.target.value;
    renderCatalog();
  });
  document.getElementById('pairingsLightFilter')?.addEventListener('change', e => {
    state.lightFilter = e.target.value;
    renderCatalog();
  });
  document.getElementById('pairingsSort')?.addEventListener('change', e => {
    state.sort = e.target.value;
    renderCatalog();
  });
  document.getElementById('pairingsLayoutSelect')?.addEventListener('change', e => {
    state.layout = e.target.value;
    renderAll();
  });
  document.getElementById('pairingsViewMode')?.addEventListener('change', e => {
    state.viewMode = e.target.value;
    renderAll();
  });
  document.getElementById('pairingsRandomBtn')?.addEventListener('click', () => {
    const pool = filteredCatalog();
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    openDetailModal(pick.id);
  });
  document.getElementById('closePairingDetail')?.addEventListener('click', () => modal?.close());

  // Custom Pairing Studio controls
  document.getElementById('studioColor1')?.addEventListener('input', e => {
    state.studioColors[0] = normalizeHex(e.target.value) || state.studioColors[0];
    renderStudio();
  });
  document.getElementById('studioColor2')?.addEventListener('input', e => {
    state.studioColors[1] = normalizeHex(e.target.value) || state.studioColors[1];
    renderStudio();
  });
  document.getElementById('studioHex1')?.addEventListener('input', e => {
    const n = normalizeHex(e.target.value);
    if (n) { state.studioColors[0] = n; renderStudio(); }
  });
  document.getElementById('studioHex2')?.addEventListener('input', e => {
    const n = normalizeHex(e.target.value);
    if (n) { state.studioColors[1] = n; renderStudio(); }
  });
  document.getElementById('studioLayout')?.addEventListener('change', e => {
    state.studioLayout = e.target.value;
    renderStudio();
  });
  document.getElementById('studioSwap')?.addEventListener('click', () => {
    state.studioColors = [state.studioColors[1], state.studioColors[0]];
    renderStudio();
  });
  document.getElementById('studioSaveBtn')?.addEventListener('click', () => {
    const nameInput = document.getElementById('studioTitle');
    const title = (nameInput?.value || '').trim() || `${colorName(state.studioColors[0])} / ${colorName(state.studioColors[1])}`;
    const newItem = {
      id: `user-duo-${Date.now()}`,
      title,
      colors: [...state.studioColors],
      colorNames: state.studioColors.map(c => colorName(c)),
      description: 'Custom two-colour pairing created in Duo Archive Studio.',
      categories: classifyPairingRelationships(state.studioColors),
      applications: ['Branding', 'Poster design'],
      curatedOrder: 0,
      createdOrder: Date.now(),
      sourceType: 'user',
      source: 'User Created',
      attribution: 'Personal Duo Archive',
      license: 'Personal'
    };
    state.saved.unshift(newItem);
    persistSavedPairings(state.saved);
    renderAll();
    toast(`Saved "${title}" to Saved Pairings.`);
  });
  document.getElementById('studioCabinetBtn')?.addEventListener('click', () => {
    const title = (document.getElementById('studioTitle')?.value || '').trim() || 'Custom Duo Study';
    openSave({
      type: 'palette',
      colors: [...state.studioColors],
      method: 'duo-studio',
      defaultName: title
    });
  });
  document.getElementById('studioExportBtn')?.addEventListener('click', () => openExportModal([...state.studioColors]));

  function restoreFromHash(hashStr) {
    const idx = String(hashStr || '').indexOf('?');
    if (idx === -1) return;
    const params = new URLSearchParams(hashStr.slice(idx + 1));
    const c1 = normalizeHex(params.get('c1'));
    const c2 = normalizeHex(params.get('c2'));
    if (c1 && c2) {
      state.studioColors = [c1, c2];
      const title = params.get('title');
      if (title && document.getElementById('studioTitle')) {
        document.getElementById('studioTitle').value = title;
      }
      renderStudio();
    }
  }

  function randomizeStudio() {
    const pair = randomContrastPair(4.5);
    state.studioColors = [pair.bg, pair.fg];
    renderStudio();
  }

  function renderHomePairingsPreview() {
    const homeGrid = document.getElementById('homePairingsGrid');
    if (!homeGrid) return;
    const countPill = document.getElementById('homePairingsCount');
    if (countPill) countPill.textContent = `${ALL_PAIRINGS.length} pairings`;
    const picks = ALL_PAIRINGS.slice(0, 8);
    homeGrid.innerHTML = picks.map(p => {
      const pairTitle = getPairingTitle(p);
      return `
      <article class="home-mini-card" data-home-pair="${escapeHtml(p.id)}" tabindex="0" role="button" aria-label="Inspect ${escapeHtml(pairTitle)}">
        <div class="home-mini-split">
          <i style="background:${p.colors[0]}"></i>
          <i style="background:${p.colors[1]}"></i>
        </div>
        <div class="home-mini-meta">
          <strong title="${escapeHtml(pairTitle)}">${escapeHtml(pairTitle)}</strong>
          <small>${p.colors[0]} · ${p.colors[1]}</small>
        </div>
      </article>
    `;
    }).join('');
    homeGrid.querySelectorAll('[data-home-pair]').forEach(el => {
      el.addEventListener('click', () => openDetailModal(el.dataset.homePair));
      el.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openDetailModal(el.dataset.homePair);
        }
      });
    });
  }

  renderCategoryFilters();
  renderAll();
  renderHomePairingsPreview();

  return { renderAll, restoreFromHash, openDetailModal, randomizeStudio };
}
