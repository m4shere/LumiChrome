/* ============================================================
   LUMICHROME — PAINTER'S LAB: WATERCOLOUR LAYERING LAB
   Models transparent watercolour glazing, wetness feathering/bloom,
   flow pigment settling, pigment concentration, water dilution,
   layering order, paper grounds, cold-press grain & wash shapes.
   ============================================================ */

import { clamp, normalizeHex, hexToRgb, rgbToHex, colorName } from '../color.js';
import { escapeHtml } from '../export.js';
import { UI_ICONS } from '../assets.js';

const PAPER_PRESETS = {
  white: { label: 'Bright White', hex: '#FFFFFF' },
  cream: { label: 'Warm Cream (Cotton)', hex: '#F6EEDF' },
  tinted: { label: 'Warm Grey Ground', hex: '#E5E0D5' }
};

const WASH_SHAPES = [
  { id: 'ellipse', label: 'Ellipse' },
  { id: 'circle', label: 'Circle' },
  { id: 'soft-rect', label: 'Soft Rectangle' },
  { id: 'organic', label: 'Organic Bloom' }
];

const UP_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>';
const DN_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const EYE_OFF_SVG = UI_ICONS['eye-off'];

const DEMO_PRESETS = [
  {
    id: 'blue-yellow',
    label: 'Blue wash over Yellow',
    note: 'A transparent blue glaze over dry yellow lets light bounce off the paper through both layers, creating a luminous green.',
    paper: '#FFFFFF',
    shape: 'ellipse',
    layers: [
      { name: 'Yellow Wash (PY3)', hex: '#F7D02C', opacity: 78, wetness: 48, flow: 62, pigment: 82, dilution: 24, blend: 'multiply', visible: true },
      { name: 'Blue Glaze (PB15)', hex: '#2368C9', opacity: 64, wetness: 58, flow: 70, pigment: 74, dilution: 34, blend: 'multiply', visible: true }
    ]
  },
  {
    id: 'red-blue',
    label: 'Transparent Red over Blue',
    note: 'Glazing cool crimson over ultramarine yields rich optical violets with soft capillary edges on cotton paper.',
    paper: '#F6EEDF',
    shape: 'organic',
    layers: [
      { name: 'Ultramarine Wash', hex: '#284B9E', opacity: 72, wetness: 65, flow: 55, pigment: 80, dilution: 28, blend: 'multiply', visible: true },
      { name: 'Quinacridone Rose', hex: '#D8316C', opacity: 64, wetness: 52, flow: 74, pigment: 76, dilution: 36, blend: 'multiply', visible: true }
    ]
  },
  {
    id: 'diluted',
    label: 'Multiple Diluted Tea Washes',
    note: 'Building value slowly with high water dilution preserves paper luminosity far better than one heavy opaque pass.',
    paper: '#FFFFFF',
    shape: 'soft-rect',
    layers: [
      { name: 'First Light Tea Wash', hex: '#5D8AA8', opacity: 44, wetness: 78, flow: 82, pigment: 42, dilution: 68, blend: 'multiply', visible: true },
      { name: 'Second Midtone Pass', hex: '#4B779E', opacity: 50, wetness: 55, flow: 68, pigment: 58, dilution: 54, blend: 'multiply', visible: true },
      { name: 'Third Shadow Accent', hex: '#2F5278', opacity: 60, wetness: 35, flow: 50, pigment: 78, dilution: 32, blend: 'multiply', visible: true }
    ]
  },
  {
    id: 'neutrals',
    label: 'Layered Neutral Colours',
    note: 'Warm earth glazed over cool slate builds deep, living optical neutrals instead of flat charcoal black.',
    paper: '#F6EEDF',
    shape: 'ellipse',
    layers: [
      { name: 'Cool Slate Wash', hex: '#6F8294', opacity: 58, wetness: 50, flow: 60, pigment: 68, dilution: 40, blend: 'multiply', visible: true },
      { name: 'Burnt Sienna Glaze', hex: '#B85D3B', opacity: 56, wetness: 45, flow: 58, pigment: 75, dilution: 35, blend: 'multiply', visible: true }
    ]
  },
  {
    id: 'warm-cool',
    label: 'Warm & Cool Transparent Washes',
    note: 'Warm ochre sunlight beneath a cool cobalt shadow and soft rose reflected bounce creates atmospheric depth.',
    paper: '#FFFFFF',
    shape: 'organic',
    layers: [
      { name: 'Warm Ochre Sunlight', hex: '#E8A838', opacity: 68, wetness: 62, flow: 72, pigment: 78, dilution: 30, blend: 'multiply', visible: true },
      { name: 'Cool Cobalt Shadow', hex: '#3E65A8', opacity: 58, wetness: 54, flow: 65, pigment: 72, dilution: 36, blend: 'multiply', visible: true },
      { name: 'Rose Reflected Bounce', hex: '#C95D63', opacity: 42, wetness: 74, flow: 80, pigment: 55, dilution: 52, blend: 'multiply', visible: true }
    ]
  }
];

