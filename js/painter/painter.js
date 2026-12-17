/* ============================================================
   LUMICHROME — PAINTER'S LAB (Collection Registry & Shared Helpers)
   Add new Painter's Lab tools to PAINTER_LAB_TOOLS below; navigation,
   tool directory cards and route dispatch update automatically.
   ============================================================ */

import { LIBRARY_PALETTES } from '../library-data.js';
import { escapeHtml } from '../export.js';
import { clamp, normalizeHex, hexToRgb, rgbToHex, rgbToOklab, oklabDistance, colorName } from '../color.js';
import { parsePaletteInput } from '../palette-input.js';
import { decodeImageFile, bindImageDropzone, mapPointerToSourcePixel, IMAGE_ACCEPT_ATTR } from '../image-upload.js';
import { UI_ICONS } from '../assets.js';

export function srgbToLin(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

export function linToSrgb(v) {
  const safe = clamp(v, 0, 1);
  const c = safe <= 0.0031308 ? 12.92 * safe : 1.055 * (safe ** (1 / 2.4)) - 0.055;
  return clamp(Math.round(c * 255), 0, 255);
}

export const PAINTER_LAB_TOOLS = [
  {
    id: 'pigment-mixer',
    route: 'pigment-mixer',
    num: '16',
    hue: 16,
    title: 'Pigment Mixer',
    shortDesc: 'Reverse-mix target colours from your paint inventory with Quick Approximation or Kubelka–Munk estimates.',
    tags: 'PIGMENT / REVERSE MIX',
    thumb: 'pigment-mixer',
    load: () => import('./pigment-mixer.js').then(m => m.initPigmentMixer)
  },
  {
    id: 'lighting-lab',
    route: 'lighting-lab',
    num: '17',
    hue: 40,
    title: 'Light & Atmosphere Simulator',
    shortDesc: 'Study how light temperature, sky fill, shadow temperature and bounce light shift palette and image colours.',
    tags: 'LIGHT / ATMOSPHERE',
    thumb: 'lighting-lab',
    load: () => import('./lighting-lab.js').then(m => m.initLightingLab)
  },
  {
    id: 'modifier',
    route: 'modifier',
    num: '18',
    hue: 224,
    title: 'Colour Modifier',
    shortDesc: 'Adjust single colours or whole palettes with Tint, Shade, Tone, Exposure, Temperature and Hue Spin.',
    tags: 'MODIFY / PALETTE',
    thumb: 'modifier',
    load: () => import('./modifier.js').then(m => m.initColourModifier)
  },
  {
    id: 'value-checker',
    route: 'value-checker',
    num: '19',
    hue: 262,
    title: 'Value & Tonal Checker',
    shortDesc: 'Analyse true relative luminance independently of aesthetic image adjustments with 5/9/11-step value scales.',
    tags: 'VALUE / LUMINANCE',
    thumb: 'value-checker',
    load: () => import('./value-checker.js').then(m => m.initValueChecker)
  },
  {
    id: 'optical-mixer',
    route: 'optical-mixer',
    num: '20',
    hue: 316,
    title: 'Optical Mixing Studio',
    shortDesc: 'Experiment with Pointillism, Halftone printing, Crosshatching and Colour Juxtaposition at real viewing scales.',
    tags: 'OPTICAL / HALFTONE',
    thumb: 'optical-mixer',
    load: () => import('./optical-mixer.js').then(m => m.initOpticalMixer)
  },
  {
    id: 'layering-lab',
    route: 'layering-lab',
    num: '21',
    hue: 174,
    title: 'Watercolour Layering Lab',
    shortDesc: 'Layer transparent washes over white, cream or custom paper to study glazing order and opacity.',
    tags: 'GLAZING / WASHES',
    thumb: 'layering-lab',
    load: () => import('./layering-lab.js').then(m => m.initLayeringLab)
  },
  {
    id: 'limited-palette',
    route: 'limited-palette',
    num: '22',
    hue: 344,
    title: 'Limited Palette Generator',
    shortDesc: 'Simplify a reference image into 3–12 dominant colours using perceptual OKLab quantisation with live preview.',
    tags: 'LIMITED / PALETTE',
    thumb: 'limited-palette',
    load: () => import('./limited-palette.js').then(m => m.initLimitedPalette)
  },
  {
    id: 'pigment-encyclopedia',
    route: 'pigment-encyclopedia',
    num: '23',
    hue: 136,
    title: 'Pigment Encyclopedia',
    shortDesc: 'Search real Colour Index pigments (PB29, PBr7, PY35) by transparency, tinting strength, granulation and lightfastness.',
    tags: 'PIGMENTS / ARCHIVE',
    thumb: 'pigment-encyclopedia',
    load: () => import('./pigment-encyclopedia.js').then(m => m.initPigmentEncyclopedia)
  }
];

export const PAINTER_ROUTES = PAINTER_LAB_TOOLS.map(t => t.route);

export function loadSampleImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Unable to load sample image: ${url}`));
    img.src = url;
  });
}

export function renderTargetColorControl({ colorId, hexId, hex = '#25C7C9', label = 'Target colour', eyedropperId = '', copyId = '' }) {
  const clean = normalizeHex(hex) || '#25C7C9';
  return `
    <div class="lumi-color-control">
      <input type="color" class="lumi-color-swatch" id="${escapeHtml(colorId)}" value="${clean}" aria-label="${escapeHtml(label)}">
      <input type="text" class="lumi-color-hex" id="${escapeHtml(hexId)}" value="${clean}" maxlength="7" spellcheck="false" autocomplete="off" aria-label="${escapeHtml(label)} HEX">
      ${copyId ? `<button type="button" class="lumi-color-icon-btn" id="${escapeHtml(copyId)}" data-tip="Copy HEX" aria-label="Copy HEX">${UI_ICONS.copy}</button>` : ''}
      ${eyedropperId && 'EyeDropper' in window ? `<button type="button" class="lumi-color-icon-btn" id="${escapeHtml(eyedropperId)}" data-tip="Screen Eyedropper" aria-label="Screen Eyedropper">${UI_ICONS.eyedropper}</button>` : ''}
    </div>
  `;
}

export function bindTargetColorControl({ container = document, colorId, hexId, onChange, copyId = '', eyedropperId = '', copyFn, toastFn }) {
  const colEl = container.querySelector(`#${colorId}`);
  const hexEl = container.querySelector(`#${hexId}`);
  const apply = raw => {
    const clean = normalizeHex(raw);
    if (!clean) return false;
    if (colEl && colEl.value.toUpperCase() !== clean) colEl.value = clean;
    if (hexEl && document.activeElement !== hexEl) hexEl.value = clean;
    onChange?.(clean);
    return true;
  };
  colEl?.addEventListener('input', e => apply(e.target.value));
  hexEl?.addEventListener('input', e => {
    const clean = normalizeHex(e.target.value);
    if (clean) {
      if (colEl) colEl.value = clean;
      onChange?.(clean);
    }
  });
  hexEl?.addEventListener('change', e => {
    if (!apply(e.target.value) && colEl) {
      hexEl.value = colEl.value.toUpperCase();
      toastFn?.('Enter a valid HEX colour.');
    }
  });
  if (copyId) {
    container.querySelector(`#${copyId}`)?.addEventListener('click', () => {
      const val = normalizeHex(hexEl?.value) || colEl?.value?.toUpperCase();
      if (val) copyFn?.(val);
    });
  }
  if (eyedropperId && 'EyeDropper' in window) {
    container.querySelector(`#${eyedropperId}`)?.addEventListener('click', async () => {
      try {
        const res = await new window.EyeDropper().open();
        if (res?.sRGBHex) apply(res.sRGBHex);
      } catch { /* cancelled */ }
    });
  }
  return { setHex: apply };
}

