/* ============================================================
   LUMICHROME — PAINTER'S LAB: OPTICAL MIXING STUDIO
   Deliberate canvas simulation of:
     1. Pointillism (discrete neo-impressionist colour dots)
     2. Comic-Print Halftone (angled channel screens, discrete dots vs overprint)
     3. Coloured-Pen Cross-Hatching (up to 8 selectable ink pens, structured
        multi-pass hatching, directional distribution, close-up & distance views)
     4. Colour Juxtaposition (simultaneous contrast & spatial fusion)
   ============================================================ */

import { clamp, normalizeHex, hexToRgb, rgbToHex, colorName } from '../color.js';
import { escapeHtml } from '../export.js';
import { UI_ICONS } from '../assets.js';

function srgbToLin(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
function linToSrgb(v) {
  const c = v <= 0.0031308 ? 12.92 * v : 1.055 * (v ** (1 / 2.4)) - 0.055;
  return clamp(Math.round(c * 255), 0, 255);
}

// Deterministic pseudo-random for reproducible organic pen strokes
function hash2d(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

const PEN_8_SET = ['#1D4ED8', '#DC2626', '#EAB308', '#15803D', '#0EA5E9', '#C026D3', '#EA580C', '#1E293B'];
const CLOSE_SVG = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';

export function initOpticalMixer(ctx) {
  const mount = document.getElementById('opticalMixerMount');
  const section = document.getElementById('page-optical-mixer');
  if (!mount) return {};

  ctx.setupMobileTabs(section);

  const state = {
    mode: 'pointillism', // 'pointillism' | 'halftone' | 'crosshatch' | 'juxtaposition'
    colors: ['#2563EB', '#EAB308', '#EF4444'],
    paperBg: '#F6F2E9',
    viewScale: 'actual', // 'closeup' | 'actual' | 'distance'
    zoom: 1.0,
    // Pointillism
    dotSize: 7,
    dotDensity: 75,
    dotSpacing: 14,
    regularity: 70,
    // Halftone (comic-print screens)
    htFreq: 16,
    htAngle: 15,
    htDotSize: 64,
    htDensity: 90,
    htChannelMode: 'cmyk', // 'cmyk' | 'inks'
    htOverlapMode: 'offset', // 'offset' | 'rosette' | 'staggered'
    htRegOffset: 1,
    // Crosshatching (multi-pen ink simulation)
    chAngle: 35,
    chCrossAngle: 55,
    chSpacing: 9,
    chThickness: 1.8,
    chDensity: 85,
    chPasses: 3,
    chDistribution: 'alternating', // 'alternating' | 'per-pass' | 'clustered' | 'weighted'
    // Juxtaposition
    jxPatchSize: 28,
    jxDensity: 60
  };

  mount.innerHTML = `
    <div class="painter-mobile-tabs" role="tablist" aria-label="Optical Mixing views">
      <button type="button" class="painter-mobile-tab active" data-tab="preview" aria-selected="true">Pattern &amp; Result</button>
      <button type="button" class="painter-mobile-tab" data-tab="controls" aria-selected="false">Controls</button>
    </div>
    <div class="painter-workspace">
      <aside class="painter-panel">
        <div class="painter-sec">
          <span class="eyebrow">TECHNIQUE ${ctx.termBtn('optical-mixing', 'Optical Colour Mixing')}</span>
          <div class="painter-tabs" id="optModeTabs">
            <button type="button" class="painter-tab active" data-opt-mode="pointillism">Pointillism</button>
            <button type="button" class="painter-tab" data-opt-mode="halftone">Halftone Print</button>
            <button type="button" class="painter-tab" data-opt-mode="crosshatch">Crosshatching</button>
            <button type="button" class="painter-tab" data-opt-mode="juxtaposition">Juxtaposition</button>
          </div>
        </div>

        <div class="painter-sec">
          <div class="painter-sec-head">
            <span class="eyebrow"><span>PEN / INK COLOURS (<span id="optColorCount">${state.colors.length}</span>/8)</span></span>
            <div class="painter-row">
              <button type="button" class="tiny-action" id="optEightPenBtn" title="Load 8 structured artist ink pens">8-Pen Set</button>
              <button type="button" class="tiny-action" id="optAddColorBtn">
                <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.plus}</span>
                <span>Add</span>
              </button>
            </div>
          </div>
          <div class="opt-color-row" id="optColorRow"></div>
          <div class="painter-field">
            <div class="painter-field-head"><label for="optPaperBg">Paper / Ground</label><span class="painter-val" id="optPaperVal">${state.paperBg}</span></div>
            <input type="color" id="optPaperBg" value="${state.paperBg}">
          </div>
        </div>

        <div class="painter-sec">
          <span class="eyebrow">VIEWING SCALE &amp; ZOOM</span>
          <div class="painter-tabs" id="optViewTabs">
            <button type="button" class="painter-tab" data-view="closeup">Close-Up (2×)</button>
            <button type="button" class="painter-tab active" data-view="actual">Actual (1×)</button>
            <button type="button" class="painter-tab" data-view="distance">Distance (0.35×)</button>
          </div>
          <div class="painter-field">
            <div class="painter-field-head"><label for="optZoom">Custom Zoom</label><span class="painter-val" id="optZoomOut">1.0×</span></div>
            <input type="range" class="painter-range" id="optZoom" min="0.25" max="2.5" step="0.05" value="1">
          </div>
        </div>

        <div class="painter-sec" id="optModeControls"></div>

        <div class="painter-note" id="optEduNote"></div>
      </aside>

      <div class="painter-stage">
        <div class="painter-sec-head">
          <div>
            <span class="eyebrow">OPTICAL PATTERN CANVAS (CLOSE-UP VS DISTANCE)</span>
            <p class="muted" style="margin:4px 0 0;font-size:13px;">Compare individual strokes or halftone ink dots on the main sheet with the zoomed-out distance fusion thumbnail beside it.</p>
          </div>
          <button type="button" class="button button-outline" id="optSaveBtn">
            <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.save}</span>
            <span>Save Colours</span>
          </button>
        </div>

        <div class="opt-view-grid">
          <div class="painter-canvas-wrap">
            <canvas id="optCanvas" width="560" height="420"></canvas>
          </div>
          <div class="opt-result-card">
            <span class="eyebrow">DISTANCE VIEW (ZOOMED-OUT FUSION)</span>
            <div class="opt-distance-box">
              <canvas id="optDistancePreview" width="160" height="120" aria-label="Zoomed out optical fusion preview"></canvas>
            </div>
            <span class="eyebrow">SIMULATED PERCEIVED RESULT</span>
            <div class="opt-perceived-swatch" id="optPerceivedSwatch">
              <span class="mod-card-tag" id="optPerceivedHex">#000000</span>
            </div>
            <p class="muted" id="optPerceivedName" style="margin:0;font-size:13px;"></p>
            <span class="eyebrow" style="margin-top:4px;">ACTIVE INK / COLOUR SET</span>
            <div class="opt-ref-strip" id="optRefStrip"></div>
          </div>
        </div>
      </div>
    </div>
  `;

  function renderColorPills() {
    const row = mount.querySelector('#optColorRow');
    const countEl = mount.querySelector('#optColorCount');
    if (countEl) countEl.textContent = String(state.colors.length);

    row.innerHTML = state.colors.map((hex, idx) => `
      <span class="opt-color-pill">
        <input type="color" value="${escapeHtml(hex)}" data-opt-cidx="${idx}" aria-label="Ink colour ${idx + 1}">
        <span>${escapeHtml(hex)}</span>
        ${state.colors.length > 2 ? `<button type="button" class="mod-slider-reset" data-opt-cdel="${idx}" aria-label="Remove colour">${CLOSE_SVG}</button>` : ''}
      </span>
    `).join('');

    row.querySelectorAll('[data-opt-cidx]').forEach(inp => {
      inp.addEventListener('input', () => {
        state.colors[Number(inp.dataset.optCidx)] = normalizeHex(inp.value) || inp.value;
        const hexLbl = inp.closest('.opt-color-pill')?.querySelector('span');
        if (hexLbl) hexLbl.textContent = state.colors[Number(inp.dataset.optCidx)];
        drawPattern();
      });
    });
    row.querySelectorAll('[data-opt-cdel]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.colors.splice(Number(btn.dataset.optCdel), 1);
        renderColorPills();
        drawPattern();
      });
    });
  }

  function renderModeControls() {
    const box = mount.querySelector('#optModeControls');
    const note = mount.querySelector('#optEduNote');

    if (state.mode === 'pointillism') {
      box.innerHTML = `
        <span class="eyebrow">POINTILLISM PARAMETERS</span>
        <div class="painter-field"><div class="painter-field-head"><label>Dot Size</label><span class="painter-val">${state.dotSize}px</span></div><input type="range" class="painter-range" data-p="dotSize" min="2" max="18" step="1" value="${state.dotSize}"></div>
        <div class="painter-field"><div class="painter-field-head"><label>Dot Spacing</label><span class="painter-val">${state.dotSpacing}px</span></div><input type="range" class="painter-range" data-p="dotSpacing" min="6" max="32" step="1" value="${state.dotSpacing}"></div>
        <div class="painter-field"><div class="painter-field-head"><label>Dot Density</label><span class="painter-val">${state.dotDensity}%</span></div><input type="range" class="painter-range" data-p="dotDensity" min="25" max="100" step="5" value="${state.dotDensity}"></div>
        <div class="painter-field"><div class="painter-field-head"><label>Pattern Regularity</label><span class="painter-val">${state.regularity}%</span></div><input type="range" class="painter-range" data-p="regularity" min="0" max="100" step="5" value="${state.regularity}"></div>
      `;
      note.innerHTML = `<strong>Pointillism:</strong> Discrete painted dots reflect light side by side into the eye. Tighter dot spacing accelerates optical fusion in the distance preview.`;
    } else if (state.mode === 'halftone') {
      box.innerHTML = `
        <span class="eyebrow">COMIC HALFTONE SCREEN PARAMETERS</span>
        <div class="painter-field">
          <div class="painter-field-head"><label for="optHtChannelMode">Colour Channels</label></div>
          <select class="painter-select" id="optHtChannelMode">
            <option value="cmyk" ${state.htChannelMode === 'cmyk' ? 'selected' : ''}>4-Channel CMYK Comic Screens</option>
            <option value="inks" ${state.htChannelMode === 'inks' ? 'selected' : ''}>Active Spot-Ink Channels (${state.colors.length} plates)</option>
          </select>
        </div>
        <div class="painter-field">
          <div class="painter-field-head"><label for="optHtOverlapMode">Screen Grid Structure</label></div>
          <select class="painter-select" id="optHtOverlapMode">
            <option value="offset" ${state.htOverlapMode === 'offset' ? 'selected' : ''}>Independent Offset Dots (Crisp Comic Paper)</option>
            <option value="rosette" ${state.htOverlapMode === 'rosette' ? 'selected' : ''}>Angled Rosette Overprint (CMYK Print)</option>
            <option value="staggered" ${state.htOverlapMode === 'staggered' ? 'selected' : ''}>Staggered Ben-Day Half-Step Grid</option>
          </select>
        </div>
        <div class="painter-field"><div class="painter-field-head"><label>Dot Spacing (Frequency)</label><span class="painter-val">${state.htFreq}px</span></div><input type="range" class="painter-range" data-p="htFreq" min="8" max="34" step="1" value="${state.htFreq}"></div>
        <div class="painter-field"><div class="painter-field-head"><label>Dot Size</label><span class="painter-val">${state.htDotSize}%</span></div><input type="range" class="painter-range" data-p="htDotSize" min="15" max="92" step="3" value="${state.htDotSize}"></div>
        <div class="painter-field"><div class="painter-field-head"><label>Base Screen Angle</label><span class="painter-val">${state.htAngle}°</span></div><input type="range" class="painter-range" data-p="htAngle" min="0" max="90" step="5" value="${state.htAngle}"></div>
        <div class="painter-field"><div class="painter-field-head"><label>Pattern Density (Tone Coverage)</label><span class="painter-val">${state.htDensity}%</span></div><input type="range" class="painter-range" data-p="htDensity" min="25" max="100" step="5" value="${state.htDensity}"></div>
        <div class="painter-field"><div class="painter-field-head"><label>Channel Misregistration Offset</label><span class="painter-val">${state.htRegOffset}px</span></div><input type="range" class="painter-range" data-p="htRegOffset" min="0" max="10" step="1" value="${state.htRegOffset}"></div>
      `;
      note.innerHTML = `<strong>Comic Print Halftones:</strong> Each ink plate prints discrete dots at rotated screen angles (15°/75°/0°/45°). Switch between Independent Offset Dots, CMYK Rosettes, and Staggered Ben-Day dots cleanly.`;
      box.querySelector('#optHtChannelMode')?.addEventListener('change', e => {
        state.htChannelMode = e.target.value;
        drawPattern();
      });
      box.querySelector('#optHtOverlapMode')?.addEventListener('change', e => {
        state.htOverlapMode = e.target.value;
        drawPattern();
      });
    } else if (state.mode === 'crosshatch') {
      box.innerHTML = `
        <span class="eyebrow">COLOURED-PEN CROSS-HATCHING</span>
        <div class="painter-field">
          <div class="painter-field-head"><label for="optChDist">Ink Distribution</label></div>
          <select class="painter-select" id="optChDist">
            <option value="alternating" ${state.chDistribution === 'alternating' ? 'selected' : ''}>Alternating Pen Rhythm (Even Blend)</option>
            <option value="per-pass" ${state.chDistribution === 'per-pass' ? 'selected' : ''}>One Pen Group Per Angle Pass</option>
            <option value="clustered" ${state.chDistribution === 'clustered' ? 'selected' : ''}>Clustered Pen Strokes (Painterly Zones)</option>
            <option value="weighted" ${state.chDistribution === 'weighted' ? 'selected' : ''}>Weighted Dominant Ink + Accents</option>
          </select>
        </div>
        <div class="painter-field"><div class="painter-field-head"><label>Primary Stroke Direction</label><span class="painter-val">${state.chAngle}°</span></div><input type="range" class="painter-range" data-p="chAngle" min="0" max="180" step="5" value="${state.chAngle}"></div>
        <div class="painter-field"><div class="painter-field-head"><label>Cross-Hatch Angle Step</label><span class="painter-val">${state.chCrossAngle}°</span></div><input type="range" class="painter-range" data-p="chCrossAngle" min="15" max="90" step="5" value="${state.chCrossAngle}"></div>
        <div class="painter-field"><div class="painter-field-head"><label>Stroke Passes</label><span class="painter-val">${state.chPasses}</span></div><input type="range" class="painter-range" data-p="chPasses" min="2" max="5" step="1" value="${state.chPasses}"></div>
        <div class="painter-field"><div class="painter-field-head"><label>Stroke Spacing</label><span class="painter-val">${state.chSpacing}px</span></div><input type="range" class="painter-range" data-p="chSpacing" min="4" max="24" step="1" value="${state.chSpacing}"></div>
        <div class="painter-field"><div class="painter-field-head"><label>Stroke Density</label><span class="painter-val">${state.chDensity}%</span></div><input type="range" class="painter-range" data-p="chDensity" min="20" max="100" step="5" value="${state.chDensity}"></div>
        <div class="painter-field"><div class="painter-field-head"><label>Pen Nib Width</label><span class="painter-val">${state.chThickness}px</span></div><input type="range" class="painter-range" data-p="chThickness" min="0.6" max="4.6" step="0.2" value="${state.chThickness}"></div>
      `;
      note.innerHTML = `<strong>Multi-Pen Cross-Hatching:</strong> Short rhythmic fine-liner strokes in up to 8 distinct ink colours weave together on textured paper—distinct lines close up, unified colour at distance.`;
      box.querySelector('#optChDist')?.addEventListener('change', e => {
        state.chDistribution = e.target.value;
        drawPattern();
      });
    } else {
      box.innerHTML = `
        <span class="eyebrow">JUXTAPOSITION PARAMETERS</span>
        <div class="painter-field"><div class="painter-field-head"><label>Patch Size</label><span class="painter-val">${state.jxPatchSize}px</span></div><input type="range" class="painter-range" data-p="jxPatchSize" min="6" max="64" step="2" value="${state.jxPatchSize}"></div>
        <div class="painter-field"><div class="painter-field-head"><label>Grid Density</label><span class="painter-val">${state.jxDensity}%</span></div><input type="range" class="painter-range" data-p="jxDensity" min="30" max="100" step="5" value="${state.jxDensity}"></div>
      `;
      note.innerHTML = `<strong>Colour Juxtaposition:</strong> Large adjacent patches show simultaneous edge contrast; shrinking patch size merges them optically.`;
    }

    box.querySelectorAll('[data-p]').forEach(inp => {
      inp.addEventListener('input', () => {
        state[inp.dataset.p] = Number(inp.value);
        const valSpan = inp.closest('.painter-field')?.querySelector('.painter-val');
        if (valSpan) {
          const unit = valSpan.textContent.replace(/[-0-9.]+/, '');
          valSpan.textContent = `${inp.value}${unit}`;
        }
        drawPattern();
      });
    });
  }

  function drawCrossHatching(c, W, H, z) {
    const spacing = Math.max(3, state.chSpacing * z);
    const lw = clamp(state.chThickness * z, 0.5, 10);
    const density = clamp(state.chDensity / 100, 0.15, 1);
    const passes = state.chPasses;
    const diag = Math.hypot(W, H) * 0.65;
    const segLen = Math.max(12, 26 * z);
    const gapLen = Math.max(2, (1.12 - density) * 14 * z);
    const colors = state.colors;
    const nCol = colors.length;

    c.save();
    c.lineCap = 'round';
    c.lineWidth = lw;

    for (let pass = 0; pass < passes; pass++) {
      c.save();
      c.translate(W / 2, H / 2);
      const passAngleDeg = state.chAngle + pass * state.chCrossAngle;
      c.rotate((passAngleDeg * Math.PI) / 180);

      let lineIdx = 0;
      for (let y = -diag; y <= diag; y += spacing) {
        const lineSeed = hash2d(lineIdx + 3.1, pass + 7.4);
        const rowShift = (lineSeed - 0.5) * spacing * 0.35;
        let segIdx = 0;
        for (let x = -diag; x <= diag; x += segLen + gapLen) {
          const j = hash2d(x * 0.13 + pass * 19, y * 0.17 + segIdx);
          if (j > density + 0.12) {
            segIdx++;
            continue;
          }

          let colIdx = 0;
          if (state.chDistribution === 'per-pass') {
            colIdx = (pass + (lineIdx % 2 === 0 ? 0 : passes)) % nCol;
          } else if (state.chDistribution === 'clustered') {
            const cluster = Math.floor((x + diag) / (spacing * 6)) + Math.floor((y + diag) / (spacing * 6)) * 3;
            colIdx = Math.abs(cluster + pass) % nCol;
          } else if (state.chDistribution === 'weighted') {
            colIdx = j < 0.45 ? 0 : (lineIdx + segIdx + pass) % nCol;
          } else {
            colIdx = (lineIdx + segIdx + pass * 2) % nCol;
          }

          const yOff = rowShift + (j - 0.5) * Math.min(2.2, spacing * 0.22);
          const strokeLen = segLen * (0.72 + j * 0.45);
          c.strokeStyle = colors[colIdx];
          c.globalAlpha = 0.88;
          c.beginPath();
          c.moveTo(x, y + yOff);
          c.lineTo(x + strokeLen, y + yOff + (hash2d(segIdx, lineIdx) - 0.5) * 1.6);
          c.stroke();
          segIdx++;
        }
        lineIdx++;
      }
      c.restore();
    }
    c.restore();
  }

  function drawHalftonePrint(c, W, H, z) {
    const freq = Math.max(6, state.htFreq * z);
    const baseRadius = Math.max(1.2, (freq * 0.44) * (state.htDotSize / 100));
    const density = clamp(state.htDensity / 100, 0.2, 1);

    const channels = state.htChannelMode === 'cmyk'
      ? [
          { color: '#00AEEF', angle: state.htAngle + 15, ox: 0, oy: 0 },
          { color: '#EC008C', angle: state.htAngle + 75, ox: state.htRegOffset, oy: 0 },
          { color: '#FFF200', angle: state.htAngle + 0, ox: 0, oy: state.htRegOffset },
          { color: '#231F20', angle: state.htAngle + 45, ox: -state.htRegOffset * 0.6, oy: state.htRegOffset * 0.6 }
        ]
      : state.colors.map((col, i) => {
          const offsetStep = freq / Math.max(2, state.colors.length);
          return {
            color: col,
            angle: state.htAngle + i * (90 / Math.max(2, state.colors.length)),
            ox: i * state.htRegOffset * 0.8 + (state.htOverlapMode === 'offset' ? Math.cos(i * 1.7) * offsetStep * 0.55 : 0),
            oy: (i % 2) * state.htRegOffset * 0.8 + (state.htOverlapMode === 'offset' ? Math.sin(i * 1.7) * offsetStep * 0.55 : 0)
          };
        });

    const diag = Math.hypot(W, H) * 0.65;
    c.save();
    c.globalCompositeOperation = state.htOverlapMode === 'rosette' ? 'multiply' : 'source-over';

    channels.forEach((sc, chIdx) => {
      c.save();
      c.translate(W / 2 + sc.ox, H / 2 + sc.oy);
      c.rotate((sc.angle * Math.PI) / 180);
      c.fillStyle = sc.color;
      c.globalAlpha = state.htOverlapMode === 'rosette' ? 0.88 : 0.96;

      // Shrink dot radius slightly in discrete/staggered modes so independent coloured paper rings stay legible
      const rScale = state.htOverlapMode === 'rosette' ? 1.0 : (state.htOverlapMode === 'offset' ? 0.72 : 0.80);
      let row = 0;
      for (let y = -diag; y <= diag; y += freq) {
        const brickShift = state.htOverlapMode === 'staggered' && row % 2 === 1 ? freq * 0.5 : 0;
        for (let x = -diag; x <= diag; x += freq) {
          const px = x + brickShift;
          const rnd = hash2d(px * 0.11 + chIdx * 7, y * 0.11 + chIdx * 13);
          if (rnd > density + 0.08) continue;
          // Subtle comic tonal gradient across diagonal sheet so dots vary realistically in gauge
          const toneWeight = 0.78 + 0.28 * Math.sin((px / Math.max(1, W)) * 2.1 + chIdx * 0.6);
          const r = clamp(baseRadius * rScale * toneWeight, 0.8, freq * 0.48);
          c.beginPath();
          c.arc(px, y, r, 0, Math.PI * 2);
          c.fill();
        }
        row++;
      }
      c.restore();
    });
    c.restore();
  }

  function drawPattern() {
    const canvas = mount.querySelector('#optCanvas');
    const c = canvas.getContext('2d', { willReadFrequently: true });
    const W = canvas.width, H = canvas.height;
    const z = state.zoom;

    c.save();
    c.fillStyle = state.paperBg;
    c.fillRect(0, 0, W, H);

    if (state.mode === 'pointillism') {
      const step = Math.max(3, state.dotSpacing * z);
      const r = Math.max(1, (state.dotSize * 0.5) * z);
      const jitter = (1 - state.regularity / 100) * step * 0.65;
      const prob = state.dotDensity / 100;
      let idx = 0;
      for (let y = step * 0.5; y < H + step; y += step) {
        for (let x = step * 0.5; x < W + step; x += step) {
          const h1 = hash2d(x, y);
          if (h1 > prob) continue;
          const jx = (hash2d(x + 11, y) - 0.5) * 2 * jitter;
          const jy = (hash2d(x, y + 17) - 0.5) * 2 * jitter;
          c.fillStyle = state.colors[idx % state.colors.length];
          c.beginPath();
          c.arc(x + jx, y + jy, r, 0, Math.PI * 2);
          c.fill();
          idx++;
        }
      }
    } else if (state.mode === 'halftone') {
      drawHalftonePrint(c, W, H, z);
    } else if (state.mode === 'crosshatch') {
      drawCrossHatching(c, W, H, z);
    } else {
      const pSize = Math.max(3, state.jxPatchSize * z);
      const gap = Math.round(pSize * (1 - state.jxDensity / 100) * 0.5);
      let rowIdx = 0;
      for (let y = 0; y < H; y += pSize) {
        let colIdx = 0;
        for (let x = 0; x < W; x += pSize) {
          c.fillStyle = state.colors[(rowIdx + colIdx) % state.colors.length];
          c.fillRect(x, y, Math.max(1, pSize - gap), Math.max(1, pSize - gap));
          colIdx++;
        }
        rowIdx++;
      }
    }
    c.restore();

    // Update live zoomed-out distance fusion thumbnail simultaneously
    const distCanvas = mount.querySelector('#optDistancePreview');
    if (distCanvas) {
      const dc = distCanvas.getContext('2d');
      dc.clearRect(0, 0, distCanvas.width, distCanvas.height);
      dc.imageSmoothingEnabled = true;
      dc.imageSmoothingQuality = 'high';
      dc.drawImage(canvas, 0, 0, distCanvas.width, distCanvas.height);
    }

    // Compute true linear-light spatial average of rendered canvas as perceived optical result
    const data = c.getImageData(0, 0, W, H).data;
    let lr = 0, lg = 0, lb = 0;
    const stepPx = 4;
    let count = 0;
    for (let i = 0; i < data.length; i += 4 * stepPx) {
      lr += srgbToLin(data[i]);
      lg += srgbToLin(data[i + 1]);
      lb += srgbToLin(data[i + 2]);
      count++;
    }
    const avgHex = count > 0
      ? rgbToHex({ r: linToSrgb(lr / count), g: linToSrgb(lg / count), b: linToSrgb(lb / count) })
      : state.paperBg;
    const sw = mount.querySelector('#optPerceivedSwatch');
    const hexEl = mount.querySelector('#optPerceivedHex');
    const nameEl = mount.querySelector('#optPerceivedName');
    const refStrip = mount.querySelector('#optRefStrip');
    if (sw) sw.style.background = avgHex;
    if (hexEl) hexEl.textContent = avgHex;
    if (nameEl) nameEl.textContent = `Perceived optical fusion: ${colorName(avgHex)}`;
    if (refStrip) {
      refStrip.innerHTML = state.colors.map(col => `<div class="opt-ref-chip" style="background:${escapeHtml(col)}" title="${escapeHtml(col)}"></div>`).join('');
    }
  }

  mount.querySelectorAll('[data-opt-mode]').forEach(tab => {
    tab.addEventListener('click', () => {
      state.mode = tab.dataset.optMode;
      mount.querySelectorAll('[data-opt-mode]').forEach(b => b.classList.toggle('active', b === tab));
      renderModeControls();
      drawPattern();
    });
  });

  mount.querySelectorAll('[data-view]').forEach(tab => {
    tab.addEventListener('click', () => {
      state.viewScale = tab.dataset.view;
      state.zoom = state.viewScale === 'closeup' ? 2.0 : state.viewScale === 'distance' ? 0.35 : 1.0;
      const zInp = mount.querySelector('#optZoom');
      const zOut = mount.querySelector('#optZoomOut');
      if (zInp) zInp.value = state.zoom;
      if (zOut) zOut.textContent = `${state.zoom.toFixed(2).replace(/\.00$/, '.0')}×`;
      mount.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b === tab));
      drawPattern();
    });
  });

  mount.querySelector('#optZoom')?.addEventListener('input', e => {
    state.zoom = Number(e.target.value);
    const zOut = mount.querySelector('#optZoomOut');
    if (zOut) zOut.textContent = `${state.zoom.toFixed(2)}×`;
    drawPattern();
  });

  mount.querySelector('#optPaperBg')?.addEventListener('input', e => {
    state.paperBg = normalizeHex(e.target.value) || e.target.value;
    const v = mount.querySelector('#optPaperVal');
    if (v) v.textContent = state.paperBg;
    drawPattern();
  });

  mount.querySelector('#optAddColorBtn')?.addEventListener('click', () => {
    if (state.colors.length >= 8) return ctx.toast('Maximum 8 ink pens / colours in optical pattern.');
    const next = PEN_8_SET[state.colors.length % PEN_8_SET.length];
    state.colors.push(next);
    renderColorPills();
    renderModeControls();
    drawPattern();
  });

  mount.querySelector('#optEightPenBtn')?.addEventListener('click', () => {
    state.colors = [...PEN_8_SET];
    renderColorPills();
    renderModeControls();
    drawPattern();
    ctx.toast('Loaded 8-pen ink colour studio set.');
  });

  mount.querySelector('#optSaveBtn')?.addEventListener('click', () => {
    ctx.openSave({
      type: 'palette',
      colors: state.colors,
      method: `optical-${state.mode}`,
      defaultName: `Optical ${state.mode} study`
    });
  });

  renderColorPills();
  renderModeControls();
  drawPattern();

  return {};
}
