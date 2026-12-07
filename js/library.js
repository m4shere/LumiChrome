import { colorFormats, hexToRgb, rgbToHsl, colorName, normalizeHex } from './color.js';
import { LIBRARY_CATEGORY_GROUPS, LIBRARY_PALETTES } from './library-data.js';
import { escapeHtml } from './export.js';
import { iconSlot, hydrateIcons } from './icons.js';
import { observeReveals } from './home.js';

const FAV_KEY = 'lumichrome-library-favs';
const RECENT_KEY = 'lumichrome-library-recent';

function loadFavs() {
  try { return new Set(JSON.parse(localStorage.getItem(FAV_KEY) || '[]')); }
  catch { return new Set(); }
}

function saveFavs(set) {
  localStorage.setItem(FAV_KEY, JSON.stringify([...set]));
}

function loadRecent() {
  try {
    const arr = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(arr) ? arr.slice(0, 24) : [];
  } catch {
    return [];
  }
}

function saveRecent(arr) {
  localStorage.setItem(RECENT_KEY, JSON.stringify(arr.slice(0, 24)));
}

function paletteTemperature(colors) {
  let warm = 0;
  let cool = 0;
  let chromatic = 0;
  for (const hex of colors) {
    const { h, s } = rgbToHsl(hexToRgb(hex));
    if (s < 12) continue;
    chromatic++;
    if (h <= 65 || h >= 300) warm++;
    else cool++;
  }
  if (!chromatic) return 'neutral';
  if (warm > cool) return 'warm';
  if (cool > warm) return 'cool';
  return 'neutral';
}

function matchesTone(colors, tone) {
  if (!colors.length) return true;
  let sumL = 0;
  let sumS = 0;
  for (const hex of colors) {
    const { s, l } = rgbToHsl(hexToRgb(hex));
    sumL += l;
    sumS += s;
  }
  const avgL = sumL / colors.length;
  const avgS = sumS / colors.length;
  if (tone === 'light') return avgL >= 62;
  if (tone === 'dark') return avgL <= 38;
  if (tone === 'muted') return avgS <= 42;
  return true;
}