export function termBtn(termId, label = termId) {
  return `<button type="button" class="term-info-btn" data-term="${escapeHtml(termId)}" aria-label="Learn about ${escapeHtml(label)}" title="Quick definition">i</button>`;
}

export function setupMobileTabs(sectionEl) {
  if (!sectionEl) return;
  const btns = sectionEl.querySelectorAll('.painter-mobile-tab');
  btns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      sectionEl.dataset.mobileTab = tab;
      btns.forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
    });
  });
}

export function parseHexList(text) {
  return parsePaletteInput(text, { dedupe: true, preserveAlpha: false }).opaqueColors;
}

export function getCabinetPalettes() {
  try {
    const raw = localStorage.getItem('lumichrome-cabinet');
    if (!raw) return [];
    const items = JSON.parse(raw);
    if (!Array.isArray(items)) return [];
    return items.filter(it => Array.isArray(it.colors) && it.colors.length > 0);
  } catch {
    return [];
  }
}

/* ---------- Shared Painter's Lab Uploaded Image & Perceptual Quantizer ---------- */
const sharedImageState = {
  id: 0,
  name: '',
  img: null, // HTMLImageElement or HTMLCanvasElement
  width: 0,
  height: 0,
  listeners: new Set()
};

export function getSharedImage() {
  return sharedImageState.img ? sharedImageState : null;
}

export function setSharedImage(img, name = 'Uploaded image') {
  if (!img) return;
  sharedImageState.id += 1;
  sharedImageState.name = name;
  sharedImageState.img = img;
  sharedImageState.width = img.naturalWidth || img.width || 0;
  sharedImageState.height = img.naturalHeight || img.height || 0;
  sharedImageState.listeners.forEach(fn => {
    try { fn(sharedImageState); } catch { /* ignore listener errors */ }
  });
}

export function subscribeSharedImage(fn) {
  sharedImageState.listeners.add(fn);
  return () => sharedImageState.listeners.delete(fn);
}

export async function loadImageFile(file) {
  const decoded = await decodeImageFile(file);
  return decoded.img;
}

export function drawScaledImageToCanvas(img, canvas, maxWidth = 640) {
  if (!img || !canvas) return null;
  const sw = img.naturalWidth || img.width || 480;
  const sh = img.naturalHeight || img.height || 320;
  const scale = Math.min(1, maxWidth / Math.max(1, sw));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  canvas.width = w;
  canvas.height = h;
  const c2d = canvas.getContext('2d', { willReadFrequently: true });
  c2d.clearRect(0, 0, w, h);
  c2d.drawImage(img, 0, 0, w, h);
  return { w, h, ctx2d: c2d };
}

