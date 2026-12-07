/* ============================================================
   LUMICHROME — Color Library (Storied Colors-inspired Archive)
   Large specimen cards, perceptual filtering, sorting, and detail view.
   ============================================================ */

import {
  clamp,
  colorFormats,
  hexToRgb,
  hslToRgb,
  oklabDistance,
  relativeLuminance,
  rgbToHex,
  rgbToHsl,
  rgbToHsv,
  rgbToOklch
} from './color.js';
import { SHADE_FAMILIES, EXTRA_SOLID_COLORS, PANTONE_COATED_COLORS } from './shades-data.js';
import { SKIN_TONE_PALETTES } from './library-sources/skin-tones.js';
import { escapeHtml } from './export.js';
import { hydrateIcons, iconSlot } from './icons.js';
import { observeReveals } from './home.js';

const HUE_FILTERS = ['Red', 'Orange', 'Yellow', 'Green', 'Cyan', 'Blue', 'Purple', 'Pink', 'Brown', 'Black', 'White', 'Neutral'];
const TEMP_FILTERS = ['Warm', 'Cool', 'Neutral'];
const LIGHT_FILTERS = ['Light', 'Medium', 'Dark'];
const SAT_FILTERS = ['Muted', 'Moderate', 'Vibrant'];

function inkFor(hex) {
  return relativeLuminance(hex) < 0.34 ? '#FFFFFF' : '#171717';
}

function classifyHueGroup(hsl, familyId) {
  if (familyId === 'black') return 'Black';
  if (familyId === 'white') return 'White';
  if (familyId === 'gray') return 'Neutral';
  if (familyId === 'brown') return 'Brown';
  if (hsl.s < 10) {
    if (hsl.l <= 18) return 'Black';
    if (hsl.l >= 88) return 'White';
    return 'Neutral';
  }
  const h = hsl.h;
  if (h >= 165 && h < 200) return 'Cyan';
  if (familyId === 'red' || h < 16 || h >= 345) return 'Red';
  if (familyId === 'orange' || (h >= 16 && h < 44)) return 'Orange';
  if (familyId === 'yellow' || (h >= 44 && h < 72)) return 'Yellow';
  if (familyId === 'green' || (h >= 72 && h < 165)) return 'Green';
  if (familyId === 'blue' || (h >= 200 && h < 255)) return 'Blue';
  if (familyId === 'purple' || (h >= 255 && h < 298)) return 'Purple';
  if (familyId === 'pink' || (h >= 298 && h < 345)) return 'Pink';
  return 'Neutral';
}

