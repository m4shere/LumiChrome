/* ============================================================
   LUMICHROME — PAINTER'S LAB: VALUE & TONAL CHECKER
   Strict separation between aesthetic image adjustments and
   unbiased Rec.709 relative luminance / OKLab lightness analysis.
   ============================================================ */

import {
  clamp, normalizeHex, hexToRgb, rgbToHex, relativeLuminance,
  contrastRatio, rgbToOklab, colorName
} from '../color.js';
import { escapeHtml, downloadBlob } from '../export.js';
import { UI_ICONS } from '../assets.js';

const DEFAULT_IMG_ADJ = {
  exposure: 0,
  brightness: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
  highlights: 0,
  shadows: 0
};

const CONTEXT_EXAMPLES = [
  {
    id: 'fg-bg',
    label: 'Foreground vs Background (Trap)',
    note: 'Notice how vivid orange and medium blue look distinct in hue, yet share nearly identical relative luminance and merge in grayscale.',
    colors: ['#D95F38', '#3B7EA1', '#264653', '#E9C46A']
  },
  {
    id: 'obj-shadow',
    label: 'Object vs Cast Shadow',
    note: 'Lit object plane vs cool shadow plane; healthy tonal separation keeps form readable.',
    colors: ['#E06D53', '#523A4A', '#2B2230']
  },
  {
    id: 'subj-env',
    label: 'Subject vs Environment',
    note: 'Warm focal figure against a muted atmospheric backdrop.',
    colors: ['#F2B84B', '#7C8B7D', '#5F6D66', '#3A4644']
  },
  {
    id: 'hl-mid',
    label: 'Highlight vs Midtone',
    note: 'Subtle value step between sunlit highlight and local midtone.',
    colors: ['#FAF0D7', '#D8B476', '#9E7339']
  },
  {
    id: 'still-life',
    label: 'Still Life Value Grouping',
    note: 'Ceramic pitcher, apple, foliage and dark tabletop across 5 value groups.',
    colors: ['#F4EFE6', '#C93B32', '#4F7742', '#8B684B', '#232024']
  }
];