export function extractPerceptualPalette(img, count = 5, { seed = 0, lockedHexes = [], mode = 'balanced' } = {}) {
  if (!img) return [];
  const off = document.createElement('canvas');
  const fit = drawScaledImageToCanvas(img, off, 140);
  if (!fit) return [];
  const data = fit.ctx2d.getImageData(0, 0, fit.w, fit.h).data;

  const pixels = [];
  for (let i = 0; i < data.length; i += 8) {
    if (data[i + 3] < 96) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const lab = rgbToOklab({ r, g, b });
    pixels.push({ r, g, b, L: lab.L, a: lab.a, bLab: lab.b });
  }
  if (!pixels.length) return [];

  const targetK = clamp(Math.round(count), 2, 12);
  const cleanLocked = lockedHexes.map(h => normalizeHex(h)).filter(Boolean).slice(0, targetK);

  // Initialize centroids with pinned locked colours + deterministic farthest-point OKLab seeding
  const centroids = cleanLocked.map(hex => {
    const rgb = hexToRgb(hex);
    const lab = rgbToOklab(rgb);
    return { L: lab.L, a: lab.a, bLab: lab.b, locked: true, hex };
  });

  if (centroids.length < targetK) {
    const startIdx = Math.abs(Math.round(seed * 73)) % pixels.length;
    if (!centroids.length) {
      const p0 = pixels[startIdx];
      centroids.push({ L: p0.L, a: p0.a, bLab: p0.bLab, locked: false });
    }
    while (centroids.length < targetK) {
      let bestP = pixels[0];
      let bestMinD = -1;
      const step = Math.max(1, Math.floor(pixels.length / 280));
      for (let i = (seed * 7) % step; i < pixels.length; i += step) {
        const p = pixels[i];
        let minD = Infinity;
        for (const c of centroids) {
          const d = (p.L - c.L) ** 2 + (p.a - c.a) ** 2 + (p.bLab - c.bLab) ** 2;
          if (d < minD) minD = d;
        }
        if (minD > bestMinD) {
          bestMinD = minD;
          bestP = p;
        }
      }
      centroids.push({ L: bestP.L, a: bestP.a, bLab: bestP.bLab, locked: false });
    }
  }

  let counts = new Array(centroids.length).fill(0);
  for (let iter = 0; iter < 12; iter++) {
    const sums = centroids.map(() => ({ L: 0, a: 0, bLab: 0, n: 0 }));
    for (const p of pixels) {
      let bi = 0;
      let bd = Infinity;
      for (let j = 0; j < centroids.length; j++) {
        const c = centroids[j];
        const d = (p.L - c.L) ** 2 + (p.a - c.a) ** 2 + (p.bLab - c.bLab) ** 2;
        if (d < bd) { bd = d; bi = j; }
      }
      sums[bi].L += p.L;
      sums[bi].a += p.a;
      sums[bi].bLab += p.bLab;
      sums[bi].n += 1;
    }
    counts = sums.map(s => s.n);
    for (let j = 0; j < centroids.length; j++) {
      if (centroids[j].locked || sums[j].n === 0) continue;
      centroids[j].L = sums[j].L / sums[j].n;
      centroids[j].a = sums[j].a / sums[j].n;
      centroids[j].bLab = sums[j].bLab / sums[j].n;
    }
  }

  // Convert centroids to valid sRGB HEX and compute exact coverage %
  const entries = centroids.map((c, idx) => {
    let hex = c.hex;
    if (!hex) {
      const l_ = c.L + 0.3963377774 * c.a + 0.2158037573 * c.bLab;
      const m_ = c.L - 0.1055613458 * c.a - 0.0638541728 * c.bLab;
      const s_ = c.L - 0.0894841775 * c.a - 1.2914855480 * c.bLab;
      const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
      const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
      const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
      const lb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
      hex = rgbToHex({ r: linToSrgb(lr), g: linToSrgb(lg), b: linToSrgb(lb) });
    }
    const C = Math.hypot(c.a, c.bLab);
    return { hex, locked: Boolean(c.locked), count: counts[idx], pct: Math.round((counts[idx] / pixels.length) * 100), L: c.L, C };
  });

  // Deduplicate identical hex outputs cleanly while keeping locked items
  const unique = [];
  const seen = new Set();
  for (const e of entries) {
    if (seen.has(e.hex) && !e.locked) continue;
    seen.add(e.hex);
    unique.push(e);
  }

  if (mode === 'contrast') unique.sort((a, b) => b.L - a.L);
  else if (mode === 'vibrant') unique.sort((a, b) => b.C - a.C);
  else unique.sort((a, b) => b.count - a.count);

  return unique;
}

export function renderQuantizedCanvas(sourceImg, targetCanvas, paletteHexes, { maxWidth = 520, dither = false } = {}) {
  if (!sourceImg || !targetCanvas || !paletteHexes?.length) return false;
  const off = document.createElement('canvas');
  const fit = drawScaledImageToCanvas(sourceImg, off, maxWidth);
  if (!fit) return false;
  const { w, h, ctx2d } = fit;
  const imgData = ctx2d.getImageData(0, 0, w, h);
  const px = imgData.data;

  const pal = paletteHexes.map(hex => {
    const rgb = hexToRgb(hex);
    if (!rgb) return null;
    const lab = rgbToOklab(rgb);
    return { ...rgb, ...lab };
  }).filter(Boolean);
  if (!pal.length) return false;

  // 4x4 Bayer matrix normalized [-0.5, 0.5] for subtle optional edge transitions
  const bayer = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5]
  ];

  // Fast LUT cache per quantized RGB bucket for 60fps interactive re-quantizing
  const lut = new Map();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (px[idx + 3] < 20) continue;
      let r = px[idx], g = px[idx + 1], b = px[idx + 2];
      if (dither) {
        const offset = ((bayer[y & 3][x & 3] / 16) - 0.5) * 26;
        r = clamp(Math.round(r + offset), 0, 255);
        g = clamp(Math.round(g + offset), 0, 255);
        b = clamp(Math.round(b + offset), 0, 255);
      }
      const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
      let match = lut.get(key);
      if (!match) {
        const lab = rgbToOklab({ r, g, b });
        let bd = Infinity;
        for (const c of pal) {
          const d = (lab.L - c.L) ** 2 + (lab.a - c.a) ** 2 + (lab.b - c.b) ** 2;
          if (d < bd) { bd = d; match = c; }
        }
        lut.set(key, match);
      }
      px[idx] = match.r;
      px[idx + 1] = match.g;
      px[idx + 2] = match.b;
    }
  }

  targetCanvas.width = w;
  targetCanvas.height = h;
  targetCanvas.getContext('2d').putImageData(imgData, 0, 0);
  return true;
}