function buildSpecimens() {
  const byKey = new Map();

  for (const fam of SHADE_FAMILIES) {
    const famLabel = fam.name.replace('Shades of ', '');
    for (const [name, rawHex] of fam.colors) {
      const hex = rawHex.toUpperCase();
      const key = `standard|${name.toLowerCase()}|${hex}`;
      if (byKey.has(key)) {
        const existing = byKey.get(key);
        if (!existing.families.includes(famLabel)) existing.families.push(famLabel);
        continue;
      }

      const rgb = hexToRgb(hex);
      const hsl = rgbToHsl(rgb);
      const hsv = rgbToHsv(rgb);
      const ok = rgbToOklch(rgb);
      const hueGroup = classifyHueGroup(hsl, fam.id);
      const isNeutral = hsl.s < 12 || ['Black', 'White', 'Neutral'].includes(hueGroup);
      const temperature = isNeutral ? 'Neutral' : (hsl.h <= 65 || hsl.h >= 300) ? 'Warm' : 'Cool';
      const lightnessBand = hsl.l >= 68 ? 'Light' : hsl.l < 32 ? 'Dark' : 'Medium';
      const saturationBand = hsl.s < 32 ? 'Muted' : hsl.s >= 68 ? 'Vibrant' : 'Moderate';

      byKey.set(key, {
        id: key,
        collection: 'standard',
        name,
        hex,
        rgb,
        hsl,
        hsv,
        ok,
        hueGroup,
        temperature,
        lightnessBand,
        saturationBand,
        families: [famLabel],
        extraTags: [],
        ink: inkFor(hex),
        rgbSearch: `${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}`
      });
    }
  }

  for (const pal of SKIN_TONE_PALETTES) {
    const undertoneTags = (pal.tags || [])
      .filter(t => !['skin', 'complexion', 'portrait'].includes(t))
      .map(t => t.charAt(0).toUpperCase() + t.slice(1));

    pal.colors.forEach((rawHex, idx) => {
      const hex = rawHex.toUpperCase();
      const name = (pal.colorNames && pal.colorNames[idx]) || hex;
      const key = `skin-tones|${name.toLowerCase()}|${hex}`;
      if (byKey.has(key)) return;

      const rgb = hexToRgb(hex);
      const hsl = rgbToHsl(rgb);
      const hsv = rgbToHsv(rgb);
      const ok = rgbToOklch(rgb);
      const hueGroup = classifyHueGroup(hsl, 'brown');
      const isNeutral = hsl.s < 12;
      const temperature = undertoneTags.includes('Cool')
        ? 'Cool'
        : undertoneTags.includes('Warm')
          ? 'Warm'
          : isNeutral ? 'Neutral' : (hsl.h <= 65 || hsl.h >= 300) ? 'Warm' : 'Cool';
      const lightnessBand = hsl.l >= 68 ? 'Light' : hsl.l < 32 ? 'Dark' : 'Medium';
      const saturationBand = hsl.s < 32 ? 'Muted' : hsl.s >= 68 ? 'Vibrant' : 'Moderate';

      byKey.set(key, {
        id: key,
        collection: 'skin-tones',
        name,
        hex,
        rgb,
        hsl,
        hsv,
        ok,
        hueGroup,
        temperature,
        lightnessBand,
        saturationBand,
        families: ['Skin Tones'],
        extraTags: undertoneTags,
        ink: inkFor(hex),
        rgbSearch: `${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}`
      });
    });
  }

  function addCuratedList(list, collection, familyLabel, extraTags = []) {
    for (const [name, rawHex] of list) {
      const hex = rawHex.toUpperCase();
      const key = `${collection}|${name.toLowerCase()}|${hex}`;
      if (byKey.has(key)) continue;
      const rgb = hexToRgb(hex);
      const hsl = rgbToHsl(rgb);
      const hsv = rgbToHsv(rgb);
      const ok = rgbToOklch(rgb);
      const hueGroup = classifyHueGroup(hsl, '');
      const isNeutral = hsl.s < 12 || ['Black', 'White', 'Neutral'].includes(hueGroup);
      const temperature = isNeutral ? 'Neutral' : (hsl.h <= 65 || hsl.h >= 300) ? 'Warm' : 'Cool';
      const lightnessBand = hsl.l >= 68 ? 'Light' : hsl.l < 32 ? 'Dark' : 'Medium';
      const saturationBand = hsl.s < 32 ? 'Muted' : hsl.s >= 68 ? 'Vibrant' : 'Moderate';

      byKey.set(key, {
        id: key,
        collection,
        name,
        hex,
        rgb,
        hsl,
        hsv,
        ok,
        hueGroup,
        temperature,
        lightnessBand,
        saturationBand,
        families: [familyLabel],
        extraTags,
        ink: inkFor(hex),
        rgbSearch: `${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}`
      });
    }
  }

  addCuratedList(EXTRA_SOLID_COLORS, 'standard', 'Solid Studio', ['Curated']);
  addCuratedList(PANTONE_COATED_COLORS, 'pantone', 'Pantone Coated', ['Coated', 'Print']);

  return [...byKey.values()].map(item => {
    const tags = [...new Set([
      ...item.families,
      item.temperature,
      item.saturationBand,
      item.lightnessBand,
      ...item.extraTags
    ])];
    return {
      ...item,
      tags,
      cardTags: tags.slice(0, 4)
    };
  });
}

