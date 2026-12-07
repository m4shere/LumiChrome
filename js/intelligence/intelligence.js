/* ============================================================
   LUMICHROME — Color Intelligence Page Controller
   Organized workspace with persistent active colour toolbar:
     1. Color Analysis (overview, variations, harmonies, context/CVD,
        contrast, perceptual library similarity)
     2. Similar Brand Colors (multi-metric OKLab ΔE brand matcher)
     3. Brand Color Archive (lazy-loaded documented brand archive)
   ============================================================ */

import {
  clamp,
  colorFormats,
  colorName,
  colorPsychology,
  contrastRatio,
  hexToRgb,
  hslToRgb,
  normalizeHex,
  randomHex,
  relativeLuminance,
  rgbToHex,
  rgbToHsl,
  rgbToHsv,
  rgbToOklch
} from '../color.js';
import { escapeHtml } from '../export.js';
import { generateOklchPalette, gamutMapOklch } from '../generator-engine.js';
import { hydrateIcons, iconSlot } from '../icons.js';
import { findSimilarBrands, isBrandArchiveLoaded, loadBrandArchiveData } from './brand-data.js';
import { findSimilarLibraryColors } from './similarity-engine.js';
import { simulateVision } from './vision-engine.js';
import { CONTEXT_SCENES, INTERIOR_PRESETS, exportScenePng, renderContextScene } from './visualization.js';

function cmykString({ r, g, b }) {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 1) return 'cmyk(0%, 0%, 0%, 100%)';
  const c = Math.round(((1 - rn - k) / (1 - k)) * 100);
  const m = Math.round(((1 - gn - k) / (1 - k)) * 100);
  const y = Math.round(((1 - bn - k) / (1 - k)) * 100);
  return `cmyk(${c}%, ${m}%, ${y}%, ${Math.round(k * 100)}%)`;
}

function wcagStatus(ratio) {
  if (ratio >= 7) return 'AAA Pass (Normal & Large)';
  if (ratio >= 4.5) return 'AA Pass (Normal & Large)';
  if (ratio >= 3) return 'AA Large Text Only (3:1+)';
  return 'Fail (< 3:1)';
}

