/* ============================================================
   LUMICHROME — PAINTER'S LAB: COLOUR MODIFIER
   Supports global & per-colour painterly/digital adjustments
   (Tint, Shade, Tone, Exposure, Brightness, Lighten, Darken,
   Saturation, Desaturate, Hue Spin, Temperature, Contrast),
   contextual numeric sliders, locking, Undo/Redo & live image wipe.
   ============================================================ */

import {
  clamp, normalizeHex, parseHexColor, hexToRgb, rgbaToHex, rgbToHex,
  rgbToHsv, rgbToOklch, oklchToRgb, colorFormats, colorName
} from '../color.js';
import { escapeHtml } from '../export.js';
import { UI_ICONS } from '../assets.js';
import { mountPaletteInputWidget } from '../palette-input.js';
import { enhanceSliderControl } from '../slider-control.js';

const DEFAULT_PARAMS = {
  exposure: 0,      // -2 to +2 stops
  brightness: 0,    // -50 to +50
  lighten: 0,       // 0 to 50 (OKLCH L+)
  darken: 0,        // 0 to 50 (OKLCH L-)
  tint: 0,          // 0 to 85 (% white mix)
  shade: 0,         // 0 to 85 (% black mix)
  tone: 0,          // 0 to 85 (% neutral grey mix)
  saturation: 0,    // -80 to +80
  desaturate: 0,    // 0 to 100
  hueSpin: 0,       // -180 to +180
  temperature: 0,   // -50 to +50
  contrast: 0       // -50 to +50
};

const SLIDERS = [
  { key: 'tint', label: 'Tint (+White)', min: 0, max: 85, step: 1, unit: '%', variant: 'lightness', term: 'tint-shade-tone' },
  { key: 'shade', label: 'Shade (+Black)', min: 0, max: 85, step: 1, unit: '%', variant: 'shadow', term: 'tint-shade-tone' },
  { key: 'tone', label: 'Tone (+Grey)', min: 0, max: 85, step: 1, unit: '%', variant: 'neutral', term: 'tint-shade-tone' },
  { key: 'exposure', label: 'Exposure', min: -2, max: 2, step: 0.1, unit: ' EV', variant: 'exposure' },
  { key: 'brightness', label: 'Brightness', min: -50, max: 50, step: 1, unit: '%', variant: 'exposure' },
  { key: 'lighten', label: 'Lighten (OKLCH)', min: 0, max: 50, step: 1, unit: '', variant: 'lightness' },
  { key: 'darken', label: 'Darken (OKLCH)', min: 0, max: 50, step: 1, unit: '', variant: 'shadow' },
  { key: 'saturation', label: 'Saturation', min: -80, max: 80, step: 1, unit: '%', variant: 'saturation' },
  { key: 'desaturate', label: 'Desaturate', min: 0, max: 100, step: 1, unit: '%', variant: 'saturation' },
  { key: 'hueSpin', label: 'Hue Spin', min: -180, max: 180, step: 1, unit: '°', variant: 'hue' },
  { key: 'temperature', label: 'Temperature', min: -50, max: 50, step: 1, unit: '', variant: 'temperature', term: 'color-temperature' },
  { key: 'contrast', label: 'Contrast', min: -50, max: 50, step: 1, unit: '', variant: 'neutral' }
];