export function mountImageWorkflowPanel(containerEl, {
  title = 'REFERENCE IMAGE & COMPARISON',
  defaultCount = 5,
  showExtract = true,
  autoExtract = true,
  extractLabel = 'Re-extract',
  initialImage = null,
  initialName = 'Sample Study',
  modePills = null,
  defaultMode = 'changed',
  initialSampleUrl = '',
  renderProcessed = null,
  onModeChange = null,
  onSamplePixel = null,
  onExtractPalette = null,
  onImageLoaded = null,
  toast = () => {}
} = {}) {
  if (!containerEl) return {};
  const uid = `pimg_${Math.random().toString(36).slice(2, 8)}`;
  const hasCompare = typeof renderProcessed === 'function';
  const hasNativeEye = typeof window !== 'undefined' && 'EyeDropper' in window;

  containerEl.innerHTML = `
    <div class="painter-img-dock">
      <div class="painter-img-toolbar">
        <span class="eyebrow" style="margin:0;">${escapeHtml(title)}</span>
        <div class="painter-row">
          <label class="small-button" style="cursor:pointer;">
            <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.upload}</span>
            <span>Upload image</span>
            <input type="file" id="${uid}_file" accept="${IMAGE_ACCEPT_ATTR}" hidden>
          </label>
          <button type="button" class="tiny-action painter-eye-btn" id="${uid}_eyeBtn" title="Click image pixels to pick exact colour" aria-pressed="false">
            <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.eyedropper}</span>
            <span>Eye Picker</span>
          </button>
          ${hasNativeEye ? `<button type="button" class="tiny-action" id="${uid}_nativeEye" title="Pick colour from anywhere on screen">Screen Picker</button>` : ''}
          <button type="button" class="tiny-action painter-collapse-btn" id="${uid}_collapseBtn" title="Collapse or expand workspace preview" aria-expanded="true">
            <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.chevronDown}</span>
            <span>Collapse</span>
          </button>
          ${showExtract ? `
            <select class="painter-select" id="${uid}_k" style="width:auto;" aria-label="Palette extract count">
              <option value="3" ${defaultCount === 3 ? 'selected' : ''}>3 cols</option>
              <option value="4" ${defaultCount === 4 ? 'selected' : ''}>4 cols</option>
              <option value="5" ${defaultCount === 5 ? 'selected' : ''}>5 cols</option>
              <option value="6" ${defaultCount === 6 ? 'selected' : ''}>6 cols</option>
              <option value="8" ${defaultCount === 8 ? 'selected' : ''}>8 cols</option>
              <option value="12" ${defaultCount === 12 ? 'selected' : ''}>12 cols</option>
            </select>
            <button type="button" class="tiny-action" id="${uid}_extract" disabled>${escapeHtml(extractLabel)}</button>
          ` : ''}
        </div>
      </div>

      ${modePills?.length ? `
        <div class="painter-row" style="justify-content:space-between;">
          <div class="painter-tabs" id="${uid}_modeTabs">
            ${modePills.map((m, idx) => `
              <button type="button" class="painter-tab ${(m.id === defaultMode || (idx === 0 && !defaultMode)) ? 'active' : ''}" data-pimg-mode="${escapeHtml(m.id)}">${escapeHtml(m.label)}</button>
            `).join('')}
          </div>
        </div>
      ` : ''}

      <div class="painter-img-canvas-box" id="${uid}_box">
        <div class="painter-img-empty" id="${uid}_empty">
          <span class="lumi-dropzone-icon" aria-hidden="true">${UI_ICONS.upload}</span>
          <strong>Upload or drop an image here</strong>
          <p class="muted" style="margin:0;font-size:12.5px;max-width:34ch;">Supports PNG, JPG, WebP, GIF and safe SVG. Its dominant palette will extract automatically.</p>
        </div>
        <canvas id="${uid}_canvas" class="hidden"></canvas>
        ${hasCompare ? `
          <div class="painter-wipe-overlay hidden" id="${uid}_wipeOverlay">
            <div class="painter-wipe-line" id="${uid}_wipeLine"></div>
            <button type="button" class="painter-wipe-handle" id="${uid}_wipeHandle" data-wipe-handle="1" role="slider" aria-label="Drag divider left or right to compare original and adjusted image" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50" title="Drag left or right to compare">
              <span aria-hidden="true">↔</span>
            </button>
          </div>
          <button type="button" class="painter-orig-corner hidden" id="${uid}_showOrigBtn" title="Toggle original image preview" aria-label="Show original image" aria-pressed="false">
            <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.eye}</span>
            <span>Original</span>
          </button>
        ` : ''}
      </div>

      <div class="painter-sample-bar hidden" id="${uid}_sampleBar">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
          <span class="painter-sample-chip" id="${uid}_sampleChip"></span>
          <span id="${uid}_sampleText" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Click image to sample a pixel.</span>
        </div>
        <button type="button" class="tiny-action hidden" id="${uid}_useSample">
          <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.plus}</span>
          <span>Add to Palette</span>
        </button>
      </div>

      <div class="painter-extract-strip hidden" id="${uid}_strip"></div>
    </div>
  `;

  const fileInp = containerEl.querySelector(`#${uid}_file`);
  const canvas = containerEl.querySelector(`#${uid}_canvas`);
  const boxEl = containerEl.querySelector(`#${uid}_box`);
  const emptyEl = containerEl.querySelector(`#${uid}_empty`);
  const extractBtn = containerEl.querySelector(`#${uid}_extract`);
  const countSel = containerEl.querySelector(`#${uid}_k`);
  const eyeBtn = containerEl.querySelector(`#${uid}_eyeBtn`);
  const nativeEyeBtn = containerEl.querySelector(`#${uid}_nativeEye`);
  const collapseBtn = containerEl.querySelector(`#${uid}_collapseBtn`);
  const wipeOverlay = containerEl.querySelector(`#${uid}_wipeOverlay`);
  const wipeLine = containerEl.querySelector(`#${uid}_wipeLine`);
  const wipeHandle = containerEl.querySelector(`#${uid}_wipeHandle`);
  const showOrigBtn = containerEl.querySelector(`#${uid}_showOrigBtn`);
  const sampleBar = containerEl.querySelector(`#${uid}_sampleBar`);
  const sampleChip = containerEl.querySelector(`#${uid}_sampleChip`);
  const sampleText = containerEl.querySelector(`#${uid}_sampleText`);
  const useSampleBtn = containerEl.querySelector(`#${uid}_useSample`);
  const stripEl = containerEl.querySelector(`#${uid}_strip`);

  const origOff = document.createElement('canvas');
  const fullResOff = document.createElement('canvas');
  const procOff = document.createElement('canvas');

  let currentImg = null;
  let lastSampleHex = null;
  let lastSamplePt = null;
  let lastRenderId = -1;
  let splitPct = hasCompare ? 50 : 0;
  let showOrig = false;
  let activeMode = defaultMode;
  let eyeActive = false;

  function syncWipeOverlayPosition() {
    if (!hasCompare || !wipeOverlay || !wipeLine || !wipeHandle) return;
    wipeOverlay.classList.toggle('hidden', !currentImg || showOrig);
    wipeLine.style.left = `${splitPct}%`;
    wipeHandle.style.left = `${splitPct}%`;
    wipeHandle.setAttribute('aria-valuenow', String(Math.round(splitPct)));
  }

  function compositeView() {
    if (!currentImg || origOff.width === 0) return;
    const W = origOff.width, H = origOff.height;
    canvas.width = W;
    canvas.height = H;
    const ctx2d = canvas.getContext('2d');

    if (!hasCompare || showOrig) {
      ctx2d.drawImage(origOff, 0, 0);
    } else {
      if (procOff.width !== W || procOff.height !== H) {
        procOff.width = W; procOff.height = H;
        procOff.getContext('2d').drawImage(origOff, 0, 0);
      }
      ctx2d.drawImage(procOff, 0, 0);
      if (splitPct > 0) {
        const splitX = Math.round((splitPct / 100) * W);
        ctx2d.save();
        ctx2d.beginPath();
        ctx2d.rect(0, 0, splitX, H);
        ctx2d.clip();
        ctx2d.drawImage(origOff, 0, 0);
        ctx2d.restore();
      }
    }

    if (hasCompare) {
      ctx2d.save();
      ctx2d.font = '600 10px sans-serif';
      if (showOrig) {
        ctx2d.fillStyle = 'rgba(0,0,0,0.68)';
        ctx2d.fillRect(8, 8, 92, 20);
        ctx2d.fillStyle = '#fff';
        ctx2d.fillText('ORIGINAL', 18, 21);
      } else if (splitPct > 0 && splitPct < 100) {
        ctx2d.fillStyle = 'rgba(0,0,0,0.65)';
        ctx2d.fillRect(8, 8, 56, 18);
        ctx2d.fillRect(Math.max(68, W - 64), 8, 56, 18);
        ctx2d.fillStyle = '#fff';
        ctx2d.fillText('BEFORE', 16, 20);
        ctx2d.fillText('AFTER', Math.max(76, W - 54), 20);
      }
      ctx2d.restore();
    }

    if (lastSamplePt) {
      ctx2d.save();
      ctx2d.strokeStyle = '#fff';
      ctx2d.lineWidth = 2;
      ctx2d.beginPath();
      ctx2d.arc(lastSamplePt.x, lastSamplePt.y, 7, 0, Math.PI * 2);
      ctx2d.stroke();
      ctx2d.strokeStyle = '#25C7C9';
      ctx2d.lineWidth = 1.5;
      ctx2d.beginPath();
      ctx2d.arc(lastSamplePt.x, lastSamplePt.y, 9, 0, Math.PI * 2);
      ctx2d.stroke();
      ctx2d.restore();
    }

    syncWipeOverlayPosition();
  }

  function refreshProcessed() {
    if (!currentImg || origOff.width === 0) return;
    if (hasCompare) {
      renderProcessed(origOff, procOff, activeMode);
    }
    compositeView();
  }

  function runExtract(notifyTool = true) {
    if (!currentImg) return;
    const k = Number(countSel?.value || defaultCount);
    const extracted = extractPerceptualPalette(currentImg, k);
    if (!extracted.length) return;
    const colors = extracted.map(e => e.hex);
    stripEl.innerHTML = extracted.map(e => `
      <button type="button" class="painter-extract-chip" data-pchip="${escapeHtml(e.hex)}" title="Click to use or add ${escapeHtml(e.hex)}">
        <i style="background:${escapeHtml(e.hex)}"></i>
        <span>${escapeHtml(e.hex)}</span>
      </button>
    `).join('');
    stripEl.classList.remove('hidden');
    stripEl.querySelectorAll('[data-pchip]').forEach(b => {
      b.addEventListener('click', () => {
        if (onSamplePixel) onSamplePixel(b.dataset.pchip, 'extracted-chip');
      });
    });
    if (notifyTool && onExtractPalette) onExtractPalette(colors, extracted);
  }

  function showImage(img, name, { triggerExtract = false, notifyCallback = false } = {}) {
    currentImg = img;
    lastSamplePt = null;
    const natW = Math.max(1, img.naturalWidth || img.width || 1);
    const natH = Math.max(1, img.naturalHeight || img.height || 1);
    fullResOff.width = natW;
    fullResOff.height = natH;
    const fctx = fullResOff.getContext('2d', { willReadFrequently: true });
    fctx.imageSmoothingEnabled = false;
    fctx.clearRect(0, 0, natW, natH);
    fctx.drawImage(img, 0, 0, natW, natH);
    drawScaledImageToCanvas(img, origOff, 640);
    canvas.classList.remove('hidden');
    emptyEl.classList.add('hidden');
    sampleBar.classList.remove('hidden');
    showOrigBtn?.classList.remove('hidden');
    if (extractBtn) extractBtn.disabled = false;
    sampleText.textContent = `"${name}" (${img.naturalWidth || img.width}×${img.naturalHeight || img.height}) — drag divider to compare or click to sample.`;
    if (notifyCallback && onImageLoaded) onImageLoaded(img, name);
    if (triggerExtract && autoExtract && showExtract) {
      runExtract(true);
    }
    refreshProcessed();
  }

  bindImageDropzone({
    zoneEl: boxEl,
    inputEl: fileInp,
    onImage: (decoded, file) => {
      setSharedImage(decoded.img, file.name);
      lastRenderId = sharedImageState.id;
      showImage(decoded.img, file.name, { triggerExtract: true, notifyCallback: true });
      toast(decoded.note ? `Loaded "${file.name}" (${decoded.note})` : `Loaded "${file.name}" & extracted dominant palette.`);
    },
    onError: msg => toast(msg || 'Image could not be loaded.')
  });

  collapseBtn?.addEventListener('click', () => {
    const collapsed = containerEl.classList.toggle('is-collapsed');
    collapseBtn.setAttribute('aria-expanded', String(!collapsed));
    const lbl = collapseBtn.querySelector('span:last-child');
    if (lbl) lbl.textContent = collapsed ? 'Expand' : 'Collapse';
  });

  eyeBtn?.addEventListener('click', () => {
    eyeActive = !eyeActive;
    eyeBtn.classList.toggle('is-active', eyeActive);
    eyeBtn.setAttribute('aria-pressed', String(eyeActive));
    boxEl.classList.toggle('is-eyedrop', eyeActive);
    if (eyeActive) toast('Eye Picker active — click any point on the image.');
  });

  nativeEyeBtn?.addEventListener('click', async () => {
    try {
      const picked = await new window.EyeDropper().open();
      const hex = normalizeHex(picked.sRGBHex);
      if (hex) {
        lastSampleHex = hex;
        sampleChip.style.background = hex;
        sampleText.textContent = `Picked ${hex} (${colorName(hex)})`;
        useSampleBtn?.classList.remove('hidden');
        if (onSamplePixel) onSamplePixel(hex, 'screen-eyedropper');
      }
    } catch { /* user cancelled */ }
  });

  function sampleCanvasAt(clientX, clientY) {
    if (!currentImg || origOff.width === 0) return;
    const src = fullResOff.width > 0 ? fullResOff : origOff;
    const mapped = mapPointerToSourcePixel(clientX, clientY, canvas, src.width, src.height);
    if (!mapped) return;
    const d = src.getContext('2d', { willReadFrequently: true }).getImageData(mapped.x, mapped.y, 1, 1).data;
    const hex = rgbToHex({ r: d[0], g: d[1], b: d[2] });
    lastSampleHex = hex;
    lastSamplePt = {
      x: clamp(Math.floor(mapped.nx * origOff.width), 0, origOff.width - 1),
      y: clamp(Math.floor(mapped.ny * origOff.height), 0, origOff.height - 1)
    };
    sampleChip.style.background = hex;
    sampleText.textContent = `Picked ${hex} (${colorName(hex)})`;
    useSampleBtn?.classList.remove('hidden');
    compositeView();
    if (onSamplePixel) onSamplePixel(hex, eyeActive ? 'eyedropper' : 'pixel');
  }

  let dragMode = null; // 'handle' | 'canvas' | null
  let dragStartX = 0;
  let didDragWipe = false;

  const updateSplitFromClientX = clientX => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const pct = clamp(((clientX - rect.left) / rect.width) * 100, 0, 100);
    splitPct = Math.round(pct);
    if (showOrig) {
      showOrig = false;
      if (showOrigBtn) {
        showOrigBtn.classList.remove('is-active');
        showOrigBtn.setAttribute('aria-pressed', 'false');
      }
    }
    compositeView();
  };

  if (hasCompare && wipeHandle) {
    wipeHandle.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      dragMode = 'handle';
      didDragWipe = true;
      boxEl.classList.add('is-dragging-wipe');
      wipeHandle.setPointerCapture?.(e.pointerId);
    });
    wipeHandle.addEventListener('pointermove', e => {
      if (dragMode !== 'handle') return;
      e.preventDefault();
      updateSplitFromClientX(e.clientX);
    });
    const endHandleDrag = () => {
      if (dragMode === 'handle') {
        dragMode = null;
        boxEl.classList.remove('is-dragging-wipe');
      }
    };
    wipeHandle.addEventListener('pointerup', endHandleDrag);
    wipeHandle.addEventListener('pointercancel', endHandleDrag);
    wipeHandle.addEventListener('keydown', e => {
      const step = e.shiftKey ? 10 : 5;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        splitPct = clamp(splitPct - step, 0, 100);
        compositeView();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        splitPct = clamp(splitPct + step, 0, 100);
        compositeView();
      }
    });
  }

  canvas?.addEventListener('pointerdown', e => {
    if (!currentImg || origOff.width === 0) return;
    if (eyeActive || !hasCompare) return;
    dragMode = 'canvas';
    dragStartX = e.clientX;
    didDragWipe = false;
    canvas.setPointerCapture?.(e.pointerId);
  });

  canvas?.addEventListener('pointermove', e => {
    if (dragMode !== 'canvas') return;
    if (Math.abs(e.clientX - dragStartX) > 4) {
      didDragWipe = true;
      boxEl.classList.add('is-dragging-wipe');
    }
    if (didDragWipe) {
      e.preventDefault();
      updateSplitFromClientX(e.clientX);
    }
  });

  canvas?.addEventListener('pointerup', e => {
    const wasCanvasDrag = dragMode === 'canvas';
    if (dragMode === 'canvas') {
      dragMode = null;
      boxEl.classList.remove('is-dragging-wipe');
    }
    if (wasCanvasDrag && didDragWipe) {
      e.stopPropagation();
    }
  });

  canvas?.addEventListener('click', e => {
    if (!currentImg || origOff.width === 0) return;
    if (didDragWipe) {
      didDragWipe = false;
      return;
    }
    sampleCanvasAt(e.clientX, e.clientY);
  });

  useSampleBtn?.addEventListener('click', () => {
    if (lastSampleHex && onSamplePixel) onSamplePixel(lastSampleHex, 'button');
  });

  countSel?.addEventListener('change', () => {
    if (currentImg && showExtract) runExtract(true);
  });
  extractBtn?.addEventListener('click', () => runExtract(true));

  showOrigBtn?.addEventListener('click', e => {
    e.stopPropagation();
    showOrig = !showOrig;
    showOrigBtn.classList.toggle('is-active', showOrig);
    showOrigBtn.setAttribute('aria-pressed', String(showOrig));
    const iconSpan = showOrigBtn.querySelector('.lumi-icon');
    const txtSpan = showOrigBtn.querySelector('span:last-child');
    if (iconSpan) iconSpan.innerHTML = showOrig ? UI_ICONS['eye-off'] : UI_ICONS.eye;
    if (txtSpan) txtSpan.textContent = showOrig ? 'Result' : 'Original';
    compositeView();
  });

  containerEl.querySelectorAll('[data-pimg-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeMode = btn.dataset.pimgMode;
      containerEl.querySelectorAll('[data-pimg-mode]').forEach(b => b.classList.toggle('active', b === btn));
      if (onModeChange) onModeChange(activeMode);
      refreshProcessed();
    });
  });

  function syncFromShared(triggerExtract = true) {
    const shared = getSharedImage();
    if (shared && shared.img && shared.id !== lastRenderId) {
      lastRenderId = shared.id;
      showImage(shared.img, shared.name, { triggerExtract, notifyCallback: true });
      return true;
    }
    return false;
  }

  // Initialize from shared image if user uploaded one earlier, else optional initial sample image
  if (!syncFromShared(true)) {
    if (initialImage) {
      showImage(initialImage, initialName, { triggerExtract: false, notifyCallback: false });
    } else if (initialSampleUrl) {
      loadSampleImage(initialSampleUrl).then(img => {
        if (!currentImg && !getSharedImage()) {
          showImage(img, initialName || 'Sample image', { triggerExtract: false, notifyCallback: false });
        }
      }).catch(() => {});
    }
  }

  return {
    syncFromShared,
    setImage: (img, name, triggerExtract = true) => showImage(img, name, { triggerExtract, notifyCallback: true }),
    setMode: m => {
      activeMode = m;
      containerEl.querySelectorAll('[data-pimg-mode]').forEach(b => b.classList.toggle('active', b.dataset.pimgMode === m));
      refreshProcessed();
    },
    getMode: () => activeMode,
    getExtractCount: () => Number(countSel?.value || defaultCount),
    refreshProcessed,
    getImage: () => currentImg,
    getOrigCanvas: () => origOff,
    getCanvas: () => canvas,
    runExtract
  };
}