export function initColorShades({ copy, openSave, onOpenInPicker }) {
  const root = document.getElementById('page-shades');
  if (!root) return null;

  const SPECIMENS = buildSpecimens();
  const ALL_TAGS = [...new Set(SPECIMENS.flatMap(s => s.tags))].sort((a, b) => a.localeCompare(b));

  const state = {
    search: '',
    sort: 'hue-asc',
    copyFormat: 'HEX',
    viewMode: 'specimen',
    collection: 'all',
    randomOrder: SPECIMENS.map(s => s.id),
    filtersOpen: window.innerWidth > 960,
    filters: {
      hue: new Set(),
      temperature: new Set(),
      lightness: new Set(),
      saturation: new Set(),
      tags: new Set()
    }
  };

  function shuffleRandomOrder() {
    state.randomOrder = [...SPECIMENS.map(s => s.id)].sort(() => Math.random() - 0.5);
  }

  function activeFilterCount() {
    return Object.values(state.filters).reduce((sum, set) => sum + set.size, 0);
  }

  function getFilteredAndSorted() {
    const q = state.search.trim().toLowerCase();
    const qCompact = q.replace(/\s+/g, '');

    const filtered = SPECIMENS.filter(c => {
      if (state.collection !== 'all' && c.collection !== state.collection) return false;
      if (state.filters.hue.size && !state.filters.hue.has(c.hueGroup)) return false;
      if (state.filters.temperature.size && !state.filters.temperature.has(c.temperature)) return false;
      if (state.filters.lightness.size && !state.filters.lightness.has(c.lightnessBand)) return false;
      if (state.filters.saturation.size && !state.filters.saturation.has(c.saturationBand)) return false;
      if (state.filters.tags.size && ![...state.filters.tags].some(t => c.tags.includes(t))) return false;

      if (!q) return true;
      if (c.name.toLowerCase().includes(q)) return true;
      if (c.hex.toLowerCase().includes(q) || c.hex.slice(1).toLowerCase().includes(q)) return true;
      if (c.rgbSearch.includes(q) || `rgb(${c.rgbSearch})`.replace(/\s+/g, '').includes(qCompact)) return true;
      if (c.tags.some(t => t.toLowerCase().includes(q))) return true;
      return false;
    });

    const randomRank = new Map(state.randomOrder.map((id, idx) => [id, idx]));
    const sorters = {
      'name-asc': (a, b) => a.name.localeCompare(b.name),
      'name-desc': (a, b) => b.name.localeCompare(a.name),
      'hue-asc': (a, b) => a.hsl.h - b.hsl.h || a.hsl.s - b.hsl.s,
      'hue-desc': (a, b) => b.hsl.h - a.hsl.h || b.hsl.s - a.hsl.s,
      'light-desc': (a, b) => b.hsl.l - a.hsl.l,
      'light-asc': (a, b) => a.hsl.l - b.hsl.l,
      'sat-desc': (a, b) => b.hsl.s - a.hsl.s,
      'sat-asc': (a, b) => a.hsl.s - b.hsl.s,
      'random': (a, b) => (randomRank.get(a.id) ?? 0) - (randomRank.get(b.id) ?? 0)
    };

    return [...filtered].sort(sorters[state.sort] || sorters['name-asc']);
  }

  function renderFilterPanel() {
    const host = document.getElementById('shadesFilterGroups');
    const badge = document.getElementById('shadesFilterBadge');
    const layout = document.getElementById('shadesBrowseLayout');
    const panel = document.getElementById('shadesFilterPanel');
    const toggleBtn = document.getElementById('shadesFilterToggle');
    const activeBar = document.getElementById('shadesActiveFilters');

    const count = activeFilterCount();
    if (badge) {
      badge.textContent = String(count);
      badge.classList.toggle('hidden', count === 0);
    }
    if (layout) layout.classList.toggle('filters-collapsed', !state.filtersOpen);
    if (panel) panel.classList.toggle('is-open', state.filtersOpen);
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', String(state.filtersOpen));

    if (host) {
      const groups = [
        { key: 'hue', label: 'Hue', items: HUE_FILTERS },
        { key: 'temperature', label: 'Temperature', items: TEMP_FILTERS },
        { key: 'lightness', label: 'Lightness', items: LIGHT_FILTERS },
        { key: 'saturation', label: 'Saturation', items: SAT_FILTERS },
        { key: 'tags', label: 'Tags', items: ALL_TAGS }
      ];

      host.innerHTML = groups.map(g => `
        <div class="shades-filter-group">
          <span class="micro-label">${g.label.toUpperCase()}</span>
          <div class="shades-chip-wrap">
            ${g.items.map(val => {
              const active = state.filters[g.key].has(val);
              return `<button type="button" class="shades-chip${active ? ' active' : ''}" data-filter-group="${g.key}" data-filter-val="${escapeHtml(val)}" aria-pressed="${active}">${escapeHtml(val)}</button>`;
            }).join('')}
          </div>
        </div>
      `).join('');

      host.querySelectorAll('[data-filter-group]').forEach(btn => {
        btn.addEventListener('click', () => {
          const { filterGroup, filterVal } = btn.dataset;
          const set = state.filters[filterGroup];
          if (set.has(filterVal)) set.delete(filterVal);
          else set.add(filterVal);
          renderAll();
        });
      });
    }

    if (activeBar) {
      const chips = [];
      if (state.collection !== 'all') {
        const colMap = { 'skin-tones': 'Skin Tones', pantone: 'Pantone Coated', standard: 'Color Families' };
        const colLabel = colMap[state.collection] || state.collection;
        chips.push(`<button type="button" class="shades-active-chip" id="shadesClearColChip">Collection: ${colLabel} <span aria-hidden="true">×</span></button>`);
      }
      for (const [group, set] of Object.entries(state.filters)) {
        for (const val of set) {
          chips.push(`<button type="button" class="shades-active-chip" data-remove-group="${group}" data-remove-val="${escapeHtml(val)}">${escapeHtml(val)} <span aria-hidden="true">×</span></button>`);
        }
      }
      if (state.search.trim()) {
        chips.push(`<button type="button" class="shades-active-chip" id="shadesClearSearchChip">Search: "${escapeHtml(state.search.trim())}" <span aria-hidden="true">×</span></button>`);
      }
      activeBar.classList.toggle('hidden', chips.length === 0);
      activeBar.innerHTML = chips.length
        ? `<span class="micro-label">ACTIVE</span>${chips.join('')}<button type="button" class="tiny-action" id="shadesInlineClear">Clear all</button>`
        : '';

      activeBar.querySelectorAll('[data-remove-group]').forEach(b => b.addEventListener('click', () => {
        state.filters[b.dataset.removeGroup].delete(b.dataset.removeVal);
        renderAll();
      }));
      document.getElementById('shadesClearColChip')?.addEventListener('click', () => {
        state.collection = 'all';
        renderAll();
      });
      document.getElementById('shadesClearSearchChip')?.addEventListener('click', () => {
        state.search = '';
        const inp = document.getElementById('shadesSearch');
        if (inp) inp.value = '';
        renderAll();
      });
      document.getElementById('shadesInlineClear')?.addEventListener('click', clearAllFilters);
    }
  }

  function clearAllFilters() {
    state.collection = 'all';
    Object.values(state.filters).forEach(set => set.clear());
    state.search = '';
    const inp = document.getElementById('shadesSearch');
    if (inp) inp.value = '';
    renderAll();
  }

  function openDetailModal(specimen) {
    const modal = document.getElementById('shadeDetailModal');
    const body = document.getElementById('shadeDetailBody');
    if (!modal || !body || !specimen) return;

    const formats = colorFormats(specimen.hex);
    const hsvStr = `hsv(${Math.round(specimen.hsv.h)}° ${Math.round(specimen.hsv.s)}% ${Math.round(specimen.hsv.v)}%)`;
    const formatEntries = [
      ['HEX', formats.HEX],
      ['RGB', formats.RGB],
      ['HSL', formats.HSL],
      ['HSV', hsvStr],
      ['OKLCH', formats.OKLCH],
      ['OKLab', formats.OKLAB],
      ['CMYK', formats.CMYK]
    ];

    const lighter = [10, 20, 32].map(step => rgbToHex(hslToRgb({
      h: specimen.hsl.h,
      s: clamp(specimen.hsl.s * 0.92, 0, 100),
      l: clamp(specimen.hsl.l + step, 4, 96)
    })));
    const darker = [10, 20, 32].map(step => rgbToHex(hslToRgb({
      h: specimen.hsl.h,
      s: clamp(specimen.hsl.s * 1.04, 0, 100),
      l: clamp(specimen.hsl.l - step, 4, 94)
    })));
    const complementHex = rgbToHex(hslToRgb({
      h: (specimen.hsl.h + 180) % 360,
      s: specimen.hsl.s,
      l: specimen.hsl.l
    }));

    const related = SPECIMENS
      .filter(s => s.id !== specimen.id && s.hueGroup === specimen.hueGroup)
      .sort((a, b) => oklabDistance(specimen.hex, a.hex) - oklabDistance(specimen.hex, b.hex))
      .slice(0, 6);

    const similar = SPECIMENS
      .filter(s => s.id !== specimen.id)
      .sort((a, b) => oklabDistance(specimen.hex, a.hex) - oklabDistance(specimen.hex, b.hex))
      .slice(0, 6);

    body.innerHTML = `
      <div class="shade-detail-hero" style="background:${specimen.hex};color:${specimen.ink}">
        <div>
          <span class="shade-detail-family">${escapeHtml(specimen.hueGroup.toUpperCase())} · ${escapeHtml(specimen.temperature.toUpperCase())}</span>
          <h2>${escapeHtml(specimen.name)}</h2>
          <div class="shade-detail-tags">
            ${specimen.tags.map(t => `<span style="border-color:currentColor">${escapeHtml(t)}</span>`).join('')}
          </div>
        </div>
        <button type="button" class="shade-detail-hex-btn" data-detail-copy="${specimen.hex}" style="color:${specimen.ink};border-color:currentColor">
          ${iconSlot('copy')} <span>${specimen.hex}</span>
        </button>
      </div>

      <div class="shade-detail-actions">
        <button type="button" class="button button-dark" id="shadeDetailSave">Save to Specimen Cabinet</button>
        <button type="button" class="button button-outline" id="shadeDetailPicker">Open in Color Picker ↗</button>
        <button type="button" class="button button-outline" id="shadeDetailIntel">Color Intelligence ↗</button>
      </div>

      <div class="shade-detail-formats">
        ${formatEntries.map(([lbl, val]) => `
          <button type="button" class="shade-fmt-box" data-detail-copy="${escapeHtml(val)}" title="Copy ${lbl}">
            <span class="micro-label">${lbl}</span>
            <code>${escapeHtml(val)}</code>
          </button>
        `).join('')}
      </div>

      <div class="shade-detail-relations">
        <div class="shade-rel-block">
          <span class="micro-label">LIGHTER &amp; DARKER VARIATIONS</span>
          <div class="shade-var-strip">
            ${[...lighter.reverse(), specimen.hex, ...darker].map(hx => `
              <button type="button" class="shade-var-chip${hx === specimen.hex ? ' is-base' : ''}" style="background:${hx};color:${inkFor(hx)}" data-detail-copy="${hx}" title="Copy ${hx}">
                <span>${hx}</span>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="shade-rel-block">
          <span class="micro-label">COMPLEMENTARY COLOR</span>
          <div class="shade-comp-pair">
            <div class="shade-comp-swatch" style="background:${specimen.hex};color:${specimen.ink}"><span>Base</span><strong>${specimen.hex}</strong></div>
            <button type="button" class="shade-comp-swatch" style="background:${complementHex};color:${inkFor(complementHex)}" data-detail-copy="${complementHex}" title="Copy complementary ${complementHex}"><span>Complement</span><strong>${complementHex}</strong></button>
          </div>
        </div>

        ${related.length ? `
          <div class="shade-rel-block">
            <span class="micro-label">RELATED ${escapeHtml(specimen.hueGroup.toUpperCase())} SHADES</span>
            <div class="shade-rel-grid">
              ${related.map(r => `
                <button type="button" class="shade-rel-item" data-detail-id="${escapeHtml(r.id)}">
                  <i style="background:${r.hex}"></i>
                  <span>${escapeHtml(r.name)}</span>
                  <small>${r.hex}</small>
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="shade-rel-block">
          <span class="micro-label">SIMILAR COLORS (OKLAB)</span>
          <div class="shade-rel-grid">
            ${similar.map(r => `
              <button type="button" class="shade-rel-item" data-detail-id="${escapeHtml(r.id)}">
                <i style="background:${r.hex}"></i>
                <span>${escapeHtml(r.name)}</span>
                <small>${r.hex}</small>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    hydrateIcons(body);

    body.querySelectorAll('[data-detail-copy]').forEach(btn => {
      btn.addEventListener('click', () => copy(btn.dataset.detailCopy));
    });
    body.querySelectorAll('[data-detail-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = SPECIMENS.find(s => s.id === btn.dataset.detailId);
        if (next) openDetailModal(next);
      });
    });
    document.getElementById('shadeDetailSave')?.addEventListener('click', () => {
      openSave({ type: 'color', colors: [specimen.hex], defaultName: specimen.name });
    });
    document.getElementById('shadeDetailPicker')?.addEventListener('click', () => {
      modal.close();
      onOpenInPicker(specimen.hex);
    });
    document.getElementById('shadeDetailIntel')?.addEventListener('click', () => {
      modal.close();
      location.hash = `#intelligence?color=${encodeURIComponent(specimen.hex)}`;
    });

    if (!modal.open) modal.showModal();
  }

  function renderShades() {
    const wrap = document.getElementById('shadesContainer');
    const countEl = document.getElementById('shadesCount');
    if (!wrap) return;

    const items = getFilteredAndSorted();
    if (countEl) countEl.textContent = `${items.length} COLOR${items.length === 1 ? '' : 'S'}`;

    if (!items.length) {
      wrap.innerHTML = `
        <div class="lib-empty shades-empty">
          <div class="empty-mark">✳</div>
          <h3>No color specimens match your current search or filters.</h3>
          <p>Try clearing one or more filters, or search by another color name, HEX, or RGB value.</p>
          <button type="button" class="button button-dark" id="shadesEmptyReset">Reset search &amp; filters</button>
        </div>
      `;
      document.getElementById('shadesEmptyReset')?.addEventListener('click', clearAllFilters);
      return;
    }

    function formatCopyValue(c) {
      if (state.copyFormat === 'HEX') return c.hex;
      if (state.copyFormat === 'HSV') return `hsv(${Math.round(c.hsv.h)}° ${Math.round(c.hsv.s)}% ${Math.round(c.hsv.v)}%)`;
      return colorFormats(c.hex)[state.copyFormat] || c.hex;
    }

    const isCompact = state.viewMode === 'compact';
    wrap.innerHTML = isCompact ? `
      <div class="shades-compact-grid">
        ${items.map(c => {
          const copyVal = formatCopyValue(c);
          return `
          <article class="scard-compact" tabindex="0" role="button" aria-label="View details for ${escapeHtml(c.name)} (${c.hex})" data-scard-id="${escapeHtml(c.id)}">
            <div class="scard-compact-swatch" style="background:${c.hex};color:${c.ink}">
              <button type="button" class="scard-compact-copy" data-scard-copy="${escapeHtml(copyVal)}" aria-label="Copy ${escapeHtml(copyVal)}" title="Copy ${escapeHtml(copyVal)}">
                ${iconSlot('copy')}
              </button>
            </div>
            <div class="scard-compact-meta">
              <strong title="${escapeHtml(c.name)}">${escapeHtml(c.name)}</strong>
              <button type="button" class="scard-compact-hex" data-scard-copy="${escapeHtml(copyVal)}" title="Copy ${escapeHtml(copyVal)}">${c.hex}</button>
            </div>
          </article>
        `;
        }).join('')}
      </div>
    ` : `
      <div class="shades-card-grid">
        ${items.map(c => {
          const copyVal = formatCopyValue(c);
          const badgeLabel = state.copyFormat === 'HEX' ? c.hex : `${state.copyFormat} · ${c.hex}`;
          return `
          <article class="scard" tabindex="0" role="button" aria-label="View details for ${escapeHtml(c.name)} (${c.hex})" data-scard-id="${escapeHtml(c.id)}">
            <div class="scard-swatch" style="background:${c.hex};color:${c.ink}">
              <button type="button" class="scard-copy-btn" data-scard-copy="${escapeHtml(copyVal)}" aria-label="Copy ${escapeHtml(copyVal)}" title="Copy ${escapeHtml(copyVal)}">
                ${iconSlot('copy')}
                <span class="scard-copy-label">${escapeHtml(badgeLabel)}</span>
              </button>
            </div>
            <div class="scard-body">
              <h3 class="scard-name">${escapeHtml(c.name)}</h3>
              <div class="scard-tags">
                ${c.cardTags.map(t => `<span>${escapeHtml(t)}</span>`).join('')}
              </div>
              <div class="scard-footer">
                <button type="button" class="scard-hex-copy" data-scard-copy="${escapeHtml(copyVal)}" title="Copy ${escapeHtml(copyVal)}">
                  <span>${escapeHtml(state.copyFormat === 'HEX' ? c.hex : copyVal)}</span>
                  ${iconSlot('copy')}
                </button>
              </div>
            </div>
          </article>
        `;
        }).join('')}
      </div>
    `;

    hydrateIcons(wrap);
    wrap.querySelectorAll('.scard, .scard-compact').forEach(c => c.classList.add('reveal-item'));
    observeReveals(wrap, '.reveal-item', 18, 200);

    wrap.querySelectorAll('[data-scard-copy]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const hex = btn.dataset.scardCopy;
        copy(hex);
        btn.classList.add('is-copied');
        const lbl = btn.querySelector('.scard-copy-label');
        const prev = lbl ? lbl.textContent : '';
        if (lbl) lbl.textContent = 'Copied!';
        setTimeout(() => {
          btn.classList.remove('is-copied');
          if (lbl) lbl.textContent = prev || hex;
        }, 1100);
      });
    });

    wrap.querySelectorAll('[data-scard-id]').forEach(card => {
      const open = () => {
        const spec = SPECIMENS.find(s => s.id === card.dataset.scardId);
        if (spec) openDetailModal(spec);
      };
      card.addEventListener('click', open);
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          open();
        }
      });
    });
  }

  function syncHeaderControls() {
    document.querySelectorAll('#shadesViewToggle [data-view-mode]').forEach(btn => {
      const active = btn.dataset.viewMode === state.viewMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    document.querySelectorAll('#shadesCollectionTabs [data-collection]').forEach(btn => {
      const active = btn.dataset.collection === state.collection;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
  }

  function renderAll() {
    syncHeaderControls();
    renderFilterPanel();
    renderShades();
  }

  document.querySelectorAll('#shadesViewToggle [data-view-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.viewMode = btn.dataset.viewMode;
      syncHeaderControls();
      renderShades();
    });
  });

  document.querySelectorAll('#shadesCollectionTabs [data-collection]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.collection = btn.dataset.collection;
      renderAll();
    });
  });

  document.getElementById('shadesSearch')?.addEventListener('input', e => {
    state.search = e.target.value;
    renderAll();
  });

  document.getElementById('shadesSort')?.addEventListener('change', e => {
    state.sort = e.target.value;
    if (state.sort === 'random') shuffleRandomOrder();
    renderShades();
  });

  document.getElementById('shadesCopyFormat')?.addEventListener('change', e => {
    state.copyFormat = e.target.value;
    renderShades();
  });

  document.getElementById('shadesFilterToggle')?.addEventListener('click', () => {
    state.filtersOpen = !state.filtersOpen;
    renderFilterPanel();
  });

  document.getElementById('shadesDrawerClose')?.addEventListener('click', () => {
    state.filtersOpen = false;
    renderFilterPanel();
  });

  document.getElementById('shadesClearFilters')?.addEventListener('click', clearAllFilters);
  document.getElementById('closeShadeDetail')?.addEventListener('click', () => {
    document.getElementById('shadeDetailModal')?.close();
  });

  function renderHomeShadesPreview() {
    const homeGrid = document.getElementById('homeShadesGrid');
    if (!homeGrid) return;
    const countPill = document.getElementById('homeShadesCount');
    if (countPill) countPill.textContent = `${SPECIMENS.length} named specimens`;
    const picks = SPECIMENS.filter((_, i) => i % Math.max(1, Math.floor(SPECIMENS.length / 8)) === 0).slice(0, 8);
    homeGrid.innerHTML = picks.map(c => `
      <article class="home-mini-card" data-home-shade="${escapeHtml(c.id)}" tabindex="0" role="button" aria-label="View ${escapeHtml(c.name)} (${c.hex})">
        <div class="home-mini-swatch" style="background:${c.hex};color:${c.ink}">
          <span>${c.hex}</span>
        </div>
        <div class="home-mini-meta">
          <strong>${escapeHtml(c.name)}</strong>
          <small>${escapeHtml(c.hueGroup)} · ${escapeHtml(c.temperature)}</small>
        </div>
      </article>
    `).join('');
    homeGrid.querySelectorAll('[data-home-shade]').forEach(el => {
      el.addEventListener('click', () => {
        const spec = SPECIMENS.find(s => s.id === el.dataset.homeShade);
        if (spec) openDetailModal(spec);
      });
    });
  }

  renderAll();
  renderHomeShadesPreview();
  return { renderShades: renderAll };
}