function srgbToLin(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
function linToSrgb(v) {
  const c = v <= 0.0031308 ? 12.92 * v : 1.055 * (v ** (1 / 2.4)) - 0.055;
  return clamp(Math.round(c * 255), 0, 255);
}

function transformRgb(r, g, b, p) {
  // 1. Exposure (linear light stops)
  if (p.exposure !== 0) {
    const mult = 2 ** p.exposure;
    r = linToSrgb(srgbToLin(r) * mult);
    g = linToSrgb(srgbToLin(g) * mult);
    b = linToSrgb(srgbToLin(b) * mult);
  }

  // 2. Brightness & Contrast
  if (p.brightness !== 0) {
    const shift = (p.brightness / 100) * 255;
    r = clamp(Math.round(r + shift), 0, 255);
    g = clamp(Math.round(g + shift), 0, 255);
    b = clamp(Math.round(b + shift), 0, 255);
  }
  if (p.contrast !== 0) {
    const factor = (100 + p.contrast) / 100;
    const f = factor * factor;
    r = clamp(Math.round((r - 128) * f + 128), 0, 255);
    g = clamp(Math.round((g - 128) * f + 128), 0, 255);
    b = clamp(Math.round((b - 128) * f + 128), 0, 255);
  }

  // 3. Temperature (warm amber <-> cool blue)
  if (p.temperature !== 0) {
    const t = p.temperature * 0.9;
    r = clamp(Math.round(r + t), 0, 255);
    g = clamp(Math.round(g + t * 0.18), 0, 255);
    b = clamp(Math.round(b - t), 0, 255);
  }

  // 4. Hue Spin, Saturation & Desaturation via OKLCH
  if (p.hueSpin !== 0 || p.saturation !== 0 || p.desaturate !== 0 || p.lighten !== 0 || p.darken !== 0) {
    const lch = rgbToOklch({ r, g, b });
    const L = clamp(lch.L + (p.lighten - p.darken) / 160, 0, 1);
    let C = lch.C;
    if (p.saturation !== 0) C = Math.max(0, C * (1 + p.saturation / 100));
    if (p.desaturate > 0) C = Math.max(0, C * (1 - p.desaturate / 100));
    const h = ((lch.h + p.hueSpin) % 360 + 360) % 360;
    const mapped = oklchToRgb({ L, C, h });
    r = clamp(Math.round(mapped.r), 0, 255);
    g = clamp(Math.round(mapped.g), 0, 255);
    b = clamp(Math.round(mapped.b), 0, 255);
  }

  // 5. Traditional Painter's Tint (+White), Shade (+Black), Tone (+Neutral Grey)
  if (p.tint > 0) {
    const a = p.tint / 100;
    r = Math.round(r * (1 - a) + 255 * a);
    g = Math.round(g * (1 - a) + 255 * a);
    b = Math.round(b * (1 - a) + 255 * a);
  }
  if (p.shade > 0) {
    const a = p.shade / 100;
    r = Math.round(r * (1 - a));
    g = Math.round(g * (1 - a));
    b = Math.round(b * (1 - a));
  }
  if (p.tone > 0) {
    const a = p.tone / 100;
    r = Math.round(r * (1 - a) + 128 * a);
    g = Math.round(g * (1 - a) + 128 * a);
    b = Math.round(b * (1 - a) + 128 * a);
  }

  return { r, g, b };
}

export function applyColorModifications(hex, p = DEFAULT_PARAMS) {
  const parsed = parseHexColor(hex);
  if (!parsed) return null;
  const safeP = { ...DEFAULT_PARAMS, ...(p || {}) };
  const rgb = transformRgb(parsed.r, parsed.g, parsed.b, safeP);
  return parsed.hasAlpha && parsed.alpha255 < 255
    ? rgbaToHex({ ...rgb, a: parsed.a })
    : rgbToHex(rgb);
}

function applyColorModificationsToCanvas(origOff, procOff, p) {
  if (!origOff || !procOff || !origOff.width || !origOff.height) return;
  const w = origOff.width;
  const h = origOff.height;
  if (procOff.width !== w || procOff.height !== h) {
    procOff.width = w;
    procOff.height = h;
  }
  const procCtx = procOff.getContext('2d', { willReadFrequently: true });
  procCtx.clearRect(0, 0, w, h);
  procCtx.drawImage(origOff, 0, 0, w, h);

  const hasChanges = Object.values(p).some(v => v !== 0);
  if (!hasChanges) return;

  const imgData = procCtx.getImageData(0, 0, w, h);
  const px = imgData.data;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 10) continue;
    const out = transformRgb(px[i], px[i + 1], px[i + 2], p);
    px[i] = out.r;
    px[i + 1] = out.g;
    px[i + 2] = out.b;
  }
  procCtx.putImageData(imgData, 0, 0);
}

