import { clamp, normalizeHex, rgbToHex, colorFormats, colorName, randomHex } from './color.js';
import { escapeHtml, downloadBlob } from './export.js';
import { UI_ICONS } from './assets.js';
import { decodeImageFile, IMAGE_ACCEPT_ATTR } from './image-upload.js';
import { DEFAULT_GRADIENT_PRESETS } from './gradient-presets.js';
import {
  ARCHIVE_GRADIENTS,
  GRADIENT_CATEGORIES,
  GRADIENT_SORT_OPTIONS,
  getRelatedGradients,
  sortGradients,
  toStudioPreset
} from './gradient-library.js';
import {
  buildCssGradient,
  buildGradientSvg,
  renderGradientToCanvas,
  encodeGradientShareUrl,
  decodeGradientShareUrl
} from './gradient-engine.js';

const CUSTOM_PRESETS_KEY = 'lumichrome-gradient-presets';

function loadCustomPresets() {
  try { return JSON.parse(localStorage.getItem(CUSTOM_PRESETS_KEY) || '[]'); }
  catch { return []; }
}

function saveCustomPresets(list) {
  localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(list));
}

function extractImageColorsSimple(img, count = 5) {
  const c = document.createElement('canvas');
  const s = Math.min(1, 90 / Math.max(img.naturalWidth, img.naturalHeight));
  c.width = Math.max(1, Math.round(img.naturalWidth * s));
  c.height = Math.max(1, Math.round(img.naturalHeight * s));
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  const px = [];
  for (let i = 0; i < d.length; i += 8) {
    if (d[i + 3] > 100) px.push([d[i], d[i + 1], d[i + 2]]);
  }
  if (!px.length) return [];
  const centers = Array.from({ length: count }, (_, i) => [...px[Math.floor((i + 0.5) * px.length / count)]]);
  for (let it = 0; it < 8; it++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (const p of px) {
      let bi = 0, bd = Infinity;
      centers.forEach((ct, j) => {
        const dist = (p[0] - ct[0]) ** 2 + (p[1] - ct[1]) ** 2 + (p[2] - ct[2]) ** 2;
        if (dist < bd) { bd = dist; bi = j; }
      });
      sums[bi][0] += p[0]; sums[bi][1] += p[1]; sums[bi][2] += p[2]; sums[bi][3]++;
    }
    sums.forEach((sm, i) => { if (sm[3]) centers[i] = sm.slice(0, 3).map(v => v / sm[3]); });
  }
  return centers.map(ct => rgbToHex({ r: ct[0], g: ct[1], b: ct[2] }));
}