function makeSeededHash(seed) {
  return (x, y) => {
    const v = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
    return v - Math.floor(v);
  };
}

export function initLayeringLab(ctx) {
  const mount = document.getElementById('layeringLabMount');
  const section = document.getElementById('page-layering-lab');
  if (!mount) return {};

  ctx.setupMobileTabs(section);

  const state = {
    paperPreset: 'white',
    paperHex: '#FFFFFF',
    paperTexture: true,
    washShape: DEMO_PRESETS[0].shape,
    compareSingle: false,
    selectedLayer: 0,
    layers: DEMO_PRESETS[0].layers.map(l => ({ ...l })),
    activeNote: DEMO_PRESETS[0].note
  };

  mount.innerHTML = `
    <div class="painter-mobile-tabs" role="tablist" aria-label="Watercolour Layering views">
      <button type="button" class="painter-mobile-tab active" data-tab="preview" aria-selected="true">Wash Preview</button>
      <button type="button" class="painter-mobile-tab" data-tab="controls" aria-selected="false">Wash Physics &amp; Layers</button>
    </div>
    <div class="painter-workspace">
      <aside class="painter-panel">
        <div class="painter-sec">
          <span class="eyebrow">EDUCATIONAL DEMOS ${ctx.termBtn('glazing-washes', 'Transparent Glazing & Washes')}</span>
          <select class="painter-select" id="layDemoSelect">
            ${DEMO_PRESETS.map(d => `<option value="${d.id}">${escapeHtml(d.label)}</option>`).join('')}
          </select>
        </div>

        <div class="painter-sec">
          <span class="eyebrow">PAPER GROUND &amp; WASH SHAPE</span>
          <div class="painter-tabs" id="layPaperTabs">
            <button type="button" class="painter-tab active" data-paper="white">White</button>
            <button type="button" class="painter-tab" data-paper="cream">Cream</button>
            <button type="button" class="painter-tab" data-paper="custom">Custom</button>
          </div>
          <div class="painter-row">
            <input type="color" id="layPaperColor" value="${state.paperHex}" aria-label="Paper colour">
            <span class="painter-val" id="layPaperHexOut">${state.paperHex}</span>
            <label style="margin-left:auto;display:inline-flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;">
              <input type="checkbox" id="layTextureToggle" checked> Paper grain
            </label>
          </div>
          <div class="painter-field">
            <div class="painter-field-head"><label for="layShapeSelect">Wash Shape</label></div>
            <div class="painter-tabs" id="layShapeTabs">
              ${WASH_SHAPES.map(sh => `<button type="button" class="painter-tab ${sh.id === state.washShape ? 'active' : ''}" data-shape="${sh.id}">${escapeHtml(sh.label)}</button>`).join('')}
            </div>
          </div>
        </div>

        <div class="painter-sec">
          <div class="painter-sec-head">
            <span class="eyebrow">WATERCOLOUR PHYSICS (<span id="layActiveLabel">Wash #1</span>)</span>
            <button type="button" class="tiny-action" id="layApplyAllPhysicsBtn" title="Apply active wash physics to all layers">Apply to all</button>
          </div>
          <div style="display:grid;gap:10px;" id="layPhysicsBox">
            <div class="painter-field">
              <div class="painter-field-head"><label for="layWetness">Wetness (Edge Spread &amp; Bloom)</label><span class="painter-val" id="layWetnessVal">48%</span></div>
              <input type="range" class="painter-range" id="layWetness" min="0" max="100" step="1" value="48">
            </div>
            <div class="painter-field">
              <div class="painter-field-head"><label for="layFlow">Flow (Pigment Pooling Distribution)</label><span class="painter-val" id="layFlowVal">62%</span></div>
              <input type="range" class="painter-range" id="layFlow" min="0" max="100" step="1" value="62">
            </div>
            <div class="painter-field">
              <div class="painter-field-head"><label for="layPigment">Pigment Concentration (Chroma Strength)</label><span class="painter-val" id="layPigmentVal">82%</span></div>
              <input type="range" class="painter-range" id="layPigment" min="10" max="100" step="1" value="82">
            </div>
            <div class="painter-field">
              <div class="painter-field-head"><label for="layDilution">Water Dilution (Paper Translucency)</label><span class="painter-val" id="layDilutionVal">24%</span></div>
              <input type="range" class="painter-range" id="layDilution" min="0" max="95" step="1" value="24">
            </div>
          </div>
        </div>

        <div class="painter-sec">
          <div class="painter-sec-head">
            <span class="eyebrow">LAYERING ORDER (BOTTOM → TOP)</span>
            <button type="button" class="tiny-action" id="layAddLayerBtn">
              <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.plus}</span>
              <span>Add wash</span>
            </button>
          </div>
          <div class="lay-list" id="layList"></div>
        </div>

        <div class="painter-note" id="layPhysicsGuide">
          <strong>How Watercolour Controls Work:</strong>
          <ul style="margin:6px 0 0;padding-left:16px;display:grid;gap:3px;font-size:12px;">
            <li><b>Wetness:</b> Increases puddle spread and softens feathered blooms &amp; backrun edges.</li>
            <li><b>Flow:</b> Moves from broken dry-brush tooth (low) to smooth radial settling toward rims (high).</li>
            <li><b>Pigment Concentration:</b> Boosts chroma load and glaze absorption depth.</li>
            <li><b>Water Dilution:</b> Adds clear water so paper luminance shines brightly through the wash.</li>
            <li><b>Layering Order:</b> Moves passes earlier (under-glaze) or later (top glaze).</li>
          </ul>
        </div>
      </aside>

      <div class="painter-stage">
        <div class="painter-sec-head">
          <div>
            <span class="eyebrow">TRANSPARENT WASH COMPOSITE</span>
            <p class="muted" id="layDemoNote" style="margin:4px 0 0;font-size:13px;">${escapeHtml(state.activeNote)}</p>
          </div>
          <div class="painter-row">
            <button type="button" class="button button-outline" id="layCompareBtn">Compare Single vs Stack</button>
            <button type="button" class="button button-dark" id="laySaveBtn">
              <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.save}</span>
              <span>Save to Cabinet</span>
            </button>
          </div>
        </div>

        <div class="lay-preview-split" id="layPreviewSplit">
          <div class="painter-canvas-wrap">
            <canvas id="layCanvasMain" width="600" height="400"></canvas>
          </div>
          <div class="painter-canvas-wrap hidden" id="laySingleWrap">
            <canvas id="layCanvasSingle" width="600" height="400"></canvas>
          </div>
        </div>

        <div class="lay-overlap-readout" id="layOverlapReadout"></div>
      </div>
    </div>
  `;

  function buildWashPath(c, shape, rx, ry, seed) {
    c.beginPath();
    if (shape === 'circle') {
      const r = Math.min(rx, ry) * 1.05;
      c.arc(0, 0, r, 0, Math.PI * 2);
      return;
    }
    if (shape === 'soft-rect') {
      const w = rx * 1.92;
      const h = ry * 1.85;
      const rad = Math.min(w, h) * 0.24;
      c.roundRect(-w / 2, -h / 2, w, h, rad);
      return;
    }
    if (shape === 'organic') {
      const steps = 28;
      const hash = makeSeededHash(seed + 1.7);
      const pts = [];
      for (let i = 0; i < steps; i++) {
        const theta = (i / steps) * Math.PI * 2;
        const wobble = 1 + 0.14 * Math.sin(theta * 3 + seed) + 0.08 * Math.cos(theta * 5 - seed * 0.6) + (hash(i, seed) - 0.5) * 0.09;
        pts.push([Math.cos(theta) * rx * wobble, Math.sin(theta) * ry * wobble]);
      }
      c.moveTo((pts[steps - 1][0] + pts[0][0]) / 2, (pts[steps - 1][1] + pts[0][1]) / 2);
      for (let i = 0; i < steps; i++) {
        const next = pts[(i + 1) % steps];
        const mx = (pts[i][0] + next[0]) / 2;
        const my = (pts[i][1] + next[1]) / 2;
        c.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
      }
      c.closePath();
      return;
    }
    c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  }

  function drawPaperAndGrain(c, W, H) {
    c.fillStyle = state.paperHex;
    c.fillRect(0, 0, W, H);
    if (!state.paperTexture) return;
    c.save();
    for (let y = 0; y < H; y += 3) {
      for (let x = 0; x < W; x += 3) {
        const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const frac = n - Math.floor(n);
        if (frac > 0.54) {
          c.fillStyle = 'rgba(0,0,0,0.026)';
          c.fillRect(x, y, 2, 2);
        }
      }
    }
    c.restore();
  }

  function drawWashStroke(c, cx, cy, baseRx, baseRy, rot, layer, layerIdx) {
    const rgb = hexToRgb(layer.hex) || { r: 60, g: 120, b: 200 };
    const wetness = clamp((layer.wetness ?? 50) / 100, 0, 1);
    const flow = clamp((layer.flow ?? 60) / 100, 0, 1);
    const concentration = clamp((layer.pigment ?? 75) / 100, 0.1, 1);
    const dilution = clamp((layer.dilution ?? 30) / 100, 0, 0.95);
    const baseOpacity = clamp((layer.opacity ?? 65) / 100, 0.05, 1);

    // Physical interplay: dilution lightens wash chroma + reduces opacity; concentration deepens pigment load
    const effectiveOpacity = clamp(baseOpacity * (1 - dilution * 0.72) * (0.42 + concentration * 0.78), 0.04, 0.96);
    const paperRgb = hexToRgb(state.paperHex) || { r: 255, g: 255, b: 255 };
    const lift = dilution * 0.35 * (1 - concentration * 0.55);
    const washR = Math.round(rgb.r + (paperRgb.r - rgb.r) * lift);
    const washG = Math.round(rgb.g + (paperRgb.g - rgb.g) * lift);
    const washB = Math.round(rgb.b + (paperRgb.b - rgb.b) * lift);

    // Wetness widens wash spread & expands soft bleed halo
    const spreadScale = 0.90 + wetness * 0.28;
    const rx = baseRx * spreadScale;
    const ry = baseRy * spreadScale;
    const featherBlur = Math.round(wetness * 14);

    // Offscreen wash layer for crisp radial pigment settling & tooth granulation without altering canvas state
    const off = document.createElement('canvas');
    off.width = c.canvas.width;
    off.height = c.canvas.height;
    const oc = off.getContext('2d');

    oc.save();
    oc.translate(cx, cy);
    oc.rotate(rot);

    if (featherBlur > 0) {
      oc.shadowColor = `rgba(${washR}, ${washG}, ${washB}, ${effectiveOpacity * 0.55})`;
      oc.shadowBlur = featherBlur;
    }

    // Flow controls interior distribution: high flow pools pigment gracefully toward edges; low flow stays drier & concentrated inside
    const grad = oc.createRadialGradient(0, 0, Math.min(rx, ry) * 0.08, 0, 0, Math.max(rx, ry));
    const centerStrength = clamp(effectiveOpacity * (0.95 - flow * 0.32 + concentration * 0.18), 0.05, 0.98);
    const midStrength = clamp(effectiveOpacity * (0.85 + flow * 0.12), 0.05, 0.98);
    const edgeStrength = clamp(effectiveOpacity * (0.62 + flow * 0.44 - wetness * 0.18), 0.05, 0.98);
    grad.addColorStop(0, `rgba(${washR}, ${washG}, ${washB}, ${centerStrength})`);
    grad.addColorStop(0.68, `rgba(${washR}, ${washG}, ${washB}, ${midStrength})`);
    grad.addColorStop(1, `rgba(${washR}, ${washG}, ${washB}, ${edgeStrength})`);

    oc.fillStyle = grad;
    buildWashPath(oc, state.washShape, rx, ry, layerIdx + 1);
    oc.fill();

    // Wet backrun bloom edge ring when Wetness + Flow carry pigment to the boundary
    if (wetness > 0.35 && flow > 0.3) {
      oc.shadowBlur = 2 + wetness * 6;
      oc.strokeStyle = `rgba(${washR}, ${washG}, ${washB}, ${clamp(effectiveOpacity * wetness * flow * 0.52, 0.04, 0.55)})`;
      oc.lineWidth = 2.5 + wetness * 3.5;
      buildWashPath(oc, state.washShape, rx * 0.99, ry * 0.99, layerIdx + 1);
      oc.stroke();
    }

    // Low Flow dry-brush granulation pockets across cold-press tooth
    if (flow < 0.55) {
      const dryAmount = (0.55 - flow) / 0.55;
      oc.globalCompositeOperation = 'destination-out';
      const hash = makeSeededHash(layerIdx + 9.3);
      for (let py = -ry; py <= ry; py += 6) {
        for (let px = -rx; px <= rx; px += 6) {
          if (hash(px, py) > 1 - dryAmount * 0.42) {
            oc.fillStyle = `rgba(0,0,0,${0.18 + dryAmount * 0.35})`;
            oc.beginPath();
            oc.arc(px, py, 2.2 + hash(py, px) * 2.5, 0, Math.PI * 2);
            oc.fill();
          }
        }
      }
    }
    oc.restore();

    c.save();
    c.globalCompositeOperation = layer.blend || 'multiply';
    c.drawImage(off, 0, 0);
    c.restore();
  }

  function renderCanvases() {
    const mainC = mount.querySelector('#layCanvasMain');
    const singleC = mount.querySelector('#layCanvasSingle');
    const W = mainC.width, H = mainC.height;
    const mc = mainC.getContext('2d', { willReadFrequently: true });
    drawPaperAndGrain(mc, W, H);

    const visible = state.layers.filter(l => l.visible);
    const total = visible.length;
    visible.forEach((layer, idx) => {
      const angle = ((idx - (total - 1) / 2) * 0.42);
      const offsetX = (idx - (total - 1) / 2) * 42;
      const offsetY = Math.sin(idx * 1.3) * 24;
      drawWashStroke(mc, W / 2 + offsetX, H / 2 + offsetY, 148, 106, angle, layer, idx);
    });

    // Sample center overlap pixel
    const px = mc.getImageData(Math.floor(W / 2), Math.floor(H / 2), 1, 1).data;
    const overlapHex = rgbToHex({ r: px[0], g: px[1], b: px[2] });
    const readout = mount.querySelector('#layOverlapReadout');
    if (readout) {
      readout.innerHTML = `
        <div class="lay-overlap-chip" style="background:${overlapHex}"></div>
        <div>
          <strong>Center Overlap Result: ${overlapHex}</strong>
          <div class="muted" style="font-size:12.5px;">${escapeHtml(colorName(overlapHex))} · ${visible.length} active wash${visible.length === 1 ? '' : 'es'} (${escapeHtml(state.washShape)}) on ${escapeHtml(state.paperHex)}</div>
        </div>
      `;
    }

    if (state.compareSingle && singleC) {
      const sc = singleC.getContext('2d');
      drawPaperAndGrain(sc, W, H);
      const focusLayer = state.layers[state.selectedLayer] || visible[0];
      if (focusLayer) {
        drawWashStroke(sc, W / 2, H / 2, 148, 106, 0, focusLayer, 0);
      }
    }
  }

  function syncPhysicsPanel() {
    state.selectedLayer = clamp(state.selectedLayer, 0, Math.max(0, state.layers.length - 1));
    const l = state.layers[state.selectedLayer];
    const lbl = mount.querySelector('#layActiveLabel');
    if (lbl && l) lbl.textContent = `Wash #${state.selectedLayer + 1}`;
    if (!l) return;

    const pairs = [
      ['#layWetness', '#layWetnessVal', l.wetness ?? 50, '%'],
      ['#layFlow', '#layFlowVal', l.flow ?? 60, '%'],
      ['#layPigment', '#layPigmentVal', l.pigment ?? 75, '%'],
      ['#layDilution', '#layDilutionVal', l.dilution ?? 30, '%']
    ];
    for (const [id, outId, val, unit] of pairs) {
      const inp = mount.querySelector(id);
      const out = mount.querySelector(outId);
      if (inp) inp.value = String(val);
      if (out) out.textContent = `${val}${unit}`;
    }
  }

  function renderLayerList() {
    state.selectedLayer = clamp(state.selectedLayer, 0, Math.max(0, state.layers.length - 1));
    const listEl = mount.querySelector('#layList');
    listEl.innerHTML = state.layers.map((l, idx) => `
      <div class="lay-item ${l.visible ? '' : 'is-hidden'} ${idx === state.selectedLayer ? 'is-selected' : ''}" data-lay-row="${idx}">
        <div class="lay-item-top">
          <button type="button" class="painter-badge ${idx === state.selectedLayer ? 'is-brand' : ''}" data-lay-select="${idx}" title="Select wash to edit physics">#${idx + 1}</button>
          <input type="color" value="${escapeHtml(l.hex)}" data-lay-color="${idx}" aria-label="Wash ${idx + 1} colour">
          <input type="text" class="painter-input" value="${escapeHtml(l.hex)}" data-lay-hex="${idx}" maxlength="7" style="width:74px;min-width:68px;padding:4px 6px;font:12px 'DM Mono',monospace;">
          <div class="lay-item-actions">
            <button type="button" class="mod-icon-btn" data-lay-vis="${idx}" title="Toggle visibility" aria-label="Toggle visibility">
              <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${l.visible ? UI_ICONS.eye : EYE_OFF_SVG}</span>
            </button>
            <button type="button" class="mod-icon-btn" data-lay-up="${idx}" title="Move later in layering order (toward top)" aria-label="Move wash higher" ${idx === state.layers.length - 1 ? 'disabled' : ''}>${UP_SVG}</button>
            <button type="button" class="mod-icon-btn" data-lay-dn="${idx}" title="Move earlier in layering order (toward paper)" aria-label="Move wash lower" ${idx === 0 ? 'disabled' : ''}>${DN_SVG}</button>
            <button type="button" class="mod-icon-btn" data-lay-dup="${idx}" title="Duplicate wash" aria-label="Duplicate wash">
              <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.copy}</span>
            </button>
            ${state.layers.length > 1 ? `<button type="button" class="mod-icon-btn" data-lay-del="${idx}" title="Delete wash" aria-label="Delete wash"><span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.trash}</span></button>` : ''}
          </div>
        </div>
        <div class="lay-item-controls">
          <div class="painter-field">
            <div class="painter-field-head"><label>Opacity</label><span class="painter-val">${l.opacity}%</span></div>
            <input type="range" class="painter-range" data-lay-op="${idx}" min="5" max="100" step="1" value="${l.opacity}">
          </div>
          <select class="painter-select" data-lay-blend="${idx}" aria-label="Blend mode">
            <option value="multiply" ${l.blend === 'multiply' ? 'selected' : ''}>Multiply</option>
            <option value="source-over" ${l.blend === 'source-over' ? 'selected' : ''}>Normal</option>
            <option value="darken" ${l.blend === 'darken' ? 'selected' : ''}>Darken</option>
            <option value="color-burn" ${l.blend === 'color-burn' ? 'selected' : ''}>Color Burn</option>
            <option value="overlay" ${l.blend === 'overlay' ? 'selected' : ''}>Overlay</option>
          </select>
        </div>
        <div class="muted lay-item-physics-summary">Wet ${l.wetness ?? 50}% · Flow ${l.flow ?? 60}% · Pig ${l.pigment ?? 75}% · Dil ${l.dilution ?? 30}%</div>
      </div>
    `).join('');

    listEl.querySelectorAll('[data-lay-select]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedLayer = Number(btn.dataset.laySelect);
        renderLayerList();
        renderCanvases();
      });
    });
    listEl.querySelectorAll('.lay-item').forEach(row => {
      row.addEventListener('click', e => {
        if (e.target.closest('button, input, select, label')) return;
        const i = Number(row.dataset.layRow);
        if (i !== state.selectedLayer) {
          state.selectedLayer = i;
          renderLayerList();
          renderCanvases();
        }
      });
    });
    listEl.querySelectorAll('[data-lay-color]').forEach(inp => {
      inp.addEventListener('input', () => {
        const i = Number(inp.dataset.layColor);
        state.layers[i].hex = normalizeHex(inp.value) || inp.value;
        const hx = listEl.querySelector(`[data-lay-hex="${i}"]`);
        if (hx) hx.value = state.layers[i].hex;
        renderCanvases();
      });
    });
    listEl.querySelectorAll('[data-lay-hex]').forEach(inp => {
      inp.addEventListener('change', () => {
        const i = Number(inp.dataset.layHex);
        const h = normalizeHex(inp.value);
        if (h) {
          state.layers[i].hex = h;
          renderLayerList();
          renderCanvases();
        }
      });
    });
    listEl.querySelectorAll('[data-lay-op]').forEach(inp => {
      inp.addEventListener('input', () => {
        const i = Number(inp.dataset.layOp);
        state.layers[i].opacity = Number(inp.value);
        const val = inp.closest('.painter-field')?.querySelector('.painter-val');
        if (val) val.textContent = `${inp.value}%`;
        renderCanvases();
      });
    });
    listEl.querySelectorAll('[data-lay-blend]').forEach(sel => {
      sel.addEventListener('change', () => {
        state.layers[Number(sel.dataset.layBlend)].blend = sel.value;
        renderCanvases();
      });
    });
    listEl.querySelectorAll('[data-lay-vis]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.layVis);
        state.layers[i].visible = !state.layers[i].visible;
        renderLayerList();
        renderCanvases();
      });
    });
    listEl.querySelectorAll('[data-lay-up]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.layUp);
        if (i < state.layers.length - 1) {
          [state.layers[i], state.layers[i + 1]] = [state.layers[i + 1], state.layers[i]];
          if (state.selectedLayer === i) state.selectedLayer = i + 1;
          renderLayerList();
          renderCanvases();
        }
      });
    });
    listEl.querySelectorAll('[data-lay-dn]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.layDn);
        if (i > 0) {
          [state.layers[i], state.layers[i - 1]] = [state.layers[i - 1], state.layers[i]];
          if (state.selectedLayer === i) state.selectedLayer = i - 1;
          renderLayerList();
          renderCanvases();
        }
      });
    });
    listEl.querySelectorAll('[data-lay-dup]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (state.layers.length >= 8) return ctx.toast('Maximum 8 wash layers.');
        const i = Number(btn.dataset.layDup);
        state.layers.splice(i + 1, 0, { ...state.layers[i] });
        state.selectedLayer = i + 1;
        renderLayerList();
        renderCanvases();
      });
    });
    listEl.querySelectorAll('[data-lay-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.layDel);
        state.layers.splice(idx, 1);
        state.selectedLayer = clamp(state.selectedLayer, 0, state.layers.length - 1);
        renderLayerList();
        renderCanvases();
      });
    });

    syncPhysicsPanel();
  }

  // Bind Wash Physics sliders
  const bindPhysics = (inputId, prop, valId) => {
    mount.querySelector(inputId)?.addEventListener('input', e => {
      const val = Number(e.target.value);
      const l = state.layers[state.selectedLayer];
      if (!l) return;
      l[prop] = val;
      const out = mount.querySelector(valId);
      if (out) out.textContent = `${val}%`;
      const activeSummary = mount.querySelector(`.lay-item[data-lay-row="${state.selectedLayer}"] .lay-item-physics-summary`);
      if (activeSummary) {
        activeSummary.textContent = `Wet ${l.wetness ?? 50}% · Flow ${l.flow ?? 60}% · Pig ${l.pigment ?? 75}% · Dil ${l.dilution ?? 30}%`;
      }
      renderCanvases();
    });
  };
  bindPhysics('#layWetness', 'wetness', '#layWetnessVal');
  bindPhysics('#layFlow', 'flow', '#layFlowVal');
  bindPhysics('#layPigment', 'pigment', '#layPigmentVal');
  bindPhysics('#layDilution', 'dilution', '#layDilutionVal');

  mount.querySelector('#layApplyAllPhysicsBtn')?.addEventListener('click', () => {
    const src = state.layers[state.selectedLayer];
    if (!src) return;
    state.layers.forEach(l => {
      l.wetness = src.wetness;
      l.flow = src.flow;
      l.pigment = src.pigment;
      l.dilution = src.dilution;
    });
    renderLayerList();
    renderCanvases();
    ctx.toast(`Applied Wash #${state.selectedLayer + 1} physics to all washes.`);
  });

  mount.querySelectorAll('#layShapeTabs [data-shape]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.washShape = btn.dataset.shape;
      mount.querySelectorAll('#layShapeTabs [data-shape]').forEach(b => b.classList.toggle('active', b === btn));
      renderCanvases();
    });
  });

  mount.querySelector('#layDemoSelect')?.addEventListener('change', e => {
    const preset = DEMO_PRESETS.find(d => d.id === e.target.value);
    if (!preset) return;
    state.layers = preset.layers.map(l => ({ ...l }));
    state.paperHex = preset.paper;
    state.washShape = preset.shape || 'ellipse';
    state.selectedLayer = 0;
    state.activeNote = preset.note;
    mount.querySelector('#layPaperColor').value = preset.paper;
    mount.querySelector('#layPaperHexOut').textContent = preset.paper;
    mount.querySelector('#layDemoNote').textContent = preset.note;
    mount.querySelectorAll('#layShapeTabs [data-shape]').forEach(b => b.classList.toggle('active', b.dataset.shape === state.washShape));
    renderLayerList();
    renderCanvases();
  });

  mount.querySelectorAll('#layPaperTabs .painter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const k = tab.dataset.paper;
      mount.querySelectorAll('#layPaperTabs .painter-tab').forEach(b => b.classList.toggle('active', b === tab));
      if (PAPER_PRESETS[k]) {
        state.paperHex = PAPER_PRESETS[k].hex;
        mount.querySelector('#layPaperColor').value = state.paperHex;
        mount.querySelector('#layPaperHexOut').textContent = state.paperHex;
        renderCanvases();
      } else {
        mount.querySelector('#layPaperColor')?.click();
      }
    });
  });

  mount.querySelector('#layPaperColor')?.addEventListener('input', e => {
    state.paperHex = normalizeHex(e.target.value) || e.target.value;
    mount.querySelector('#layPaperHexOut').textContent = state.paperHex;
    renderCanvases();
  });

  mount.querySelector('#layTextureToggle')?.addEventListener('change', e => {
    state.paperTexture = e.target.checked;
    renderCanvases();
  });

  mount.querySelector('#layAddLayerBtn')?.addEventListener('click', () => {
    if (state.layers.length >= 8) return ctx.toast('Maximum 8 wash layers.');
    state.layers.push({ name: 'New Wash', hex: '#25C7C9', opacity: 56, wetness: 55, flow: 62, pigment: 74, dilution: 32, blend: 'multiply', visible: true });
    state.selectedLayer = state.layers.length - 1;
    renderLayerList();
    renderCanvases();
  });

  mount.querySelector('#layCompareBtn')?.addEventListener('click', () => {
    state.compareSingle = !state.compareSingle;
    mount.querySelector('#layPreviewSplit')?.classList.toggle('is-compare', state.compareSingle);
    mount.querySelector('#laySingleWrap')?.classList.toggle('hidden', !state.compareSingle);
    renderCanvases();
  });

  mount.querySelector('#laySaveBtn')?.addEventListener('click', () => {
    ctx.openSave({
      type: 'palette',
      colors: state.layers.map(l => l.hex),
      method: 'watercolour-glaze',
      defaultName: 'Watercolour Wash Study'
    });
  });

  renderLayerList();
  renderCanvases();

  return {};
}