function miniWheelSvg(baseHue, offsets = [0]) {
  const dots = offsets.map(off => {
    const a = ((baseHue + off - 90) * Math.PI) / 180;
    const x = 18 + 12 * Math.cos(a);
    const y = 18 + 12 * Math.sin(a);
    const c = rgbToHex(hslToRgb({ h: (baseHue + off + 360) % 360, s: 75, l: 52 }));
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="${c}" stroke="#191919" stroke-width="1"/>`;
  }).join('');
  return `<svg class="intel-mini-wheel" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="12" fill="none" stroke="currentColor" stroke-opacity=".28" stroke-width="1.5"/>${dots}</svg>`;
}

export function initColorIntelligence({ copy, toast, openSave, openExportModal, onLoadToGenerator }) {
  const root = document.getElementById('page-intelligence');
  if (!root) return null;

  const state = {
    hex: randomHex(),
    activeTab: 'analysis', // 'analysis' | 'brands' | 'archive'
    brandScope: 'all', // 'all' | 'primary' | 'palette'
    steps: 7,
    scene: 'car',
    carFinish: 'glossy',
    carCompare: false,
    interiorPreset: 'oak',
    uiDark: false,
    cvdType: 'normal',
    cvdSeverity: 1,
    customFg: '#FFFFFF',
    pendingBrandId: null
  };

  let brandArchiveApi = null;
  let archiveMountPromise = null;

  async function ensureBrandModules() {
    if (brandArchiveApi && isBrandArchiveLoaded()) return brandArchiveApi;
    if (!archiveMountPromise) {
      archiveMountPromise = Promise.all([
        loadBrandArchiveData(),
        import('./brand-archive.js')
      ]).then(([, uiMod]) => {
        const archMount = document.getElementById('intelBrandArchiveRoot');
        if (archMount && !brandArchiveApi) {
          brandArchiveApi = uiMod.initBrandArchiveUI({
            mount: archMount,
            getActiveHex: () => state.hex,
            copy,
            toast,
            openSave,
            onInspectInIntelligence: hex => {
              setSection('analysis');
              setColor(hex);
              toast(`Inspecting ${hex} in Color Intelligence.`);
            }
          });
        }
        renderBrands();
        if (state.pendingBrandId && brandArchiveApi) {
          brandArchiveApi.focusBrand(state.pendingBrandId);
          state.pendingBrandId = null;
        }
        return brandArchiveApi;
      }).catch(err => {
        archiveMountPromise = null;
        throw err;
      });
    }
    return archiveMountPromise;
  }

  function setColor(nextHex) {
    const clean = normalizeHex(nextHex);
    if (!clean) return;
    state.hex = clean;
    render();
  }

  function setSection(tabName) {
    const allowed = ['analysis', 'brands', 'archive'];
    const next = allowed.includes(tabName) ? tabName : 'analysis';
    state.activeTab = next;

    root.querySelectorAll('[data-intel-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.intelTab === next);
      btn.setAttribute('aria-selected', String(btn.dataset.intelTab === next));
    });
    root.querySelectorAll('[data-intel-panel]').forEach(panel => {
      panel.classList.toggle('hidden', panel.dataset.intelPanel !== next);
    });

    if (next === 'brands' || next === 'archive') {
      ensureBrandModules().then(api => {
        if (next === 'archive' && api) api.render();
      });
    }
  }

  function openBrandInArchive(brandId) {
    state.pendingBrandId = brandId;
    setSection('archive');
    if (brandArchiveApi) {
      brandArchiveApi.focusBrand(brandId);
      state.pendingBrandId = null;
    } else {
      ensureBrandModules();
    }
  }

  function renderOverview() {
    const host = document.getElementById('intelOverview');
    if (!host) return;
    const hex = state.hex;
    const rgb = hexToRgb(hex);
    const hsl = rgbToHsl(rgb);
    const hsv = rgbToHsv(rgb);
    const f = colorFormats(hex);
    const lum = relativeLuminance(hex);
    const brightness = Math.round(((rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 2550) * 10);
    const psych = colorPsychology(hex);
    const ink = hsl.l < 55 ? '#FFFFFF' : '#191919';

    const specs = [
      ['HEX', f.HEX],
      ['RGB', f.RGB],
      ['HSL', f.HSL],
      ['HSV', `hsv(${Math.round(hsv.h)}°, ${Math.round(hsv.s)}%, ${Math.round(hsv.v)}%)`],
      ['CMYK', cmykString(rgb)],
      ['OKLCH', f.OKLCH],
      ['OKLAB', f.OKLAB],
      ['Luminance', `${lum.toFixed(4)} · Brightness ${brightness}%`]
    ];

    host.innerHTML = `
      <div class="intel-hero-grid">
        <div class="intel-specimen-card" style="background:${hex};color:${ink}">
          <span class="micro-label" style="color:inherit;opacity:.85">ACTIVE SPECIMEN</span>
          <div>
            <h2>${escapeHtml(colorName(hex))}</h2>
            <strong class="intel-specimen-hex">${hex}</strong>
          </div>
          <div class="intel-specimen-tags">
            <span>${escapeHtml(psych.tone || 'Balanced')}</span>
            <span>${escapeHtml((psych.keywords || []).slice(0, 3).join(' · '))}</span>
          </div>
        </div>
        <div class="intel-specs-grid">
          ${specs.map(([label, val]) => `
            <div class="intel-spec-card">
              <span class="micro-label">${label}</span>
              <code class="intel-spec-val">${escapeHtml(val)}</code>
              <button type="button" class="small-button intel-copy-btn" data-intel-copy="${escapeHtml(val)}">${iconSlot('copy', 'sm')}<span>Copy</span></button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    host.querySelectorAll('[data-intel-copy]').forEach(b => b.addEventListener('click', () => copy(b.dataset.intelCopy)));
  }

  function renderVariations() {
    const host = document.getElementById('intelVariations');
    if (!host) return;
    const ok = rgbToOklch(hexToRgb(state.hex));
    const n = state.steps;

    const makeStrip = (title, items) => `
      <div class="intel-var-block">
        <div class="intel-var-head"><span>${title}</span><span class="micro-label">${items.length} STEPS</span></div>
        <div class="intel-var-strip">
          ${items.map(item => {
            const dark = rgbToHsl(hexToRgb(item.hex)).l < 55;
            return `<button type="button" class="intel-var-swatch${item.isBase ? ' is-base' : ''}" style="background:${item.hex};color:${dark ? '#fff' : '#191919'}" data-intel-pick="${item.hex}" title="Select ${item.hex}"><span>${item.hex}</span>${item.isBase ? '<small>BASE</small>' : ''}</button>`;
          }).join('')}
        </div>
      </div>
    `;

    const shades = Array.from({ length: n }, (_, i) => {
      if (i === 0) return { hex: state.hex, isBase: true };
      const t = i / (n - 1);
      const L = clamp(ok.L * (1 - t * 0.82), 0.06, 0.96);
      return { hex: gamutMapOklch(L, ok.C * (1 - t * 0.35), ok.h).hex, isBase: false };
    });

    const tints = Array.from({ length: n }, (_, i) => {
      if (i === 0) return { hex: state.hex, isBase: true };
      const t = i / (n - 1);
      const L = clamp(ok.L + (0.97 - ok.L) * t, 0.06, 0.97);
      return { hex: gamutMapOklch(L, ok.C * (1 - t * 0.55), ok.h).hex, isBase: false };
    });

    const sats = Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1);
      const C = t * 0.28;
      const hex = gamutMapOklch(ok.L, C, ok.h).hex;
      return { hex, isBase: hex === state.hex };
    });

    const hues = Array.from({ length: n }, (_, i) => {
      const off = (i - Math.floor(n / 2)) * 18;
      if (off === 0) return { hex: state.hex, isBase: true };
      return { hex: gamutMapOklch(ok.L, Math.max(0.05, ok.C), ok.h + off).hex, isBase: false };
    });

    host.innerHTML = [
      makeStrip('Shades (Darker)', shades),
      makeStrip('Tints (Lighter)', tints),
      makeStrip('Saturation Variations', sats),
      makeStrip('Hue Variations', hues)
    ].join('');

    host.querySelectorAll('[data-intel-pick]').forEach(b => b.addEventListener('click', () => setColor(b.dataset.intelPick)));
  }

  function renderHarmonies() {
    const host = document.getElementById('intelHarmonies');
    if (!host) return;
    const baseH = rgbToHsl(hexToRgb(state.hex)).h;
    const defs = [
      { id: 'analogous', label: 'Analogous', size: 4, angles: [-28, 0, 28] },
      { id: 'complementary', label: 'Complementary', size: 2, angles: [0, 180] },
      { id: 'split', label: 'Split Complementary', size: 3, angles: [0, 150, 210] },
      { id: 'triadic', label: 'Triadic', size: 3, angles: [0, 120, 240] },
      { id: 'tetradic', label: 'Tetradic', size: 4, angles: [0, 60, 180, 240] },
      { id: 'compound', label: 'Compound', size: 5, angles: [0, 24, 180, 156, 204] }
    ];

    host.innerHTML = defs.map(d => {
      const pal = generateOklchPalette({ baseHex: state.hex, method: d.id, size: d.size }).palette;
      return `
        <article class="intel-harmony-card">
          <div class="intel-harmony-head">
            ${miniWheelSvg(baseH, d.angles)}
            <div>
              <h4>${d.label}</h4>
              <span class="micro-label">${pal.length} COLORS</span>
            </div>
            <button type="button" class="small-button" data-intel-gen="${d.id}">Use ↗</button>
          </div>
          <div class="intel-harmony-strip">
            ${pal.map(c => {
              const dark = rgbToHsl(hexToRgb(c.hex)).l < 55;
              return `<button type="button" style="background:${c.hex};color:${dark ? '#fff' : '#191919'}" data-intel-pick="${c.hex}"><span>${c.hex}</span></button>`;
            }).join('')}
          </div>
        </article>
      `;
    }).join('');

    host.querySelectorAll('[data-intel-pick]').forEach(b => b.addEventListener('click', () => setColor(b.dataset.intelPick)));
    host.querySelectorAll('[data-intel-gen]').forEach(b => b.addEventListener('click', () => {
      const pal = generateOklchPalette({ baseHex: state.hex, method: b.dataset.intelGen, size: 5 }).palette.map(x => x.hex);
      onLoadToGenerator?.(pal, `${colorName(state.hex)} · ${b.dataset.intelGen}`);
    }));
  }

  function renderContextAndVision() {
    const stage = document.getElementById('intelSceneStage');
    const carOpts = document.getElementById('intelCarOptions');
    const intOpts = document.getElementById('intelInteriorOptions');
    const uiOpts = document.getElementById('intelUiOptions');
    if (carOpts) carOpts.classList.toggle('hidden', state.scene !== 'car');
    if (intOpts) intOpts.classList.toggle('hidden', state.scene !== 'interior');
    if (uiOpts) uiOpts.classList.toggle('hidden', state.scene !== 'ui');

    if (stage) {
      stage.innerHTML = renderContextScene({
        scene: state.scene,
        hex: state.hex,
        finish: state.carFinish,
        compare: state.carCompare,
        interiorPreset: state.interiorPreset,
        uiDark: state.uiDark,
        cvdType: state.cvdType,
        cvdSeverity: state.cvdSeverity
      });
    }

    const cvdHost = document.getElementById('intelCvdComparison');
    if (cvdHost) {
      const simHex = simulateVision(state.hex, state.cvdType, state.cvdSeverity);
      const inkOrig = rgbToHsl(hexToRgb(state.hex)).l < 55 ? '#fff' : '#191919';
      const inkSim = rgbToHsl(hexToRgb(simHex)).l < 55 ? '#fff' : '#191919';
      cvdHost.innerHTML = `
        <div class="intel-cvd-box" style="background:${state.hex};color:${inkOrig}">
          <span class="micro-label" style="color:inherit">ORIGINAL</span>
          <strong>${state.hex}</strong>
        </div>
        <div class="intel-cvd-box" style="background:${simHex};color:${inkSim}">
          <span class="micro-label" style="color:inherit">${state.cvdType.toUpperCase()} (${Math.round(state.cvdSeverity * 100)}%)</span>
          <strong>${simHex}</strong>
        </div>
      `;
    }
  }

  function renderBrands() {
    const bHost = document.getElementById('intelBrandsGrid');
    if (!bHost) return;
    if (!isBrandArchiveLoaded()) {
      bHost.innerHTML = `<div class="intel-brand-loading">Loading verified Brand Color Archive…</div>`;
      return;
    }

    const activeHarmony = generateOklchPalette({ baseHex: state.hex, method: 'triadic', size: 4 }).palette.map(x => x.hex);
    const brands = findSimilarBrands(state.hex, {
      scope: state.brandScope,
      refPalette: state.brandScope === 'palette' ? activeHarmony : null,
      limit: 9
    });

    bHost.innerHTML = brands.map(b => {
      const ink = rgbToHsl(hexToRgb(b.matchHex)).l < 54 ? '#FFFFFF' : '#171717';
      return `
        <article class="intel-brand-card" style="--card-hue:${b.hue || 215}">
          <div class="intel-brand-head">
            <div>
              <strong>${escapeHtml(b.brand)}</strong>
              <span class="micro-label">${escapeHtml(b.category)} · ${b.sourceType === 'official' ? 'Official' : 'Secondary Ref'}</span>
            </div>
            <span class="brand-dist-pill ${b.isExactMatch ? 'is-exact' : ''}">
              ${b.isExactMatch ? 'Exact Match ΔE 0.0' : `ΔE ${b.deltaE} · ${escapeHtml(b.label)}`}
            </span>
          </div>

          <div class="intel-brand-match-row">
            <span class="intel-brand-match-swatch" style="background:${b.matchHex};color:${ink}">${b.matchHex}</span>
            <div class="intel-brand-match-meta">
              <strong>${escapeHtml(b.matchName)} (${escapeHtml(b.matchRole)})</strong>
              <small>${escapeHtml(b.comparisonNote)}</small>
            </div>
          </div>

          <div class="intel-brand-strip">
            ${b.colors.map(c => `<button type="button" style="background:${c.hex}" data-intel-pick="${c.hex}" title="${escapeHtml(c.name)} (${escapeHtml(c.role)}): ${c.hex}"></button>`).join('')}
          </div>

          <div class="intel-brand-footer">
            <button type="button" class="small-button" data-intel-pick="${b.matchHex}">Inspect ${b.matchHex}</button>
            <button type="button" class="small-button button-dark" data-intel-open-brand="${escapeHtml(b.id)}">Open in Archive ↗</button>
          </div>
        </article>
      `;
    }).join('');

    bHost.querySelectorAll('[data-intel-pick]').forEach(b => {
      b.addEventListener('click', () => setColor(b.dataset.intelPick));
    });
    bHost.querySelectorAll('[data-intel-open-brand]').forEach(b => {
      b.addEventListener('click', () => openBrandInArchive(b.dataset.intelOpenBrand));
    });
  }

  function renderContrastAndSimilarity() {
    const cHost = document.getElementById('intelContrastGrid');
    if (cHost) {
      const rBlack = Number(contrastRatio(state.hex, '#000000').toFixed(2));
      const rWhite = Number(contrastRatio(state.hex, '#FFFFFF').toFixed(2));
      const rCustom = Number(contrastRatio(state.hex, state.customFg).toFixed(2));
      const suggested = rWhite >= rBlack ? '#FFFFFF' : '#191919';
      cHost.innerHTML = `
        <div class="intel-contrast-card" style="background:${state.hex};color:#000000">
          <strong>Black Text (#000000)</strong>
          <span>${rBlack}:1 · ${wcagStatus(rBlack)}</span>
        </div>
        <div class="intel-contrast-card" style="background:${state.hex};color:#FFFFFF">
          <strong>White Text (#FFFFFF)</strong>
          <span>${rWhite}:1 · ${wcagStatus(rWhite)}</span>
        </div>
        <div class="intel-contrast-card" style="background:${state.hex};color:${state.customFg}">
          <strong>Custom Foreground (${state.customFg})</strong>
          <span>${rCustom}:1 · ${wcagStatus(rCustom)}</span>
          <span class="micro-label" style="color:inherit;opacity:.85">Recommended: ${suggested}</span>
        </div>
      `;
    }

    const sHost = document.getElementById('intelSimilarityGrid');
    if (sHost) {
      const { libraryMatches, shadeMatches } = findSimilarLibraryColors(state.hex, 6);
      const renderGroup = (title, list, subKey) => `
        <div class="intel-sim-col">
          <h4>${title}</h4>
          <div class="intel-sim-list">
            ${list.map(m => `
              <button type="button" class="intel-sim-item" data-intel-pick="${m.hex}">
                <span class="intel-sim-dot" style="background:${m.hex}"></span>
                <span class="intel-sim-info">
                  <strong>${escapeHtml(m.name)} (${m.hex})</strong>
                  <small>${escapeHtml(m[subKey])} · ΔE ${m.deltaE} (${m.label})</small>
                </span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
      sHost.innerHTML =
        renderGroup('Closest Palette Library Colors', libraryMatches, 'paletteName') +
        renderGroup('Closest Color Family Shades', shadeMatches, 'family');
      sHost.querySelectorAll('[data-intel-pick]').forEach(b => b.addEventListener('click', () => setColor(b.dataset.intelPick)));
    }

    if (isBrandArchiveLoaded()) renderBrands();
  }

  function render() {
    const picker = document.getElementById('intelColorInput');
    const hexInp = document.getElementById('intelHexInput');
    if (picker) picker.value = state.hex;
    if (hexInp && document.activeElement !== hexInp) hexInp.value = state.hex;

    renderOverview();
    renderVariations();
    renderHarmonies();
    renderContextAndVision();
    renderContrastAndSimilarity();
    if (brandArchiveApi && state.activeTab === 'archive') {
      brandArchiveApi.render();
    }
    hydrateIcons(root);
  }

  // Bind workspace tabs & shortcut jumps
  root.querySelectorAll('[data-intel-tab]').forEach(btn => {
    btn.addEventListener('click', () => setSection(btn.dataset.intelTab));
  });
  root.querySelectorAll('[data-intel-jump]').forEach(btn => {
    btn.addEventListener('click', () => {
      setSection(btn.dataset.intelJump);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
  root.querySelectorAll('[data-brand-scope]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.brandScope = btn.dataset.brandScope;
      root.querySelectorAll('[data-brand-scope]').forEach(x => x.classList.toggle('active', x === btn));
      renderBrands();
    });
  });

  // Bind controls
  document.getElementById('intelColorInput')?.addEventListener('input', e => setColor(e.target.value));
  document.getElementById('intelHexInput')?.addEventListener('input', e => {
    const n = normalizeHex(e.target.value);
    if (n) setColor(n);
  });
  document.getElementById('intelRandomBtn')?.addEventListener('click', () => {
    setColor(rgbToHex({ r: Math.random() * 255, g: Math.random() * 255, b: Math.random() * 255 }));
  });
  document.getElementById('intelSaveBtn')?.addEventListener('click', () => {
    openSave({ type: 'color', colors: [state.hex], defaultName: colorName(state.hex) });
  });
  document.getElementById('intelExportBtn')?.addEventListener('click', () => openExportModal([state.hex]));
  document.getElementById('intelStepsSelect')?.addEventListener('change', e => {
    state.steps = Number(e.target.value);
    renderVariations();
  });

  // Context Scene tabs & options
  const sceneTabs = document.getElementById('intelSceneTabs');
  if (sceneTabs) {
    sceneTabs.innerHTML = CONTEXT_SCENES.map(s => `<button type="button" class="small-button${state.scene === s.id ? ' active' : ''}" data-intel-scene="${s.id}">${s.label}</button>`).join('');
    sceneTabs.querySelectorAll('[data-intel-scene]').forEach(btn => btn.addEventListener('click', () => {
      state.scene = btn.dataset.intelScene;
      sceneTabs.querySelectorAll('[data-intel-scene]').forEach(x => x.classList.toggle('active', x === btn));
      renderContextAndVision();
    }));
  }
  document.getElementById('intelCarFinish')?.addEventListener('change', e => {
    state.carFinish = e.target.value;
    renderContextAndVision();
  });
  document.getElementById('intelCarCompare')?.addEventListener('click', e => {
    state.carCompare = !state.carCompare;
    e.currentTarget.classList.toggle('active', state.carCompare);
    renderContextAndVision();
  });
  const intSel = document.getElementById('intelInteriorPreset');
  if (intSel) {
    intSel.innerHTML = Object.entries(INTERIOR_PRESETS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
    intSel.addEventListener('change', e => {
      state.interiorPreset = e.target.value;
      renderContextAndVision();
    });
  }
  document.querySelectorAll('#intelUiOptions [data-intel-ui-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.uiDark = btn.dataset.intelUiMode === 'dark';
      document.querySelectorAll('#intelUiOptions [data-intel-ui-mode]').forEach(b => b.classList.toggle('active', b === btn));
      renderContextAndVision();
    });
  });
  document.getElementById('intelExportScenePng')?.addEventListener('click', async () => {
    const ok = await exportScenePng(document.getElementById('intelSceneStage'), `lumichrome-${state.scene}-${state.hex.slice(1)}.png`);
    if (ok) toast('Exported context preview as PNG.');
  });

  // CVD Simulator controls
  document.getElementById('intelCvdType')?.addEventListener('change', e => {
    state.cvdType = e.target.value;
    renderContextAndVision();
  });
  document.getElementById('intelCvdSeverity')?.addEventListener('input', e => {
    state.cvdSeverity = Number(e.target.value) / 100;
    const out = document.getElementById('intelCvdSeverityOut');
    if (out) out.textContent = `${e.target.value}%`;
    renderContextAndVision();
  });

  // Custom foreground contrast tester
  document.getElementById('intelCustomFg')?.addEventListener('input', e => {
    const n = normalizeHex(e.target.value);
    if (n) {
      state.customFg = n;
      renderContrastAndSimilarity();
    }
  });

  function onEnter(defaultTab = null, hashStr = '') {
    const idx = String(hashStr || '').indexOf('?');
    let tab = defaultTab;
    if (idx !== -1) {
      const q = new URLSearchParams(hashStr.slice(idx + 1));
      const c = normalizeHex(q.get('color'));
      if (c) state.hex = c;
      const b = q.get('brand');
      if (b) {
        state.pendingBrandId = b;
        tab = 'archive';
      }
      const reqTab = q.get('tab');
      if (reqTab) tab = reqTab;
    }
    if (tab) setSection(tab);
    render();
    ensureBrandModules();
  }

  function restoreFromHash(hashStr) {
    onEnter(null, hashStr);
  }

  function randomizeColor(tab = 'analysis') {
    state.hex = randomHex();
    setSection(tab);
    render();
    ensureBrandModules();
  }

  // Initial lightweight render of Analysis panels (no brand-archive-data fetch on startup)
  render();
  return { setColor, setSection, onEnter, restoreFromHash, render, randomizeColor, openBrandInArchive };
}