export function initGradientStudio({ openSave, toast, copy, getCabinet, onOpenInStudio }) {
  const root = document.getElementById('page-gradient');
  if (!root) return null;

  const $ = sel => document.querySelector(sel);
  const $$ = sel => [...root.querySelectorAll(sel)];

  const clone = obj => JSON.parse(JSON.stringify(obj));

  const initialPreset = DEFAULT_GRADIENT_PRESETS[3]; // Cosmic Berry
  const state = {
    type: initialPreset.type,
    angle: initialPreset.angle ?? 135,
    centerX: initialPreset.centerX ?? 50,
    centerY: initialPreset.centerY ?? 50,
    radialShape: initialPreset.radialShape || 'ellipse',
    radialSize: initialPreset.radialSize || 'farthest-corner',
    warpIntensity: initialPreset.warpIntensity ?? 42,
    warpSize: initialPreset.warpSize ?? 48,
    warpShape: 'simplex',
    preset: 'simple',
    noiseIntensity: 0,
    noiseScale: 50,
    smoothness: initialPreset.smoothness ?? 72,
    seed: 7,
    shape: 'none',
    blobComplexity: 5,
    blobSmoothness: 70,
    blobIrregularity: 35,
    canvasWidth: 1200,
    canvasHeight: 800,
    aspectLocked: true,
    bgColor: '#171717',
    transparent: false,
    cornerRadius: 16,
    exportQuality: 0.92,
    viewMode: 'edit',
    stops: clone(initialPreset.stops),
    points: clone(initialPreset.points),
    selectedStop: 0,
    selectedPoint: 0,
    zoom: 1,
    panelCollapsed: false,
    mobileTab: 'preview',
    codeTab: 'css',
    customPresets: loadCustomPresets()
  };

  let history = [clone({ ...state, customPresets: undefined })];
  let historyIdx = 0;
  let rafId = null;
  let activeDrag = null;

  function pushHistory() {
    const snap = clone({ ...state, customPresets: undefined });
    history = history.slice(0, historyIdx + 1);
    history.push(snap);
    if (history.length > 30) history.shift();
    historyIdx = history.length - 1;
    updateUndoRedoBtns();
  }

  function applySnapshot(snap) {
    Object.assign(state, clone(snap));
    syncControls();
    renderAll(false);
  }

  function updateUndoRedoBtns() {
    const u = $('#gradUndo'), r = $('#gradRedo');
    if (u) u.disabled = historyIdx <= 0;
    if (r) r.disabled = historyIdx >= history.length - 1;
  }

  function ensurePoints() {
    if (!state.points?.length) {
      state.points = state.stops.map((s, i, a) => ({
        x: clamp(0.15 + (i / Math.max(1, a.length - 1)) * 0.7, 0.1, 0.9),
        y: i % 2 === 0 ? 0.3 : 0.7,
        hex: s.hex,
        alpha: s.alpha ?? 100,
        radius: 0.55,
        strength: 1.0
      }));
    }
  }

  function scheduleCanvasRender(fast = false) {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      const canvas = $('#gradCanvas');
      if (!canvas) return;
      const isProcedural = state.type === 'warp' || state.type === 'mesh';
      const maxDim = isProcedural ? (fast ? 260 : 560) : 960;
      renderGradientToCanvas(canvas, state, { maxDim });
      renderHandles();
    });
  }

  function renderHandles() {
    const overlay = $('#gradHandles');
    if (!overlay) return;
    overlay.innerHTML = '';

    if (state.type === 'linear') {
      const rad = (state.angle - 90) * Math.PI / 180;
      const x1 = 50 - Math.cos(rad) * 32, y1 = 50 - Math.sin(rad) * 32;
      const x2 = 50 + Math.cos(rad) * 32, y2 = 50 + Math.sin(rad) * 32;
      overlay.innerHTML = `
        <svg class="grad-guide-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgba(255,255,255,0.8)" stroke-width="0.6" stroke-dasharray="1.5 1.5"/></svg>
        <button type="button" class="grad-handle" style="left:${x1}%;top:${y1}%;background:${state.stops[0]?.hex || '#fff'}" data-handle="linear-start" title="Drag start direction"></button>
        <button type="button" class="grad-handle" style="left:${x2}%;top:${y2}%;background:${state.stops.at(-1)?.hex || '#000'}" data-handle="linear-end" title="Drag end direction"></button>
      `;
    } else if (state.type === 'radial' || state.type === 'conic') {
      const cx = state.centerX, cy = state.centerY;
      const rad = (state.angle - 90) * Math.PI / 180;
      const ax = clamp(cx + Math.cos(rad) * 24, 5, 95);
      const ay = clamp(cy + Math.sin(rad) * 24, 5, 95);
      overlay.innerHTML = `
        ${state.type === 'conic' ? `<svg class="grad-guide-svg" viewBox="0 0 100 100" preserveAspectRatio="none"><line x1="${cx}" y1="${cy}" x2="${ax}" y2="${ay}" stroke="rgba(255,255,255,0.85)" stroke-width="0.6"/></svg>` : ''}
        <button type="button" class="grad-handle is-selected" style="left:${cx}%;top:${cy}%;background:${state.stops[0]?.hex || '#fff'}" data-handle="center" title="Drag center position"></button>
        ${state.type === 'conic' ? `<button type="button" class="grad-handle" style="left:${ax}%;top:${ay}%;background:${state.stops.at(-1)?.hex || '#fff'}" data-handle="conic-angle" title="Drag rotation angle"></button>` : ''}
      `;
    } else {
      ensurePoints();
      overlay.innerHTML = state.points.map((pt, idx) => `
        <button type="button" class="grad-handle${idx === state.selectedPoint ? ' is-selected' : ''}" style="left:${pt.x * 100}%;top:${pt.y * 100}%;background:${pt.hex}" data-point-idx="${idx}" title="Drag point ${idx + 1} · Right-click to remove"></button>
      `).join('');
    }
  }

  function renderStopsEditor() {
    const list = $('#gradStopsList');
    if (!list) return;
    list.innerHTML = state.stops.map((st, i) => `
      <div class="grad-stop-row${i === state.selectedStop ? ' active' : ''}" data-stop-row="${i}">
        <div class="grad-stop-top">
          <input type="color" class="grad-stop-color" value="${normalizeHex(st.hex) || '#3157D5'}" data-stop-color="${i}" aria-label="Stop ${i + 1} color">
          <input type="text" class="grad-stop-hex" value="${st.hex}" maxlength="9" data-stop-hex="${i}" aria-label="Stop ${i + 1} HEX">
          <button type="button" class="grad-mini-btn${st.locked ? ' active' : ''}" data-stop-lock="${i}" data-tip="${st.locked ? 'Unlock stop' : 'Lock stop'}" aria-label="${st.locked ? 'Unlock' : 'Lock'}">${st.locked ? UI_ICONS.lock : UI_ICONS.unlock}</button>
          <button type="button" class="grad-mini-btn" data-stop-dup="${i}" data-tip="Duplicate stop" aria-label="Duplicate stop">${UI_ICONS.copy}</button>
          ${state.stops.length > 2 ? `<button type="button" class="grad-mini-btn" data-stop-del="${i}" data-tip="Remove stop" aria-label="Remove stop">${UI_ICONS.trash}</button>` : ''}
        </div>
        <div class="grad-stop-sliders">
          <label class="grad-stop-slider"><span>Pos</span><input type="range" min="0" max="100" value="${Math.round(st.pos)}" data-stop-pos-range="${i}" aria-label="Stop ${i + 1} position slider"><output data-stop-pos-out="${i}">${Math.round(st.pos)}%</output></label>
          <label class="grad-stop-slider"><span>Alpha</span><input type="range" min="0" max="100" value="${Math.round(st.alpha ?? 100)}" data-stop-alpha-range="${i}" aria-label="Stop ${i + 1} opacity slider"><output data-stop-alpha-out="${i}">${Math.round(st.alpha ?? 100)}%</output></label>
        </div>
      </div>
    `).join('');

    list.querySelectorAll('[data-stop-row]').forEach(row => {
      row.draggable = true;
      row.addEventListener('click', () => {
        state.selectedStop = Number(row.dataset.stopRow);
        list.querySelectorAll('[data-stop-row]').forEach(r => r.classList.toggle('active', r === row));
        renderSelectedStopInfo();
      });
      row.addEventListener('dragstart', e => {
        e.dataTransfer?.setData('text/plain', row.dataset.stopRow);
        row.classList.add('is-dragging');
      });
      row.addEventListener('dragend', () => row.classList.remove('is-dragging'));
      row.addEventListener('dragover', e => e.preventDefault());
      row.addEventListener('drop', e => {
        e.preventDefault();
        const from = Number(e.dataTransfer?.getData('text/plain'));
        const to = Number(row.dataset.stopRow);
        if (!Number.isFinite(from) || !Number.isFinite(to) || from === to) return;
        const [moved] = state.stops.splice(from, 1);
        state.stops.splice(to, 0, moved);
        if (state.points?.length > Math.max(from, to)) {
          const [movedPt] = state.points.splice(from, 1);
          state.points.splice(to, 0, movedPt);
        }
        state.selectedStop = to;
        pushHistory();
        renderAll(false);
      });
    });
    list.querySelectorAll('[data-stop-color]').forEach(inp => inp.addEventListener('input', e => {
      const i = Number(e.target.dataset.stopColor);
      const hex = e.target.value.toUpperCase();
      state.stops[i].hex = hex;
      const hexField = list.querySelector(`[data-stop-hex="${i}"]`);
      if (hexField) hexField.value = hex;
      if (state.points[i]) state.points[i].hex = hex;
      scheduleCanvasRender(true);
      renderSelectedStopInfo();
      renderCodeExport();
    }));
    list.querySelectorAll('[data-stop-color]').forEach(inp => inp.addEventListener('change', () => { pushHistory(); renderStopsEditor(); }));
    list.querySelectorAll('[data-stop-hex]').forEach(inp => inp.addEventListener('input', e => {
      const i = Number(e.target.dataset.stopHex);
      const h = normalizeHex(e.target.value);
      if (!h) return;
      state.stops[i].hex = h;
      const colField = list.querySelector(`[data-stop-color="${i}"]`);
      if (colField) colField.value = h;
      if (state.points[i]) state.points[i].hex = h;
      scheduleCanvasRender(true);
      renderSelectedStopInfo();
      renderCodeExport();
    }));
    list.querySelectorAll('[data-stop-hex]').forEach(inp => inp.addEventListener('change', e => {
      const i = Number(e.target.dataset.stopHex);
      const h = normalizeHex(e.target.value);
      if (!h) { e.target.value = state.stops[i].hex; return toast('Invalid HEX'); }
      state.stops[i].hex = h;
      if (state.points[i]) state.points[i].hex = h;
      pushHistory();
      renderAll(false);
    }));
    list.querySelectorAll('[data-stop-pos-range]').forEach(inp => inp.addEventListener('input', e => {
      const i = Number(e.target.dataset.stopPosRange);
      const val = clamp(Number(e.target.value) || 0, 0, 100);
      state.stops[i].pos = val;
      if (state.points[i]) state.points[i].x = clamp(0.08 + (val / 100) * 0.84, 0.04, 0.96);
      const out = list.querySelector(`[data-stop-pos-out="${i}"]`);
      if (out) out.textContent = `${val}%`;
      scheduleCanvasRender(true);
      renderCodeExport();
    }));
    list.querySelectorAll('[data-stop-pos-range]').forEach(inp => inp.addEventListener('change', pushHistory));
    list.querySelectorAll('[data-stop-alpha-range]').forEach(inp => inp.addEventListener('input', e => {
      const i = Number(e.target.dataset.stopAlphaRange);
      const val = clamp(Number(e.target.value) || 0, 0, 100);
      state.stops[i].alpha = val;
      if (state.points[i]) state.points[i].alpha = val;
      const out = list.querySelector(`[data-stop-alpha-out="${i}"]`);
      if (out) out.textContent = `${val}%`;
      scheduleCanvasRender(true);
      renderCodeExport();
    }));
    list.querySelectorAll('[data-stop-alpha-range]').forEach(inp => inp.addEventListener('change', pushHistory));
    list.querySelectorAll('[data-stop-lock]').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation();
      const i = Number(btn.dataset.stopLock);
      state.stops[i].locked = !state.stops[i].locked;
      renderStopsEditor();
    }));
    list.querySelectorAll('[data-stop-dup]').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation();
      const i = Number(btn.dataset.stopDup);
      const copyStop = clone(state.stops[i]);
      copyStop.pos = clamp(copyStop.pos + 5, 0, 100);
      state.stops.splice(i + 1, 0, copyStop);
      if (state.points?.[i]) {
        const copyPt = clone(state.points[i]);
        copyPt.x = clamp(copyPt.x + 0.06, 0.05, 0.95);
        state.points.splice(i + 1, 0, copyPt);
      }
      pushHistory();
      renderAll(false);
    }));
    list.querySelectorAll('[data-stop-del]').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation();
      if (state.stops.length <= 2) return;
      const i = Number(btn.dataset.stopDel);
      state.stops.splice(i, 1);
      if (state.points?.length > i) state.points.splice(i, 1);
      state.selectedStop = clamp(state.selectedStop, 0, state.stops.length - 1);
      state.selectedPoint = clamp(state.selectedPoint, 0, Math.max(0, state.points.length - 1));
      pushHistory();
      renderAll(false);
    }));
    renderSelectedStopInfo();
  }

  function renderSelectedStopInfo() {
    const info = $('#gradStopReadout');
    if (!info) return;
    const st = state.stops[state.selectedStop];
    if (!st) return;
    const f = colorFormats(st.hex);
    info.innerHTML = `<span>${escapeHtml(colorName(st.hex))}</span><code>${escapeHtml(f.RGB)}</code><code>${escapeHtml(f.HSL)}</code><code>${escapeHtml(f.OKLCH)}</code>`;
  }

  function renderPointControls() {
    const box = $('#gradPointInspector');
    if (!box) return;
    const show = state.type === 'warp' || state.type === 'mesh';
    box.classList.toggle('hidden', !show);
    if (!show) return;
    ensurePoints();
    const pt = state.points[clamp(state.selectedPoint, 0, state.points.length - 1)];
    if (!pt) return;
    box.innerHTML = `
      <div class="grad-prop-head"><span class="micro-label">SELECTED POINT #${state.selectedPoint + 1}</span>${state.points.length > 2 ? `<button type="button" class="tiny-action" id="gradRemovePoint">Remove point</button>` : ''}</div>
      <div class="grad-point-row">
        <input type="color" id="gradPtColor" value="${normalizeHex(pt.hex) || '#3157D5'}" aria-label="Point color">
        <label>Radius <input type="range" id="gradPtRadius" min="20" max="95" value="${Math.round((pt.radius ?? 0.55) * 100)}"></label>
        <label>Strength <input type="range" id="gradPtStrength" min="30" max="200" value="${Math.round((pt.strength ?? 1) * 100)}"></label>
      </div>
    `;
    $('#gradPtColor')?.addEventListener('input', e => {
      const hex = e.target.value.toUpperCase();
      pt.hex = hex;
      if (state.stops[state.selectedPoint]) state.stops[state.selectedPoint].hex = hex;
      scheduleCanvasRender(true);
      renderStopsEditor();
      renderCodeExport();
    });
    $('#gradPtRadius')?.addEventListener('input', e => {
      pt.radius = Number(e.target.value) / 100;
      scheduleCanvasRender(true);
    });
    $('#gradPtStrength')?.addEventListener('input', e => {
      pt.strength = Number(e.target.value) / 100;
      scheduleCanvasRender(true);
    });
    $('#gradRemovePoint')?.addEventListener('click', () => {
      if (state.points.length <= 2) return;
      state.points.splice(state.selectedPoint, 1);
      state.selectedPoint = clamp(state.selectedPoint, 0, state.points.length - 1);
      pushHistory();
      renderAll(false);
    });
  }

  const FAV_KEY = 'lumichrome-grad-favs';
  const loadGradFavs = () => {
    try { return new Set(JSON.parse(localStorage.getItem(FAV_KEY) || '[]')); }
    catch { return new Set(); }
  };
  const archive = {
    search: '',
    sort: 'recommended',
    category: 'All',
    type: 'all',
    temperature: 'all',
    stops: 'all',
    favOnly: false,
    favorites: loadGradFavs(),
    randomMap: new Map(ARCHIVE_GRADIENTS.map(g => [g.id, Math.random()])),
    batchSize: 36,
    visibleCount: 36,
    activeId: null,
    observer: null
  };

  function allArchiveEntries() {
    const customMapped = state.customPresets.map((p, idx) => ({
      id: p.id,
      name: p.name,
      type: p.type || 'linear',
      category: 'Custom Presets',
      tags: ['custom', p.type || 'linear'],
      mood: ['custom'],
      stops: p.stops,
      points: p.points || null,
      angle: p.angle ?? 135,
      centerX: p.centerX ?? 50,
      centerY: p.centerY ?? 50,
      radialShape: p.radialShape || 'ellipse',
      radialSize: p.radialSize || 'farthest-corner',
      warpIntensity: p.warpIntensity ?? 42,
      warpSize: p.warpSize ?? 48,
      noiseIntensity: p.noiseIntensity ?? 6,
      smoothness: p.smoothness ?? 75,
      repeating: Boolean(p.repeating),
      dominantHex: p.stops[0]?.hex || '#3157D5',
      secondaryHex: p.stops[p.stops.length - 1]?.hex || '#171717',
      dominantHue: 220,
      avgSaturation: 50,
      avgLightness: 50,
      temperature: 'neutral',
      tempScore: 1,
      colorCount: p.stops.length,
      orderIdx: 10000 + idx
    }));
    return [...customMapped, ...ARCHIVE_GRADIENTS];
  }

  function filteredArchive() {
    const q = archive.search.trim().toLowerCase();
    const list = allArchiveEntries().filter(g => {
      if (archive.favOnly && !archive.favorites.has(g.id)) return false;
      if (archive.category !== 'All' && g.category !== archive.category) return false;
      if (archive.type !== 'all' && g.type !== archive.type) return false;
      if (archive.temperature !== 'all' && g.temperature !== archive.temperature) return false;
      if (archive.stops === '2' && g.colorCount !== 2) return false;
      if (archive.stops === '3' && g.colorCount !== 3) return false;
      if (archive.stops === '4' && g.colorCount < 4) return false;
      if (!q) return true;
      if (g.name.toLowerCase().includes(q)) return true;
      if (g.category.toLowerCase().includes(q)) return true;
      if (g.tags.some(t => t.toLowerCase().includes(q))) return true;
      if (g.stops.some(s => s.hex.toLowerCase().includes(q))) return true;
      return false;
    });
    return sortGradients(list, archive.sort, archive.randomMap);
  }

  function applyArchiveGradient(entry) {
    const p = toStudioPreset(entry);
    state.type = ['linear', 'radial', 'conic', 'warp', 'mesh'].includes(p.type)
      ? p.type
      : (p.type === 'repeating-radial' ? 'radial' : p.type === 'repeating-conic' ? 'conic' : 'linear');
    state.repeating = Boolean(p.repeating || String(entry.type).startsWith('repeating-'));
    state.angle = p.angle ?? 135;
    state.centerX = p.centerX ?? 50;
    state.centerY = p.centerY ?? 50;
    state.radialShape = p.radialShape || 'ellipse';
    state.radialSize = p.radialSize || 'farthest-corner';
    state.warpIntensity = p.warpIntensity ?? 42;
    state.warpSize = p.warpSize ?? 48;
    state.noiseIntensity = p.noiseIntensity ?? 6;
    state.smoothness = p.smoothness ?? 75;
    state.stops = clone(p.stops);
    state.points = clone(p.points);
    state.selectedStop = 0;
    state.selectedPoint = 0;
    archive.activeId = entry.id;
    pushHistory();
    syncControls();
    renderAll(false);
    renderRelatedGradients(entry);
    toast(`Loaded "${entry.name}" into Gradient Studio.`);
  }

  function renderRelatedGradients(entry) {
    const box = $('#gradRelatedBox');
    const grid = $('#gradRelatedGrid');
    if (!box || !grid) return;
    if (!entry) {
      box.classList.add('hidden');
      return;
    }
    const related = getRelatedGradients(entry, 6);
    box.classList.toggle('hidden', !related.length);
    grid.innerHTML = related.map(pr => {
      const bg = buildCssGradient({ ...state, ...pr, bgColor: '#171717' });
      return `
        <button type="button" class="grad-related-card" data-grad-related="${escapeHtml(pr.id)}">
          <div class="grad-related-thumb" style="background:${bg}"></div>
          <span>${escapeHtml(pr.name)}</span>
        </button>
      `;
    }).join('');
    grid.querySelectorAll('[data-grad-related]').forEach(btn => {
      btn.addEventListener('click', () => {
        const found = ARCHIVE_GRADIENTS.find(x => x.id === btn.dataset.gradRelated);
        if (found) applyArchiveGradient(found);
      });
    });
  }

  function gradCardHtml(pr) {
    const bg = buildCssGradient({ ...state, ...pr, bgColor: '#171717' });
    const isFav = archive.favorites.has(pr.id);
    const typeLabel = pr.type.replace('repeating-', 'rep-');
    return `
      <article class="grad-preset-card" data-grad-preset="${escapeHtml(pr.id)}">
        <div class="grad-preset-thumb" style="background:${bg}">
          <div class="grad-card-overlay-actions">
            <button type="button" class="grad-card-btn${isFav ? ' is-fav' : ''}" data-grad-fav="${escapeHtml(pr.id)}" title="Favorite" aria-label="Favorite ${escapeHtml(pr.name)}">♥</button>
            <button type="button" class="grad-card-btn" data-grad-css="${escapeHtml(pr.id)}" title="Copy CSS" aria-label="Copy CSS for ${escapeHtml(pr.name)}">CSS</button>
          </div>
        </div>
        <div class="grad-preset-meta">
          <div class="grad-preset-top">
            <span>${escapeHtml(pr.category)}</span>
            <b>${escapeHtml(typeLabel)} · ${pr.colorCount}</b>
          </div>
          <strong>${escapeHtml(pr.name)}</strong>
          <div class="grad-preset-tags">${pr.tags.slice(0, 3).map(t => `<i>${escapeHtml(t)}</i>`).join('')}</div>
        </div>
      </article>
    `;
  }

  function renderPresets(resetBatch = true) {
    const grid = $('#gradPresetGrid');
    const countEl = $('#gradLibCount');
    const loadMoreBtn = $('#gradLibLoadMore');
    if (!grid) return;

    if (resetBatch) archive.visibleCount = archive.batchSize;
    const all = filteredArchive();
    if (countEl) countEl.textContent = `${all.length} GRADIENT${all.length === 1 ? '' : 'S'}`;

    if (!all.length) {
      grid.innerHTML = `<div class="grad-archive-empty"><p>No gradients match your filters.</p><button type="button" class="small-button" id="gradLibEmptyReset">Reset filters</button></div>`;
      loadMoreBtn?.classList.add('hidden');
      $('#gradLibEmptyReset')?.addEventListener('click', () => {
        archive.search = '';
        archive.category = 'All';
        archive.type = 'all';
        archive.temperature = 'all';
        archive.stops = 'all';
        archive.favOnly = false;
        if ($('#gradLibSearch')) $('#gradLibSearch').value = '';
        if ($('#gradLibCategory')) $('#gradLibCategory').value = 'All';
        if ($('#gradLibType')) $('#gradLibType').value = 'all';
        if ($('#gradLibTemp')) $('#gradLibTemp').value = 'all';
        if ($('#gradLibStops')) $('#gradLibStops').value = 'all';
        $('#gradLibFavOnly')?.classList.remove('active');
        renderPresets(true);
      });
      return;
    }

    const slice = all.slice(0, archive.visibleCount);
    grid.innerHTML = slice.map(gradCardHtml).join('');
    loadMoreBtn?.classList.toggle('hidden', archive.visibleCount >= all.length);

    grid.querySelectorAll('[data-grad-fav]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const id = btn.dataset.gradFav;
        if (archive.favorites.has(id)) archive.favorites.delete(id);
        else archive.favorites.add(id);
        localStorage.setItem(FAV_KEY, JSON.stringify([...archive.favorites]));
        btn.classList.toggle('is-fav', archive.favorites.has(id));
      });
    });

    grid.querySelectorAll('[data-grad-css]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const entry = allArchiveEntries().find(x => x.id === btn.dataset.gradCss);
        if (entry) copy(`background: ${buildCssGradient({ ...state, ...entry, bgColor: '#171717' })};`);
      });
    });

    grid.querySelectorAll('[data-grad-preset]').forEach(card => {
      card.addEventListener('click', () => {
        const entry = allArchiveEntries().find(x => x.id === card.dataset.gradPreset);
        if (entry) {
          applyArchiveGradient(entry);
          onOpenInStudio?.();
        }
      });
    });

    const quickGrid = $('#gradQuickPresetGrid');
    if (quickGrid) {
      const quickList = [...DEFAULT_GRADIENT_PRESETS.slice(0, 6), ...state.customPresets.slice(0, 6)];
      quickGrid.innerHTML = quickList.map(pr => {
        const bg = buildCssGradient({ ...state, ...pr, bgColor: '#171717' });
        return `
          <button type="button" class="grad-preset-card" data-grad-quick="${escapeHtml(pr.id)}">
            <div class="grad-preset-thumb" style="background:${bg}"></div>
            <div class="grad-preset-meta"><span>${escapeHtml(pr.category || 'Studio')}</span><strong>${escapeHtml(pr.name)}</strong></div>
          </button>
        `;
      }).join('');
      quickGrid.querySelectorAll('[data-grad-quick]').forEach(btn => {
        btn.addEventListener('click', () => {
          const entry = allArchiveEntries().find(x => x.id === btn.dataset.gradQuick);
          if (entry) applyArchiveGradient(entry);
        });
      });
    }
  }

  const sortSel = $('#gradLibSort');
  if (sortSel) {
    sortSel.innerHTML = GRADIENT_SORT_OPTIONS.map(o => `<option value="${o.id}">${escapeHtml(o.label)}</option>`).join('');
    sortSel.addEventListener('change', e => {
      archive.sort = e.target.value;
      if (archive.sort === 'random') archive.randomMap = new Map(allArchiveEntries().map(g => [g.id, Math.random()]));
      renderPresets(true);
    });
  }
  const catSel = $('#gradLibCategory');
  if (catSel) {
    catSel.innerHTML = GRADIENT_CATEGORIES.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c === 'All' ? 'All collections' : c)}</option>`).join('');
    catSel.addEventListener('change', e => { archive.category = e.target.value; renderPresets(true); });
  }
  let searchTimer = 0;
  $('#gradLibSearch')?.addEventListener('input', e => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { archive.search = e.target.value; renderPresets(true); }, 160);
  });
  $('#gradLibType')?.addEventListener('change', e => { archive.type = e.target.value; renderPresets(true); });
  $('#gradLibTemp')?.addEventListener('change', e => { archive.temperature = e.target.value; renderPresets(true); });
  $('#gradLibStops')?.addEventListener('change', e => { archive.stops = e.target.value; renderPresets(true); });
  $('#gradLibFavOnly')?.addEventListener('click', e => {
    archive.favOnly = !archive.favOnly;
    e.currentTarget.classList.toggle('active', archive.favOnly);
    e.currentTarget.setAttribute('aria-pressed', String(archive.favOnly));
    renderPresets(true);
  });
  $('#gradLibClearFilters')?.addEventListener('click', () => {
    archive.search = '';
    archive.category = 'All';
    archive.type = 'all';
    archive.temperature = 'all';
    archive.stops = 'all';
    archive.favOnly = false;
    if ($('#gradLibSearch')) $('#gradLibSearch').value = '';
    if ($('#gradLibCategory')) $('#gradLibCategory').value = 'All';
    if ($('#gradLibType')) $('#gradLibType').value = 'all';
    if ($('#gradLibTemp')) $('#gradLibTemp').value = 'all';
    if ($('#gradLibStops')) $('#gradLibStops').value = 'all';
    $('#gradLibFavOnly')?.classList.remove('active');
    renderPresets(true);
  });
  $('#gradLibLoadMore')?.addEventListener('click', () => {
    archive.visibleCount += archive.batchSize;
    renderPresets(false);
  });
  const sentinel = $('#gradLibSentinel');
  if (sentinel && 'IntersectionObserver' in window) {
    archive.observer = new IntersectionObserver(entries => {
      if (entries.some(en => en.isIntersecting)) {
        const total = filteredArchive().length;
        if (archive.visibleCount < total) {
          archive.visibleCount += archive.batchSize;
          renderPresets(false);
        }
      }
    }, { rootMargin: '160px' });
    archive.observer.observe(sentinel);
  }

  function renderCodeExport() {
    const pre = $('#gradCodePreview');
    if (!pre) return;
    const css = buildCssGradient(state);
    const radiusRule = state.cornerRadius > 0 ? `\n  border-radius: ${Math.round(state.cornerRadius)}px;` : '';
    if (state.codeTab === 'css') {
      pre.textContent = `.lumichrome-gradient {\n  background: ${state.transparent ? 'transparent' : (state.stops[0]?.hex || state.bgColor)};\n  background: ${css};${radiusRule}\n}`;
    } else if (state.codeTab === 'vars') {
      pre.textContent = `:root {\n${state.stops.map((s, i) => `  --grad-stop-${i + 1}: ${s.hex};`).join('\n')}\n  --grad-bg: ${css};\n  --grad-radius: ${Math.round(state.cornerRadius)}px;\n}`;
    } else if (state.codeTab === 'html') {
      pre.textContent = `<div class="lumichrome-gradient" style="width:100%;min-height:420px;background:${css};${state.cornerRadius > 0 ? `border-radius:${Math.round(state.cornerRadius)}px;` : ''}"></div>`;
    } else if (state.codeTab === 'svg') {
      pre.textContent = buildGradientSvg(state);
    } else {
      pre.textContent = JSON.stringify({
        type: state.type,
        preset: state.preset,
        warpShape: state.warpShape,
        angle: state.angle,
        center: [state.centerX, state.centerY],
        stops: state.stops,
        points: state.points,
        warpIntensity: state.warpIntensity,
        warpSize: state.warpSize,
        noiseIntensity: state.noiseIntensity,
        cornerRadius: state.cornerRadius,
        transparent: state.transparent,
        bgColor: state.bgColor,
        canvas: [state.canvasWidth, state.canvasHeight]
      }, null, 2);
    }
  }

  function syncControls() {
    if ($('#gradPreset')) $('#gradPreset').value = state.preset || 'simple';
    $('#gradType').value = state.type;
    $('#gradAngle').value = state.angle;
    $('#gradAngleOut').textContent = `${Math.round(state.angle)}°`;
    $('#gradCenterX').value = state.centerX;
    $('#gradCenterY').value = state.centerY;
    $('#gradRadialShape').value = state.radialShape;
    $('#gradRadialSize').value = state.radialSize;
    if ($('#gradWarpShape')) $('#gradWarpShape').value = state.warpShape || 'simplex';
    $('#gradWarpIntensity').value = state.warpIntensity;
    $('#gradWarpIntensityOut').textContent = `${state.warpIntensity}%`;
    $('#gradWarpSize').value = state.warpSize;
    $('#gradWarpSizeOut').textContent = `${state.warpSize}%`;
    $('#gradNoiseIntensity').value = state.noiseIntensity;
    $('#gradNoiseIntensityOut').textContent = `${state.noiseIntensity}%`;
    $('#gradSmoothness').value = state.smoothness;
    if ($('#gradSmoothnessOut')) $('#gradSmoothnessOut').textContent = `${state.smoothness}%`;
    $('#gradShape').value = state.shape;
    if ($('#gradBlobComplexity')) {
      $('#gradBlobComplexity').value = state.blobComplexity ?? 5;
      $('#gradBlobComplexityOut').textContent = String(state.blobComplexity ?? 5);
    }
    if ($('#gradBlobSmoothness')) {
      $('#gradBlobSmoothness').value = state.blobSmoothness ?? 70;
      $('#gradBlobSmoothnessOut').textContent = `${state.blobSmoothness ?? 70}%`;
    }
    if ($('#gradBlobIrregularity')) {
      $('#gradBlobIrregularity').value = state.blobIrregularity ?? 35;
      $('#gradBlobIrregularityOut').textContent = `${state.blobIrregularity ?? 35}%`;
    }
    $('#gradWidth').value = state.canvasWidth;
    $('#gradHeight').value = state.canvasHeight;
    $('#gradBgColor').value = state.bgColor;
    $('#gradTransparent').checked = state.transparent;
    $('#gradRadius').value = state.cornerRadius;

    const lockBtn = $('#gradAspectLock');
    if (lockBtn) {
      lockBtn.classList.toggle('active', state.aspectLocked);
      lockBtn.setAttribute('aria-pressed', String(state.aspectLocked));
      lockBtn.innerHTML = state.aspectLocked ? UI_ICONS.lock : UI_ICONS.unlock;
    }

    const wsEl = $('#gradWorkspace');
    if (wsEl) wsEl.dataset.viewMode = state.viewMode || 'edit';
    $$('[data-grad-view]').forEach(btn => {
      const active = btn.dataset.gradView === (state.viewMode || 'edit');
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    $('#gradLinearGroup')?.classList.toggle('hidden', state.type !== 'linear' && state.type !== 'conic');
    $('#gradRadialGroup')?.classList.toggle('hidden', state.type !== 'radial' && state.type !== 'conic');
    $('#gradWarpGroup')?.classList.toggle('hidden', state.type !== 'warp' && state.type !== 'mesh');
    $('#gradBlobGroup')?.classList.toggle('hidden', state.shape !== 'blob');

    const stage = $('#gradCanvasStage');
    if (stage) {
      stage.style.aspectRatio = `${state.canvasWidth} / ${state.canvasHeight}`;
      stage.style.transform = `scale(${state.zoom})`;
      stage.classList.toggle('is-transparent', Boolean(state.transparent) || state.shape !== 'none');
    }
  }

  function syncCabinetImport() {
    const sel = $('#gradImportCabinet');
    if (!sel) return;
    const palettes = (getCabinet?.() || []).filter(x => x.type === 'palette' && x.colors?.length >= 2);
    sel.innerHTML = `<option value="">Import from Cabinet…</option>` +
      palettes.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${p.colors.length})</option>`).join('');
  }

  function renderAll(fast = false) {
    syncControls();
    renderStopsEditor();
    renderPointControls();
    renderCodeExport();
    syncCabinetImport();
    scheduleCanvasRender(fast);
    updateUndoRedoBtns();
  }

  // Canvas pointer & hover interactions
  const stage = $('#gradCanvasStage');
  stage?.addEventListener('pointerenter', () => stage.classList.add('is-hovering'));
  stage?.addEventListener('pointerleave', () => { if (!activeDrag) stage.classList.remove('is-hovering'); });
  stage?.addEventListener('pointerdown', e => {
    if (state.viewMode === 'preview') return;
    const handle = e.target.closest('.grad-handle');
    if (!handle) return;
    e.preventDefault();
    stage.classList.add('is-dragging');
    stage.setPointerCapture(e.pointerId);
    if (handle.dataset.pointIdx !== undefined) {
      state.selectedPoint = Number(handle.dataset.pointIdx);
      activeDrag = { kind: 'point', idx: state.selectedPoint };
      renderPointControls();
    } else {
      activeDrag = { kind: handle.dataset.handle };
    }
  });

  stage?.addEventListener('pointermove', e => {
    if (!activeDrag) return;
    const rect = stage.getBoundingClientRect();
    const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp((e.clientY - rect.top) / rect.height, 0, 1);

    if (activeDrag.kind === 'point') {
      state.points[activeDrag.idx].x = nx;
      state.points[activeDrag.idx].y = ny;
    } else if (activeDrag.kind === 'center') {
      state.centerX = Math.round(nx * 100);
      state.centerY = Math.round(ny * 100);
    } else if (activeDrag.kind === 'linear-end' || activeDrag.kind === 'linear-start' || activeDrag.kind === 'conic-angle') {
      const cx = activeDrag.kind === 'conic-angle' ? state.centerX / 100 : 0.5;
      const cy = activeDrag.kind === 'conic-angle' ? state.centerY / 100 : 0.5;
      let deg = (Math.atan2(nx - cx, -(ny - cy)) * 180 / Math.PI + 360) % 360;
      if (activeDrag.kind === 'linear-start') deg = (deg + 180) % 360;
      state.angle = Math.round(deg);
    }
    syncControls();
    scheduleCanvasRender(true);
    renderCodeExport();
  });

  ['pointerup', 'pointercancel'].forEach(evt => stage?.addEventListener(evt, () => {
    stage?.classList.remove('is-dragging');
    if (!activeDrag) return;
    activeDrag = null;
    pushHistory();
    scheduleCanvasRender(false);
  }));

  stage?.addEventListener('dblclick', e => {
    if (state.type !== 'warp' && state.type !== 'mesh') return;
    const rect = stage.getBoundingClientRect();
    const nx = clamp((e.clientX - rect.left) / rect.width, 0.05, 0.95);
    const ny = clamp((e.clientY - rect.top) / rect.height, 0.05, 0.95);
    const hex = rgbToHex({ r: Math.random() * 255, g: Math.random() * 255, b: Math.random() * 255 });
    state.points.push({ x: nx, y: ny, hex, alpha: 100, radius: 0.55, strength: 1 });
    state.selectedPoint = state.points.length - 1;
    pushHistory();
    renderAll(false);
    toast('Added gradient point.');
  });

  stage?.addEventListener('contextmenu', e => {
    const handle = e.target.closest('[data-point-idx]');
    if (!handle || state.points.length <= 2) return;
    e.preventDefault();
    const idx = Number(handle.dataset.pointIdx);
    state.points.splice(idx, 1);
    state.selectedPoint = clamp(state.selectedPoint, 0, state.points.length - 1);
    pushHistory();
    renderAll(false);
  });

  // Preview / Edit toggle
  $$('[data-grad-view]').forEach(btn => btn.addEventListener('click', () => {
    state.viewMode = btn.dataset.gradView === 'preview' ? 'preview' : 'edit';
    syncControls();
  }));

  // Preset & Control bindings
  const applyPresetBehavior = presetId => {
    state.preset = presetId;
    ensurePoints();
    if (presetId === 'simple') {
      state.smoothness = 72;
      state.warpIntensity = 28;
      state.warpSize = 48;
      if (state.type === 'mesh') state.type = 'warp';
    } else if (presetId === 'sharp-bezier') {
      state.type = 'warp';
      state.smoothness = 26;
      state.warpIntensity = 64;
      state.warpSize = 62;
    } else if (presetId === 'soft-bezier') {
      state.type = 'warp';
      state.smoothness = 92;
      state.warpIntensity = 38;
      state.warpSize = 36;
    } else if (presetId === 'static-mesh') {
      state.type = 'mesh';
      state.smoothness = 78;
      state.warpIntensity = 0;
    }
    pushHistory();
    renderAll(false);
  };
  $('#gradPreset')?.addEventListener('change', e => applyPresetBehavior(e.target.value));
  $('#gradType')?.addEventListener('change', e => { state.type = e.target.value; ensurePoints(); pushHistory(); renderAll(false); });
  $('#gradWarpShape')?.addEventListener('change', e => { state.warpShape = e.target.value; pushHistory(); renderAll(false); });
  $('#gradAngle')?.addEventListener('input', e => { state.angle = Number(e.target.value); syncControls(); scheduleCanvasRender(true); renderCodeExport(); });
  $('#gradAngle')?.addEventListener('change', pushHistory);
  $('#gradReverse')?.addEventListener('click', () => {
    state.stops.reverse();
    state.stops.forEach(s => { s.pos = 100 - s.pos; });
    if (state.points?.length) state.points.reverse();
    pushHistory();
    renderAll(false);
  });
  $('#gradCenterX')?.addEventListener('input', e => { state.centerX = Number(e.target.value); scheduleCanvasRender(true); renderCodeExport(); });
  $('#gradCenterY')?.addEventListener('input', e => { state.centerY = Number(e.target.value); scheduleCanvasRender(true); renderCodeExport(); });
  $('#gradRadialShape')?.addEventListener('change', e => { state.radialShape = e.target.value; pushHistory(); renderAll(false); });
  $('#gradRadialSize')?.addEventListener('change', e => { state.radialSize = e.target.value; pushHistory(); renderAll(false); });
  $('#gradWarpIntensity')?.addEventListener('input', e => { state.warpIntensity = Number(e.target.value); syncControls(); scheduleCanvasRender(true); });
  $('#gradWarpSize')?.addEventListener('input', e => { state.warpSize = Number(e.target.value); syncControls(); scheduleCanvasRender(true); });
  $('#gradNoiseIntensity')?.addEventListener('input', e => { state.noiseIntensity = Number(e.target.value); syncControls(); scheduleCanvasRender(true); renderCodeExport(); });
  $('#gradSmoothness')?.addEventListener('input', e => { state.smoothness = Number(e.target.value); syncControls(); scheduleCanvasRender(true); });
  $('#gradSmoothness')?.addEventListener('change', pushHistory);
  $('#gradShape')?.addEventListener('change', e => { state.shape = e.target.value; pushHistory(); renderAll(false); });
  $('#gradBlobComplexity')?.addEventListener('input', e => { state.blobComplexity = Number(e.target.value); syncControls(); scheduleCanvasRender(true); });
  $('#gradBlobComplexity')?.addEventListener('change', pushHistory);
  $('#gradBlobSmoothness')?.addEventListener('input', e => { state.blobSmoothness = Number(e.target.value); syncControls(); scheduleCanvasRender(true); });
  $('#gradBlobSmoothness')?.addEventListener('change', pushHistory);
  $('#gradBlobIrregularity')?.addEventListener('input', e => { state.blobIrregularity = Number(e.target.value); syncControls(); scheduleCanvasRender(true); });
  $('#gradBlobIrregularity')?.addEventListener('change', pushHistory);
  $('#gradRegenSeed')?.addEventListener('click', () => { state.seed = Math.floor(Math.random() * 999) + 1; pushHistory(); renderAll(false); });

  $('#gradAspectLock')?.addEventListener('click', () => {
    state.aspectLocked = !state.aspectLocked;
    syncControls();
  });
  $('#gradWidth')?.addEventListener('change', e => {
    const prevW = state.canvasWidth || 1200;
    const nextW = clamp(Number(e.target.value) || 1200, 120, 4096);
    if (state.aspectLocked && prevW > 0) {
      state.canvasHeight = clamp(Math.round(state.canvasHeight * (nextW / prevW)), 120, 4096);
    }
    state.canvasWidth = nextW;
    pushHistory(); renderAll(false);
  });
  $('#gradHeight')?.addEventListener('change', e => {
    const prevH = state.canvasHeight || 800;
    const nextH = clamp(Number(e.target.value) || 800, 120, 4096);
    if (state.aspectLocked && prevH > 0) {
      state.canvasWidth = clamp(Math.round(state.canvasWidth * (nextH / prevH)), 120, 4096);
    }
    state.canvasHeight = nextH;
    pushHistory(); renderAll(false);
  });
  $('#gradAspect')?.addEventListener('change', e => {
    const val = e.target.value;
    if (val === '1:1') { state.canvasWidth = 1080; state.canvasHeight = 1080; }
    else if (val === '16:9') { state.canvasWidth = 1600; state.canvasHeight = 900; }
    else if (val === '4:5') { state.canvasWidth = 1080; state.canvasHeight = 1350; }
    else if (val === '3:2') { state.canvasWidth = 1200; state.canvasHeight = 800; }
    pushHistory(); renderAll(false);
  });
  $('#gradBgColor')?.addEventListener('input', e => { state.bgColor = e.target.value.toUpperCase(); scheduleCanvasRender(true); renderCodeExport(); });
  $('#gradBgColor')?.addEventListener('change', pushHistory);
  $('#gradTransparent')?.addEventListener('change', e => { state.transparent = e.target.checked; pushHistory(); renderAll(false); });
  $('#gradRadius')?.addEventListener('input', e => { state.cornerRadius = clamp(Number(e.target.value) || 0, 0, 400); scheduleCanvasRender(true); renderCodeExport(); });
  $('#gradRadius')?.addEventListener('change', pushHistory);

  // Stop management
  $('#gradAddStop')?.addEventListener('click', () => {
    const hex = rgbToHex({ r: Math.random() * 255, g: Math.random() * 255, b: Math.random() * 255 });
    state.stops.push({ hex, pos: 50, alpha: 100, locked: false });
    state.points.push({ x: 0.5, y: 0.5, hex, alpha: 100, radius: 0.55, strength: 1 });
    pushHistory(); renderAll(false);
  });
  $('#gradDistribute')?.addEventListener('click', () => {
    state.stops.forEach((s, i) => { s.pos = Math.round((i / Math.max(1, state.stops.length - 1)) * 100); });
    pushHistory(); renderAll(false);
  });
  $('#gradRandomColors')?.addEventListener('click', () => {
    state.stops.forEach((s, i) => {
      if (!s.locked) {
        s.hex = rgbToHex({ r: Math.random() * 255, g: Math.random() * 255, b: Math.random() * 255 });
        if (state.points[i]) state.points[i].hex = s.hex;
      }
    });
    pushHistory(); renderAll(false);
  });

  $('#gradImportCabinet')?.addEventListener('change', e => {
    const id = e.target.value;
    if (!id) return;
    const item = (getCabinet?.() || []).find(x => x.id === id);
    if (!item?.colors?.length) return;
    state.stops = item.colors.map((hex, i, a) => ({ hex, pos: Math.round((i / Math.max(1, a.length - 1)) * 100), alpha: 100, locked: false }));
    state.points = item.colors.map((hex, i, a) => ({ x: 0.16 + (i / Math.max(1, a.length - 1)) * 0.68, y: i % 2 === 0 ? 0.3 : 0.7, hex, alpha: 100, radius: 0.55, strength: 1 }));
    pushHistory(); renderAll(false);
    e.target.value = '';
    toast(`Imported "${item.name}" into Gradient Studio.`);
  });

  const gradUpload = $('#gradImageUpload');
  if (gradUpload) gradUpload.accept = IMAGE_ACCEPT_ATTR;
  $('#gradExtractBtn')?.addEventListener('click', () => $('#gradImageUpload')?.click());
  gradUpload?.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const decoded = await decodeImageFile(file);
      const cols = extractImageColorsSimple(decoded.img, 5);
      if (cols.length) {
        state.stops = cols.map((hex, i, a) => ({ hex, pos: Math.round((i / Math.max(1, a.length - 1)) * 100), alpha: 100, locked: false }));
        state.points = cols.map((hex, i, a) => ({ x: 0.16 + (i / Math.max(1, a.length - 1)) * 0.68, y: i % 2 === 0 ? 0.3 : 0.7, hex, alpha: 100, radius: 0.55, strength: 1 }));
        pushHistory(); renderAll(false);
        toast(`Extracted image colors into gradient (${decoded.width}×${decoded.height}).`);
      }
    } catch (err) {
      toast(err?.message || 'Unable to decode image file.');
    } finally {
      e.target.value = '';
    }
  });

  // Toolbar actions
  $('#gradUndo')?.addEventListener('click', () => { if (historyIdx > 0) { historyIdx--; applySnapshot(history[historyIdx]); } });
  $('#gradRedo')?.addEventListener('click', () => { if (historyIdx < history.length - 1) { historyIdx++; applySnapshot(history[historyIdx]); } });
  $('#gradReset')?.addEventListener('click', () => {
    const p = DEFAULT_GRADIENT_PRESETS[3];
    state.type = p.type;
    state.preset = 'simple';
    state.warpShape = 'simplex';
    state.angle = p.angle ?? 135;
    state.centerX = p.centerX ?? 50;
    state.centerY = p.centerY ?? 50;
    state.radialShape = p.radialShape || 'ellipse';
    state.radialSize = p.radialSize || 'farthest-corner';
    state.stops = clone(p.stops);
    state.points = clone(p.points);
    state.warpIntensity = p.warpIntensity ?? 42;
    state.warpSize = p.warpSize ?? 48;
    state.smoothness = p.smoothness ?? 72;
    state.noiseIntensity = 0;
    state.seed = 7;
    state.shape = 'none';
    state.blobComplexity = 5;
    state.blobSmoothness = 70;
    state.blobIrregularity = 35;
    state.canvasWidth = 1200;
    state.canvasHeight = 800;
    state.bgColor = '#171717';
    state.transparent = false;
    state.cornerRadius = 16;
    state.zoom = 1;
    pushHistory(); renderAll(false);
  });
  $('#gradZoomIn')?.addEventListener('click', () => { state.zoom = clamp(state.zoom + 0.15, 0.5, 1.8); syncControls(); });
  $('#gradZoomOut')?.addEventListener('click', () => { state.zoom = clamp(state.zoom - 0.15, 0.5, 1.8); syncControls(); });
  $('#gradZoomFit')?.addEventListener('click', () => { state.zoom = 1; syncControls(); });
  $('#gradFullscreen')?.addEventListener('click', () => {
    const wrap = $('#gradCanvasViewport');
    if (document.fullscreenElement) document.exitFullscreen();
    else wrap?.requestFullscreen?.();
  });

  $('#gradToggleProps')?.addEventListener('click', () => {
    state.panelCollapsed = !state.panelCollapsed;
    $('#gradWorkspace')?.classList.toggle('is-collapsed', state.panelCollapsed);
    $('#gradToggleProps').textContent = state.panelCollapsed ? 'Show properties' : 'Hide properties';
  });

  $$('[data-grad-tab]').forEach(btn => btn.addEventListener('click', () => {
    state.mobileTab = btn.dataset.gradTab;
    root.dataset.mobileTab = state.mobileTab;
    $$('[data-grad-tab]').forEach(b => b.classList.toggle('active', b === btn));
  }));

  $$('[data-grad-code]').forEach(btn => btn.addEventListener('click', () => {
    state.codeTab = btn.dataset.gradCode;
    $$('[data-grad-code]').forEach(b => b.classList.toggle('active', b === btn));
    renderCodeExport();
  }));
  $('#gradCopyCode')?.addEventListener('click', () => copy($('#gradCodePreview')?.textContent || ''));
  $('#gradCopyCssBtn')?.addEventListener('click', () => copy(`background: ${buildCssGradient(state)};`));
  $('#gradCopyHexes')?.addEventListener('click', () => copy(state.stops.map(s => s.hex).join('\n')));
  $('#gradShareBtn')?.addEventListener('click', () => {
    const url = encodeGradientShareUrl(state);
    window.history.replaceState(null, '', '#gradient' + url.slice(url.indexOf('?')));
    copy(url);
    toast('Gradient share link copied.');
  });

  $$('[data-grad-download]').forEach(btn => btn.addEventListener('click', () => {
    const fmt = btn.dataset.gradDownload;
    if (fmt === 'svg') {
      downloadBlob(new Blob([buildGradientSvg(state)], { type: 'image/svg+xml' }), 'lumichrome-gradient.svg');
      return toast('SVG downloaded.');
    }
    const off = document.createElement('canvas');
    renderGradientToCanvas(off, state, { forJpg: fmt === 'jpg' });
    const mime = fmt === 'jpg' ? 'image/jpeg' : fmt === 'webp' ? 'image/webp' : 'image/png';
    const q = Number($('#gradQuality')?.value || 92) / 100;
    off.toBlob(blob => {
      if (!blob) return toast('Format not supported.');
      downloadBlob(blob, `lumichrome-gradient.${fmt}`);
      toast(`${fmt.toUpperCase()} downloaded.`);
    }, mime, q);
  }));

  $('#gradSaveCabinet')?.addEventListener('click', () => {
    openSave({
      type: 'palette',
      colors: state.stops.map(s => s.hex),
      method: `gradient (${state.type})`,
      defaultName: `${colorName(state.stops[0].hex)} Gradient`,
      params: { gradient: clone({ ...state, customPresets: undefined }) }
    });
  });

  $('#gradSavePreset')?.addEventListener('click', () => {
    const name = prompt('Custom preset name:');
    if (!name?.trim()) return;
    state.customPresets.push({
      id: 'custom-' + Date.now(),
      name: name.trim(),
      category: 'Custom',
      ...clone({ ...state, customPresets: undefined })
    });
    saveCustomPresets(state.customPresets);
    renderPresets();
    toast('Custom preset saved.');
  });
  $('#gradRestorePresets')?.addEventListener('click', () => {
    state.customPresets = [];
    saveCustomPresets([]);
    renderPresets();
    toast('Default presets restored.');
  });
  $('#gradRandomPreset')?.addEventListener('click', () => {
    const p = DEFAULT_GRADIENT_PRESETS[Math.floor(Math.random() * DEFAULT_GRADIENT_PRESETS.length)];
    root.querySelector(`[data-grad-preset="${p.id}"]`)?.click();
  });

  function restoreFromHash(hash) {
    const decoded = decodeGradientShareUrl(hash);
    if (!decoded) return false;
    Object.assign(state, decoded);
    ensurePoints();
    renderAll(false);
    return true;
  }

  function loadPalette(colors, name = 'Library palette') {
    const clean = (colors || []).map(c => normalizeHex(c)).filter(Boolean);
    if (clean.length < 2) return false;
    state.stops = clean.map((hex, i, a) => ({
      hex,
      pos: Math.round((i / Math.max(1, a.length - 1)) * 100),
      alpha: 100,
      locked: false
    }));
    state.points = clean.map((hex, i, a) => ({
      x: 0.16 + (i / Math.max(1, a.length - 1)) * 0.68,
      y: i % 2 === 0 ? 0.3 : 0.7,
      hex,
      alpha: 100,
      radius: 0.55,
      strength: 1
    }));
    pushHistory();
    renderAll(false);
    toast(`Loaded "${name}" into Gradient Studio.`);
    return true;
  }

  function randomizeBaseColors() {
    state.stops = state.stops.map(st => ({ ...st, hex: randomHex() }));
    state.points = state.points.map(pt => ({ ...pt, hex: randomHex() }));
    renderAll(false);
  }

  function renderHomeGradientsPreview() {
    const homeGrid = document.getElementById('homeGradientsGrid');
    if (!homeGrid) return;
    const countPill = document.getElementById('homeGradientsCount');
    if (countPill) countPill.textContent = `${ARCHIVE_GRADIENTS.length} gradients`;
    const picks = sortGradients(ARCHIVE_GRADIENTS, 'recommended').slice(0, 8);
    homeGrid.innerHTML = picks.map(g => {
      const bg = buildCssGradient({ ...state, ...g, bgColor: '#171717' });
      return `
        <article class="home-mini-card" data-home-grad="${escapeHtml(g.id)}" tabindex="0" role="button" aria-label="Edit ${escapeHtml(g.name)} in Gradient Studio">
          <div class="home-mini-swatch" style="background:${bg}"></div>
          <div class="home-mini-meta">
            <strong>${escapeHtml(g.name)}</strong>
            <small>${escapeHtml(g.category)} · ${g.colorCount} stops</small>
          </div>
        </article>
      `;
    }).join('');
    homeGrid.querySelectorAll('[data-home-grad]').forEach(el => {
      el.addEventListener('click', () => {
        const found = ARCHIVE_GRADIENTS.find(x => x.id === el.dataset.homeGrad);
        if (found) {
          applyArchiveGradient(found);
          onOpenInStudio?.();
        }
      });
    });
  }

  renderPresets();
  renderHomeGradientsPreview();
  if (!restoreFromHash(location.hash)) randomizeBaseColors();

  return { renderAll, restoreFromHash, syncCabinetImport, loadPalette, randomizeBaseColors };
}
