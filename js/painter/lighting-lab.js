/* ============================================================
   LUMICHROME — PAINTER'S LAB: LIGHT & ATMOSPHERE SIMULATOR
   Colour-focused study of how light temperature, highlights,
   midtones, ambient sky fill, shadow temperature and bounce light
   transform an artist's palette and uploaded reference images.
   ============================================================ */

import { normalizeHex, colorName } from '../color.js';
import { escapeHtml } from '../export.js';
import { UI_ICONS } from '../assets.js';
import {
  LIGHTING_PRESETS,
  kelvinToHex,
  computeColorLightingStudy,
  renderLitImageComparison
} from './lighting-engine.js';

export function initLightingLab(ctx) {
  const mount = document.getElementById('lightingLabMount');
  const section = document.getElementById('page-lighting-lab');
  if (!mount) return {};

  ctx.setupMobileTabs(section);

  const state = {
    presetId: 'golden',
    compareSplit: false,
    comparePresetId: 'noon',
    palette: ['#D95F38', '#3B7EA1', '#E9C46A', '#4F7742', '#F2EFE9'],
    env: {
      kelvin: 3400,
      lightHex: '#FFBD66',
      intensity: 0.98,
      highlight: 0.62,
      midtone: 0.92,
      ambient: 0.28,
      ambientHex: '#7A97C9',
      shadowInt: 0.72,
      shadowTemp: -35,
      bounce: 0.44,
      bounceHex: '#D8A26A',
      spread: 0.52
    }
  };

  mount.innerHTML = `
    <div class="painter-mobile-tabs" role="tablist" aria-label="Lighting Lab views">
      <button type="button" class="painter-mobile-tab active" data-tab="preview" aria-selected="true">Colour Studies &amp; Image</button>
      <button type="button" class="painter-mobile-tab" data-tab="controls" aria-selected="false">Lighting &amp; Input</button>
    </div>
    <div class="painter-workspace">
      <aside class="painter-panel">
        <div class="painter-sec">
          <div class="painter-sec-head">
            <span class="eyebrow">01 / PALETTE INPUT</span>
            <button type="button" class="tiny-action" id="litImportBtn">Import palette</button>
          </div>
          <div class="painter-row">
            <input type="color" id="litAddColor" value="#25C7C9" aria-label="Pick colour">
            <input type="text" class="painter-input" id="litAddHex" placeholder="Add HEX (#HEX, #HEX)" style="flex:1;min-width:130px;">
            <button type="button" class="small-button" id="litAddBtn">Add</button>
          </div>
        </div>

        <div class="painter-sec">
          <span class="eyebrow">02 / LIGHTING PRESETS ${ctx.termBtn('colour-constancy', 'Colour Constancy & Light')}</span>
          <select class="painter-select" id="litPresetSelect">
            ${LIGHTING_PRESETS.map(p => `<option value="${p.id}" ${p.id === state.presetId ? 'selected' : ''}>${escapeHtml(p.label)}</option>`).join('')}
          </select>
        </div>

        <div class="painter-sec">
          <div class="painter-sec-head">
            <span class="eyebrow">03 / ILLUMINATION &amp; COLOUR CONTROLS ${ctx.termBtn('color-temperature', 'Color Temperature')}</span>
            <button type="button" class="tiny-action" id="litResetDefaults" title="Reset lighting adjustments to default"><span class="lumi-icon lumi-icon-xs" aria-hidden="true">${UI_ICONS.reset}</span><span>Reset to default</span></button>
          </div>
          <div class="painter-field">
            <div class="painter-field-head"><label for="litKelvin">Light Temperature (Cool ↔ Warm)</label><span class="painter-val" id="litKelvinOut">${state.env.kelvin}K</span></div>
            <input type="range" class="painter-range" id="litKelvin" min="1800" max="11500" step="100" value="${state.env.kelvin}">
          </div>
          <div class="painter-row">
            <label style="font-size:12.5px;">Key Light Tint</label>
            <input type="color" id="litColor" value="${state.env.lightHex}" style="margin-left:auto;">
          </div>
          <div class="painter-field">
            <div class="painter-field-head"><label for="litIntensity">Light Intensity</label><span class="painter-val" id="litIntOut">${Math.round(state.env.intensity * 100)}%</span></div>
            <input type="range" class="painter-range" id="litIntensity" min="25" max="135" step="5" value="${Math.round(state.env.intensity * 100)}">
          </div>
          <div class="painter-field">
            <div class="painter-field-head"><label for="litHighlight">Highlight Intensity</label><span class="painter-val" id="litHlOut">${Math.round(state.env.highlight * 100)}%</span></div>
            <input type="range" class="painter-range" id="litHighlight" min="0" max="100" step="5" value="${Math.round(state.env.highlight * 100)}">
          </div>
          <div class="painter-field">
            <div class="painter-field-head"><label for="litMidtone">Midtone Influence</label><span class="painter-val" id="litMidOut">${Math.round(state.env.midtone * 100)}%</span></div>
            <input type="range" class="painter-range" id="litMidtone" min="40" max="120" step="5" value="${Math.round(state.env.midtone * 100)}">
          </div>
        </div>

        <div class="painter-sec">
          <span class="eyebrow">04 / AMBIENT, SHADOWS &amp; BOUNCE</span>
          <div class="painter-field">
            <div class="painter-field-head"><label for="litAmbient">Ambient Sky Fill</label><span class="painter-val" id="litAmbOut">${Math.round(state.env.ambient * 100)}%</span></div>
            <input type="range" class="painter-range" id="litAmbient" min="5" max="80" step="2" value="${Math.round(state.env.ambient * 100)}">
          </div>
          <div class="painter-row">
            <label style="font-size:12.5px;">Ambient Fill Colour</label>
            <input type="color" id="litAmbientColor" value="${state.env.ambientHex}" style="margin-left:auto;">
          </div>
          <div class="painter-field">
            <div class="painter-field-head"><label for="litShadowInt">Shadow Intensity</label><span class="painter-val" id="litShOut">${Math.round(state.env.shadowInt * 100)}%</span></div>
            <input type="range" class="painter-range" id="litShadowInt" min="10" max="95" step="5" value="${Math.round(state.env.shadowInt * 100)}">
          </div>
          <div class="painter-field">
            <div class="painter-field-head"><label for="litShadowTemp">Shadow Temperature (Cool ↔ Warm)</label><span class="painter-val" id="litShTempOut">${state.env.shadowTemp}</span></div>
            <input type="range" class="painter-range" id="litShadowTemp" min="-50" max="40" step="5" value="${state.env.shadowTemp}">
          </div>
          <div class="painter-field">
            <div class="painter-field-head"><label for="litBounce">Reflected / Bounce Light</label><span class="painter-val" id="litBounceOut">${Math.round(state.env.bounce * 100)}%</span></div>
            <input type="range" class="painter-range" id="litBounce" min="0" max="85" step="5" value="${Math.round(state.env.bounce * 100)}">
          </div>
          <div class="painter-row">
            <label style="font-size:12.5px;">Bounce Environment Colour</label>
            <input type="color" id="litBounceColor" value="${state.env.bounceHex}" style="margin-left:auto;">
          </div>
          <div class="painter-field">
            <div class="painter-field-head"><label for="litSpread">Tonal Transition Balance</label><span class="painter-val" id="litSpreadOut">${Math.round(state.env.spread * 100)}%</span></div>
            <input type="range" class="painter-range" id="litSpread" min="25" max="75" step="5" value="${Math.round(state.env.spread * 100)}">
          </div>
        </div>

        <div class="painter-note">
          <strong>Educational Colour Approximation:</strong> Differentiates light colour, surface reflectance, ambient sky fill, and reflected bounce across highlight, midtone and shadow zones. Intended as a painterly study aid rather than physically exact spectral global illumination.
        </div>
      </aside>

      <div class="painter-stage">
        <div class="painter-sec-head">
          <div>
            <span class="eyebrow">COLOUR LIGHTING &amp; TRANSITION STUDIES</span>
            <p class="muted" style="margin:4px 0 0;font-size:13px;">Inspect how each local colour shifts continuously from highlight through lit midtone into core shadow and reflected bounce light.</p>
          </div>
          <div class="painter-row">
            <select class="painter-select hidden" id="litComparePreset" style="width:auto;">
              ${LIGHTING_PRESETS.map(p => `<option value="${p.id}" ${p.id === state.comparePresetId ? 'selected' : ''}>vs ${escapeHtml(p.label)}</option>`).join('')}
            </select>
            <button type="button" class="button button-outline" id="litSplitBtn">Compare Presets</button>
            <button type="button" class="button button-outline" id="litSaveBtn">Save Lit Palette</button>
            <button type="button" class="button button-dark" id="litExportBtn">Export</button>
          </div>
        </div>

        <div class="painter-img-host" id="litImageDock"></div>

        <div class="lit-study-list" id="litStudyList"></div>
      </div>
    </div>
  `;

  let imgDock = null;

  function renderStudies() {
    const listEl = mount.querySelector('#litStudyList');
    const activePreset = LIGHTING_PRESETS.find(p => p.id === state.presetId);
    const presetAName = activePreset ? activePreset.label : 'Current Light';

    imgDock?.refreshProcessed?.();

    const presetB = state.compareSplit
      ? (LIGHTING_PRESETS.find(p => p.id === state.comparePresetId) || LIGHTING_PRESETS[0])
      : null;

    listEl.innerHTML = state.palette.map((hex, idx) => {
      const studyA = computeColorLightingStudy(hex, state.env);
      if (!studyA) return '';
      const studyB = presetB ? computeColorLightingStudy(hex, { ...state.env, ...presetB }) : null;

      const zones = [
        { k: 'BASE', hex: studyA.base, title: 'Original local colour' },
        { k: 'HIGHLIGHT', hex: studyA.highlight, title: 'Direct key highlight' },
        { k: 'MIDTONE', hex: studyA.midtone, title: 'Illuminated midtone' },
        { k: 'SHADOW', hex: studyA.shadow, title: 'Core shadow under ambient fill' },
        { k: 'REFLECTED', hex: studyA.reflected, title: 'Bounce light edge in shadow' }
      ];

      return `
        <article class="lit-study-card">
          <div class="lit-study-head">
            <div class="lit-orig-vs-lit">
              <div class="lit-pair-pills" title="Left: Original local colour · Right: Illuminated midtone appearance">
                <div class="lit-pair-half" style="background:${escapeHtml(studyA.base)}">ORIG ${escapeHtml(studyA.base)}</div>
                <div class="lit-pair-half" style="background:${escapeHtml(studyA.midtone)}">LIT ${escapeHtml(studyA.midtone)}</div>
              </div>
              <div>
                <strong>${escapeHtml(colorName(hex))}</strong>
                <div class="painter-val">${escapeHtml(studyA.base)} → ${escapeHtml(studyA.midtone)}</div>
              </div>
            </div>

            <div class="painter-row">
              <input type="color" value="${escapeHtml(hex)}" data-lit-edit="${idx}" title="Edit base colour" aria-label="Edit base colour ${idx + 1}">
              <button type="button" class="mod-icon-btn" data-lit-up="${idx}" title="Move up" aria-label="Move colour up" ${idx === 0 ? 'disabled' : ''}><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg></button>
              <button type="button" class="mod-icon-btn" data-lit-dn="${idx}" title="Move down" aria-label="Move colour down" ${idx === state.palette.length - 1 ? 'disabled' : ''}><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
              ${state.palette.length > 1 ? `<button type="button" class="mod-icon-btn" data-lit-del="${idx}" title="Remove colour" aria-label="Remove colour"><span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.trash}</span></button>` : ''}
            </div>
          </div>

          <div class="lit-ramp-wrap">
            ${studyB ? `
              <div class="lit-split-compare-box">
                <div class="lit-split-row">
                  <span>${escapeHtml(presetAName)}</span>
                  <div class="lit-ramp-bar" style="background:${studyA.gradientCss}"></div>
                </div>
                <div class="lit-split-row">
                  <span>${escapeHtml(presetB.label)}</span>
                  <div class="lit-ramp-bar" style="background:${studyB.gradientCss}"></div>
                </div>
              </div>
            ` : `
              <div class="lit-ramp-bar" style="background:${studyA.gradientCss}"></div>
              <div class="lit-ramp-labels">
                <span>HIGHLIGHT</span>
                <span>LIT MIDTONE</span>
                <span>TERMINATOR</span>
                <span>CORE SHADOW</span>
                <span>BOUNCE RIM</span>
              </div>
            `}
          </div>

          <div class="lit-zones-strip">
            ${zones.map(z => `
              <button type="button" class="lit-zone-btn" style="background:${escapeHtml(z.hex)}" data-lit-copy="${escapeHtml(z.hex)}" title="${escapeHtml(z.title)} — click to copy">
                <small>${z.k}</small>
                <strong>${escapeHtml(z.hex)}</strong>
              </button>
            `).join('')}
          </div>
        </article>
      `;
    }).join('');

    listEl.querySelectorAll('[data-lit-copy]').forEach(el => {
      el.addEventListener('click', () => ctx.copy(el.dataset.litCopy));
    });
    listEl.querySelectorAll('[data-lit-edit]').forEach(inp => {
      inp.addEventListener('input', () => {
        const h = normalizeHex(inp.value);
        if (!h) return;
        state.palette[Number(inp.dataset.litEdit)] = h;
        renderStudies();
      });
    });
    listEl.querySelectorAll('[data-lit-up]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.litUp);
        if (i > 0) {
          [state.palette[i - 1], state.palette[i]] = [state.palette[i], state.palette[i - 1]];
          renderStudies();
        }
      });
    });
    listEl.querySelectorAll('[data-lit-dn]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.litDn);
        if (i < state.palette.length - 1) {
          [state.palette[i + 1], state.palette[i]] = [state.palette[i], state.palette[i + 1]];
          renderStudies();
        }
      });
    });
    listEl.querySelectorAll('[data-lit-del]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.palette.splice(Number(btn.dataset.litDel), 1);
        renderStudies();
      });
    });
  }

  function syncControlsFromEnv() {
    mount.querySelector('#litKelvin').value = state.env.kelvin;
    mount.querySelector('#litKelvinOut').textContent = `${state.env.kelvin}K`;
    mount.querySelector('#litColor').value = state.env.lightHex;
    mount.querySelector('#litIntensity').value = Math.round(state.env.intensity * 100);
    mount.querySelector('#litIntOut').textContent = `${Math.round(state.env.intensity * 100)}%`;
    mount.querySelector('#litHighlight').value = Math.round(state.env.highlight * 100);
    mount.querySelector('#litHlOut').textContent = `${Math.round(state.env.highlight * 100)}%`;
    mount.querySelector('#litMidtone').value = Math.round(state.env.midtone * 100);
    mount.querySelector('#litMidOut').textContent = `${Math.round(state.env.midtone * 100)}%`;
    mount.querySelector('#litAmbient').value = Math.round(state.env.ambient * 100);
    mount.querySelector('#litAmbOut').textContent = `${Math.round(state.env.ambient * 100)}%`;
    mount.querySelector('#litAmbientColor').value = state.env.ambientHex;
    mount.querySelector('#litShadowInt').value = Math.round(state.env.shadowInt * 100);
    mount.querySelector('#litShOut').textContent = `${Math.round(state.env.shadowInt * 100)}%`;
    mount.querySelector('#litShadowTemp').value = state.env.shadowTemp;
    mount.querySelector('#litShTempOut').textContent = String(state.env.shadowTemp);
    mount.querySelector('#litBounce').value = Math.round(state.env.bounce * 100);
    mount.querySelector('#litBounceOut').textContent = `${Math.round(state.env.bounce * 100)}%`;
    mount.querySelector('#litBounceColor').value = state.env.bounceHex;
    mount.querySelector('#litSpread').value = Math.round(state.env.spread * 100);
    mount.querySelector('#litSpreadOut').textContent = `${Math.round(state.env.spread * 100)}%`;
  }

  function applyPreset(id) {
    const p = LIGHTING_PRESETS.find(x => x.id === id);
    if (!p) return;
    state.presetId = id;
    state.env = {
      kelvin: p.kelvin,
      lightHex: p.lightHex,
      intensity: p.intensity,
      highlight: p.highlight,
      midtone: p.midtone,
      ambient: p.ambient,
      ambientHex: p.ambientHex,
      shadowInt: p.shadowInt,
      shadowTemp: p.shadowTemp,
      bounce: p.bounce,
      bounceHex: p.bounceHex,
      spread: p.spread
    };
    syncControlsFromEnv();
    renderStudies();
  }

  imgDock = ctx.mountImageWorkflowPanel?.(mount.querySelector('#litImageDock'), {
    title: 'LIGHTING COMPARISON (ORIGINAL ↔ LIT RESULT)',
    initialSampleUrl: 'assets/tool-thumbnails/Sample-images/light-atmosphere.webp',
    initialName: 'Sample Lighting Study',
    defaultCount: 5,
    autoExtract: true,
    extractLabel: 'Extract & Study Palette',
    renderProcessed: (origOff, procOff) => renderLitImageComparison(origOff, procOff, state.env),
    onImageLoaded: () => {
      imgDock?.refreshProcessed?.();
      renderStudies();
    },
    onSamplePixel: (hex, src) => {
      if (src === 'pixel') {
        mount.querySelector('#litAddColor').value = hex;
        ctx.toast(`Sampled ${hex} — click "+ Add sampled colour" or Add.`);
        return;
      }
      if (state.palette.length >= 12) return ctx.toast('Maximum 12 colours in Lighting Lab.');
      state.palette.push(hex);
      renderStudies();
      ctx.toast(`Added ${hex} to Lighting Study.`);
    },
    onExtractPalette: colors => {
      state.palette = colors.slice(0, 12);
      renderStudies();
      ctx.toast(`Studying ${state.palette.length} extracted colours under lighting.`);
    }
  });

  mount.querySelector('#litPresetSelect')?.addEventListener('change', e => applyPreset(e.target.value));
  mount.querySelector('#litResetDefaults')?.addEventListener('click', () => {
    const sel = mount.querySelector('#litPresetSelect');
    if (sel) sel.value = 'golden';
    applyPreset('golden');
    ctx.toast('Lighting adjustments reset to default.');
  });
  mount.querySelector('#litKelvin')?.addEventListener('input', e => {
    state.env.kelvin = Number(e.target.value);
    const nextHex = kelvinToHex(state.env.kelvin);
    if (nextHex) {
      state.env.lightHex = nextHex;
      mount.querySelector('#litColor').value = nextHex;
    }
    // Leave saturated monochromatic ambient behind automatically when switching to natural Kelvin
    if (['red-light', 'blue-light', 'green-light'].includes(state.presetId)) {
      state.env.ambientHex = state.env.kelvin > 6500 ? '#5C7CB8' : '#8FB4E8';
      mount.querySelector('#litAmbientColor').value = state.env.ambientHex;
    }
    state.presetId = 'custom';
    mount.querySelector('#litPresetSelect').value = 'custom';
    mount.querySelector('#litKelvinOut').textContent = `${state.env.kelvin}K`;
    renderStudies();
  });

  mount.querySelector('#litColor')?.addEventListener('input', e => {
    state.env.lightHex = normalizeHex(e.target.value) || state.env.lightHex;
    state.presetId = 'custom';
    mount.querySelector('#litPresetSelect').value = 'custom';
    renderStudies();
  });
  mount.querySelector('#litAmbientColor')?.addEventListener('input', e => {
    state.env.ambientHex = normalizeHex(e.target.value) || state.env.ambientHex;
    renderStudies();
  });
  mount.querySelector('#litBounceColor')?.addEventListener('input', e => {
    state.env.bounceHex = normalizeHex(e.target.value) || state.env.bounceHex;
    renderStudies();
  });

  const bindPctSlider = (sel, key, outSel) => {
    mount.querySelector(sel)?.addEventListener('input', e => {
      state.env[key] = Number(e.target.value) / 100;
      const o = mount.querySelector(outSel);
      if (o) o.textContent = `${e.target.value}%`;
      renderStudies();
    });
  };
  bindPctSlider('#litIntensity', 'intensity', '#litIntOut');
  bindPctSlider('#litHighlight', 'highlight', '#litHlOut');
  bindPctSlider('#litMidtone', 'midtone', '#litMidOut');
  bindPctSlider('#litAmbient', 'ambient', '#litAmbOut');
  bindPctSlider('#litShadowInt', 'shadowInt', '#litShOut');
  bindPctSlider('#litBounce', 'bounce', '#litBounceOut');
  bindPctSlider('#litSpread', 'spread', '#litSpreadOut');

  mount.querySelector('#litShadowTemp')?.addEventListener('input', e => {
    state.env.shadowTemp = Number(e.target.value);
    mount.querySelector('#litShTempOut').textContent = String(e.target.value);
    renderStudies();
  });

  mount.querySelector('#litAddBtn')?.addEventListener('click', () => {
    const pasted = ctx.parseHexList(mount.querySelector('#litAddHex').value);
    const pick = normalizeHex(mount.querySelector('#litAddColor').value);
    const list = pasted.length ? pasted : (pick ? [pick] : []);
    if (!list.length) return;
    list.forEach(h => {
      if (state.palette.length < 12) state.palette.push(h);
    });
    mount.querySelector('#litAddHex').value = '';
    renderStudies();
  });

  mount.querySelector('#litImportBtn')?.addEventListener('click', () => {
    ctx.openPaletteImportModal((colors, name, mode = 'replace') => {
      const clean = colors.map(c => normalizeHex(c) || c);
      if (mode === 'append') {
        for (const c of clean) {
          if (state.palette.length < 12) state.palette.push(c);
        }
        ctx.toast(`Appended "${name}" to Lighting Study.`);
      } else {
        state.palette = clean.slice(0, 12);
        ctx.toast(`Loaded "${name}" into Lighting Study.`);
      }
      renderStudies();
    }, { hasExisting: state.palette.length > 0 });
  });

  mount.querySelector('#litSplitBtn')?.addEventListener('click', () => {
    state.compareSplit = !state.compareSplit;
    mount.querySelector('#litComparePreset')?.classList.toggle('hidden', !state.compareSplit);
    renderStudies();
  });
  mount.querySelector('#litComparePreset')?.addEventListener('change', e => {
    state.comparePresetId = e.target.value;
    renderStudies();
  });

  function litPaletteColors() {
    return state.palette
      .map(h => computeColorLightingStudy(h, state.env)?.midtone)
      .filter(Boolean);
  }
  mount.querySelector('#litSaveBtn')?.addEventListener('click', () => {
    const colors = litPaletteColors();
    ctx.openSave({
      type: 'palette',
      colors,
      method: `lighting-${state.presetId}`,
      defaultName: `Lit Palette (${LIGHTING_PRESETS.find(p => p.id === state.presetId)?.label || 'Custom'})`
    });
  });
  mount.querySelector('#litExportBtn')?.addEventListener('click', () => {
    ctx.openExportModal(litPaletteColors());
  });

  syncControlsFromEnv();
  renderStudies();

  return {
    onEnter: () => {
      imgDock?.syncFromShared?.(true);
      renderStudies();
    }
  };
}
