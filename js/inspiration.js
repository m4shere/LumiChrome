/* ============================================================
   LUMICHROME — Color Inspiration Studio
   Searches CSS4 (148), XKCD Survey (949), Color Library,
   Palette Library (Sanzo Wada, ColorBrewer, CARTO, Tableau,
   Matplotlib, etc.), and Duo Archive using perceptual OKLab
   distance, and generates live external platform links.
   ============================================================ */

import {
  normalizeHex,
  hexToRgb,
  rgbToHsl,
  rgbToOklab,
  rgbToOklch,
  oklabDistance,
  colorName,
  randomHex
} from './color.js';
import { SHADE_FAMILIES } from './shades-data.js';
import { LIBRARY_PALETTES } from './library-data.js';
import { ALL_PAIRINGS } from './pairings-data.js';
import {
  CSS_NAMED_COLORS,
  XKCD_COLORS,
  INSPIRATION_KEYWORD_SYNONYMS
} from './inspiration-data.js';
import { escapeHtml } from './export.js';

function buildExternalUrls(hex) {
  const clean = (normalizeHex(hex) || '#25C7C9').replace(/^#/, '');
  return [
    {
      id: 'dribbble',
      name: 'Dribbble',
      note: 'Shots & UI work',
      url: `https://dribbble.com/shots/popular?color=${clean}&timeframe=ever`
    },
    {
      id: 'behance',
      name: 'Behance',
      note: 'Creative projects',
      url: `https://www.behance.net/search/projects?color_hex=${clean}`
    },
    {
      id: 'designspiration',
      name: 'Designspiration',
      note: 'Visual moodboards',
      url: `https://www.designspiration.com/color/${clean}`
    },
    {
      id: 'tineye',
      name: 'TinEye Multicolr',
      note: 'Photo colour search',
      url: `https://tineye.com/labs/multicolr/#colors=${clean}`
    }
  ];
}

export function initColorInspiration({ copy, toast, openSave, onLoadToGenerator }) {
  const root = document.getElementById('page-inspiration');
  if (!root) return null;

  let colorIndex = null;
  let paletteIndex = null;

  const state = {
    hex: '#25C7C9',
    query: ''
  };

  function ensureColorIndex() {
    if (colorIndex) return colorIndex;
    const list = [];
    const push = (name, hex, source, aliases = '') => {
      const h = normalizeHex(hex);
      if (!h) return;
      const lab = rgbToOklab(hexToRgb(h));
      list.push({
        name,
        hex: h,
        source,
        search: `${name} ${h} ${aliases} ${source}`.toLowerCase(),
        lab
      });
    };
    for (const [name, hex] of CSS_NAMED_COLORS) push(name, hex, 'CSS4');
    for (const [name, hex] of XKCD_COLORS) push(name, hex, 'XKCD');
    for (const fam of SHADE_FAMILIES) {
      for (const [name, hex] of fam.colors) push(name, hex, 'Color Library', fam.name);
    }
    colorIndex = list;
    return colorIndex;
  }

  function ensurePaletteIndex() {
    if (paletteIndex) return paletteIndex;
    const list = [];
    const seen = new Set();

    for (const p of LIBRARY_PALETTES) {
      const colors = (p.colors || []).map(c => normalizeHex(c)).filter(Boolean);
      if (!colors.length) continue;
      const sig = colors.join(',');
      if (seen.has(sig)) continue;
      seen.add(sig);
      const labs = colors.map(c => rgbToOklab(hexToRgb(c)));
      const meta = [p.name, p.source, ...(p.categories || []), ...(p.tags || [])].filter(Boolean).join(' ');
      list.push({
        id: p.id,
        name: p.name,
        source: p.source || 'Palette Library',
        colors,
        labs,
        search: `${meta} ${colors.join(' ')}`.toLowerCase()
      });
    }

    for (const d of ALL_PAIRINGS) {
      const colors = (d.colors || []).map(c => normalizeHex(c)).filter(Boolean);
      if (!colors.length) continue;
      const sig = colors.join(',');
      if (seen.has(sig)) continue;
      seen.add(sig);
      const labs = colors.map(c => rgbToOklab(hexToRgb(c)));
      const meta = [d.name, ...(d.colorNames || []), d.source, ...(d.categories || []), ...(d.tags || [])].filter(Boolean).join(' ');
      list.push({
        id: d.id,
        name: d.name || `${colorName(colors[0])} / ${colorName(colors[1] || colors[0])}`,
        source: d.sourceType === 'historical' ? 'Sanzo Wada' : (d.source || 'Duo Archive'),
        colors,
        labs,
        search: `${meta} ${colors.join(' ')}`.toLowerCase()
      });
    }

    paletteIndex = list;
    return paletteIndex;
  }

  function expandQueryTerms(q) {
    const clean = q.trim().toLowerCase();
    if (!clean) return [];
    const parts = clean.split(/\s+/).filter(Boolean);
    const expanded = new Set(parts);
    for (const term of parts) {
      const syns = INSPIRATION_KEYWORD_SYNONYMS[term];
      if (syns) syns.forEach(s => expanded.add(s));
    }
    return [...expanded];
  }

  function findRelatedColors() {
    const idx = ensureColorIndex();
    const q = state.query.trim();
    const qHex = normalizeHex(q);

    if (q && !qHex) {
      const terms = expandQueryTerms(q);
      const matches = [];
      for (const item of idx) {
        let score = 0;
        const lower = item.name.toLowerCase();
        if (lower === q.toLowerCase()) score += 100;
        else if (lower.includes(q.toLowerCase())) score += 40;
        for (const t of terms) {
          if (item.search.includes(t)) score += 10;
        }
        if (score > 0) matches.push({ item, score });
      }
      matches.sort((a, b) => b.score - a.score);
      if (matches.length) return matches.slice(0, 18).map(m => m.item);
    }

    const targetLab = rgbToOklab(hexToRgb(state.hex));
    const dist = (a, b) => Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
    return idx
      .map(item => ({ item, d: dist(targetLab, item.lab) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 18)
      .map(x => x.item);
  }

  function findMatchingPalettes() {
    const idx = ensurePaletteIndex();
    const q = state.query.trim();
    const qHex = normalizeHex(q);

    if (q && !qHex) {
      const terms = expandQueryTerms(q);
      const matches = [];
      for (const p of idx) {
        let score = 0;
        const lower = p.name.toLowerCase();
        if (lower.includes(q.toLowerCase())) score += 50;
        for (const t of terms) {
          if (p.search.includes(t)) score += 10;
        }
        if (score > 0) matches.push({ p, score });
      }
      matches.sort((a, b) => b.score - a.score);
      if (matches.length) return matches.slice(0, 12).map(m => m.p);
    }

    const targetLab = rgbToOklab(hexToRgb(state.hex));
    const dist = (a, b) => Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
    return idx
      .map(p => {
        let best = Infinity;
        for (const lab of p.labs) {
          const d = dist(targetLab, lab);
          if (d < best) best = d;
        }
        return { p, d: best };
      })
      .sort((a, b) => a.d - b.d)
      .slice(0, 12)
      .map(x => x.p);
  }

  function renderExternalLinks() {
    const host = document.getElementById('inspExternalLinks');
    if (!host) return;
    const links = buildExternalUrls(state.hex);
    host.innerHTML = links.map(l => `
      <a class="insp-ext-link" href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer" data-insp-platform="${l.id}">
        <div class="insp-ext-meta">
          <strong>${escapeHtml(l.name)}</strong>
          <span>${escapeHtml(l.note)}</span>
        </div>
        <span class="lumi-icon lumi-icon-sm" data-icon="external" aria-hidden="true"></span>
      </a>
    `).join('');
  }

  function renderSelectedHeader() {
    const swatch = document.getElementById('inspActiveSwatch');
    const nameEl = document.getElementById('inspActiveName');
    const hexEl = document.getElementById('inspActiveHex');
    const oklchEl = document.getElementById('inspActiveOklch');
    const pickerEl = document.getElementById('inspColorPicker');
    const hexInputEl = document.getElementById('inspHexInput');

    const ok = rgbToOklch(hexToRgb(state.hex));
    const dark = rgbToHsl(hexToRgb(state.hex)).l < 54;

    if (swatch) {
      swatch.style.background = state.hex;
      swatch.style.color = dark ? '#FFFFFF' : '#171717';
    }
    if (nameEl) nameEl.textContent = colorName(state.hex);
    if (hexEl) hexEl.textContent = state.hex;
    if (oklchEl) oklchEl.textContent = `oklch(${(ok.L * 100).toFixed(1)}% ${ok.C.toFixed(3)} ${Math.round(ok.h || 0)}°)`;
    if (pickerEl && pickerEl.value.toUpperCase() !== state.hex) pickerEl.value = state.hex;
    if (hexInputEl && document.activeElement !== hexInputEl) hexInputEl.value = state.hex;
  }

  function renderRelatedColors() {
    const host = document.getElementById('inspRelatedGrid');
    if (!host) return;
    const related = findRelatedColors();
    host.innerHTML = related.map(c => `
      <div class="insp-color-chip" data-insp-select="${c.hex}">
        <button type="button" class="insp-chip-swatch" style="background:${c.hex}" title="Select ${c.hex}" aria-label="Select ${escapeHtml(c.name)} ${c.hex}"></button>
        <div class="insp-chip-info">
          <strong>${escapeHtml(c.name)}</strong>
          <span>${c.hex} · ${escapeHtml(c.source)}</span>
        </div>
        <button type="button" class="small-button insp-chip-copy" data-insp-copy="${c.hex}" title="Copy ${c.hex}" aria-label="Copy ${c.hex}">
          <span class="lumi-icon lumi-icon-xs" data-icon="copy" aria-hidden="true"></span>
        </button>
      </div>
    `).join('');

    host.querySelectorAll('[data-insp-select]').forEach(card => {
      card.querySelector('.insp-chip-swatch')?.addEventListener('click', () => setColor(card.dataset.inspSelect));
      card.querySelector('.insp-chip-info')?.addEventListener('click', () => setColor(card.dataset.inspSelect));
    });
    host.querySelectorAll('[data-insp-copy]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        copy(btn.dataset.inspCopy);
      });
    });
  }

  function renderPalettes() {
    const host = document.getElementById('inspPalettesGrid');
    if (!host) return;
    const palettes = findMatchingPalettes();
    host.innerHTML = palettes.map((p, idx) => `
      <article class="insp-palette-card" data-insp-pal-idx="${idx}">
        <div class="insp-palette-strip">
          ${p.colors.map(c => `<button type="button" class="insp-strip-stop" style="background:${c}" data-insp-pick="${c}" title="Select ${c}" aria-label="Select ${c}"></button>`).join('')}
        </div>
        <div class="insp-palette-foot">
          <div class="insp-palette-meta">
            <strong>${escapeHtml(p.name)}</strong>
            <span>${escapeHtml(p.source)} · ${p.colors.length} colours</span>
          </div>
          <div class="insp-palette-actions">
            <button type="button" class="small-button" data-insp-pal-copy="${idx}" title="Copy HEX list" aria-label="Copy HEX list"><span class="lumi-icon lumi-icon-xs" data-icon="copy" aria-hidden="true"></span></button>
            <button type="button" class="small-button" data-insp-pal-save="${idx}" title="Save to Cabinet" aria-label="Save to Cabinet"><span class="lumi-icon lumi-icon-xs" data-icon="save" aria-hidden="true"></span></button>
            <button type="button" class="small-button" data-insp-pal-gen="${idx}"><span>Generator</span><span class="lumi-icon lumi-icon-xs" data-icon="arrow-right" aria-hidden="true"></span></button>
          </div>
        </div>
      </article>
    `).join('');

    host.querySelectorAll('[data-insp-pick]').forEach(btn => {
      btn.addEventListener('click', () => setColor(btn.dataset.inspPick));
    });
    host.querySelectorAll('[data-insp-pal-copy]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pal = palettes[Number(btn.dataset.inspPalCopy)];
        if (pal) copy(pal.colors.join(', '));
      });
    });
    host.querySelectorAll('[data-insp-pal-save]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pal = palettes[Number(btn.dataset.inspPalSave)];
        if (pal) openSave?.({ type: 'palette', name: pal.name, colors: pal.colors });
      });
    });
    host.querySelectorAll('[data-insp-pal-gen]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pal = palettes[Number(btn.dataset.inspPalGen)];
        if (pal) onLoadToGenerator?.(pal.colors, pal.name);
      });
    });
  }

  function render() {
    renderSelectedHeader();
    renderExternalLinks();
    renderRelatedColors();
    renderPalettes();
  }

  function setColor(nextHex, clearQuery = false) {
    const clean = normalizeHex(nextHex);
    if (!clean) return false;
    state.hex = clean;
    if (clearQuery) {
      state.query = '';
      const qEl = document.getElementById('inspSearchInput');
      if (qEl) qEl.value = '';
    }
    render();
    return true;
  }

  function onEnter(hash = '') {
    const qStr = String(hash).split('?')[1] || '';
    const params = new URLSearchParams(qStr);
    const paramHex = params.get('hex');
    if (paramHex) {
      const clean = normalizeHex(paramHex);
      if (clean) {
        setColor(clean, true);
        return;
      }
    }
    render();
  }

  // Bind UI controls
  const searchEl = document.getElementById('inspSearchInput');
  const pickerEl = document.getElementById('inspColorPicker');
  const hexInputEl = document.getElementById('inspHexInput');

  searchEl?.addEventListener('input', () => {
    state.query = searchEl.value;
    const maybeHex = normalizeHex(state.query.trim());
    if (maybeHex) state.hex = maybeHex;
    render();
  });

  pickerEl?.addEventListener('input', () => {
    setColor(pickerEl.value);
  });

  hexInputEl?.addEventListener('input', () => {
    const clean = normalizeHex(hexInputEl.value);
    if (clean) setColor(clean);
  });
  hexInputEl?.addEventListener('change', () => {
    const clean = normalizeHex(hexInputEl.value);
    if (!clean) {
      hexInputEl.value = state.hex;
      toast?.('Enter a valid 3- or 6-digit HEX value.');
    }
  });

  document.getElementById('inspRandomBtn')?.addEventListener('click', () => {
    setColor(randomHex(), true);
  });
  document.getElementById('inspCopyHexBtn')?.addEventListener('click', () => {
    copy(state.hex);
  });
  document.getElementById('inspSaveColorBtn')?.addEventListener('click', () => {
    openSave?.({ type: 'color', name: colorName(state.hex), colors: [state.hex] });
  });
  document.getElementById('inspSendGenBtn')?.addEventListener('click', () => {
    const related = findRelatedColors().slice(0, 4).map(c => c.hex);
    const pal = [state.hex, ...related.filter(h => h !== state.hex)].slice(0, 5);
    onLoadToGenerator?.(pal, `${colorName(state.hex)} Inspiration`);
  });

  render();

  return {
    onEnter,
    setColor,
    randomizeColor: () => setColor(randomHex(), true),
    getState: () => ({ ...state, links: buildExternalUrls(state.hex) })
  };
}