function srgbToLin(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
function linToSrgb(v) {
  const c = v <= 0.0031308 ? 12.92 * v : 1.055 * (v ** (1 / 2.4)) - 0.055;
  return clamp(Math.round(c * 255), 0, 255);
}

// Pure Rec.709 relative luminance -> sRGB grayscale (no contrast boost!)
function toTrueGrayscaleRgb(r, g, b) {
  const Y = 0.2126 * srgbToLin(r) + 0.7152 * srgbToLin(g) + 0.0722 * srgbToLin(b);
  const gVal = linToSrgb(clamp(Y, 0, 1));
  return { r: gVal, g: gVal, b: gVal, Y };
}

function adjustPixelRgb(r, g, b, adj) {
  let lr = srgbToLin(r), lg = srgbToLin(g), lb = srgbToLin(b);

  if (adj.exposure !== 0) {
    const mult = 2 ** adj.exposure;
    lr *= mult; lg *= mult; lb *= mult;
  }

  let sr = linToSrgb(clamp(lr, 0, 1));
  let sg = linToSrgb(clamp(lg, 0, 1));
  let sb = linToSrgb(clamp(lb, 0, 1));

  if (adj.brightness !== 0) {
    const shift = (adj.brightness / 100) * 255;
    sr = clamp(sr + shift, 0, 255);
    sg = clamp(sg + shift, 0, 255);
    sb = clamp(sb + shift, 0, 255);
  }

  if (adj.contrast !== 0) {
    const f = ((100 + adj.contrast) / 100) ** 2;
    sr = clamp((sr - 128) * f + 128, 0, 255);
    sg = clamp((sg - 128) * f + 128, 0, 255);
    sb = clamp((sb - 128) * f + 128, 0, 255);
  }

  if (adj.highlights !== 0 || adj.shadows !== 0) {
    const lum = (0.2126 * sr + 0.7152 * sg + 0.0722 * sb) / 255;
    const shW = (1 - lum) ** 2;
    const hlW = lum ** 2;
    const delta = (adj.shadows * shW + adj.highlights * hlW) * 1.4;
    sr = clamp(sr + delta, 0, 255);
    sg = clamp(sg + delta, 0, 255);
    sb = clamp(sb + delta, 0, 255);
  }

  if (adj.saturation !== 0) {
    const gray = 0.2126 * sr + 0.7152 * sg + 0.0722 * sb;
    const s = 1 + adj.saturation / 100;
    sr = clamp(gray + (sr - gray) * s, 0, 255);
    sg = clamp(gray + (sg - gray) * s, 0, 255);
    sb = clamp(gray + (sb - gray) * s, 0, 255);
  }

  if (adj.temperature !== 0) {
    const t = adj.temperature * 0.85;
    sr = clamp(sr + t, 0, 255);
    sg = clamp(sg + t * 0.15, 0, 255);
    sb = clamp(sb - t, 0, 255);
  }

  return { r: Math.round(sr), g: Math.round(sg), b: Math.round(sb) };
}

function createSampleSceneCanvas() {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 300;
  const x = c.getContext('2d');
  // Sky / studio backdrop
  const bg = x.createLinearGradient(0, 0, 0, 210);
  bg.addColorStop(0, '#3B7EA1');
  bg.addColorStop(1, '#7CA6B8');
  x.fillStyle = bg;
  x.fillRect(0, 0, 480, 210);
  // Tabletop
  x.fillStyle = '#6E5544';
  x.fillRect(0, 210, 480, 90);
  // Cast shadow
  x.fillStyle = 'rgba(32, 24, 38, 0.55)';
  x.beginPath();
  x.ellipse(275, 232, 95, 22, 0, 0, Math.PI * 2);
  x.fill();
  // Ceramic pitcher (high value)
  x.fillStyle = '#F2EAD9';
  x.beginPath();
  x.ellipse(165, 165, 48, 66, 0, 0, Math.PI * 2);
  x.fill();
  // Orange / persimmon (similar luminance to backdrop blue!)
  x.fillStyle = '#D95F38';
  x.beginPath();
  x.arc(265, 194, 42, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#F39C6B';
  x.beginPath();
  x.arc(250, 178, 14, 0, Math.PI * 2);
  x.fill();
  // Leaf
  x.fillStyle = '#4C7A47';
  x.beginPath();
  x.ellipse(318, 175, 30, 14, -0.45, 0, Math.PI * 2);
  x.fill();
  return c;
}

export function initValueChecker(ctx) {
  const mount = document.getElementById('valueCheckerMount');
  const section = document.getElementById('page-value-checker');
  if (!mount) return {};

  ctx.setupMobileTabs(section);

  const state = {
    colors: ['#1D1D1B', '#576150', '#CDBBA2', '#AD3A2F', '#F4F4F4'],
    adj: { ...DEFAULT_IMG_ADJ },
    analyseSource: 'original', // 'original' | 'adjusted' | 'grayscale'
    scaleSteps: 9,
    compareMode: 'split', // 'split' | 'original' | 'grayscale'
    imgObj: null,
    origData: null,
    adjData: null,
    activeContext: CONTEXT_EXAMPLES[0]
  };

  const ADJ_CONTROLS = [
    { key: 'exposure', label: 'Exposure', min: -2, max: 2, step: 0.1, unit: ' EV' },
    { key: 'brightness', label: 'Brightness', min: -50, max: 50, step: 1, unit: '%' },
    { key: 'contrast', label: 'Contrast', min: -50, max: 50, step: 1, unit: '' },
    { key: 'saturation', label: 'Saturation', min: -100, max: 100, step: 1, unit: '%' },
    { key: 'temperature', label: 'Temperature', min: -50, max: 50, step: 1, unit: '' },
    { key: 'highlights', label: 'Highlights', min: -50, max: 50, step: 1, unit: '' },
    { key: 'shadows', label: 'Shadows', min: -50, max: 50, step: 1, unit: '' }
  ];

  mount.innerHTML = `
    <div class="painter-mobile-tabs" role="tablist" aria-label="Value Checker views">
      <button type="button" class="painter-mobile-tab active" data-tab="preview" aria-selected="true">Analysis &amp; Previews</button>
      <button type="button" class="painter-mobile-tab" data-tab="controls" aria-selected="false">Image &amp; Colours</button>
    </div>
    <div class="painter-workspace">
      <aside class="painter-panel">
        <div class="painter-sec">
          <div class="painter-sec-head">
            <span class="eyebrow">01 / CUSTOMISE PALETTE</span>
            <button type="button" class="tiny-action" id="valImportPalBtn">Import palette</button>
          </div>
          <div class="painter-row">
            <input type="color" id="valPickColor" value="#D95F38" aria-label="Pick colour">
            <input type="text" class="painter-input" id="valHexPaste" placeholder="Add HEX(s) e.g. #D95F38, #3B7EA1" style="flex:1;min-width:110px;">
            <button type="button" class="small-button" id="valAddHexBtn">Add</button>
          </div>
          <p class="muted" style="margin:0;font-size:12px;">Uploading an image automatically extracts its dominant palette; use Eye Picker or the swatches to customise.</p>
        </div>

        <div class="painter-sec">
          <div class="painter-sec-head">
            <span class="eyebrow">02 / ANALYSIS SOURCE ${ctx.termBtn('tonal-value', 'Tonal Value & Luminance')}</span>
          </div>
          <select class="painter-select" id="valAnalyseSource" aria-label="Choose what to analyse">
            <option value="original">Analyse Original (Unadjusted)</option>
            <option value="adjusted">Analyse Adjusted Image / Colours</option>
            <option value="grayscale">Analyse Pure Grayscale Representation</option>
          </select>
          <div class="painter-note">
            <strong>Scientific Honesty:</strong> Analytical grayscale uses unbiased Rec. 709 luminance (<code>0.2126R + 0.7152G + 0.0722B</code> in linear light), never HSL Lightness or cinematic contrast filters.
          </div>
        </div>

        <div class="painter-sec">
          <div class="painter-sec-head">
            <span class="eyebrow">03 / IMAGE ADJUSTMENTS</span>
            <button type="button" class="tiny-action" id="valResetAdjBtn">Reset all</button>
          </div>
          <div style="display:grid;gap:10px;">
            ${ADJ_CONTROLS.map(c => `
              <div class="painter-field">
                <div class="painter-field-head">
                  <label for="valAdj_${c.key}">${c.label}</label>
                  <span>
                    <span class="painter-val" id="valAdjOut_${c.key}">0${c.unit}</span>
                    <button type="button" class="mod-slider-reset" data-val-reset="${c.key}" title="Reset ${c.label}">↺</button>
                  </span>
                </div>
                <input type="range" class="painter-range" id="valAdj_${c.key}" data-val-adj="${c.key}" min="${c.min}" max="${c.max}" step="${c.step}" value="0">
              </div>
            `).join('')}
          </div>
        </div>

        <div class="painter-sec">
          <span class="eyebrow">04 / PRACTICAL EXAMPLES ${ctx.termBtn('simultaneous-contrast', 'Simultaneous Contrast')}</span>
          <select class="painter-select" id="valContextSelect">
            ${CONTEXT_EXAMPLES.map(ex => `<option value="${ex.id}">${escapeHtml(ex.label)}</option>`).join('')}
          </select>
        </div>
      </aside>

      <div class="painter-stage">
        <div class="painter-sec-head">
          <div>
            <span class="eyebrow">ALIGNED PALETTE VALUE COMPARISON</span>
            <p class="muted" style="margin:4px 0 0;font-size:13px;">Compare your palette against exact Rec. 709 relative-luminance grayscale directly beneath it to spot close values immediately.</p>
          </div>
          <div class="painter-row">
            <button type="button" class="tiny-action" id="valExportCompBtn">Download Comparison PNG ↓</button>
            <button type="button" class="button button-outline" id="valSaveBtn">Save to Cabinet</button>
            <button type="button" class="button button-dark" id="valExportBtn">Export</button>
          </div>
        </div>

        <section class="val-aligned-board" id="valAlignedBoard" aria-label="Original palette aligned with grayscale luminance comparison"></section>

        <div class="val-alerts-box">
          <div class="painter-sec-head">
            <span class="eyebrow">TONAL SEPARATION &amp; CLOSE-VALUE DIAGNOSTICS</span>
          </div>
          <div class="val-summary-strip" id="valSummaryStrip"></div>
          <div id="valCloseValueAlerts"></div>
        </div>

        <div class="val-scale-bar">
          <div class="painter-sec-head">
            <span class="eyebrow">REFERENCE TONAL VALUE SCALE</span>
            <div class="painter-tabs" id="valScaleTabs">
              <button type="button" class="painter-tab" data-steps="5">5-Step</button>
              <button type="button" class="painter-tab active" data-steps="9">9-Step</button>
              <button type="button" class="painter-tab" data-steps="11">11-Step</button>
            </div>
          </div>
          <div class="val-scale-strip" id="valScaleStrip"></div>
        </div>

        <div class="painter-img-host" id="valImageDock"></div>

        <div>
          <span class="eyebrow" style="display:block;margin-bottom:8px;">ADJACENT CONTRAST &amp; CONTEXTUAL TEST</span>
          <div class="val-sep-grid" id="valSepGrid"></div>
          <div class="val-context-preview" id="valContextPreview" style="margin-top:12px;"></div>
          <p class="muted" id="valContextNote" style="margin:8px 0 0;font-size:13px;"></p>
        </div>

        <div>
          <div class="painter-sec-head" style="margin-bottom:10px;">
            <span class="eyebrow">INDIVIDUAL COLOUR METRICS ${ctx.termBtn('oklch', 'OKLCH & Perceptual Lightness')}</span>
            <div class="painter-tabs" id="valCompareModeTabs">
              <button type="button" class="painter-tab active" data-cmode="split">Side-by-Side</button>
              <button type="button" class="painter-tab" data-cmode="original">Original</button>
              <button type="button" class="painter-tab" data-cmode="grayscale">Grayscale</button>
            </div>
          </div>
          <div class="val-compare-list" id="valCompareList"></div>
        </div>
      </div>
    </div>
  `;

  function getValueGroup(Y, steps) {
    const idx = Math.min(steps - 1, Math.max(0, Math.floor((1 - Y) * steps)));
    return `Step ${idx + 1}/${steps}`;
  }

  let imgDock = null;

  function renderProcessedPixels(origCanvas, procCanvas, mode) {
    const w = origCanvas.width, h = origCanvas.height;
    procCanvas.width = w;
    procCanvas.height = h;
    const src = origCanvas.getContext('2d').getImageData(0, 0, w, h).data;
    const pCtx = procCanvas.getContext('2d');
    const outImg = pCtx.createImageData(w, h);
    const dst = outImg.data;
    const needAdj = mode === 'adjusted' || state.analyseSource === 'adjusted';
    const needGray = mode === 'grayscale';

    for (let i = 0; i < src.length; i += 4) {
      let r = src[i], g = src[i + 1], b = src[i + 2];
      if (needAdj) {
        const p = adjustPixelRgb(r, g, b, state.adj);
        r = p.r; g = p.g; b = p.b;
      }
      if (needGray) {
        const gray = toTrueGrayscaleRgb(r, g, b);
        r = gray.r; g = gray.g; b = gray.b;
      }
      dst[i] = r; dst[i + 1] = g; dst[i + 2] = b; dst[i + 3] = src[i + 3];
    }
    pCtx.putImageData(outImg, 0, 0);
  }

  function renderScale() {
    const strip = mount.querySelector('#valScaleStrip');
    const n = state.scaleSteps;
    strip.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
    const cells = [];
    for (let i = 0; i < n; i++) {
      const L = 1 - i / (n - 1); // 1 (white) -> 0 (black)
      const v = linToSrgb(L);
      const bg = rgbToHex({ r: v, g: v, b: v });
      const fg = L > 0.38 ? '#111' : '#f5f5f5';
      cells.push(`<div class="val-scale-step" style="background:${bg};color:${fg}"><span>${i + 1}</span></div>`);
    }
    strip.innerHTML = cells.join('');
  }

  function getAnalysedHex(hex) {
    if (state.analyseSource === 'adjusted') {
      const parsed = hexToRgb(hex);
      if (!parsed) return null;
      const p = adjustPixelRgb(parsed.r, parsed.g, parsed.b, state.adj);
      return rgbToHex({ r: p.r, g: p.g, b: p.b });
    }
    return hex;
  }

  function analyseItem(hex) {
    const eff = getAnalysedHex(hex) || hex;
    const rgb = hexToRgb(eff);
    if (!rgb) return null;
    const Y = relativeLuminance(eff);
    const labL = Math.round(rgbToOklab(rgb).L * 100);
    const gray = toTrueGrayscaleRgb(rgb.r, rgb.g, rgb.b);
    const grayHex = rgbToHex({ r: gray.r, g: gray.g, b: gray.b });
    return { orig: hex, eff, Y, labL, grayHex, group: getValueGroup(Y, state.scaleSteps) };
  }

  function computeClosePairs(analysed) {
    const closePairs = [];
    const collided = new Map();
    for (let i = 0; i < analysed.length; i++) {
      for (let j = i + 1; j < analysed.length; j++) {
        const a = analysed[i], b = analysed[j];
        const dL = Math.abs(a.labL - b.labL);
        const dY = Math.abs(a.Y - b.Y);
        if (dL <= 8 || dY <= 0.04) {
          closePairs.push({ i, j, a, b, dL, dY });
          collided.set(i, (collided.get(i) || 0) + 1);
          collided.set(j, (collided.get(j) || 0) + 1);
        }
      }
    }
    return { closePairs, collided };
  }

  function renderAlignedBoard(analysed, collided) {
    const board = mount.querySelector('#valAlignedBoard');
    if (!board) return;
    const n = analysed.length;
    const colsStyle = `grid-template-columns: repeat(${Math.max(1, n)}, minmax(50px, 1fr));`;

    board.innerHTML = `
      <div class="val-aligned-section">
        <div class="val-aligned-head">
          <span class="eyebrow">ORIGINAL PALETTE (${n} ${n === 1 ? 'COLOUR' : 'COLOURS'})</span>
          <div class="painter-row">
            ${n < 12 ? `<button type="button" class="tiny-action" id="valBoardAddBtn">+ Add Colour</button>` : ''}
            <button type="button" class="tiny-action" id="valCopyOrigRowBtn">Copy Original HEX</button>
          </div>
        </div>
        <div class="val-aligned-scroll">
          <div class="val-aligned-row" id="valOrigRow" style="${colsStyle}">
            ${analysed.map((c, idx) => `
              <div class="val-aligned-cell" data-orig-cell="${idx}">
                <div class="val-aligned-swatch${collided.has(idx) ? ' has-collision' : ''}" data-orig-swatch="${idx}" data-index="${idx}" data-hex="${escapeHtml(c.eff)}" style="background:${escapeHtml(c.eff)}"></div>
                <div class="val-aligned-caption">
                  <button type="button" class="val-aligned-hex" data-val-copy="${escapeHtml(c.eff)}" data-orig-hex="${idx}" title="Click to copy HEX">${escapeHtml(c.eff)}</button>
                  <span class="val-aligned-metric" data-orig-name="${idx}">#${idx + 1}</span>
                </div>
                <div class="val-aligned-tools-bar">
                  <button type="button" class="val-mini-btn" data-val-move="${idx}:-1" title="Move left" aria-label="Move colour left" ${idx === 0 ? 'disabled' : ''}><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
                  <label class="val-mini-btn" title="Edit colour ${idx + 1}" style="position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;">
                    <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.edit}</span><input type="color" value="${escapeHtml(c.orig)}" data-board-edit="${idx}" aria-label="Edit palette colour ${idx + 1}" style="position:absolute;opacity:0;inset:0;cursor:pointer;">
                  </label>
                  <button type="button" class="val-mini-btn" data-val-move="${idx}:1" title="Move right" aria-label="Move colour right" ${idx === n - 1 ? 'disabled' : ''}><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>
                  ${n > 2 ? `<button type="button" class="val-mini-btn" data-board-del="${idx}" title="Remove colour" aria-label="Remove colour ${idx + 1}"><span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.trash}</span></button>` : ''}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="val-aligned-divider"></div>

      <div class="val-aligned-section">
        <div class="val-aligned-head">
          <span class="eyebrow">GRAYSCALE — RELATIVE LUMINANCE (REC. 709 LINEAR)</span>
          <button type="button" class="tiny-action" id="valCopyGrayRowBtn">Copy Grayscale HEX</button>
        </div>
        <div class="val-aligned-scroll">
          <div class="val-aligned-row" id="valGrayRow" style="${colsStyle}">
            ${analysed.map((c, idx) => `
              <div class="val-aligned-cell" data-gray-cell="${idx}">
                <div class="val-aligned-swatch${collided.has(idx) ? ' has-collision' : ''}" data-gray-swatch="${idx}" data-index="${idx}" data-hex="${escapeHtml(c.grayHex)}" style="background:${escapeHtml(c.grayHex)}"></div>
                <div class="val-aligned-caption">
                  <button type="button" class="val-aligned-hex" data-val-copy="${escapeHtml(c.grayHex)}" data-gray-hex="${idx}" title="Click to copy grayscale HEX">${escapeHtml(c.grayHex)}</button>
                  <span class="val-aligned-metric" data-gray-lum="${idx}">Y ${c.Y.toFixed(2)} · L* ${c.labL}%</span>
                </div>
                ${collided.has(idx) ? `<span class="val-collision-pill" title="Very close luminance to another colour in this palette">≈ Close</span>` : ''}
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    board.querySelector('#valBoardAddBtn')?.addEventListener('click', () => {
      const picked = normalizeHex(mount.querySelector('#valPickColor')?.value) || '#25C7C9';
      if (state.colors.length < 12) {
        state.colors.push(picked);
        renderSwatchesAndSeparation();
      }
    });
    board.querySelector('#valCopyOrigRowBtn')?.addEventListener('click', () => {
      ctx.copy(analysed.map(a => a.eff).join(', '));
    });
    board.querySelector('#valCopyGrayRowBtn')?.addEventListener('click', () => {
      ctx.copy(analysed.map(a => a.grayHex).join(', '));
    });
    board.querySelectorAll('[data-val-copy]').forEach(el => {
      el.addEventListener('click', () => ctx.copy(el.dataset.valCopy));
    });
    board.querySelectorAll('[data-val-move]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [rawI, rawD] = btn.dataset.valMove.split(':');
        const i = Number(rawI), d = Number(rawD);
        const j = i + d;
        if (j < 0 || j >= state.colors.length) return;
        [state.colors[i], state.colors[j]] = [state.colors[j], state.colors[i]];
        renderSwatchesAndSeparation();
      });
    });
    board.querySelectorAll('[data-board-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (state.colors.length <= 2) return;
        state.colors.splice(Number(btn.dataset.boardDel), 1);
        renderSwatchesAndSeparation();
      });
    });
    board.querySelectorAll('[data-board-edit]').forEach(inp => {
      inp.addEventListener('input', () => updateSingleSwatchInPlace(Number(inp.dataset.boardEdit), inp.value));
    });
  }

  function renderSecondaryAnalytics(analysed, closePairs) {
    const sumEl = mount.querySelector('#valSummaryStrip');
    const alertsEl = mount.querySelector('#valCloseValueAlerts');
    const listEl = mount.querySelector('#valCompareList');
    const sepEl = mount.querySelector('#valSepGrid');
    const ctxEl = mount.querySelector('#valContextPreview');
    const noteEl = mount.querySelector('#valContextNote');

    if (sumEl && analysed.length) {
      const sorted = [...analysed].sort((a, b) => a.Y - b.Y);
      const darkest = sorted[0], lightest = sorted[sorted.length - 1];
      const maxCr = contrastRatio(darkest.eff, lightest.eff);
      const rangePct = Math.abs(lightest.labL - darkest.labL);
      sumEl.innerHTML = `
        <div class="val-stat-card"><span>DARKEST VALUE</span><strong>${darkest.eff} (Y ${darkest.Y.toFixed(3)})</strong></div>
        <div class="val-stat-card"><span>LIGHTEST VALUE</span><strong>${lightest.eff} (Y ${lightest.Y.toFixed(3)})</strong></div>
        <div class="val-stat-card"><span>TONAL SPAN (ΔL* / MAX CR)</span><strong>${rangePct}% · ${maxCr.toFixed(1)}:1</strong></div>
        <div class="val-stat-card"><span>CLOSE-VALUE PAIRS</span><strong>${closePairs.length ? `${closePairs.length} warning${closePairs.length > 1 ? 's' : ''}` : 'None — clear separation'}</strong></div>
      `;
    }

    if (alertsEl) {
      if (closePairs.length) {
        alertsEl.innerHTML = closePairs.map(cp => `
          <div class="val-alert-banner is-warn">
            <div>
              <strong>Close value between #${cp.i + 1} (${cp.a.eff}) &amp; #${cp.j + 1} (${cp.b.eff})</strong>
              <div class="muted" style="font-size:12px;">These swatches look distinct in hue yet nearly merge in value (Grayscale ${cp.a.grayHex} vs ${cp.b.grayHex} · ΔY = ${cp.dY.toFixed(3)} · ΔL* = ${cp.dL}%).</div>
            </div>
            <span class="painter-badge is-brand">ΔL* ${cp.dL}%</span>
          </div>
        `).join('');
      } else {
        alertsEl.innerHTML = `
          <div class="val-alert-banner">
            <span>All palette colours have healthy tonal separation (every pair differs by &gt; 8% L* and &gt; 0.040 Y).</span>
            <span class="painter-badge">Separated</span>
          </div>
        `;
      }
    }

    if (listEl) {
      listEl.innerHTML = analysed.map((c, idx) => {
        const leftBg = state.compareMode === 'grayscale' ? c.grayHex : c.eff;
        const rightBg = state.compareMode === 'original' ? c.eff : c.grayHex;
        return `
          <article class="val-swatch-card">
            <div class="val-swatch-split" style="${state.compareMode !== 'split' ? 'grid-template-columns:1fr;' : ''}">
              <div class="val-swatch-half" style="background:${leftBg}"><span>${state.compareMode === 'grayscale' ? c.grayHex : c.eff}</span></div>
              ${state.compareMode === 'split' ? `<div class="val-swatch-half" style="background:${rightBg}"><span>GRAY ${c.grayHex}</span></div>` : ''}
            </div>
            <div class="val-swatch-meta">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">
                <strong>#${idx + 1} · ${escapeHtml(colorName(c.orig))}</strong>
                <span style="display:flex;gap:4px;align-items:center;">
                  <label class="mod-icon-btn" title="Edit colour" style="position:relative;overflow:hidden;"><span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.edit}</span><input type="color" value="${escapeHtml(c.orig)}" data-val-edit="${idx}" style="position:absolute;opacity:0;inset:0;cursor:pointer;"></label>
                  ${analysed.length > 2 ? `<button type="button" class="mod-icon-btn" data-val-del="${idx}" aria-label="Remove colour"><span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.trash}</span></button>` : ''}
                </span>
              </div>
              <span class="painter-val">Rel. Luminance (Y): ${c.Y.toFixed(3)}</span>
              <span class="painter-val">Perceptual Lightness (L*): ${c.labL}% · ${c.group}</span>
            </div>
          </article>
        `;
      }).join('');

      listEl.querySelectorAll('[data-val-edit]').forEach(inp => {
        inp.addEventListener('input', () => updateSingleSwatchInPlace(Number(inp.dataset.valEdit), inp.value));
      });
      listEl.querySelectorAll('[data-val-del]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.colors.splice(Number(btn.dataset.valDel), 1);
          renderSwatchesAndSeparation();
        });
      });
    }

    const rows = [];
    for (let i = 0; i < analysed.length - 1; i++) {
      const a = analysed[i], b = analysed[i + 1];
      const dL = Math.abs(a.labL - b.labL);
      const dY = Math.abs(a.Y - b.Y);
      const status = dL >= 18 ? 'Strong separation' : dL >= 9 ? 'Moderate separation' : 'Low separation — merges in grayscale';
      const badgeCls = dL >= 18 ? 'is-brand' : '';
      rows.push(`
        <div class="val-sep-row">
          <div class="val-sep-dots">
            <span class="val-sep-dot" style="background:${a.eff}"></span>
            <span>↔</span>
            <span class="val-sep-dot" style="background:${b.eff}"></span>
          </div>
          <div>
            <strong>${a.eff} vs ${b.eff}</strong>
            <div class="muted" style="font-size:12px;">ΔL* = ${dL}% · ΔY = ${dY.toFixed(3)}</div>
          </div>
          <span class="painter-badge ${badgeCls}">${status}</span>
        </div>
      `);
    }
    if (sepEl) sepEl.innerHTML = rows.join('');

    const fg = analysed[0];
    const bg = analysed[1] || analysed[0];
    if (ctxEl && fg && bg) {
      const fgText = fg.Y > 0.179 ? '#111' : '#fff';
      const fgGrayText = fg.Y > 0.179 ? '#111' : '#fff';
      ctxEl.innerHTML = `
        <div class="val-context-box" style="background:${bg.eff}">
          <div class="val-context-subject" style="background:${fg.eff};color:${fgText}">Colour View (${fg.eff} on ${bg.eff})</div>
        </div>
        <div class="val-context-box" style="background:${bg.grayHex}">
          <div class="val-context-subject" style="background:${fg.grayHex};color:${fgGrayText}">True Value View (ΔL* ${Math.abs(fg.labL - bg.labL)}%)</div>
        </div>
      `;
    }
    if (noteEl) noteEl.textContent = state.activeContext?.note || '';
  }

  function updateSingleSwatchInPlace(idx, rawHex) {
    const clean = normalizeHex(rawHex);
    if (!clean || idx < 0 || idx >= state.colors.length) return;
    state.colors[idx] = clean;
    const analysed = state.colors.map(analyseItem).filter(Boolean);
    const { closePairs, collided } = computeClosePairs(analysed);
    const updated = analysed[idx];

    const origSw = mount.querySelector(`[data-orig-swatch="${idx}"]`);
    const origHex = mount.querySelector(`[data-orig-hex="${idx}"]`);
    const graySw = mount.querySelector(`[data-gray-swatch="${idx}"]`);
    const grayHex = mount.querySelector(`[data-gray-hex="${idx}"]`);
    const grayLum = mount.querySelector(`[data-gray-lum="${idx}"]`);
    if (origSw && graySw && updated) {
      origSw.style.background = updated.eff;
      origSw.dataset.hex = updated.eff;
      if (origHex) { origHex.textContent = updated.eff; origHex.dataset.valCopy = updated.eff; }
      graySw.style.background = updated.grayHex;
      graySw.dataset.hex = updated.grayHex;
      if (grayHex) { grayHex.textContent = updated.grayHex; grayHex.dataset.valCopy = updated.grayHex; }
      if (grayLum) grayLum.textContent = `Y ${updated.Y.toFixed(2)} · L* ${updated.labL}%`;
      analysed.forEach((_, j) => {
        mount.querySelector(`[data-orig-swatch="${j}"]`)?.classList.toggle('has-collision', collided.has(j));
        mount.querySelector(`[data-gray-swatch="${j}"]`)?.classList.toggle('has-collision', collided.has(j));
      });
    } else {
      renderAlignedBoard(analysed, collided);
    }
    renderSecondaryAnalytics(analysed, closePairs);
  }

  function renderSwatchesAndSeparation() {
    const analysed = state.colors.map(analyseItem).filter(Boolean);
    const { closePairs, collided } = computeClosePairs(analysed);
    renderAlignedBoard(analysed, collided);
    renderSecondaryAnalytics(analysed, closePairs);
  }

  imgDock = ctx.mountImageWorkflowPanel?.(mount.querySelector('#valImageDock'), {
    title: 'VALUE COMPARISON & PIXEL PICKER',
    defaultCount: 5,
    autoExtract: true,
    extractLabel: 'Re-extract',
    initialImage: createSampleSceneCanvas(),
    initialName: 'Built-in Still-Life Value Study',
    modePills: [
      { id: 'grayscale', label: 'True Value (Grayscale)' },
      { id: 'adjusted', label: 'Adjusted Image' }
    ],
    defaultMode: 'grayscale',
    renderProcessed: renderProcessedPixels,
    onSamplePixel: (hex, src) => {
      if (src === 'pixel') {
        mount.querySelector('#valPickColor').value = hex;
      }
      if (!state.colors.includes(hex) && state.colors.length < 12) {
        state.colors.unshift(hex);
      } else if (state.colors.length >= 12) {
        state.colors[state.colors.length - 1] = hex;
      }
      renderSwatchesAndSeparation();
      if (src !== 'pixel') ctx.toast(`Added ${hex} to comparison.`);
    },
    onExtractPalette: colors => {
      state.colors = colors.slice(0, 12);
      renderSwatchesAndSeparation();
    }
  });

  mount.querySelector('#valAnalyseSource')?.addEventListener('change', e => {
    state.analyseSource = e.target.value;
    imgDock?.refreshProcessed?.();
    renderSwatchesAndSeparation();
  });

  mount.querySelectorAll('[data-val-adj]').forEach(inp => {
    inp.addEventListener('input', () => {
      const k = inp.dataset.valAdj;
      const v = Number(inp.value);
      state.adj[k] = v;
      const ctrl = ADJ_CONTROLS.find(c => c.key === k);
      const out = mount.querySelector(`#valAdjOut_${k}`);
      if (out) out.textContent = `${v > 0 && ctrl.min < 0 ? '+' : ''}${v}${ctrl.unit}`;
      if (state.analyseSource === 'original' && imgDock?.getMode?.() === 'grayscale') {
        imgDock?.setMode?.('adjusted');
      } else {
        imgDock?.refreshProcessed?.();
      }
      if (state.analyseSource === 'adjusted') renderSwatchesAndSeparation();
    });
  });

  mount.querySelectorAll('[data-val-reset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.valReset;
      state.adj[k] = 0;
      const inp = mount.querySelector(`#valAdj_${k}`);
      if (inp) inp.value = 0;
      const ctrl = ADJ_CONTROLS.find(c => c.key === k);
      const out = mount.querySelector(`#valAdjOut_${k}`);
      if (out) out.textContent = `0${ctrl.unit}`;
      imgDock?.refreshProcessed?.();
      if (state.analyseSource === 'adjusted') renderSwatchesAndSeparation();
    });
  });

  mount.querySelector('#valResetAdjBtn')?.addEventListener('click', () => {
    state.adj = { ...DEFAULT_IMG_ADJ };
    ADJ_CONTROLS.forEach(c => {
      const inp = mount.querySelector(`#valAdj_${c.key}`);
      const out = mount.querySelector(`#valAdjOut_${c.key}`);
      if (inp) inp.value = 0;
      if (out) out.textContent = `0${c.unit}`;
    });
    imgDock?.refreshProcessed?.();
    renderSwatchesAndSeparation();
  });

  mount.querySelector('#valAddHexBtn')?.addEventListener('click', () => {
    const pasted = ctx.parseHexList(mount.querySelector('#valHexPaste').value);
    const picked = normalizeHex(mount.querySelector('#valPickColor').value);
    const list = pasted.length ? pasted : (picked ? [picked] : []);
    if (!list.length) return;
    list.forEach(h => {
      if (!state.colors.includes(h) && state.colors.length < 12) state.colors.push(h);
    });
    mount.querySelector('#valHexPaste').value = '';
    renderSwatchesAndSeparation();
  });

  mount.querySelector('#valImportPalBtn')?.addEventListener('click', () => {
    ctx.openPaletteImportModal((colors, name, mode = 'replace') => {
      if (mode === 'append') {
        for (const c of colors) {
          const h = normalizeHex(c) || c;
          if (!state.colors.includes(h) && state.colors.length < 12) state.colors.push(h);
        }
        ctx.toast(`Appended "${name}" to Value Checker.`);
      } else {
        state.colors = colors.slice(0, 12);
        ctx.toast(`Loaded "${name}" into Value Checker.`);
      }
      renderSwatchesAndSeparation();
    }, { hasExisting: state.colors.length > 0 });
  });

  mount.querySelectorAll('#valScaleTabs .painter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      state.scaleSteps = Number(tab.dataset.steps);
      mount.querySelectorAll('#valScaleTabs .painter-tab').forEach(b => b.classList.toggle('active', b === tab));
      renderScale();
      renderSwatchesAndSeparation();
    });
  });

  mount.querySelectorAll('#valCompareModeTabs .painter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      state.compareMode = tab.dataset.cmode;
      mount.querySelectorAll('#valCompareModeTabs .painter-tab').forEach(b => b.classList.toggle('active', b === tab));
      renderSwatchesAndSeparation();
    });
  });

  mount.querySelector('#valContextSelect')?.addEventListener('change', e => {
    const ex = CONTEXT_EXAMPLES.find(x => x.id === e.target.value);
    if (!ex) return;
    state.activeContext = ex;
    state.colors = [...ex.colors];
    renderSwatchesAndSeparation();
  });

  mount.querySelector('#valSaveBtn')?.addEventListener('click', () => {
    ctx.openSave({
      type: 'palette',
      colors: state.colors,
      method: 'value-study',
      defaultName: 'Tonal Value Study'
    });
  });

  mount.querySelector('#valExportCompBtn')?.addEventListener('click', () => {
    const analysed = state.colors.map(analyseItem).filter(Boolean);
    if (!analysed.length) return;
    const n = analysed.length;
    const pad = 42, gap = 16, cardW = Math.max(150, Math.floor((1400 - pad * 2 - gap * (n - 1)) / n));
    const cardH = 180;
    const canvas = document.createElement('canvas');
    canvas.width = pad * 2 + n * cardW + (n - 1) * gap;
    canvas.height = 560;
    const c2d = canvas.getContext('2d');
    c2d.fillStyle = '#111214';
    c2d.fillRect(0, 0, canvas.width, canvas.height);

    c2d.fillStyle = '#A7ABB2';
    c2d.font = '600 18px DM Mono, monospace';
    c2d.fillText('ORIGINAL PALETTE', pad, 46);
    c2d.fillText('GRAYSCALE — RELATIVE LUMINANCE (REC. 709)', pad, 304);

    analysed.forEach((a, i) => {
      const x = pad + i * (cardW + gap);
      c2d.fillStyle = a.eff;
      c2d.fillRect(x, 62, cardW, cardH);
      c2d.fillStyle = '#F3F4F6';
      c2d.font = '600 17px DM Mono, monospace';
      c2d.fillText(a.eff, x, 62 + cardH + 26);

      c2d.fillStyle = a.grayHex;
      c2d.fillRect(x, 320, cardW, cardH);
      c2d.fillStyle = '#F3F4F6';
      c2d.fillText(a.grayHex, x, 320 + cardH + 26);
      c2d.fillStyle = '#9CA3AF';
      c2d.font = '14px DM Mono, monospace';
      c2d.fillText(`Y ${a.Y.toFixed(2)} · L* ${a.labL}%`, x, 320 + cardH + 46);
    });

    canvas.toBlob(blob => {
      if (!blob) return;
      downloadBlob(blob, 'lumichrome-value-comparison.png');
      ctx.toast('Value comparison PNG downloaded.');
    }, 'image/png');
  });

  mount.querySelector('#valExportBtn')?.addEventListener('click', () => {
    ctx.openExportModal(state.colors);
  });

  renderScale();
  renderSwatchesAndSeparation();

  return {
    onEnter: () => {
      imgDock?.syncFromShared?.(true);
    }
  };
}