export function initColourModifier(ctx) {
  const mount = document.getElementById('modifierMount');
  const section = document.getElementById('page-modifier');
  if (!mount) return {};

  ctx.setupMobileTabs(section);

  const mkItem = hex => ({
    base: parseHexColor(hex)?.hex || '#3157D5',
    locked: false,
    lockedHex: null,
    overrides: null
  });

  const state = {
    items: [
      mkItem('#3157D5'),
      mkItem('#E07A5F'),
      mkItem('#F2CC8F'),
      mkItem('#3D405B'),
      mkItem('#81B29A')
    ],
    params: { ...DEFAULT_PARAMS },
    scope: 'all', // 'all' | 'single'
    selectedIdx: 0,
    history: [],
    future: []
  };

  mount.innerHTML = `
    <div class="painter-mobile-tabs" role="tablist" aria-label="Colour Modifier views">
      <button type="button" class="painter-mobile-tab active" data-tab="preview" aria-selected="true">Swatches &amp; Output</button>
      <button type="button" class="painter-mobile-tab" data-tab="controls" aria-selected="false">Adjustments</button>
    </div>
    <div class="painter-workspace">
      <aside class="painter-panel">
        <div class="painter-sec">
          <div class="painter-sec-head">
            <span class="eyebrow">HISTORY &amp; RESET</span>
            <div class="painter-row">
              <button type="button" class="small-button" id="modUndoBtn" disabled title="Undo last change">
                <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.undo}</span>
                <span>Undo</span>
              </button>
              <button type="button" class="small-button" id="modRedoBtn" disabled title="Redo">
                <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.redo}</span>
                <span>Redo</span>
              </button>
              <button type="button" class="small-button" id="modResetAllBtn" title="Reset all adjustments">
                <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.reset}</span>
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div class="mod-scope-box">
            <span class="eyebrow" style="margin:0;">ADJUSTMENT TARGET</span>
            <div class="painter-tabs" id="modScopeTabs" role="tablist" aria-label="Adjustment target scope">
              <button type="button" class="painter-tab active" data-mod-scope="all" role="tab" aria-selected="true">All Unlocked</button>
              <button type="button" class="painter-tab" data-mod-scope="single" role="tab" aria-selected="false" id="modSingleTab">Selected Swatch</button>
            </div>
            <div class="painter-row hidden" id="modSingleTargetBar" style="justify-content:space-between;">
              <span class="muted" style="font-size:12px;" id="modSingleLabel">Editing Swatch 1</span>
              <button type="button" class="tiny-action" id="modResetSingleBtn">Clear swatch override</button>
            </div>
          </div>
        </div>

        <div class="painter-sec">
          <div class="painter-sec-head">
            <span class="eyebrow">PAINTERLY &amp; DIGITAL CONTROLS ${ctx.termBtn('tint-shade-tone', 'Tint, Shade & Tone')}</span>
          </div>
          <div style="display:grid;gap:12px;" id="modSlidersBox">
            ${SLIDERS.map(s => `
              <div class="painter-field">
                <div class="painter-field-head">
                  <label for="mod_${s.key}">${escapeHtml(s.label)} ${s.term ? ctx.termBtn(s.term, s.label) : ''}</label>
                  <span style="display:inline-flex;align-items:center;gap:4px;">
                    <span class="painter-val" id="modVal_${s.key}">0${s.unit}</span>
                    <button type="button" class="mod-slider-reset" data-reset-key="${s.key}" title="Reset ${escapeHtml(s.label)}" aria-label="Reset ${escapeHtml(s.label)}">
                      <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.reset}</span>
                    </button>
                  </span>
                </div>
                <input type="range" class="painter-range" id="mod_${s.key}" data-mod-key="${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" value="${DEFAULT_PARAMS[s.key]}" aria-label="${escapeHtml(s.label)}">
              </div>
            `).join('')}
          </div>
        </div>
      </aside>

      <div class="painter-stage">
        <div class="painter-sec-head">
          <div>
            <span class="eyebrow">BEFORE / AFTER COMPARISON</span>
            <p class="muted" style="margin:4px 0 0;font-size:13px;">Non-destructive adjustments preserve original swatches. Lock colours to freeze them or click a card to fine-tune individually.</p>
          </div>
          <div class="painter-row">
            <button type="button" class="button button-outline" id="modSaveBtn">
              <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.save}</span>
              <span>Save to Cabinet</span>
            </button>
            <button type="button" class="button button-dark" id="modExportBtn">
              <span>Export</span>
            </button>
          </div>
        </div>

        <div class="painter-img-host" id="modImageDock"></div>

        <div class="mod-palette-toolbar">
          <div class="mod-strip-compare" id="modCompareStrip"></div>
          <div id="modPaletteInputHost"></div>
        </div>

        <div class="mod-swatch-grid" id="modSwatchGrid"></div>
      </div>
    </div>
  `;

  let imgDock = null;
  const sliderApis = {};

  SLIDERS.forEach(s => {
    const range = mount.querySelector(`#mod_${s.key}`);
    const valEl = mount.querySelector(`#modVal_${s.key}`);
    sliderApis[s.key] = enhanceSliderControl(range, valEl, {
      variant: s.variant,
      unit: s.unit,
      idPrefix: `mod_${s.key}`
    });
  });

  function snapshot() {
    return {
      params: { ...state.params },
      scope: state.scope,
      selectedIdx: state.selectedIdx,
      items: state.items.map(it => ({
        ...it,
        overrides: it.overrides ? { ...it.overrides } : null
      }))
    };
  }

  function pushHistory() {
    state.history.push(snapshot());
    if (state.history.length > 35) state.history.shift();
    state.future = [];
    syncHistoryButtons();
  }

  function syncHistoryButtons() {
    const undo = mount.querySelector('#modUndoBtn');
    const redo = mount.querySelector('#modRedoBtn');
    if (undo) undo.disabled = state.history.length === 0;
    if (redo) redo.disabled = state.future.length === 0;
  }

  function activeParamsObj() {
    if (state.scope === 'single') {
      const item = state.items[state.selectedIdx];
      if (item) {
        if (!item.overrides) item.overrides = { ...state.params };
        return item.overrides;
      }
    }
    return state.params;
  }

  function effectiveParamsFor(item) {
    return item.overrides ? { ...item.overrides } : state.params;
  }

  function getAdjustedColors() {
    return state.items.map(it =>
      it.locked && it.lockedHex
        ? it.lockedHex
        : (applyColorModifications(it.base, effectiveParamsFor(it)) || it.base)
    );
  }

  function syncScopeUI() {
    state.selectedIdx = clamp(state.selectedIdx, 0, Math.max(0, state.items.length - 1));
    mount.querySelectorAll('[data-mod-scope]').forEach(btn => {
      const active = btn.dataset.modScope === state.scope;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    const singleBar = mount.querySelector('#modSingleTargetBar');
    const singleLabel = mount.querySelector('#modSingleLabel');
    const singleTab = mount.querySelector('#modSingleTab');
    if (singleTab) singleTab.textContent = `Swatch #${state.selectedIdx + 1}`;
    if (singleBar) singleBar.classList.toggle('hidden', state.scope !== 'single');
    if (singleLabel && state.items[state.selectedIdx]) {
      singleLabel.textContent = `Editing Swatch #${state.selectedIdx + 1} (${state.items[state.selectedIdx].base})`;
    }
  }

  function syncSliderUI() {
    const src = activeParamsObj();
    for (const s of SLIDERS) {
      const v = src[s.key] ?? 0;
      const inp = mount.querySelector(`#mod_${s.key}`);
      const valEl = mount.querySelector(`#modVal_${s.key}`);
      if (inp) inp.value = String(v);
      if (valEl) valEl.textContent = `${v > 0 && s.min < 0 ? '+' : ''}${v}${s.unit}`;
      sliderApis[s.key]?.numInput && (sliderApis[s.key].numInput.value = String(v));
    }
    syncScopeUI();
  }

  function renderGrid() {
    const grid = mount.querySelector('#modSwatchGrid');
    const stripEl = mount.querySelector('#modCompareStrip');
    const adjusted = getAdjustedColors();

    if (stripEl) {
      stripEl.innerHTML = `
        <div class="mod-strip-row">
          <span>ORIGINAL</span>
          <div class="mod-strip-track">${state.items.map(it => `<div style="background:${escapeHtml(parseHexColor(it.base)?.css || it.base)}" title="${escapeHtml(it.base)}"></div>`).join('')}</div>
        </div>
        <div class="mod-strip-row">
          <span>ADJUSTED</span>
          <div class="mod-strip-track">${adjusted.map((hex, i) => `<div style="background:${escapeHtml(parseHexColor(hex)?.css || hex || state.items[i].base)}" title="${escapeHtml(hex || state.items[i].base)}"></div>`).join('')}</div>
        </div>
      `;
    }

    grid.innerHTML = state.items.map((it, idx) => {
      const after = adjusted[idx] || it.base;
      const baseParsed = parseHexColor(it.base);
      const afterParsed = parseHexColor(after);
      const baseCss = baseParsed?.css || it.base;
      const afterCss = afterParsed?.css || after;
      const hex6 = afterParsed?.hex6 || normalizeHex(after) || '#000000';
      const fmt = colorFormats(hex6);
      const afterRgb = hexToRgb(hex6);
      const hsv = afterRgb ? rgbToHsv(afterRgb) : { h: 0, s: 0, v: 0 };
      const hsvStr = `hsv(${Math.round(hsv.h)}° ${Math.round(hsv.s)}% ${Math.round(hsv.v)}%)`;
      const isSelected = state.scope === 'single' && state.selectedIdx === idx;
      const hasOverride = Boolean(it.overrides);

      return `
        <article class="mod-card ${isSelected ? 'is-selected' : ''}" data-card-idx="${idx}">
          <div class="mod-card-compare">
            <label class="mod-card-before" style="background:${escapeHtml(baseCss)};cursor:pointer;" title="Click to change original ${escapeHtml(it.base)}">
              <input type="color" value="${escapeHtml(baseParsed?.hex6 || '#3157D5')}" data-edit-base="${idx}" style="position:absolute;opacity:0;width:1px;height:1px;" aria-label="Edit base swatch ${idx + 1}">
              <span class="mod-card-tag">${escapeHtml(it.base)}</span>
            </label>
            <div class="mod-card-after" style="background:${escapeHtml(afterCss)}" title="Adjusted ${escapeHtml(after)}">
              <span class="mod-card-tag">${escapeHtml(after)}</span>
            </div>
          </div>
          <div class="mod-card-body">
            <div class="mod-card-head">
              <span class="mod-card-hex" data-copy="${escapeHtml(after)}" title="Click to copy HEX">${escapeHtml(after)} · ${escapeHtml(colorName(hex6))}</span>
              <div class="mod-card-actions">
                <button type="button" class="mod-icon-btn ${isSelected ? 'is-locked' : ''}" data-select-idx="${idx}" title="Adjust this swatch individually" aria-label="Adjust swatch ${idx + 1} individually">
                  <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.edit}</span>
                </button>
                <button type="button" class="mod-icon-btn ${it.locked ? 'is-locked' : ''}" data-lock-idx="${idx}" title="${it.locked ? 'Unlock swatch' : 'Lock swatch'}" aria-label="${it.locked ? 'Unlock swatch' : 'Lock swatch'}" aria-pressed="${Boolean(it.locked)}">
                  <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${it.locked ? UI_ICONS.lock : UI_ICONS.unlock}</span>
                </button>
                ${state.items.length > 1 ? `<button type="button" class="mod-icon-btn" data-del-idx="${idx}" title="Remove swatch" aria-label="Remove swatch"><span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.trash}</span></button>` : ''}
              </div>
            </div>
            ${hasOverride || (afterParsed?.hasAlpha && afterParsed.alpha255 < 255) ? `
              <div class="painter-row" style="gap:6px;">
                ${hasOverride ? '<span class="painter-badge is-brand">Custom</span>' : ''}
                ${afterParsed?.hasAlpha && afterParsed.alpha255 < 255 ? `<span class="painter-badge">${Math.round(afterParsed.a * 100)}% alpha</span>` : ''}
              </div>
            ` : ''}
            <div class="mod-formats">
              <button type="button" data-copy="${escapeHtml(afterParsed?.hasAlpha && afterParsed.alpha255 < 255 ? afterParsed.css : fmt.RGB)}">${escapeHtml(afterParsed?.hasAlpha && afterParsed.alpha255 < 255 ? afterParsed.css : fmt.RGB)}</button>
              <button type="button" data-copy="${escapeHtml(fmt.HSL)}">${escapeHtml(fmt.HSL)}</button>
              <button type="button" data-copy="${escapeHtml(hsvStr)}">${escapeHtml(hsvStr)}</button>
              <button type="button" data-copy="${escapeHtml(fmt.OKLCH)}">${escapeHtml(fmt.OKLCH)}</button>
            </div>
          </div>
        </article>
      `;
    }).join('');

    grid.querySelectorAll('[data-edit-base]').forEach(inp => {
      inp.addEventListener('change', () => {
        const parsed = parseHexColor(inp.value);
        if (!parsed) return;
        pushHistory();
        const idx = Number(inp.dataset.editBase);
        state.items[idx].base = parsed.hex;
        state.items[idx].locked = false;
        state.items[idx].lockedHex = null;
        renderGrid();
      });
    });

    grid.querySelectorAll('[data-copy]').forEach(el => {
      el.addEventListener('click', () => ctx.copy(el.dataset.copy));
    });
    grid.querySelectorAll('[data-select-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedIdx = Number(btn.dataset.selectIdx);
        state.scope = 'single';
        syncSliderUI();
        renderGrid();
      });
    });
    grid.querySelectorAll('.mod-card').forEach(card => {
      card.addEventListener('click', e => {
        if (e.target.closest('button, input, label, [data-copy]')) return;
        state.selectedIdx = Number(card.dataset.cardIdx);
        if (state.scope === 'single') {
          syncSliderUI();
          renderGrid();
        }
      });
    });
    grid.querySelectorAll('[data-lock-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        pushHistory();
        const idx = Number(btn.dataset.lockIdx);
        const item = state.items[idx];
        if (!item.locked) {
          item.lockedHex = applyColorModifications(item.base, effectiveParamsFor(item)) || item.base;
          item.locked = true;
        } else {
          item.locked = false;
          item.lockedHex = null;
        }
        renderGrid();
      });
    });
    grid.querySelectorAll('[data-del-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        pushHistory();
        const delIdx = Number(btn.dataset.delIdx);
        state.items.splice(delIdx, 1);
        if (state.selectedIdx >= state.items.length) state.selectedIdx = Math.max(0, state.items.length - 1);
        syncSliderUI();
        renderGrid();
      });
    });

    imgDock?.refreshProcessed?.();
  }

  let dragStartSnap = null;
  mount.querySelectorAll('[data-mod-key]').forEach(range => {
    const applyChange = () => {
      const target = activeParamsObj();
      target[range.dataset.modKey] = Number(range.value);
      syncSliderUI();
      renderGrid();
    };
    range.addEventListener('pointerdown', () => { dragStartSnap = snapshot(); });
    range.addEventListener('input', applyChange);
    range.addEventListener('change', () => {
      applyChange();
      if (dragStartSnap) {
        state.history.push(dragStartSnap);
        if (state.history.length > 35) state.history.shift();
        state.future = [];
        dragStartSnap = null;
        syncHistoryButtons();
      }
    });
  });

  mount.querySelectorAll('[data-mod-scope]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.scope = btn.dataset.modScope;
      syncSliderUI();
      renderGrid();
    });
  });

  mount.querySelector('#modResetSingleBtn')?.addEventListener('click', () => {
    const item = state.items[state.selectedIdx];
    if (!item) return;
    pushHistory();
    item.overrides = null;
    syncSliderUI();
    renderGrid();
  });

  mount.querySelectorAll('[data-reset-key]').forEach(btn => {
    btn.addEventListener('click', () => {
      pushHistory();
      const k = btn.dataset.resetKey;
      const target = activeParamsObj();
      target[k] = DEFAULT_PARAMS[k];
      syncSliderUI();
      renderGrid();
    });
  });

  mount.querySelector('#modResetAllBtn')?.addEventListener('click', () => {
    pushHistory();
    state.params = { ...DEFAULT_PARAMS };
    state.items.forEach(it => {
      it.locked = false;
      it.lockedHex = null;
      it.overrides = null;
    });
    state.scope = 'all';
    syncSliderUI();
    renderGrid();
    ctx.toast('All modifier controls reset.');
  });

  mount.querySelector('#modUndoBtn')?.addEventListener('click', () => {
    if (!state.history.length) return;
    state.future.push(snapshot());
    const prev = state.history.pop();
    state.params = prev.params;
    state.scope = prev.scope || 'all';
    state.selectedIdx = prev.selectedIdx || 0;
    state.items = prev.items;
    syncSliderUI();
    syncHistoryButtons();
    renderGrid();
  });

  mount.querySelector('#modRedoBtn')?.addEventListener('click', () => {
    if (!state.future.length) return;
    state.history.push(snapshot());
    const next = state.future.pop();
    state.params = next.params;
    state.scope = next.scope || 'all';
    state.selectedIdx = next.selectedIdx || 0;
    state.items = next.items;
    syncSliderUI();
    syncHistoryButtons();
    renderGrid();
  });

  mountPaletteInputWidget(mount.querySelector('#modPaletteInputHost'), {
    placeholder: 'Paste HEXs (#ff0089, #0ab0c6ff, #15d77a80)...',
    addLabel: 'Add Colour',
    importLabel: 'Import Palette',
    preserveAlpha: true,
    onAddColors: entries => {
      pushHistory();
      let added = 0;
      for (const e of entries) {
        if (state.items.length >= 16) break;
        state.items.push(mkItem(e.hex));
        added++;
      }
      renderGrid();
      if (added) ctx.toast(`Added ${added} colour${added === 1 ? '' : 's'} to Modifier.`);
    },
    onImportClick: () => {
      ctx.openPaletteImportModal((colors, name, mode = 'replace') => {
        pushHistory();
        const mapped = colors.map(c => mkItem(c));
        if (mode === 'append') {
          for (const m of mapped) {
            if (state.items.length < 16) state.items.push(m);
          }
          ctx.toast(`Appended "${name}" into Colour Modifier.`);
        } else {
          state.items = mapped;
          state.selectedIdx = 0;
          ctx.toast(`Imported "${name}" into Colour Modifier.`);
        }
        syncSliderUI();
        renderGrid();
      }, { hasExisting: state.items.length > 0 });
    },
    onError: msg => ctx.toast(msg)
  });

  imgDock = ctx.mountImageWorkflowPanel?.(mount.querySelector('#modImageDock'), {
    title: 'IMAGE COMPARISON (DRAG DIVIDER FOR BEFORE ↔ AFTER)',
    initialSampleUrl: 'assets/tool-thumbnails/Sample-images/colour-modifier.webp',
    initialName: 'Sample Modifier Study',
    defaultCount: 5,
    autoExtract: true,
    extractLabel: 'Extract & Load Palette',
    renderProcessed: (origOff, procOff) => applyColorModificationsToCanvas(origOff, procOff, state.params),
    onImageLoaded: () => imgDock?.refreshProcessed?.(),
    onSamplePixel: (hex, src) => {
      const textInp = mount.querySelector('#modPaletteInputHost .lumi-palette-text');
      const colorInp = mount.querySelector('#modPaletteInputHost input[type="color"]');
      if (src === 'pixel') {
        if (colorInp) colorInp.value = normalizeHex(hex) || '#25C7C9';
        if (textInp) textInp.value = hex;
        ctx.toast(`Sampled ${hex} — click "Add to Palette" or Add Colour.`);
        return;
      }
      if (state.items.length >= 16) return ctx.toast('Maximum 16 swatches in Modifier.');
      pushHistory();
      state.items.push(mkItem(hex));
      renderGrid();
      ctx.toast(`Added ${hex} to Colour Modifier.`);
    },
    onExtractPalette: colors => {
      pushHistory();
      state.items = colors.map(c => mkItem(c));
      state.selectedIdx = 0;
      syncSliderUI();
      renderGrid();
      ctx.toast(`Loaded ${colors.length} extracted colours into Modifier.`);
    }
  });

  mount.querySelector('#modSaveBtn')?.addEventListener('click', () => {
    const colors = getAdjustedColors().map(c => parseHexColor(c)?.hex6 || '#000000');
    ctx.openSave({
      type: colors.length === 1 ? 'color' : 'palette',
      colors,
      method: 'colour-modifier',
      defaultName: colors.length === 1 ? colorName(colors[0]) : 'Modified Painting Palette'
    });
  });

  mount.querySelector('#modExportBtn')?.addEventListener('click', () => {
    ctx.openExportModal(getAdjustedColors().map(c => parseHexColor(c)?.hex6 || '#000000'));
  });

  syncSliderUI();
  renderGrid();

  return {
    onEnter: hashStr => {
      imgDock?.syncFromShared?.(true);
      const qIdx = String(hashStr || '').indexOf('?');
      if (qIdx !== -1) {
        const params = new URLSearchParams(hashStr.slice(qIdx + 1));
        const list = ctx.parseHexList(params.get('colors') || '');
        if (list.length) {
          state.items = list.map(c => mkItem(c));
          state.params = { ...DEFAULT_PARAMS };
          state.selectedIdx = 0;
          syncSliderUI();
          renderGrid();
        }
      }
    }
  };
}