let importDialog = null;
function ensureImportDialog() {
  if (importDialog) return importDialog;
  importDialog = document.createElement('dialog');
  importDialog.className = 'modal painter-palette-modal';
  importDialog.id = 'painterPaletteImportModal';
  importDialog.innerHTML = `
    <div class="modal-head">
      <span class="eyebrow">PAINTER'S LAB / IMPORT PALETTE</span>
      <button type="button" class="modal-close" id="painterImportClose" aria-label="Close">${UI_ICONS.close}</button>
    </div>
    <div style="display:grid;gap:12px;">
      <input type="search" class="painter-input" id="painterImportSearch" placeholder="Search Open Tools, Specimen Cabinet or Palette Library...">
      <div class="painter-import-confirm hidden" id="painterImportConfirm"></div>
      <div class="painter-import-grid" id="painterImportGrid"></div>
    </div>
  `;
  document.body.appendChild(importDialog);
  importDialog.querySelector('#painterImportClose')?.addEventListener('click', () => importDialog.close());
  importDialog.addEventListener('click', e => {
    if (e.target === importDialog) importDialog.close();
  });
  return importDialog;
}

export function openPaletteImportModal(onSelect, { hasExisting = false, getToolPalettes = null } = {}) {
  const dlg = ensureImportDialog();
  const searchEl = dlg.querySelector('#painterImportSearch');
  const gridEl = dlg.querySelector('#painterImportGrid');
  const confirmEl = dlg.querySelector('#painterImportConfirm');
  searchEl.value = '';
  confirmEl.classList.add('hidden');
  confirmEl.innerHTML = '';

  const fromTools = (getToolPalettes ? getToolPalettes() : [])
    .map(p => ({ name: p.name, source: p.source, colors: p.colors.slice(0, 12) }));
  const seenNames = new Set(fromTools.filter(x => x.source === 'Specimen Cabinet').map(x => `${x.name}:${x.colors.join(',')}`));
  const cabinet = getCabinetPalettes()
    .map(p => ({ name: p.name || 'Saved Study', source: 'Specimen Cabinet', colors: p.colors.slice(0, 12) }))
    .filter(x => !seenNames.has(`${x.name}:${x.colors.join(',')}`));
  const library = (LIBRARY_PALETTES || []).slice(0, 90).map(p => ({
    name: p.name,
    source: p.category || 'Palette Library',
    colors: p.colors.slice(0, 12)
  }));
  const all = [...fromTools, ...cabinet, ...library];

  const render = (q = '') => {
    const term = q.trim().toLowerCase();
    const list = term
      ? all.filter(p => p.name.toLowerCase().includes(term) || p.source.toLowerCase().includes(term))
      : all.slice(0, 48);

    gridEl.innerHTML = list.map((p, idx) => `
      <button type="button" class="painter-import-card" data-imp-idx="${idx}">
        <div class="painter-import-swatches">
          ${p.colors.map(c => `<span style="background:${escapeHtml(c)}"></span>`).join('')}
        </div>
        <strong>${escapeHtml(p.name)}</strong>
        <small>${escapeHtml(p.source)} · ${p.colors.length} colours</small>
      </button>
    `).join('') || '<p class="muted" style="grid-column:1/-1;margin:8px 0;">No matching palettes found.</p>';

    gridEl.querySelectorAll('.painter-import-card').forEach(btn => {
      btn.addEventListener('click', () => {
        const picked = list[Number(btn.dataset.impIdx)];
        if (!picked) return;
        if (hasExisting) {
          confirmEl.innerHTML = `
            <span style="font-size:13px;">Import <strong>${escapeHtml(picked.name)}</strong> (${picked.colors.length} colours)? Existing colours are kept unless replaced.</span>
            <div class="painter-row">
              <button type="button" class="small-button" id="pImpAppend">Append</button>
              <button type="button" class="button button-dark" style="min-height:34px!important;padding:6px 12px!important;" id="pImpReplace">Replace Existing</button>
              <button type="button" class="tiny-action" id="pImpCancel">Cancel</button>
            </div>
          `;
          confirmEl.classList.remove('hidden');
          confirmEl.querySelector('#pImpReplace').onclick = () => {
            confirmEl.classList.add('hidden');
            if (onSelect) onSelect(picked.colors, picked.name, 'replace');
            dlg.close();
          };
          confirmEl.querySelector('#pImpAppend').onclick = () => {
            confirmEl.classList.add('hidden');
            if (onSelect) onSelect(picked.colors, picked.name, 'append');
            dlg.close();
          };
          confirmEl.querySelector('#pImpCancel').onclick = () => confirmEl.classList.add('hidden');
        } else {
          if (onSelect) onSelect(picked.colors, picked.name, 'replace');
          dlg.close();
        }
      });
    });
  };

  searchEl.oninput = () => render(searchEl.value);
  render('');
  dlg.showModal();
}