export function initPaletteLibrary({
  copy,
  toast,
  openSave,
  openExportModal,
  onLoadToGenerator,
  onLoadToBlender,
  onLoadToGradient
}) {
  const root = document.getElementById('page-library');
  const homeGrid = document.getElementById('homeLibraryGrid');
  const modal = document.getElementById('libraryDetailModal');

  const state = {
    search: '',
    selectedCategories: new Set(),
    sourceFilter: 'all',
    tempFilter: 'all',
    toneFilter: 'all',
    countFilter: 'all',
    favoritesOnly: false,
    recentOnly: false,
    sort: 'most-colors',
    format: 'HEX',
    favs: loadFavs(),
    recent: loadRecent(),
    activePaletteId: null,
    workingPaletteId: null,
    workingColors: []
  };

  function formatVal(hex) {
    return colorFormats(hex)[state.format] || hex;
  }

  function recordRecent(id) {
    state.recent = [id, ...state.recent.filter(x => x !== id)].slice(0, 24);
    saveRecent(state.recent);
  }

  function toggleFav(id) {
    if (state.favs.has(id)) {
      state.favs.delete(id);
      toast('Removed from favorites.');
    } else {
      state.favs.add(id);
      toast('Added to favorites.');
    }
    saveFavs(state.favs);
    renderLibrary();
    renderFeaturedLibrary();
    if (state.activePaletteId === id) renderDetailModal(id);
  }

  function filteredPalettes() {
    const q = state.search.trim().toLowerCase();
    const list = LIBRARY_PALETTES.filter(p => {
      if (state.favoritesOnly && !state.favs.has(p.id)) return false;
      if (state.recentOnly && !state.recent.includes(p.id)) return false;
      if (state.sourceFilter !== 'all') {
        const src = (p.source || 'LUMICHROME').toLowerCase();
        if (!src.includes(state.sourceFilter.toLowerCase())) return false;
      }
      if (state.tempFilter !== 'all') {
        const temp = p.temperature || paletteTemperature(p.colors);
        if (temp !== state.tempFilter) return false;
      }
      if (state.toneFilter !== 'all') {
        if (!matchesTone(p.colors, state.toneFilter)) return false;
      }
      if (state.selectedCategories.size) {
        for (const cat of state.selectedCategories) {
          if (!p.categories.includes(cat)) return false;
        }
      }
      if (state.countFilter !== 'all') {
        if (state.countFilter === '6+' ? p.colors.length < 6 : p.colors.length !== Number(state.countFilter)) return false;
      }
      if (q) {
        const computedNames = p.colors.map(c => colorName(c)).join(' ');
        const hay = `${p.name} ${p.description || ''} ${p.source || ''} ${p.categories.join(' ')} ${(p.tags || []).join(' ')} ${(p.colorNames || []).join(' ')} ${computedNames} ${p.colors.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (state.sort === 'most-colors') {
      return [...list].sort((a, b) => (b.colors.length - a.colors.length) || ((b.popularity || 0) - (a.popularity || 0)));
    }
    if (state.sort === 'newest') return [...list].sort((a, b) => (b.createdOrder || 0) - (a.createdOrder || 0));
    if (state.sort === 'alpha') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (state.sort === 'random') {
      const copyList = [...list];
      for (let i = copyList.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copyList[i], copyList[j]] = [copyList[j], copyList[i]];
      }
      return copyList;
    }
    if (state.recentOnly) {
      return [...list].sort((a, b) => state.recent.indexOf(a.id) - state.recent.indexOf(b.id));
    }
    return [...list].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
  }

  function renderCategoryNav() {
    const nav = document.getElementById('libraryCategoryNav');
    if (!nav) return;
    const allActive = state.selectedCategories.size === 0;
    nav.innerHTML = `
      <div class="lib-cat-top">
        <button type="button" class="lib-cat-chip${allActive ? ' active' : ''}" data-lib-cat="__all">All palettes (${LIBRARY_PALETTES.length})</button>
        ${!allActive ? '<button type="button" class="tiny-action" id="libClearCats">Clear categories</button>' : ''}
      </div>
      <div class="lib-cat-groups">
        ${LIBRARY_CATEGORY_GROUPS.map(g => `
          <div class="lib-cat-group">
            <span class="micro-label">${escapeHtml(g.label.toUpperCase())}</span>
            <div class="lib-cat-row">
              ${g.categories.map(cat => `<button type="button" class="lib-cat-chip${state.selectedCategories.has(cat) ? ' active' : ''}" data-lib-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    `;
    nav.querySelectorAll('[data-lib-cat]').forEach(btn => btn.addEventListener('click', () => {
      const cat = btn.dataset.libCat;
      if (cat === '__all') {
        state.selectedCategories.clear();
      } else if (state.selectedCategories.has(cat)) {
        state.selectedCategories.delete(cat);
      } else {
        state.selectedCategories.add(cat);
      }
      renderCategoryNav();
      renderLibrary();
    }));
    document.getElementById('libClearCats')?.addEventListener('click', () => {
      state.selectedCategories.clear();
      renderCategoryNav();
      renderLibrary();
    });
  }

  function paletteCardHtml(p) {
    const isFav = state.favs.has(p.id);
    return `
      <article class="lib-card" data-lib-id="${p.id}">
        <div class="lib-swatches">
          ${p.colors.map(c => {
            const val = formatVal(c);
            const dark = rgbToHsl(hexToRgb(c)).l < 55;
            return `<button type="button" class="lib-swatch" style="background:${c};color:${dark ? '#fff' : '#171717'}" data-lib-copy="${escapeHtml(val)}" title="Copy ${escapeHtml(val)}"><span>${escapeHtml(val)}</span></button>`;
          }).join('')}
        </div>
        <div class="lib-card-body">
          <div class="lib-card-head">
            <div>
              <span class="lib-card-meta">${p.colors.length} COLORS · ${escapeHtml(p.categories.slice(0, 2).join(' / ').toUpperCase())}</span>
              <h3>${escapeHtml(p.name)}</h3>
            </div>
            <button type="button" class="lib-fav-btn${isFav ? ' active' : ''}" data-lib-fav="${p.id}" aria-label="${isFav ? 'Remove from favorites' : 'Add to favorites'}" title="Favorite">${isFav ? '♥' : '♡'}</button>
          </div>
          <div class="lib-card-actions">
            <button type="button" class="small-button" data-lib-copy-all="${p.id}">Copy all</button>
            <button type="button" class="small-button" data-lib-open="${p.id}">Open palette ↗</button>
          </div>
        </div>
      </article>
    `;
  }

  function bindCardEvents(container) {
    container.querySelectorAll('[data-lib-copy]').forEach(btn => btn.addEventListener('click', () => copy(btn.dataset.libCopy)));
    container.querySelectorAll('[data-lib-fav]').forEach(btn => btn.addEventListener('click', () => toggleFav(btn.dataset.libFav)));
    container.querySelectorAll('[data-lib-copy-all]').forEach(btn => btn.addEventListener('click', () => {
      const p = LIBRARY_PALETTES.find(x => x.id === btn.dataset.libCopyAll);
      if (p) copy(p.colors.map(c => formatVal(c)).join('\n'));
    }));
    container.querySelectorAll('[data-lib-open]').forEach(btn => btn.addEventListener('click', () => openDetailModal(btn.dataset.libOpen)));
  }

  function resetAllFilters() {
    state.search = '';
    state.selectedCategories.clear();
    state.sourceFilter = 'all';
    state.tempFilter = 'all';
    state.toneFilter = 'all';
    state.countFilter = 'all';
    state.favoritesOnly = false;
    state.recentOnly = false;
    const sInput = document.getElementById('librarySearch');
    if (sInput) sInput.value = '';
    ['librarySourceFilter', 'libraryTempFilter', 'libraryToneFilter', 'libraryCountFilter'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = 'all';
    });
    document.getElementById('libraryFavFilter')?.classList.remove('active');
    document.getElementById('libraryRecentFilter')?.classList.remove('active');
    renderCategoryNav();
    renderLibrary();
  }

  function renderLibrary() {
    const grid = document.getElementById('libraryGrid');
    const countEl = document.getElementById('libraryResultCount');
    if (!grid) return;
    const items = filteredPalettes();
    if (countEl) countEl.textContent = `${items.length} PALETTE${items.length === 1 ? '' : 'S'}`;

    if (!items.length) {
      grid.innerHTML = `
        <div class="lib-empty">
          <div class="empty-mark">✳</div>
          <h3>No matching palettes.</h3>
          <p>Try clearing a category or filter, or searching a different colour name or HEX value.</p>
          <button type="button" class="button button-dark" id="libResetEmpty">Reset filters</button>
        </div>
      `;
      document.getElementById('libResetEmpty')?.addEventListener('click', resetAllFilters);
      return;
    }

    grid.innerHTML = items.map(paletteCardHtml).join('');
    grid.querySelectorAll('.lib-card').forEach(c => c.classList.add('reveal-item'));
    observeReveals(grid, '.lib-card.reveal-item', 22, 220);
    bindCardEvents(grid);
  }

  function renderFeaturedLibrary() {
    if (!homeGrid) return;
    const countPill = document.getElementById('homeLibraryCount');
    if (countPill) countPill.textContent = `${LIBRARY_PALETTES.length} palettes total`;
    const featured = LIBRARY_PALETTES.filter(p => p.featured).slice(0, 8);
    homeGrid.innerHTML = featured.map(paletteCardHtml).join('');
    homeGrid.querySelectorAll('.lib-card').forEach(c => c.classList.add('reveal-item'));
    observeReveals(homeGrid, '.lib-card.reveal-item', 28, 220);
    bindCardEvents(homeGrid);
  }

  function renderDetailModal(id) {
    const p = LIBRARY_PALETTES.find(x => x.id === id);
    if (!p || !modal) return;
    state.activePaletteId = id;
    if (state.workingPaletteId !== id) {
      state.workingPaletteId = id;
      state.workingColors = [...p.colors];
    }
    const colors = state.workingColors;
    const isModified = colors.length !== p.colors.length || colors.some((c, i) => c !== p.colors[i]);
    const isFav = state.favs.has(p.id);
    const body = document.getElementById('libraryDetailBody');
    if (!body) return;

    const badges = [];
    if (p.colorBlindSafe) badges.push('<span class="lib-badge">Colorblind-safe</span>');
    if (p.printFriendly) badges.push('<span class="lib-badge">Print-friendly</span>');
    if (p.license) badges.push(`<span class="lib-badge">${escapeHtml(p.license)}</span>`);

    body.innerHTML = `
      <div class="lib-detail-head">
        <div>
          <span class="micro-label">${colors.length} COLORS · ${escapeHtml(p.source || 'LUMICHROME')}</span>
          <h2>${escapeHtml(p.name)}</h2>
          <p>${escapeHtml(p.description || '')}</p>
        </div>
        <div class="lib-detail-head-actions">
          ${isModified ? '<button type="button" class="small-button" id="detailResetEdits">↺ Reset edits</button>' : ''}
          <button type="button" class="small-button" id="detailAddColor" ${colors.length >= 10 ? 'disabled' : ''}>＋ Add color</button>
          <button type="button" class="small-button lib-fav-btn${isFav ? ' active' : ''}" id="detailFavBtn">${isFav ? '♥ Favorited' : '♡ Favorite'}</button>
        </div>
      </div>
      <div class="lib-detail-cats">
        ${p.categories.map(cat => `<button type="button" class="lib-cat-chip" data-detail-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`).join('')}
      </div>
      <div class="lib-detail-swatches">
        ${colors.map((c, idx) => {
          const f = colorFormats(c);
          const dark = rgbToHsl(hexToRgb(c)).l < 55;
          const labelName = (p.colorNames?.[idx] && c === p.colors[idx]) ? p.colorNames[idx] : colorName(c);
          return `
            <div class="lib-detail-swatch ${dark ? 'is-dark' : 'is-light'}" style="background:${c};color:${dark ? '#F5F3ED' : '#191919'}">
              <div class="lib-detail-swatch-tools">
                <button type="button" class="lib-swatch-tool" data-detail-edit-btn="${idx}" title="Edit color" aria-label="Edit color ${c}">${iconSlot('edit', 'sm')}</button>
                <input type="color" value="${c}" data-detail-edit="${idx}" hidden>
                <button type="button" class="lib-swatch-tool" data-detail-left="${idx}" title="Move left" aria-label="Move left" ${idx === 0 ? 'disabled' : ''}>${iconSlot('arrow-left', 'sm')}</button>
                <button type="button" class="lib-swatch-tool" data-detail-right="${idx}" title="Move right" aria-label="Move right" ${idx === colors.length - 1 ? 'disabled' : ''}>${iconSlot('arrow-right', 'sm')}</button>
                <button type="button" class="lib-swatch-tool" data-detail-remove="${idx}" title="Remove color" aria-label="Remove color" ${colors.length <= 2 ? 'disabled' : ''}>${iconSlot('close', 'sm')}</button>
              </div>
              <div class="lib-detail-swatch-id">
                <strong>${c}</strong>
                <span class="lib-detail-cname">${escapeHtml(labelName)}</span>
              </div>
              <div class="lib-detail-formats">
                <button type="button" data-detail-copy="${escapeHtml(f.HEX)}" title="Copy HEX">${escapeHtml(f.HEX)}</button>
                <button type="button" data-detail-copy="${escapeHtml(f.RGB)}" title="Copy RGB">${escapeHtml(f.RGB)}</button>
                <button type="button" data-detail-copy="${escapeHtml(f.HSL)}" title="Copy HSL">${escapeHtml(f.HSL)}</button>
                <button type="button" data-detail-copy="${escapeHtml(f.OKLCH)}" title="Copy OKLCH">${escapeHtml(f.OKLCH)}</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
      ${(p.attribution || badges.length) ? `
        <div class="lib-detail-attribution">
          ${p.attribution ? `<span>Source: ${escapeHtml(p.attribution)}</span>` : ''}
          ${badges.length ? `<div class="lib-detail-badges">${badges.join('')}</div>` : ''}
        </div>
      ` : ''}
      <div class="lib-detail-actions">
        <button type="button" class="button button-dark" id="detailBlendBtn">Send to Colour Mixer ↗</button>
        <button type="button" class="button button-dark" id="detailGradientBtn">Send to Gradient Studio ↗</button>
        <button type="button" class="button button-outline" id="detailGenBtn">Open in Generator ↗</button>
        <button type="button" class="small-button" id="detailCopyAll">Copy all (${state.format})</button>
        <button type="button" class="small-button" id="detailSaveCabinet">＋ Save to Cabinet</button>
        <button type="button" class="small-button" id="detailExportBtn">Export ↓</button>
      </div>
    `;

    body.querySelectorAll('[data-detail-copy]').forEach(b => b.addEventListener('click', () => copy(b.dataset.detailCopy)));
    body.querySelectorAll('[data-detail-edit-btn]').forEach(btn => btn.addEventListener('click', () => {
      body.querySelector(`[data-detail-edit="${btn.dataset.detailEditBtn}"]`)?.click();
    }));
    body.querySelectorAll('[data-detail-edit]').forEach(inp => inp.addEventListener('change', e => {
      const idx = Number(inp.dataset.detailEdit);
      state.workingColors[idx] = normalizeHex(e.target.value);
      renderDetailModal(id);
    }));
    body.querySelectorAll('[data-detail-left]').forEach(btn => btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.detailLeft);
      if (idx > 0) {
        [state.workingColors[idx - 1], state.workingColors[idx]] = [state.workingColors[idx], state.workingColors[idx - 1]];
        renderDetailModal(id);
      }
    }));
    body.querySelectorAll('[data-detail-right]').forEach(btn => btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.detailRight);
      if (idx < state.workingColors.length - 1) {
        [state.workingColors[idx], state.workingColors[idx + 1]] = [state.workingColors[idx + 1], state.workingColors[idx]];
        renderDetailModal(id);
      }
    }));
    body.querySelectorAll('[data-detail-remove]').forEach(btn => btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.detailRemove);
      if (state.workingColors.length > 2) {
        state.workingColors.splice(idx, 1);
        renderDetailModal(id);
      }
    }));
    document.getElementById('detailAddColor')?.addEventListener('click', () => {
      if (state.workingColors.length >= 10) return;
      const last = state.workingColors[state.workingColors.length - 1] || '#888888';
      const { r, g, b } = hexToRgb(last);
      const shift = v => Math.max(0, Math.min(255, Math.round((v + 42) % 256)));
      const nextHex = `#${[shift(r), shift(g), shift(b)].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
      state.workingColors.push(nextHex);
      renderDetailModal(id);
    });
    document.getElementById('detailResetEdits')?.addEventListener('click', () => {
      state.workingColors = [...p.colors];
      renderDetailModal(id);
    });
    body.querySelectorAll('[data-detail-cat]').forEach(b => b.addEventListener('click', () => {
      state.selectedCategories.clear();
      state.selectedCategories.add(b.dataset.detailCat);
      modal.close();
      location.hash = '#library';
      renderCategoryNav();
      renderLibrary();
    }));
    document.getElementById('detailFavBtn')?.addEventListener('click', () => toggleFav(p.id));
    document.getElementById('detailCopyAll')?.addEventListener('click', () => copy(colors.map(c => formatVal(c)).join('\n')));
    document.getElementById('detailExportBtn')?.addEventListener('click', () => {
      modal.close();
      openExportModal(colors);
    });
    document.getElementById('detailSaveCabinet')?.addEventListener('click', () => {
      modal.close();
      openSave({
        type: 'palette',
        colors: [...colors],
        method: `library · ${p.categories.slice(0, 2).join(', ')}`,
        defaultName: isModified ? `${p.name} (Edited)` : p.name,
        source: 'library',
        libraryId: p.id
      });
    });
    document.getElementById('detailGenBtn')?.addEventListener('click', () => {
      modal.close();
      onLoadToGenerator([...colors], p.name);
    });
    document.getElementById('detailBlendBtn')?.addEventListener('click', () => {
      modal.close();
      onLoadToBlender([...colors], p.name);
    });
    document.getElementById('detailGradientBtn')?.addEventListener('click', () => {
      modal.close();
      onLoadToGradient?.([...colors], p.name);
    });
    hydrateIcons(body);
  }

  function openDetailModal(id) {
    state.workingPaletteId = null;
    recordRecent(id);
    renderDetailModal(id);
    modal?.showModal();
  }

  // Controls
  if (root) {
    document.getElementById('librarySearch')?.addEventListener('input', e => {
      state.search = e.target.value;
      renderLibrary();
    });
    document.getElementById('libraryFavFilter')?.addEventListener('click', e => {
      state.favoritesOnly = !state.favoritesOnly;
      e.currentTarget.classList.toggle('active', state.favoritesOnly);
      renderLibrary();
    });
    document.getElementById('libraryRecentFilter')?.addEventListener('click', e => {
      state.recentOnly = !state.recentOnly;
      e.currentTarget.classList.toggle('active', state.recentOnly);
      renderLibrary();
    });
    document.getElementById('librarySourceFilter')?.addEventListener('change', e => {
      state.sourceFilter = e.target.value;
      renderLibrary();
    });
    document.getElementById('libraryTempFilter')?.addEventListener('change', e => {
      state.tempFilter = e.target.value;
      renderLibrary();
    });
    document.getElementById('libraryToneFilter')?.addEventListener('change', e => {
      state.toneFilter = e.target.value;
      renderLibrary();
    });
    document.getElementById('libraryCountFilter')?.addEventListener('change', e => {
      state.countFilter = e.target.value;
      renderLibrary();
    });
    document.getElementById('librarySort')?.addEventListener('change', e => {
      state.sort = e.target.value;
      renderLibrary();
    });
    document.getElementById('libraryFormat')?.addEventListener('change', e => {
      state.format = e.target.value;
      renderLibrary();
      renderFeaturedLibrary();
    });
    document.getElementById('closeLibraryDetail')?.addEventListener('click', () => modal?.close());
  }

  renderCategoryNav();
  renderLibrary();
  renderFeaturedLibrary();

  return { renderLibrary, renderFeaturedLibrary };
}
