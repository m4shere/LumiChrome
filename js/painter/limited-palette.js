/* ============================================================
   LUMICHROME — PAINTER'S LAB: LIMITED PALETTE GENERATOR
   Helps artists simplify a reference image or composition down to
   3–12 dominant colours using perceptual OKLab quantisation,
   comparing Original vs Reduced-Colour previews side by side.
   ============================================================ */

import { normalizeHex, oklabDistance, colorName } from '../color.js';
import { PIGMENT_CATALOG, loadPigmentInventory } from './pigment-data.js';
import { escapeHtml } from '../export.js';
import { UI_ICONS } from '../assets.js';

function closestPigment(hex, pool) {
  let best = pool[0];
  let bestDist = Infinity;
  for (const p of pool) {
    const d = oklabDistance(hex, p.swatch);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return { pigment: best, dist: bestDist };
}

// Rich multi-hue painterly reference scene used on initial boot until user uploads an image
function createPainterlySampleCanvas() {
  const c = document.createElement('canvas');
  c.width = 560;
  c.height = 360;
  const x = c.getContext('2d');

  // Atmospheric golden dusk sky
  const sky = x.createLinearGradient(0, 0, 0, 175);
  sky.addColorStop(0, '#2F5588');
  sky.addColorStop(0.55, '#6C92B4');
  sky.addColorStop(1, '#F2BE79');
  x.fillStyle = sky;
  x.fillRect(0, 0, 560, 180);

  // Warm sunlit clouds
  x.fillStyle = '#F7DEC0';
  x.beginPath(); x.ellipse(150, 74, 90, 22, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#E8AA74';
  x.beginPath(); x.ellipse(390, 96, 110, 20, -0.05, 0, Math.PI * 2); x.fill();

  // Distant cool mountains
  x.fillStyle = '#4B5B78';
  x.beginPath(); x.moveTo(0, 175); x.lineTo(130, 125); x.lineTo(290, 168); x.lineTo(440, 118); x.lineTo(560, 162); x.lineTo(560, 210); x.lineTo(0, 210); x.closePath(); x.fill();

  // Midground warm hillside & terracotta roof accent
  x.fillStyle = '#536D4B';
  x.beginPath(); x.moveTo(0, 195); x.quadraticCurveTo(220, 155, 560, 205); x.lineTo(560, 360); x.lineTo(0, 360); x.closePath(); x.fill();

  x.fillStyle = '#868E51';
  x.beginPath(); x.moveTo(0, 255); x.quadraticCurveTo(280, 220, 560, 268); x.lineTo(560, 360); x.lineTo(0, 360); x.closePath(); x.fill();

  // Deep foliage & sunlit terracotta structure
  x.fillStyle = '#25382B';
  x.beginPath(); x.ellipse(95, 250, 88, 65, 0, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#B85134';
  x.fillRect(285, 205, 92, 62);
  x.fillStyle = '#EDE3CE';
  x.fillRect(305, 224, 52, 43);

  // Foreground warm ochre path
  const pathGrad = x.createLinearGradient(0, 270, 0, 360);
  pathGrad.addColorStop(0, '#C78F4A');
  pathGrad.addColorStop(1, '#784A32');
  x.fillStyle = pathGrad;
  x.beginPath(); x.moveTo(190, 360); x.lineTo(295, 268); x.lineTo(355, 268); x.lineTo(465, 360); x.closePath(); x.fill();

  return c;
}

export function initLimitedPalette(ctx) {
  const mount = document.getElementById('limitedPaletteMount');
  const section = document.getElementById('page-limited-palette');
  if (!mount) return {};

  ctx.setupMobileTabs(section);

  const sampleCanvas = createPainterlySampleCanvas();

  const state = {
    sourceImg: sampleCanvas,
    sourceName: 'Sample Landscape Study',
    lastSharedId: -1,
    size: 5,
    mode: 'balanced', // 'balanced' | 'contrast' | 'vibrant'
    constrainInventory: false,
    dither: false,
    seed: 0,
    origExtracted: [], // Full 8-colour unfiltered source palette for Original vs Reduced comparison
    swatches: [] // [{ hex, pct, locked }]
  };

  mount.innerHTML = `
    <div class="painter-mobile-tabs" role="tablist" aria-label="Limited Palette views">
      <button type="button" class="painter-mobile-tab active" data-tab="preview" aria-selected="true">Comparison &amp; Palette</button>
      <button type="button" class="painter-mobile-tab" data-tab="controls" aria-selected="false">Settings &amp; Source</button>
    </div>
    <div class="painter-workspace">
      <aside class="painter-panel">
        <div class="painter-note" style="margin-top:0;">
          <strong>Workflow (Original → Limited Study):</strong>
          <ol style="margin:6px 0 0;padding-left:16px;display:grid;gap:3px;font-size:12px;">
            <li>Upload an image or import a source palette.</li>
            <li>Choose your target limit (3–12 colours) &amp; ordering.</li>
            <li>Compare the <strong>Original vs Reduced palette</strong> and split-wipe preview.</li>
            <li>Lock, edit, save to Cabinet, or export.</li>
          </ol>
        </div>

        <div class="painter-sec">
          <span class="eyebrow">1. SOURCE &amp; CUSTOMISE PALETTE</span>
          <div class="painter-row">
            <input type="color" id="limAddColor" value="#D95F38" aria-label="Pick colour to add">
            <button type="button" class="small-button" id="limAddSwatchBtn">
              <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.plus}</span>
              <span>Add Colour</span>
            </button>
            <button type="button" class="tiny-action" id="limImportPalBtn" style="margin-left:auto;">
              <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.import}</span>
              <span>Import</span>
            </button>
          </div>
          <p class="muted" id="limSourceStatus" style="margin:0;font-size:12px;">Ready: drag an image onto the viewer or adjust controls below.</p>
        </div>

        <div class="painter-sec">
          <span class="eyebrow">2. LIMITED PALETTE RULES ${ctx.termBtn('color-harmonies', 'Limited Palette & Balance')}</span>
          <div class="painter-field">
            <div class="painter-field-head"><label for="limSize">Number of Colours</label></div>
            <select class="painter-select" id="limSize">
              <option value="3">3 Colours (Strict Triad Massing)</option>
              <option value="4">4 Colours (Classic Zorn / 4-Value)</option>
              <option value="5" selected>5 Colours (Studio Standard)</option>
              <option value="6">6 Colours (Split-Primary)</option>
              <option value="8">8 Colours (Expanded Study)</option>
              <option value="12">12 Colours (Full Study)</option>
            </select>
          </div>
          <div class="painter-field">
            <div class="painter-field-head"><label for="limMode">Grouping &amp; Ordering</label></div>
            <select class="painter-select" id="limMode">
              <option value="balanced">Perceptual Dominant (OKLab)</option>
              <option value="contrast">Ordered Light → Dark (Value Massing)</option>
              <option value="vibrant">Prioritise Chromatic Accents</option>
            </select>
          </div>
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;">
            <input type="checkbox" id="limUseInventory"> Snap colours to Pigment Mixer inventory
          </label>
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;">
            <input type="checkbox" id="limDitherToggle"> Subtle texture transition (vs flat masses)
          </label>
          <div class="painter-row">
            <button type="button" class="button button-dark" id="limRegenerateBtn" style="flex:1;">
              <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.reset}</span>
              <span>Regenerate Palette</span>
            </button>
          </div>
        </div>
      </aside>

      <div class="painter-stage">
        <div class="painter-sec-head">
          <div>
            <span class="eyebrow">3. REDUCED-COLOUR WORKSPACE (<span id="limCountBadge">${state.size} COLOURS</span>)</span>
            <p class="muted" style="margin:4px 0 0;font-size:13px;">Compare your original source colours against the simplified palette and drag the image divider to preview flat massing.</p>
          </div>
          <div class="painter-row">
            <button type="button" class="button button-outline" id="limSaveBtn">
              <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.save}</span>
              <span>Save to Cabinet</span>
            </button>
            <button type="button" class="button button-dark" id="limExportBtn">Export</button>
          </div>
        </div>

        <div class="painter-img-host" id="limImageDock"></div>

        <div class="mod-strip-compare" id="limComparePalettesBox"></div>

        <div>
          <span class="eyebrow" style="display:block;margin-bottom:10px;">ADJUST, LOCK, COPY OR MIX LIMITED PALETTE SWATCHES</span>
          <div id="limSwatchGrid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(195px,1fr));gap:14px;"></div>
        </div>
      </div>
    </div>
  `;

  let imgDock = null;

  function computePaletteAndPreview() {
    state.origExtracted = ctx.extractPerceptualPalette(state.sourceImg, 8, { seed: 0, mode: 'balanced' }).map(e => e.hex);
    const lockedHexes = state.swatches.filter(s => s.locked).map(s => s.hex);
    const extracted = ctx.extractPerceptualPalette(state.sourceImg, state.size, {
      seed: state.seed,
      lockedHexes,
      mode: state.mode
    });

    const pool = state.constrainInventory ? loadPigmentInventory().filter(p => p.enabled !== false) : PIGMENT_CATALOG;

    state.swatches = extracted.map(e => {
      let hex = e.hex;
      if (state.constrainInventory && !e.locked && pool.length) {
        hex = closestPigment(hex, pool).pigment.swatch;
      }
      return { hex, pct: e.pct, locked: Boolean(e.locked) };
    });

    // Ensure if constraints collapse duplicates in inventory mode, fill with remaining inventory paints cleanly
    if (state.constrainInventory && state.swatches.length < state.size && pool.length) {
      const used = new Set(state.swatches.map(s => s.hex));
      for (const p of pool) {
        if (state.swatches.length >= state.size) break;
        if (!used.has(p.swatch)) {
          used.add(p.swatch);
          state.swatches.push({ hex: p.swatch, pct: 0, locked: false });
        }
      }
    }

    renderPreviewsOnly();
    renderSwatches();
  }

  function renderPreviewsOnly() {
    const badge = mount.querySelector('#limCountBadge');
    const statusEl = mount.querySelector('#limSourceStatus');
    const cmpBox = mount.querySelector('#limComparePalettesBox');
    const hexes = state.swatches.map(s => s.hex);
    if (badge) badge.textContent = `${hexes.length} COLOURS`;
    if (statusEl) statusEl.textContent = `Source: "${state.sourceName}" -> simplified to ${hexes.length} colours.`;
    if (cmpBox) {
      const origHexes = state.origExtracted.length ? state.origExtracted : hexes;
      cmpBox.innerHTML = `
        <div class="mod-strip-row">
          <span>ORIGINAL (${origHexes.length})</span>
          <div class="mod-strip-track">${origHexes.map(h => `<div style="background:${escapeHtml(h)}" title="Original dominant: ${escapeHtml(h)}"></div>`).join('')}</div>
        </div>
        <div class="mod-strip-row">
          <span>LIMITED (${hexes.length})</span>
          <div class="mod-strip-track">${hexes.map(h => `<div style="background:${escapeHtml(h)}" title="Limited palette: ${escapeHtml(h)}"></div>`).join('')}</div>
        </div>
      `;
    }
    imgDock?.refreshProcessed?.();
  }

  function renderSwatches() {
    const pool = state.constrainInventory ? loadPigmentInventory().filter(p => p.enabled !== false) : PIGMENT_CATALOG;
    const activePool = pool.length ? pool : PIGMENT_CATALOG;
    const grid = mount.querySelector('#limSwatchGrid');

    grid.innerHTML = state.swatches.map((sw, idx) => {
      const pig = closestPigment(sw.hex, activePool).pigment;
      return `
        <article class="mod-card">
          <div style="height:100px;background:${escapeHtml(sw.hex)};padding:8px 10px;display:flex;justify-content:space-between;align-items:flex-end;">
            <span class="mod-card-tag">${escapeHtml(sw.hex)}</span>
            <span class="mod-card-tag">${sw.pct > 0 ? `${sw.pct}%` : `#${idx + 1}`}</span>
          </div>
          <div class="mod-card-body">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <strong>${escapeHtml(colorName(sw.hex))}</strong>
              <div style="display:flex;gap:4px;">
                <label class="mod-icon-btn" title="Edit this colour" style="position:relative;overflow:hidden;">
                  <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.edit}</span>
                  <input type="color" value="${escapeHtml(sw.hex)}" data-lim-edit="${idx}" style="position:absolute;opacity:0;inset:0;cursor:pointer;" aria-label="Replace swatch ${idx + 1}">
                </label>
                <button type="button" class="mod-icon-btn ${sw.locked ? 'is-locked' : ''}" data-lim-lock="${idx}" title="${sw.locked ? 'Unlock' : 'Lock before regenerating'}" aria-label="${sw.locked ? 'Unlock' : 'Lock'} swatch ${idx + 1}" aria-pressed="${Boolean(sw.locked)}">
                  <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${sw.locked ? UI_ICONS.lock : UI_ICONS.unlock}</span>
                </button>
                ${state.swatches.length > 2 ? `<button type="button" class="mod-icon-btn" data-lim-del="${idx}" title="Remove colour" aria-label="Remove colour"><span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.trash}</span></button>` : ''}
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:6px;font-size:12px;" title="Optional paint guide from Pigment Catalog">
              <span style="width:14px;height:14px;border-radius:4px;background:${escapeHtml(pig.swatch)};border:1px solid var(--line);display:inline-block;flex-shrink:0;"></span>
              <span class="muted">Guide: <strong>${escapeHtml(pig.name)}</strong> (${escapeHtml(pig.ci)})</span>
            </div>
            <div class="painter-row" style="margin-top:4px;">
              <button type="button" class="tiny-action" data-lim-copy="${escapeHtml(sw.hex)}">
                <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.copy}</span>
                <span>Copy</span>
              </button>
              <button type="button" class="tiny-action" data-lim-mix="${escapeHtml(sw.hex)}">Mix ↗</button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    grid.querySelectorAll('[data-lim-copy]').forEach(b => b.addEventListener('click', () => ctx.copy(b.dataset.limCopy)));
    grid.querySelectorAll('[data-lim-mix]').forEach(b => {
      b.addEventListener('click', () => ctx.navigateTo(`#pigment-mixer?target=${encodeURIComponent(b.dataset.limMix)}`));
    });
    grid.querySelectorAll('[data-lim-lock]').forEach(b => {
      b.addEventListener('click', () => {
        const i = Number(b.dataset.limLock);
        state.swatches[i].locked = !state.swatches[i].locked;
        renderSwatches();
      });
    });
    grid.querySelectorAll('[data-lim-del]').forEach(b => {
      b.addEventListener('click', () => {
        if (state.swatches.length <= 2) return;
        state.swatches.splice(Number(b.dataset.limDel), 1);
        renderPreviewsOnly();
        renderSwatches();
      });
    });
    grid.querySelectorAll('[data-lim-edit]').forEach(inp => {
      inp.addEventListener('change', () => {
        const h = normalizeHex(inp.value);
        if (!h) return;
        const i = Number(inp.dataset.limEdit);
        state.swatches[i].hex = h;
        state.swatches[i].locked = true;
        renderPreviewsOnly();
        renderSwatches();
      });
    });
  }

  function addCustomSwatch(hex, sourceLabel = 'palette') {
    const clean = normalizeHex(hex);
    if (!clean) return;
    if (state.swatches.length < 12) {
      state.swatches.push({ hex: clean, pct: 0, locked: true });
      renderPreviewsOnly();
      renderSwatches();
      ctx.toast(`Added ${clean} to Limited Palette.`);
    } else {
      const targetIdx = state.swatches.findLastIndex(s => !s.locked);
      if (targetIdx === -1) return ctx.toast('All 12 swatches are locked — unlock one first.');
      state.swatches[targetIdx] = { hex: clean, pct: 0, locked: true };
      renderPreviewsOnly();
      renderSwatches();
      ctx.toast(`Replaced unlocked swatch with ${clean} (${sourceLabel}).`);
    }
  }

  mount.querySelector('#limAddSwatchBtn')?.addEventListener('click', () => {
    addCustomSwatch(mount.querySelector('#limAddColor')?.value, 'manual');
  });

  mount.querySelector('#limImportPalBtn')?.addEventListener('click', () => {
    ctx.openPaletteImportModal((colors, name, mode = 'replace') => {
      const clean = colors.map(c => normalizeHex(c)).filter(Boolean);
      if (!clean.length) return;
      if (mode === 'append') {
        const merged = [...state.swatches.map(s => s.hex), ...clean];
        state.swatches = [...new Set(merged)].slice(0, 12).map(hex => ({ hex, pct: 0, locked: true }));
      } else {
        state.swatches = clean.slice(0, 12).map(hex => ({ hex, pct: 0, locked: true }));
      }
      state.size = Math.min(12, Math.max(3, state.swatches.length));
      mount.querySelector('#limSize').value = String([3, 4, 5, 6, 8, 12].reduce((a, b) => Math.abs(b - state.size) < Math.abs(a - state.size) ? b : a));
      renderPreviewsOnly();
      renderSwatches();
      ctx.toast(`Applied "${name}" to Limited Palette preview.`);
    }, { hasExisting: state.swatches.length > 0 });
  });

  mount.querySelector('#limSize')?.addEventListener('change', e => {
    state.size = Number(e.target.value);
    computePaletteAndPreview();
  });
  mount.querySelector('#limMode')?.addEventListener('change', e => {
    state.mode = e.target.value;
    computePaletteAndPreview();
  });
  mount.querySelector('#limUseInventory')?.addEventListener('change', e => {
    state.constrainInventory = e.target.checked;
    computePaletteAndPreview();
  });
  mount.querySelector('#limDitherToggle')?.addEventListener('change', e => {
    state.dither = e.target.checked;
    renderPreviewsOnly();
  });
  mount.querySelector('#limRegenerateBtn')?.addEventListener('click', () => {
    state.seed += 1;
    computePaletteAndPreview();
  });

  mount.querySelector('#limSaveBtn')?.addEventListener('click', () => {
    ctx.openSave({
      type: 'palette',
      colors: state.swatches.map(s => s.hex),
      method: `limited-${state.mode}`,
      defaultName: `${state.sourceName} (${state.swatches.length} colours)`
    });
  });

  mount.querySelector('#limExportBtn')?.addEventListener('click', () => {
    ctx.openExportModal(state.swatches.map(s => s.hex));
  });

  // Boot with shared image if already uploaded, otherwise painterly sample scene
  const shared = ctx.getSharedImage?.();
  if (shared?.img) {
    state.sourceImg = shared.img;
    state.sourceName = shared.name;
    state.lastSharedId = shared.id;
  }

  imgDock = ctx.mountImageWorkflowPanel?.(mount.querySelector('#limImageDock'), {
    title: 'SIMPLIFICATION COMPARISON (ORIGINAL ↔ REDUCED)',
    showExtract: false,
    autoExtract: false,
    initialImage: state.sourceImg,
    initialName: state.sourceName,
    renderProcessed: (origOff, procOff) => {
      const hexes = state.swatches.map(s => s.hex);
      if (hexes.length) {
        ctx.renderQuantizedCanvas(origOff, procOff, hexes, { maxWidth: origOff.width || 560, dither: state.dither });
      }
    },
    onImageLoaded: (img, name) => {
      state.sourceImg = img;
      state.sourceName = name || 'Uploaded Image';
      state.lastSharedId = ctx.getSharedImage?.()?.id ?? -1;
      computePaletteAndPreview();
    },
    onSamplePixel: (hex, src) => {
      if (src === 'pixel') {
        const picker = mount.querySelector('#limAddColor');
        if (picker) picker.value = hex;
        ctx.toast(`Sampled ${hex} — click "+ Add to Palette" to add.`);
        return;
      }
      addCustomSwatch(hex, 'eye picker');
    }
  });

  computePaletteAndPreview();

  return {
    onEnter: () => {
      const sh = ctx.getSharedImage?.();
      if (sh?.img && sh.id !== state.lastSharedId) {
        imgDock?.syncFromShared?.(false);
        state.sourceImg = sh.img;
        state.sourceName = sh.name;
        state.lastSharedId = sh.id;
        computePaletteAndPreview();
      }
    }
  };
}