function enhancePainterSection(sectionEl) {
  if (!sectionEl) return;
  sectionEl.querySelectorAll('.painter-collapsible > summary').forEach(sum => {
    if (!sum.querySelector('.painter-summary-chevron')) {
      sum.insertAdjacentHTML('beforeend', `<span class="lumi-icon lumi-icon-sm painter-summary-chevron" aria-hidden="true">${UI_ICONS.chevronDown}</span>`);
    }
  });
  const ws = sectionEl.querySelector('.painter-workspace');
  const stage = ws?.querySelector(':scope > .painter-stage');
  const panel = ws?.querySelector(':scope > .painter-panel');
  const imgHost = stage?.querySelector(':scope > .painter-img-host');
  if (!ws || !stage || !panel || !imgHost) return;

  let scrollWrap = ws.querySelector(':scope > .painter-scroll-area');
  if (!scrollWrap) {
    scrollWrap = document.createElement('div');
    scrollWrap.className = 'painter-scroll-area';
  }

  const mq = window.matchMedia('(max-width: 960px)');
  const syncDockLayout = () => {
    if (mq.matches) {
      ws.classList.add('has-top-dock');
      if (imgHost.parentElement !== ws) ws.prepend(imgHost);
      if (scrollWrap.parentElement !== ws) ws.appendChild(scrollWrap);
      if (panel.parentElement !== scrollWrap) scrollWrap.appendChild(panel);
      if (stage.parentElement !== scrollWrap) scrollWrap.appendChild(stage);
    } else {
      ws.classList.remove('has-top-dock');
      if (panel.parentElement !== ws) ws.appendChild(panel);
      if (stage.parentElement !== ws) ws.appendChild(stage);
      if (imgHost.parentElement !== stage) stage.prepend(imgHost);
      if (scrollWrap.parentElement === ws) scrollWrap.remove();
    }
  };
  syncDockLayout();
  mq.addEventListener?.('change', syncDockLayout);
}

export function initPaintersLab(ctx) {
  // 1. Populate mega-menu panel dynamically
  const megaPanel = document.getElementById('megaPainterPanel');
  if (megaPanel) {
    megaPanel.innerHTML = PAINTER_LAB_TOOLS.map(t =>
      `<a href="#${t.route}" role="menuitem">${escapeHtml(t.title)}</a>`
    ).join('');
  }

  // 2. Populate #catalogueGrid Painter's Lab cards dynamically into the single continuous grid
  const catalogueGrid = document.getElementById('catalogueGrid');
  if (catalogueGrid) {
    catalogueGrid.querySelectorAll('.tool-card[data-cat="painter"]').forEach(el => el.remove());
    const anchor = catalogueGrid.querySelector('.tool-card[data-cat="libraries"]');
    const html = PAINTER_LAB_TOOLS.map(t => `
      <a class="tool-card" style="--card-hue:${t.hue ?? 200}" href="#${t.route}" data-open-tool="${t.route}" data-cat="painter">
        <div data-tool-thumb="${t.thumb}"></div>
        <h3>${escapeHtml(t.title)}</h3>
      </a>
    `).join('');
    if (anchor) anchor.insertAdjacentHTML('beforebegin', html);
    else catalogueGrid.insertAdjacentHTML('beforeend', html);
  }

  const instances = new Map();
  const loading = new Map();
  const openImportWithCtx = (onSelect, opts = {}) =>
    openPaletteImportModal(onSelect, { getToolPalettes: ctx.getToolPalettes, ...opts });

  async function ensureTool(route, hashStr = '') {
    const tool = PAINTER_LAB_TOOLS.find(t => t.route === route);
    if (!tool) return null;
    if (instances.has(route)) {
      const api = instances.get(route);
      api?.onEnter?.(hashStr);
      return api;
    }
    if (!loading.has(route)) {
      loading.set(route, tool.load().then(initFn => {
        const api = initFn({
          ...ctx,
          openPaletteImportModal: openImportWithCtx,
          termBtn,
          setupMobileTabs,
          parseHexList,
          renderTargetColorControl,
          bindTargetColorControl,
          loadSampleImage,
          mountImageWorkflowPanel: (el, o) => mountImageWorkflowPanel(el, { toast: ctx.toast, ...o }),
          getSharedImage,
          setSharedImage,
          loadImageFile,
          drawScaledImageToCanvas,
          extractPerceptualPalette,
          renderQuantizedCanvas,
          srgbToLin,
          linToSrgb
        });
        instances.set(route, api || {});
        enhancePainterSection(document.getElementById(`page-${route}`));
        api?.onEnter?.(hashStr);
        return api;
      }).catch(err => {
        console.error(`Painter's Lab failed to load "${route}":`, err);
        return null;
      }));
    }
    return loading.get(route);
  }

  return {
    routes: PAINTER_ROUTES,
    onRouteEnter: (route, hashStr) => ensureTool(route, hashStr),
    randomizeToolEntry: async (route) => {
      const api = await ensureTool(route);
      api?.randomize?.();
    }
  };
}
