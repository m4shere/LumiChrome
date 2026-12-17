import {
  normalizeHex,
  hexToRgb,
  rgbToHex,
  rgbToHsl,
  hslToRgb,
  hsvToRgb,
  rgbToHsv,
  hslString,
  rgbString,
  contrastRatio,
  relativeLuminance,
  parseHexColor,
  rgbaToHex,
  colorName,
  rgbToOklch,
  simulateCvd,
  colorPsychology,
  clamp,
  randomHex,
  randomContrastPair
} from './color.js';
import { initScienceLab } from './science.js';
import { initColorBlender } from './blender.js';
import { initPaletteLibrary } from './library.js';
import { initGradientStudio } from './gradient.js';
import { initColorShades } from './shades.js';
import { initColourPairings } from './pairings.js';
import { applyToolThumbnails } from './assets.js';
import { generateCodeSnippet, buildExportAsset } from './export.js';
import { generateOklchPalette, validatePaletteQuality, gamutMapOklch } from './generator-engine.js';
import { generateOrganicPalette } from './generator/organic-engine.js';
import { generateColorScale, exportScaleCode } from './generator/scale-engine.js';
import { initColorIntelligence } from './intelligence/intelligence.js';
import { initColorInspiration } from './inspiration.js';
import { initColorLearningLab } from './learning.js';
import { initKnowledgeBase } from './knowledge.js';
import { initPaintersLab, PAINTER_ROUTES } from './painter/painter.js';
import { initHomeExperience } from './home.js';
import { hydrateIcons, iconSlot, observeIcons, preloadIcons } from './icons.js';
import { mountPaletteInputWidget } from './palette-input.js';
import { bindImageDropzone, decodeImageFile, mapPointerToSourcePixel, IMAGE_ACCEPT_ATTR } from './image-upload.js';
import { updateRouteSeo } from './seo.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const state = {
  palette: [],
  extractPalette: [],
  wheelPalette: [],
  cabinet: loadCabinet(),
  collections: loadCollections(),
  saveTarget: null,
  exportColors: null,
  recent: [],
  image: null,
  filter: 'all',
  collectionFilter: 'all',
  cvd: 'normal',
  paletteFormat: 'HEX',
  extractFormat: 'HEX',
  wheelFormat: 'HEX',
  codeFormat: 'css',
  specimen: 1,
  dragIndex: null
};

function formatColorValue(hex, format = 'HEX') {
  return colorFormats(hex)[format] || hex;
}

function loadCabinet() {
  try { return JSON.parse(localStorage.getItem('lumichrome-cabinet') || '[]'); } catch { return []; }
}
function loadCollections() {
  try { return JSON.parse(localStorage.getItem('lumichrome-collections') || '[]'); } catch { return []; }
}
function persist() {
  localStorage.setItem('lumichrome-cabinet', JSON.stringify(state.cabinet));
  localStorage.setItem('lumichrome-collections', JSON.stringify(state.collections));
  updateCabinetCount();
}
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 2200);
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function copy(text) {
  navigator.clipboard?.writeText(text).then(() => toast('Copied to clipboard.')).catch(() => toast('Clipboard access unavailable.'));
}
function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function allCollectionNames() {
  return [...new Set([...state.collections, ...state.cabinet.map(x => x.collection).filter(Boolean)])].sort();
}

function updateCabinetCount() {
  if ($('#cabinetCount')) $('#cabinetCount').textContent = state.cabinet.length;
  if ($('#paletteStat')) $('#paletteStat').textContent = state.cabinet.filter(x => x.type === 'palette').length;
  if ($('#colorStat')) $('#colorStat').textContent = state.cabinet.filter(x => x.type === 'color').length;
  if ($('#collectionStat')) $('#collectionStat').textContent = allCollectionNames().length;
}

let scienceApi = null;
let blenderApi = null;
let gradientApi = null;
let pairingsApi = null;
let intelApi = null;
let inspirationApi = null;
let brandArchiveApi = null;
let brandArchiveLoadPromise = null;
let learningApi = null;
let knowledgeApi = null;
let painterLabApi = null;
let skipNextToolRandomize = false;

async function ensureBrandArchivePage(hashStr = '') {
  const mount = document.getElementById('brandArchiveMount');
  if (!mount) return null;
  if (!brandArchiveApi) {
    if (!brandArchiveLoadPromise) {
      brandArchiveLoadPromise = Promise.all([
        import('./intelligence/brand-archive-data.js'),
        import('./intelligence/brand-archive.js')
      ]).then(([, uiMod]) => {
        brandArchiveApi = uiMod.initBrandArchiveUI({
          mount,
          getActiveHex: () => intelApi?.getActiveHex?.() || '#3157D5',
          copy,
          toast,
          openSave,
          onInspectInIntelligence: hex => {
            skipNextToolRandomize = true;
            location.hash = `#intelligence?color=${encodeURIComponent(hex)}`;
          },
          onLoadToGenerator: (colors, name) => {
            state.palette = colors.map(hex => ({ hex, locked: false }));
            if ($('#baseColor')) $('#baseColor').value = colors[0];
            if ($('#baseHex')) $('#baseHex').value = colors[0];
            if ($('#paletteSize')) $('#paletteSize').value = String(colors.length);
            renderPalette();
            skipNextToolRandomize = true;
            location.hash = '#generator';
            toast(`Loaded "${name}" into Palette Generator.`);
          }
        });
        return brandArchiveApi;
      }).catch(err => {
        brandArchiveLoadPromise = null;
        throw err;
      });
    }
    await brandArchiveLoadPromise;
  }
  const qIdx = String(hashStr || '').indexOf('?');
  if (qIdx !== -1) {
    const q = new URLSearchParams(hashStr.slice(qIdx + 1));
    const brandId = q.get('brand');
    if (brandId) brandArchiveApi?.focusBrand?.(brandId);
    else brandArchiveApi?.render?.();
  } else {
    brandArchiveApi?.render?.();
  }
  return brandArchiveApi;
}

function randomizeToolEntry(page) {
  if (page === 'generator') {
    const base = randomHex();
    if ($('#baseColor')) $('#baseColor').value = base;
    if ($('#baseHex')) $('#baseHex').value = base;
    if (typeof organicState !== 'undefined' && Array.isArray(organicState.anchors)) {
      organicState.anchors = organicState.anchors.map(a => ({ ...a, hex: randomHex() }));
    }
    generate(true);
    return true;
  }
  if (page === 'picker') {
    setPickerHex(randomHex());
    return true;
  }
  if (page === 'wheel') {
    const c = randomHex();
    if ($('#wheelBase')) $('#wheelBase').value = c;
    if ($('#wheelHex')) $('#wheelHex').value = c;
    drawWheel();
    return true;
  }
  if (page === 'contrast') {
    const { fg, bg } = randomContrastPair(7);
    if ($('#foregroundColor')) $('#foregroundColor').value = fg;
    if ($('#backgroundColor')) $('#backgroundColor').value = bg;
    updateContrast();
    return true;
  }
  if (page === 'converter') {
    const c = randomHex();
    if ($('#converterInput')) $('#converterInput').value = c;
    if ($('#converterColor')) $('#converterColor').value = c;
    convertColor();
    return true;
  }
  if (page === 'science') { scienceApi?.randomize?.(); return true; }
  if (page === 'blender') { blenderApi?.randomizePair?.(); return true; }
  if (page === 'gradient') { gradientApi?.randomizeBaseColors?.(); gradientApi?.syncCabinetImport?.(); return true; }
  if (page === 'pairings') { pairingsApi?.randomizeStudio?.(); return true; }
  if (page === 'intelligence') {
    intelApi?.randomizeColor?.('analysis');
    return true;
  }
  if (page === 'inspiration') {
    inspirationApi?.randomizeColor?.();
    return true;
  }
  if (page === 'learning') { learningApi?.randomizeBaseColors?.(); return true; }
  if (PAINTER_ROUTES.includes(page)) { painterLabApi?.onRouteEnter?.(page, location.hash); return true; }
  return false;
}

function closeMobileNavDrawer() {
  const nav = $('#mainNav');
  const burger = $('#mobileMenu');
  if (nav) nav.classList.remove('open');
  if (burger) burger.setAttribute('aria-expanded', 'false');
  document.querySelectorAll('.nav-dropdown.is-open').forEach(d => {
    d.classList.remove('is-open');
    d.querySelector('.nav-dropdown-trigger')?.setAttribute('aria-expanded', 'false');
  });
}

function navigate() {
  let route = (location.hash || '#home').slice(1).split('?')[0];
  if (route === 'colour-mixer') route = 'blender';
  const toolRoutes = ['generator', 'picker', 'extractor', 'wheel', 'contrast', 'converter', 'science', 'blender', 'gradient', 'shades', 'pairings', 'intelligence', 'inspiration', 'learning', ...PAINTER_ROUTES];
  const libraryRoutes = ['library', 'shades', 'pairings', 'gradient-library', 'brand-archive'];
  const valid = ['home', 'library', 'tools', 'cabinet', 'about', 'gradient-library', 'knowledge', 'brand-archive', ...toolRoutes];
  const page = valid.includes(route) ? route : 'home';
  const hasQuery = location.hash.includes('?');
  const shouldRandomize = toolRoutes.includes(page) && !skipNextToolRandomize && !hasQuery;
  skipNextToolRandomize = false;

  $$('.page').forEach(p => p.classList.toggle('active', p.dataset.route === page));
  $$('.nav-link').forEach(a => a.classList.toggle('active',
    a.dataset.page === page ||
    (libraryRoutes.includes(page) && a.dataset.page === 'library') ||
    (toolRoutes.includes(page) && !libraryRoutes.includes(page) && a.dataset.page === 'tools')
  ));
  closeMobileNavDrawer();

  if (shouldRandomize) {
    randomizeToolEntry(page);
  } else {
    if (page === 'picker') drawPicker();
    if (page === 'wheel') drawWheel();
    if (page === 'contrast') updateContrast();
    if (page === 'converter') convertColor();
    if (page === 'science') scienceApi?.render?.();
    if (page === 'blender') blenderApi?.restoreFromHash(location.hash);
    if (page === 'gradient') { gradientApi?.restoreFromHash(location.hash); gradientApi?.syncCabinetImport(); }
    if (page === 'pairings') pairingsApi?.restoreFromHash(location.hash);
    if (page === 'intelligence') intelApi?.onEnter?.('analysis', location.hash);
    if (page === 'inspiration') inspirationApi?.onEnter?.(location.hash);
    if (PAINTER_ROUTES.includes(page)) painterLabApi?.onRouteEnter?.(page, location.hash);
  }
  if (page === 'tools') syncCatalogueFilterFromHash(location.hash);
  if (page === 'brand-archive') ensureBrandArchivePage(location.hash);
  if (page === 'knowledge') knowledgeApi?.restoreFromHash(location.hash);
  if (page === 'cabinet') renderCabinet();
  updateRouteSeo(page);
  syncJumpTopButton();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function setCatalogueFilter(cat = 'all') {
  const activeCat = cat || 'all';
  $$('#catalogueCategoryTabs [data-cat-filter]').forEach(btn => {
    const isActive = btn.dataset.catFilter === activeCat;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });
  $$('#catalogueGrid .tool-card[data-cat]').forEach(card => {
    const visible = activeCat === 'all' || card.dataset.cat === activeCat;
    card.classList.toggle('is-hidden-cat', !visible);
  });
}

function syncCatalogueFilterFromHash(hashStr = '') {
  const qIdx = String(hashStr).indexOf('?');
  if (qIdx === -1) {
    setCatalogueFilter('all');
    return;
  }
  const q = new URLSearchParams(hashStr.slice(qIdx + 1));
  const req = q.get('cat') || 'all';
  setCatalogueFilter(req);
}

$('#catalogueCategoryTabs')?.addEventListener('click', e => {
  const btn = e.target.closest('[data-cat-filter]');
  if (!btn) return;
  setCatalogueFilter(btn.dataset.catFilter);
});

function syncJumpTopButton() {
  const btn = $('#libraryJumpTop');
  if (!btn) return;
  let route = (location.hash || '#home').slice(1).split('?')[0];
  if (route === 'colour-mixer') route = 'blender';
  const showOnRoute = ['shades', 'library', 'pairings', 'gradient-library', 'brand-archive', 'pigment-encyclopedia'].includes(route);
  btn.classList.toggle('hidden', !showOnRoute || window.scrollY < 320);
}
window.addEventListener('scroll', syncJumpTopButton, { passive: true });
$('#libraryJumpTop')?.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

window.addEventListener('hashchange', navigate);
$('#mobileMenu').addEventListener('click', e => {
  e.stopPropagation();
  const open = $('#mainNav').classList.toggle('open');
  $('#mobileMenu').setAttribute('aria-expanded', String(open));
  if (!open) closeMobileNavDrawer();
});
$('#mainNav')?.addEventListener('click', e => {
  if (e.target.closest('a[href]')) closeMobileNavDrawer();
});
document.addEventListener('click', e => {
  if ($('#mainNav')?.classList.contains('open') && !e.target.closest('#mainNav') && !e.target.closest('#mobileMenu')) {
    closeMobileNavDrawer();
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#mainNav')?.classList.contains('open')) {
    closeMobileNavDrawer();
  }
});
$$('[data-open-tool]').forEach(a => a.addEventListener('click', () => { location.hash = a.dataset.openTool; }));
$('#year').textContent = new Date().getFullYear();

function syncThemeIcon() {
  const slot = $('#themeToggle [data-icon]');
  if (!slot) return;
  const isDark = document.body.classList.contains('dark');
  slot.dataset.icon = isDark ? 'light-theme' : 'dark-theme';
  slot.dataset.iconLoaded = '';
  hydrateIcons($('#themeToggle'));
}

$('#themeToggle').addEventListener('click', () => {
  document.body.classList.toggle('dark');
  localStorage.setItem('lumichrome-theme', document.body.classList.contains('dark') ? 'dark' : 'light');
  syncThemeIcon();
});
if (localStorage.getItem('lumichrome-theme') === 'dark') document.body.classList.add('dark');
syncThemeIcon();

// Color formats & naming
function colorFormats(hex) {
  const rgb = hexToRgb(hex), hsl = rgbToHsl(rgb), ok = rgbToOklch(rgb);
  const rad = ok.h * Math.PI / 180;
  const lab = `oklab(${ok.L.toFixed(3)} ${(ok.C * Math.cos(rad)).toFixed(3)} ${(ok.C * Math.sin(rad)).toFixed(3)})`;
  const max = Math.max(rgb.r, rgb.g, rgb.b) / 255, k = 1 - max;
  const c = max === 0 ? 0 : (1 - rgb.r / 255 - k) / (1 - k);
  const m = max === 0 ? 0 : (1 - rgb.g / 255 - k) / (1 - k);
  const y = max === 0 ? 0 : (1 - rgb.b / 255 - k) / (1 - k);
  const cmyk = `cmyk(${[c, m, y, k].map(v => Math.round(v * 100) + '%').join(' ')})`;
  return {
    HEX: normalizeHex(hex),
    RGB: `rgb(${rgbString(rgb)})`,
    HSL: `hsl(${Math.round(hsl.h)} ${Math.round(hsl.s)}% ${Math.round(hsl.l)}%)`,
    OKLCH: `oklch(${(ok.L * 100).toFixed(1)}% ${ok.C.toFixed(3)} ${ok.h.toFixed(1)})`,
    OKLAB: lab,
    CMYK: cmyk
  };
}

function safeFileName(name) {
  return String(name || 'lumichrome-palette').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'lumichrome-palette';
}

function palettePrompt(colors, name = 'Untitled palette') {
  const rows = colors.map((c, i) => {
    const f = colorFormats(c);
    return `${i + 1}. ${f.HEX} — ${colorName(c)}; ${f.RGB}; ${f.HSL}; ${f.OKLCH}`;
  }).join('\n');
  return `Create a coherent visual design using this color palette: ${name}.\n\nCOLOR SPECIMENS\n${rows}\n\nTreat the first colors as the primary visual anchors unless a different role is more appropriate. Assign practical roles such as primary, secondary, accent, surface, background and text. Preserve the supplied color values exactly. Check text/background contrast before using combinations for small text. Do not invent additional brand colors. Explain any proposed tint, shade or opacity variants separately from the original palette.`;
}

function exportPalette(format, colors, name = 'lumichrome-palette') {
  colors = (colors || []).map(c => normalizeHex(typeof c === 'string' ? c : c.hex)).filter(Boolean);
  if (!colors.length) return toast('No colors to export.');
  const file = safeFileName(name), date = new Date().toISOString();
  const json = { name, colors: colors.map((hex, index) => ({ index: index + 1, ...colorFormats(hex) })), created: date, source: 'LUMICHROME' };
  const textRows = colors.map((c, i) => `${String(i + 1).padStart(2, '0')}  ${c}  ${colorName(c)}  |  ${colorFormats(c).RGB}  |  ${colorFormats(c).HSL}  |  ${colorFormats(c).OKLCH}`).join('\n');

  if (format === 'json') return downloadBlob(new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' }), file + '.json');
  if (format === 'tokens') {
    const tokens = Object.fromEntries(colors.map((c, i) => [`color-${i + 1}`, { $value: c, $type: 'color', $description: colorName(c) }]));
    return downloadBlob(new Blob([JSON.stringify({ lumichrome: tokens }, null, 2)], { type: 'application/json' }), file + '.tokens.json');
  }
  if (format === 'css') {
    const css = ':root {\n' + colors.map((c, i) => {
      const f = colorFormats(c);
      return `  --lumi-color-${i + 1}: ${f.HEX};\n  --lumi-color-${i + 1}-rgb: ${f.RGB};\n  --lumi-color-${i + 1}-hsl: ${f.HSL};\n  --lumi-color-${i + 1}-oklch: ${f.OKLCH};`;
    }).join('\n') + '\n}\n';
    return downloadBlob(new Blob([css], { type: 'text/css' }), file + '.css');
  }
  if (format === 'scss') {
    const scss = `// LUMICHROME / ${name}\n` + colors.map((c, i) => `$lumi-color-${i + 1}: ${c}; // ${colorName(c)}`).join('\n') + '\n';
    return downloadBlob(new Blob([scss], { type: 'text/x-scss' }), file + '.scss');
  }
  if (format === 'tailwind') {
    const config = `// LUMICHROME palette: ${name}\nexport default {\n  theme: { extend: { colors: {\n${colors.map((c, i) => `      'lumi-${i + 1}': '${c}',`).join('\n')}\n    } } }\n};\n`;
    return downloadBlob(new Blob([config], { type: 'text/javascript' }), file + '.tailwind.js');
  }
  if (format === 'html') {
    const html = `<!-- LUMICHROME / ${escapeHtml(name)} -->\n<div class="lumi-palette">\n${colors.map(c => {
      const f = colorFormats(c);
      return `  <article class="lumi-swatch" style="background:${c};color:${rgbToHsl(hexToRgb(c)).l < 56 ? '#fff' : '#171717'}"><strong>${c}</strong><span>${colorName(c)}</span><small>${f.RGB}</small><small>${f.HSL}</small><small>${f.OKLCH}</small></article>`;
    }).join('\n')}\n</div>\n<style>.lumi-palette{display:grid;grid-template-columns:repeat(${colors.length},minmax(100px,1fr));font:14px/1.4 system-ui}.lumi-swatch{min-height:190px;padding:16px;display:flex;flex-direction:column;justify-content:end;gap:4px}.lumi-swatch strong,.lumi-swatch small{font-family:monospace}.lumi-swatch small{font-size:10px}</style>`;
    return downloadBlob(new Blob([html], { type: 'text/html' }), file + '.html');
  }
  if (format === 'txt') return downloadBlob(new Blob([`LUMICHROME / ${name}\n${textRows}\n`], { type: 'text/plain' }), file + '.txt');
  if (format === 'prompt') return downloadBlob(new Blob([palettePrompt(colors, name)], { type: 'text/plain' }), file + '-ai-prompt.txt');
  if (format === 'svg') {
    const w = 1400, h = 520, sw = w / colors.length;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#F5F3ED"/>${colors.map((c, i) => `<rect x="${i * sw}" y="0" width="${sw + 1}" height="${h}" fill="${c}"/><text x="${i * sw + 22}" y="${h - 62}" font-family="Arial,sans-serif" font-size="26" font-weight="700" fill="${rgbToHsl(hexToRgb(c)).l < 56 ? '#FFFFFF' : '#171717'}">${c}</text><text x="${i * sw + 22}" y="${h - 30}" font-family="Arial,sans-serif" font-size="15" fill="${rgbToHsl(hexToRgb(c)).l < 56 ? '#FFFFFF' : '#171717'}">${escapeHtml(colorName(c))}</text>`).join('')}</svg>`;
    return downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), file + '.svg');
  }
  if (['png', 'jpg', 'jpeg', 'webp'].includes(format)) {
    const canvas = document.createElement('canvas');
    canvas.width = 1800; canvas.height = 720;
    const ctx = canvas.getContext('2d'), sw = canvas.width / colors.length;
    colors.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(i * sw, 0, Math.ceil(sw) + 1, canvas.height);
      const dark = rgbToHsl(hexToRgb(c)).l < 56;
      ctx.fillStyle = dark ? '#fff' : '#171717';
      ctx.font = '600 30px Arial';
      ctx.fillText(c, i * sw + 26, canvas.height - 62);
      ctx.font = '20px Arial';
      ctx.fillText(colorName(c), i * sw + 26, canvas.height - 28);
    });
    const mime = format === 'jpg' || format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
    return canvas.toBlob(blob => {
      if (blob) downloadBlob(blob, file + '.' + (format === 'jpeg' ? 'jpg' : format));
      else toast('This image format is not supported by your browser.');
    }, mime, .94);
  }
}

// 01 / Palette Generator (OKLCH Perceptual Engine)
let genSeed = 0;
let activeGenMode = 'harmony';
const genHistory = [];
const genFuture = [];
let genSpaceKey = 'OKLCH';

function updateUndoRedoButtons() {
  if ($('#genUndoBtn')) $('#genUndoBtn').disabled = genHistory.length <= 1;
  if ($('#genRedoBtn')) $('#genRedoBtn').disabled = genFuture.length === 0;
}

function pushGenHistory(palette) {
  const snap = palette.map(c => ({ hex: c.hex, locked: Boolean(c.locked) }));
  const sig = snap.map(c => c.hex).join(',');
  const top = genHistory[genHistory.length - 1];
  if (top && top.map(c => c.hex).join(',') === sig) return;
  genHistory.push(snap);
  if (genHistory.length > 30) genHistory.shift();
  genFuture.length = 0;
  updateUndoRedoButtons();
}

const VISUAL_HARMONIES = [
  {
    id: 'golden',
    label: 'Golden Angle · 137.508°',
    badge: 'EXPERIMENTAL DEFAULT',
    desc: 'Phyllotaxis hue dispersion around the base color',
    featured: true,
    angles: [0, 137.508, 275.016, 52.524]
  },
  { id: 'monochromatic', label: 'Mono', angles: [0] },
  { id: 'analogous', label: 'Analogous', angles: [-28, 0, 28] },
  { id: 'complementary', label: 'Complement', angles: [0, 180] },
  { id: 'split', label: 'Split Comp', angles: [0, 150, 210] },
  { id: 'triadic', label: 'Triadic', angles: [0, 120, 240] },
  { id: 'tetradic', label: 'Tetradic', angles: [0, 60, 180, 240] },
  { id: 'square', label: 'Square', angles: [0, 90, 180, 270] },
  { id: 'compound', label: 'Compound', angles: [0, 24, 180, 156] }
];

function renderGenHarmonyWheel() {
  const svg = $('#genHarmonyWheel');
  if (!svg) return;
  const s = currentSettings();
  const baseHsl = rgbToHsl(hexToRgb(s.base));
  const cx = 120, cy = 120, r = 88;
  const ringSegs = Array.from({ length: 36 }, (_, i) => {
    const a0 = ((i * 10 - 90) * Math.PI) / 180;
    const a1 = (((i + 1) * 10 - 90) * Math.PI) / 180;
    const x1 = cx + r * Math.cos(a0), y1 = cy + r * Math.sin(a0);
    const x2 = cx + r * Math.cos(a1), y2 = cy + r * Math.sin(a1);
    const c = rgbToHex(hslToRgb({ h: i * 10, s: 82, l: 55 }));
    return `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${c}" stroke-width="18" fill="none"/>`;
  }).join('');

  const hObj = VISUAL_HARMONIES.find(x => x.id === s.method) || { angles: [0] };
  const handles = hObj.angles.map((off, idx) => {
    const hue = (baseHsl.h + off + 360) % 360;
    const ang = ((hue - 90) * Math.PI) / 180;
    const hx = cx + r * Math.cos(ang);
    const hy = cy + r * Math.sin(ang);
    const fill = idx === 0 ? s.base : rgbToHex(hslToRgb({ h: hue, s: Math.max(45, baseHsl.s), l: 52 }));
    return `
      <line x1="${cx}" y1="${cy}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" stroke="currentColor" stroke-opacity=".35" stroke-width="1.5"/>
      <circle class="hw-handle" data-hw-offset="${off}" cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="${idx === 0 ? 11 : 8}" fill="${fill}" stroke="#FFFFFF" stroke-width="2.5"/>
    `;
  }).join('');

  svg.innerHTML = `${ringSegs}<circle cx="${cx}" cy="${cy}" r="18" fill="${s.base}" stroke="currentColor" stroke-opacity=".3" stroke-width="1.5"/>${handles}`;

  if (!svg.dataset.hwBound) {
    svg.dataset.hwBound = '1';
    let dragging = false;
    let dragOffset = 0;
    const updateFromPointer = e => {
      const rect = svg.getBoundingClientRect();
      const px = e.clientX - rect.left - rect.width / 2;
      const py = e.clientY - rect.top - rect.height / 2;
      const deg = ((Math.atan2(py, px) * 180) / Math.PI + 90 + 360) % 360;
      const newBaseH = (deg - dragOffset + 360) % 360;
      const cur = rgbToHsl(hexToRgb(currentSettings().base));
      const nextHex = rgbToHex(hslToRgb({ h: newBaseH, s: cur.s, l: cur.l }));
      $('#baseColor').value = nextHex;
      $('#baseHex').value = nextHex;
      generate(true);
    };
    svg.addEventListener('pointerdown', e => {
      const hEl = e.target.closest('.hw-handle');
      dragOffset = hEl ? Number(hEl.dataset.hwOffset || 0) : 0;
      dragging = true;
      svg.setPointerCapture?.(e.pointerId);
      updateFromPointer(e);
    });
    svg.addEventListener('pointermove', e => { if (dragging) updateFromPointer(e); });
    window.addEventListener('pointerup', () => { dragging = false; });
  }
}

function renderVisualHarmonyGrid() {
  const goldenSlot = $('#genGoldenSlot');
  const grid = $('#harmonyVisualGrid');
  if (!grid && !goldenSlot) return;
  const s = currentSettings();
  const baseHsl = rgbToHsl(hexToRgb(s.base));

  const renderDots = angles => angles.map(off => {
    const ang = ((baseHsl.h + off - 90) * Math.PI) / 180;
    const x = 17 + 11 * Math.cos(ang);
    const y = 17 + 11 * Math.sin(ang);
    const c = rgbToHex(hslToRgb({ h: (baseHsl.h + off + 360) % 360, s: Math.max(40, baseHsl.s), l: 55 }));
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2" fill="${c}" stroke="#191919" stroke-width="1"/>`;
  }).join('');

  if (goldenSlot) {
    const golden = VISUAL_HARMONIES[0];
    const active = s.method === golden.id;
    const mini = generateOklchPalette({ baseHex: s.base, method: golden.id, size: 5, spread: s.angle }).palette;
    goldenSlot.innerHTML = `
      <button type="button" class="harmony-card is-golden${active ? ' active' : ''}" data-vharmony="golden" aria-pressed="${active}">
        <div class="harmony-golden-top">
          <svg class="harmony-wheel" viewBox="0 0 34 34" aria-hidden="true">
            <circle cx="17" cy="17" r="11" fill="none" stroke="currentColor" stroke-opacity=".3" stroke-width="1.5"/>
            ${renderDots(golden.angles)}
          </svg>
          <div class="harmony-golden-copy">
            <span class="harmony-golden-badge">${escapeHtml(golden.badge)}</span>
            <strong>${escapeHtml(golden.label)}</strong>
            <small>${escapeHtml(golden.desc)}</small>
          </div>
        </div>
        <span class="harmony-mini-strip">${mini.map(m => `<i style="background:${m.hex}"></i>`).join('')}</span>
      </button>
    `;
  }

  if (grid) {
    grid.innerHTML = VISUAL_HARMONIES.filter(h => !h.featured).map(h => {
      const active = s.method === h.id;
      const mini = generateOklchPalette({ baseHex: s.base, method: h.id, size: 4, spread: s.angle }).palette;
      return `
        <button type="button" class="harmony-card${active ? ' active' : ''}" data-vharmony="${h.id}" role="radio" aria-checked="${active}">
          <svg class="harmony-wheel" viewBox="0 0 34 34" aria-hidden="true">
            <circle cx="17" cy="17" r="11" fill="none" stroke="currentColor" stroke-opacity=".28" stroke-width="1.5"/>
            ${renderDots(h.angles)}
          </svg>
          <span>${h.label}</span>
          <span class="harmony-mini-strip">${mini.map(m => `<i style="background:${m.hex}"></i>`).join('')}</span>
        </button>
      `;
    }).join('');
  }

  $$('[data-vharmony]').forEach(btn => btn.addEventListener('click', () => {
    $('#generationMethod').value = btn.dataset.vharmony;
    $('#angleControl').style.display = btn.dataset.vharmony === 'analogous' ? 'block' : 'none';
    generate(true);
  }));
}

function syncGenMethodBadge() {
  const badge = $('#genMethodBadge');
  if (!badge) return;
  if (activeGenMode === 'organic') {
    badge.textContent = `Organic · ${$('#organicDistSelect')?.value || 'Sinusoidal'}`;
    return;
  }
  if (activeGenMode === 'scale') {
    badge.textContent = `Perceptual Scale · ${$('#scaleStepsRange')?.value || 9} steps`;
    return;
  }
  const method = $('#generationMethod')?.value || 'golden';
  const labels = {
    golden: 'Golden Angle · 137.508°',
    analogous: 'Analogous',
    complementary: 'Complementary',
    split: 'Split Complementary',
    triadic: 'Triadic',
    tetradic: 'Tetradic',
    square: 'Square',
    compound: 'Compound',
    shades: 'Shades',
    monochromatic: 'Monochromatic',
    custom: 'Custom Manual'
  };
  badge.textContent = labels[method] || method;
}

function syncBaseSliders(hex) {
  const clean = normalizeHex(hex);
  if (!clean) return;
  const rgb = hexToRgb(clean);
  const hsl = rgbToHsl(rgb);
  const ok = rgbToOklch(rgb);

  const h = Math.round(hsl.h);
  const s = Math.round(hsl.s);
  const l = Math.round(hsl.l);

  const hueSlider = $('#genHueSlider');
  if (hueSlider && document.activeElement !== hueSlider) hueSlider.value = h;
  if ($('#genHueNum') && document.activeElement !== $('#genHueNum')) $('#genHueNum').value = h;
  const satSlider = $('#genSatSlider');
  if (satSlider) {
    if (document.activeElement !== satSlider) satSlider.value = s;
    const g0 = rgbToHex(hslToRgb({ h, s: 0, l }));
    const g1 = rgbToHex(hslToRgb({ h, s: 100, l }));
    satSlider.style.background = `linear-gradient(to right, ${g0}, ${g1})`;
  }
  if ($('#genSatNum') && document.activeElement !== $('#genSatNum')) $('#genSatNum').value = s;
  const lightSlider = $('#genLightSlider');
  if (lightSlider) {
    if (document.activeElement !== lightSlider) lightSlider.value = l;
    const mid = rgbToHex(hslToRgb({ h, s, l: 50 }));
    lightSlider.style.background = `linear-gradient(to right, #000000, ${mid}, #FFFFFF)`;
  }
  if ($('#genLightNum') && document.activeElement !== $('#genLightNum')) $('#genLightNum').value = l;

  const okL = Math.round(ok.L * 100);
  const okC = Number(ok.C.toFixed(3));
  const okH = Math.round(ok.h);
  const okLSlider = $('#genOkLSlider');
  if (okLSlider) {
    if (document.activeElement !== okLSlider) okLSlider.value = okL;
    okLSlider.style.background = `linear-gradient(to right, #000000, ${clean}, #FFFFFF)`;
  }
  if ($('#genOkLNum') && document.activeElement !== $('#genOkLNum')) $('#genOkLNum').value = okL;
  const okCSlider = $('#genOkCSlider');
  if (okCSlider) {
    if (document.activeElement !== okCSlider) okCSlider.value = okC;
    const cMax = gamutMapOklch(ok.L, 0.32, ok.h).hex;
    okCSlider.style.background = `linear-gradient(to right, ${gamutMapOklch(ok.L, 0, ok.h).hex}, ${cMax})`;
  }
  if ($('#genOkCNum') && document.activeElement !== $('#genOkCNum')) $('#genOkCNum').value = okC;
  const okHSlider = $('#genOkHSlider');
  if (okHSlider && document.activeElement !== okHSlider) okHSlider.value = okH;
  if ($('#genOkHNum') && document.activeElement !== $('#genOkHNum')) $('#genOkHNum').value = okH;

  // Colour space readout pills
  const pillsWrap = $('#genSpacePills');
  const readout = $('#genSpaceReadout');
  if (pillsWrap && readout) {
    const spaces = {
      OKLCH: `oklch(${okL}% ${okC} ${okH}°)`,
      OKLab: colorFormats(clean).OKLAB,
      HSL: `hsl(${h}°, ${s}%, ${l}%)`,
      HSV: (() => { const v = rgbToHsv(rgb); return `hsv(${Math.round(v.h)}°, ${Math.round(v.s)}%, ${Math.round(v.v)}%)`; })(),
      sRGB: `rgb(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)})`
    };
    pillsWrap.innerHTML = Object.keys(spaces).map(k => `<button type="button" class="gen-space-pill${genSpaceKey === k ? ' active' : ''}" data-gspace="${k}">${k}</button>`).join('');
    readout.textContent = spaces[genSpaceKey] || spaces.OKLCH;
    pillsWrap.querySelectorAll('[data-gspace]').forEach(b => b.addEventListener('click', () => {
      genSpaceKey = b.dataset.gspace;
      syncBaseSliders(clean);
    }));
  }
}

function formulaInfo(method, angle) {
  const data = {
    analogous: [`Hᵢ = H₀ ± k × ${Math.round(angle)}° (OKLCH)`, 'Neighbouring hues around the base colour with balanced lightness and chroma hierarchy.'],
    complementary: ['H₂ = H₀ + 180° (OKLCH)', 'Opposing hue polarity with stepped light–dark contrast and controlled chroma.'],
    split: ['H = [H₀, H₀ + 150°, H₀ + 210°] (OKLCH)', 'Base colour anchored against two hues flanking its complement.'],
    triadic: ['Hᵢ = H₀ + i × 120° (OKLCH)', 'Three equidistant hues balanced across perceptual lightness and chroma.'],
    square: ['Hᵢ = H₀ + i × 90° (OKLCH)', 'Four hues at right angles with tonal separation to prevent visual clashing.'],
    compound: ['Base ± 24° + Complement ± 24° (OKLCH)', 'Combines analogous warmth/coolness with complementary tension.'],
    shades: ['Hᵢ = H₀; stepped L (OKLCH)', 'Progressively lighter and darker variations anchored on the exact base colour.'],
    monochromatic: ['Hᵢ = H₀; vary L & C (OKLCH)', 'Single-hue tonal ladder modulating both perceptual lightness and chroma.'],
    custom: ['Manual swatch control (OKLCH)', 'Adjust, lock, add or reorder colours freely while preserving your base colour.'],
    golden: ['H(n) = (H₀ + n × 137.508°) mod 360°', 'Experimental golden-angle distribution mapped into sRGB from OKLCH.']
  };
  return data[method] || data.analogous;
}

function currentSettings() {
  return {
    base: normalizeHex($('#baseHex').value) || normalizeHex($('#baseColor').value) || '#3157D5',
    method: $('#generationMethod').value,
    n: Number($('#paletteSize').value),
    angle: Number($('#angleRange').value),
    variation: $('#paletteVariation')?.value || 'balanced',
    lightness: Number($('#lightnessRange').value)
  };
}

function renderPaletteQuality(clippedCount = 0) {
  const bar = $('#paletteQualityBar');
  if (!bar) return;
  const q = validatePaletteQuality(state.palette);
  const warnings = [...q.warnings];
  if (clippedCount > 0) warnings.push(`${clippedCount} colour${clippedCount > 1 ? 's' : ''} gamut-mapped to sRGB`);
  if (!warnings.length) {
    bar.className = 'palette-quality-bar is-ok';
    bar.textContent = `OKLCH BALANCED · MAX CONTRAST ${q.stats.maxContrast}:1 · LIGHTNESS SPAN ${q.stats.lightnessSpan}%`;
  } else {
    bar.className = 'palette-quality-bar is-warn';
    bar.textContent = `NOTE: ${warnings.join(' · ')} (MAX CONTRAST ${q.stats.maxContrast}:1)`;
  }
}

function generate(preserve = false, advanceSeed = false) {
  if (activeGenMode === 'scale') return runScaleMode();
  if (activeGenMode === 'organic') {
    if (advanceSeed) {
      randomizeOrganicAnchors(true);
    }
    return runOrganicMode();
  }
  const s = currentSettings();
  if (advanceSeed) genSeed++;
  const prevSig = state.palette.map(c => c.hex).join(',');
  let res = generateOklchPalette({
    baseHex: s.base,
    method: s.method,
    size: s.n,
    spread: s.angle,
    variation: s.variation,
    lightnessBias: s.lightness,
    seed: genSeed,
    existingPalette: state.palette,
    preserveLocked: preserve
  });
  if (advanceSeed && res.palette.map(c => c.hex).join(',') === prevSig) {
    genSeed++;
    res = generateOklchPalette({
      baseHex: s.base,
      method: s.method,
      size: s.n,
      spread: s.angle,
      variation: s.variation,
      lightnessBias: s.lightness,
      seed: genSeed,
      existingPalette: state.palette,
      preserveLocked: preserve
    });
  }
  state.palette = res.palette;
  pushGenHistory(state.palette);
  renderPalette(res.clippedCount);
  renderGenHarmonyWheel();
  renderVisualHarmonyGrid();
  syncGenMethodBadge();
  syncBaseSliders(s.base);
  const [f, d] = formulaInfo(s.method, s.angle);
  if ($('#formulaText')) $('#formulaText').textContent = f;
  if ($('#formulaDescription')) $('#formulaDescription').textContent = d;
  if ($('#angleControl')) $('#angleControl').style.display = s.method === 'analogous' ? 'block' : 'none';
  $('#specimenId').textContent = `LC / ${String(state.specimen++).padStart(3, '0')}`;
}

function renderPalette(clippedCount = 0) {
  const wrap = $('#paletteSwatches');
  if (!wrap) return;
  wrap.innerHTML = '';
  state.palette.forEach((c, i) => {
    const parsed = parseHexColor(c.hex) || { hex: '#808080', hex6: '#808080', css: '#808080', hasAlpha: false, a: 1 };
    const shownHex = state.cvd === 'normal' ? parsed.hex6 : simulateCvd(parsed.hex6, state.cvd);
    const shownParsed = parseHexColor(shownHex);
    const bgCss = state.cvd === 'normal' && parsed.hasAlpha && parsed.a < 0.998
      ? parsed.css
      : shownHex;
    const el = document.createElement('article');
    el.className = 'palette-swatch';
    el.style.background = bgCss;
    el.style.color = rgbToHsl(hexToRgb(shownHex)).l < 56 ? '#fff' : '#171717';
    el.draggable = true;
    el.dataset.index = i;
    const fVal = state.paletteFormat === 'HEX' && parsed.hasAlpha && parsed.a < 0.998
      ? parsed.hex
      : formatColorValue(parsed.hex6, state.paletteFormat);
    el.innerHTML = `
      <div class="swatch-tools">
        <button class="lock-button ${c.locked ? 'is-locked' : ''}" type="button" title="${c.locked ? 'Unlock' : 'Lock'} color" aria-label="${c.locked ? 'Unlock' : 'Lock'} color">
          ${iconSlot(c.locked ? 'lock' : 'unlock', 'sm')}
        </button>
        <button class="edit-swatch" type="button" title="Edit color" aria-label="Edit color">
          ${iconSlot('edit', 'sm')}
        </button>
        <button class="tints-swatch" type="button" title="Choose tints & shades" aria-label="Choose tints and shades">
          ${iconSlot('dropper', 'sm')}
        </button>
      </div>
      <div class="swatch-value">
        <span>${escapeHtml(fVal)}${state.cvd !== 'normal' ? `<small class="cvd-tag">${shownParsed?.hex || shownHex}</small>` : ''}</span>
        <button class="copy-swatch" type="button" title="Copy ${state.paletteFormat}" aria-label="Copy ${state.paletteFormat}">
          ${iconSlot('copy', 'sm')}
        </button>
      </div>
      <button class="insert-color" type="button" data-insert-after="${i}" title="Insert a color after this swatch" aria-label="Insert color after swatch ${i + 1}">${iconSlot('plus', 'sm')}</button>
    `;
    el.querySelector('.lock-button').addEventListener('click', e => { e.stopPropagation(); c.locked = !c.locked; pushGenHistory(state.palette); renderPalette(); });
    el.querySelector('.edit-swatch').addEventListener('click', e => {
      e.stopPropagation();
      const input = document.createElement('input');
      input.type = 'color';
      input.value = parsed.hex6;
      input.addEventListener('input', () => { c.hex = input.value.toUpperCase(); renderPalette(); });
      input.addEventListener('change', () => pushGenHistory(state.palette));
      input.click();
    });
    el.querySelector('.tints-swatch').addEventListener('click', e => {
      e.stopPropagation();
      const existing = el.querySelector('.tint-stack');
      if (existing) { existing.remove(); return; }
      $$('.tint-stack').forEach(s => s.remove());
      const hsl = rgbToHsl(hexToRgb(parsed.hex6));
      const steps = [92, 82, 70, 58, 46, 34, 22, 12];
      const stack = document.createElement('div');
      stack.className = 'tint-stack';
      stack.innerHTML = steps.map(l => {
        const th = rgbToHex(hslToRgb({ h: hsl.h, s: hsl.s, l }));
        const active = Math.abs(l - hsl.l) < 6 ? ' is-current' : '';
        return `<button type="button" class="tint-step${active}" style="background:${th};color:${l < 55 ? '#fff' : '#171717'}" data-tint-hex="${th}">${th}</button>`;
      }).join('');
      stack.addEventListener('click', ev => ev.stopPropagation());
      stack.querySelectorAll('[data-tint-hex]').forEach(btn => btn.addEventListener('click', () => {
        c.hex = btn.dataset.tintHex;
        pushGenHistory(state.palette);
        renderPalette();
      }));
      el.append(stack);
    });
    el.querySelector('.copy-swatch').addEventListener('click', e => { e.stopPropagation(); copy(fVal); });
    el.addEventListener('click', () => copy(fVal));
    el.querySelector('.insert-color').addEventListener('click', e => { e.stopPropagation(); insertPaletteColor(i); });
    el.addEventListener('dragstart', e => { state.dragIndex = i; el.classList.add('is-dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); });
    el.addEventListener('dragend', () => { state.dragIndex = null; $$('.palette-swatch').forEach(x => x.classList.remove('is-dragging', 'drop-target')); });
    el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('drop-target'); });
    el.addEventListener('dragleave', () => el.classList.remove('drop-target'));
    el.addEventListener('drop', e => {
      e.preventDefault();
      el.classList.remove('drop-target');
      const from = state.dragIndex, to = i;
      if (from == null || from === to) return;
      const [moved] = state.palette.splice(from, 1);
      state.palette.splice(to, 0, moved);
      pushGenHistory(state.palette);
      renderPalette();
    });
    wrap.append(el);
  });
  $('#miniSequence').innerHTML = state.palette.map(c => {
    const p = parseHexColor(c.hex);
    const hex6 = p ? p.hex6 : '#808080';
    const bg = state.cvd === 'normal' ? (p?.css || hex6) : simulateCvd(hex6, state.cvd);
    return `<i style="background:${bg}"></i>`;
  }).join('');
  renderPaletteQuality(clippedCount);
  renderCodePreview();
  hydrateIcons(wrap);
}

function renderCodePreview() {
  const pre = $('#paletteCodePreview');
  if (!pre) return;
  pre.textContent = generateCodeSnippet(state.codeFormat, state.palette.map(c => c.hex), state.paletteFormat);
}

const toolCodeTabs = {};
function renderToolCodePanel(slotId, colors, colorFormat = 'HEX') {
  const slot = document.getElementById(slotId);
  if (!slot || !colors?.length) {
    if (slot) slot.innerHTML = '';
    return;
  }
  const active = toolCodeTabs[slotId] || 'css';
  const tabs = [['css', 'CSS'], ['tailwind4', 'Tailwind v4'], ['tailwind3', 'Tailwind v3'], ['scss', 'SCSS'], ['json', 'JSON'], ['tokens', 'Tokens']];
  const code = generateCodeSnippet(active, colors, colorFormat);
  slot.innerHTML = `
    <div class="code-export-panel">
      <div class="code-export-head">
        <div class="code-tabs">${tabs.map(([k, label]) => `<button type="button" class="code-tab${active === k ? ' active' : ''}" data-slot-tab="${k}">${label}</button>`).join('')}</div>
        <button type="button" class="small-button" data-slot-copy>Copy code</button>
      </div>
      <pre class="code-export-box"><code>${escapeHtml(code)}</code></pre>
    </div>
  `;
  slot.querySelectorAll('[data-slot-tab]').forEach(btn => btn.addEventListener('click', () => {
    toolCodeTabs[slotId] = btn.dataset.slotTab;
    renderToolCodePanel(slotId, colors, colorFormat);
  }));
  slot.querySelector('[data-slot-copy]')?.addEventListener('click', () => copy(code));
}

$$('[data-code-tab]').forEach(btn => btn.addEventListener('click', () => {
  $$('[data-code-tab]').forEach(b => b.classList.toggle('active', b === btn));
  state.codeFormat = btn.dataset.codeTab;
  renderCodePreview();
}));
$('#copyCodeExport')?.addEventListener('click', () => copy($('#paletteCodePreview')?.textContent || ''));

function mixHex(a, b) {
  const x = hexToRgb(a), y = hexToRgb(b);
  return rgbToHex({ r: (x.r + y.r) / 2, g: (x.g + y.g) / 2, b: (x.b + y.b) / 2 });
}
function insertPaletteColor(index) {
  const next = state.palette[index + 1];
  const hex = next ? mixHex(state.palette[index].hex, next.hex) : state.palette[index].hex;
  state.palette.splice(index + 1, 0, { hex, locked: false });
  pushGenHistory(state.palette);
  renderPalette();
  toast('Color inserted. Edit it or drag it into position.');
}
$('#addPaletteColor')?.addEventListener('click', () => {
  const base = state.palette.at(-1)?.hex || '#808080';
  state.palette.push({ hex: base, locked: false });
  pushGenHistory(state.palette);
  renderPalette();
  toast('New color added to the palette.');
});

if ($('#genPaletteInputHost')) {
  mountPaletteInputWidget($('#genPaletteInputHost'), {
    placeholder: 'Paste HEXs (#FF0089, #0AB0C680, 15D77A)...',
    addLabel: 'Add HEXs',
    showImportButton: true,
    importLabel: 'Cabinet / Presets',
    preserveAlpha: true,
    onAddColors(entries) {
      const additions = entries.map(e => ({ hex: e.hex, locked: false }));
      state.palette = [...state.palette, ...additions].slice(0, 16);
      pushGenHistory(state.palette);
      renderPalette();
      toast(`Added ${additions.length} color${additions.length === 1 ? '' : 's'} to palette.`);
    },
    onImportClick() {
      const host = $('#genCabinetImportHost');
      if (!host) return;
      const wasOpen = !host.classList.contains('hidden');
      if (wasOpen) { host.classList.add('hidden'); return; }
      const savedPalettes = state.cabinet.filter(x => x.type === 'palette' && Array.isArray(x.colors) && x.colors.length);
      const sourceList = [
        ...savedPalettes.map(p => ({ name: p.name, colors: p.colors, source: 'Cabinet' })),
        ...LUMI_PRESETS.slice(0, 6).map(p => ({ name: p.name, colors: p.colors, source: 'Preset' }))
      ];
      host.innerHTML = `
        <div class="gen-cabinet-head">
          <span class="micro-label">LOAD PALETTE INTO WORKSPACE</span>
          <button type="button" class="tiny-action" id="genCloseCabinetPicker">Close</button>
        </div>
        <div class="gen-cabinet-list">
          ${sourceList.map((p, idx) => `
            <button type="button" class="gen-cabinet-item" data-gen-import="${idx}">
              <span class="gen-cabinet-swatches">${p.colors.slice(0, 6).map(c => `<i style="background:${c}"></i>`).join('')}</span>
              <span class="gen-cabinet-meta"><strong>${escapeHtml(p.name)}</strong><small>${escapeHtml(p.source)} · ${p.colors.length} colors</small></span>
            </button>
          `).join('')}
        </div>
      `;
      host.classList.remove('hidden');
      host.querySelector('#genCloseCabinetPicker')?.addEventListener('click', () => host.classList.add('hidden'));
      host.querySelectorAll('[data-gen-import]').forEach(btn => btn.addEventListener('click', () => {
        const chosen = sourceList[Number(btn.dataset.genImport)];
        if (!chosen) return;
        state.palette = chosen.colors.map(hex => ({ hex, locked: false }));
        const base6 = normalizeHex(chosen.colors[0]);
        if (base6 && $('#baseColor')) $('#baseColor').value = base6;
        if (base6 && $('#baseHex')) $('#baseHex').value = base6;
        pushGenHistory(state.palette);
        renderPalette();
        syncGenMethodBadge();
        host.classList.add('hidden');
        toast(`Loaded "${chosen.name}".`);
      }));
    }
  });
}

$$('.cvd-pill').forEach(btn => btn.addEventListener('click', () => {
  $$('.cvd-pill').forEach(x => x.classList.toggle('active', x === btn));
  state.cvd = btn.dataset.cvd;
  renderPalette();
}));

$('#openInScience')?.addEventListener('click', () => {
  skipNextToolRandomize = true;
  location.hash = '#science';
});

$('#baseColor').addEventListener('input', e => {
  const h = e.target.value.toUpperCase();
  $('#baseHex').value = h;
  if (activeGenMode === 'organic' && organicState.anchors[0]) organicState.anchors[0] = hexToAnchorCoords(h);
  generate();
});
$('#baseHex').addEventListener('change', e => {
  const h = normalizeHex(e.target.value);
  if (h) {
    e.target.value = h;
    $('#baseColor').value = h;
    if (activeGenMode === 'organic' && organicState.anchors[0]) organicState.anchors[0] = hexToAnchorCoords(h);
    generate();
  } else toast('Enter a valid HEX color.');
});
$('#randomBase').addEventListener('click', () => {
  const h = rgbToHex({ r: Math.random() * 255, g: Math.random() * 255, b: Math.random() * 255 });
  $('#baseColor').value = h;
  $('#baseHex').value = h;
  if (activeGenMode === 'organic' && organicState.anchors[0]) organicState.anchors[0] = hexToAnchorCoords(h);
  generate();
});
$('#generationMethod').addEventListener('change', () => {
  const method = $('#generationMethod').value;
  $('#angleControl').style.display = method === 'analogous' ? 'block' : 'none';
  generate(true);
});
['paletteSize', 'paletteVariation', 'angleRange', 'lightnessRange'].forEach(id => $('#' + id)?.addEventListener('input', () => {
  if (id === 'angleRange') $('#angleOutput').textContent = Number($('#angleRange').value).toFixed(0) + '°';
  if (id === 'lightnessRange') $('#lightnessOutput').textContent = $('#lightnessRange').value + '%';
  generate(true);
}));
$('#generateButton').addEventListener('click', () => generate(true, true));
$('#shuffleButton').addEventListener('click', () => generate(true, true));

$('#genUndoBtn')?.addEventListener('click', () => {
  if (genHistory.length <= 1) return;
  genFuture.push(genHistory.pop());
  const prev = genHistory[genHistory.length - 1];
  state.palette = prev.map(c => ({ ...c }));
  renderPalette();
  updateUndoRedoButtons();
});

$('#genRedoBtn')?.addEventListener('click', () => {
  if (!genFuture.length) return;
  const next = genFuture.pop();
  genHistory.push(next);
  state.palette = next.map(c => ({ ...c }));
  renderPalette();
  updateUndoRedoButtons();
});


function applyBaseHex(hex) {
  const clean = normalizeHex(hex);
  if (!clean) return;
  $('#baseColor').value = clean;
  $('#baseHex').value = clean;
  if (activeGenMode === 'organic' && organicState.anchors[0]) {
    organicState.anchors[0] = hexToAnchorCoords(clean);
  }
  generate(true);
}

const bindHslSlider = (sliderId, numId) => {
  const update = () => {
    const h = Number($('#genHueSlider')?.value || 0);
    const s = Number($('#genSatSlider')?.value || 0);
    const l = Number($('#genLightSlider')?.value || 0);
    applyBaseHex(rgbToHex(hslToRgb({ h, s, l })));
  };
  $(sliderId)?.addEventListener('input', e => { if ($(numId)) $(numId).value = e.target.value; update(); });
  $(numId)?.addEventListener('input', e => { if ($(sliderId)) $(sliderId).value = e.target.value; update(); });
};
bindHslSlider('#genHueSlider', '#genHueNum');
bindHslSlider('#genSatSlider', '#genSatNum');
bindHslSlider('#genLightSlider', '#genLightNum');

const bindOklchSlider = (sliderId, numId) => {
  const update = () => {
    const L = Number($('#genOkLSlider')?.value || 50) / 100;
    const C = Number($('#genOkCSlider')?.value || 0.1);
    const h = Number($('#genOkHSlider')?.value || 0);
    applyBaseHex(gamutMapOklch(L, C, h).hex);
  };
  $(sliderId)?.addEventListener('input', e => { if ($(numId)) $(numId).value = e.target.value; update(); });
  $(numId)?.addEventListener('input', e => { if ($(sliderId)) $(sliderId).value = e.target.value; update(); });
};
bindOklchSlider('#genOkLSlider', '#genOkLNum');
bindOklchSlider('#genOkCSlider', '#genOkCNum');
bindOklchSlider('#genOkHSlider', '#genOkHNum');
$('#copyPaletteButton').addEventListener('click', () => copy(state.palette.map(c => {
  const p = parseHexColor(c.hex);
  if (state.paletteFormat === 'HEX' && p?.hasAlpha && p.a < 0.998) return p.hex;
  return formatColorValue(p?.hex6 || c.hex, state.paletteFormat);
}).join('\n')));
$('#paletteFormat')?.addEventListener('change', e => {
  state.paletteFormat = e.target.value;
  const label = $('#copyPaletteButton span:last-child');
  if (label) label.textContent = `Copy ${state.paletteFormat}`;
  renderPalette();
});

// 02 / Color Picker (accurate HSV canvas mapping)
const picker = { h: 225, s: 77, v: 83.5, x: .23, y: .165 };

function renderPickerFormats() {
  const wrap = $('#pickerFormats');
  if (!wrap) return;
  const f = colorFormats($('#pickerHex').value);
  wrap.innerHTML = Object.entries(f).map(([k, v]) => `<button type="button" data-picker-format="${escapeHtml(v)}">COPY ${k}</button>`).join('');
  $$('[data-picker-format]').forEach(b => b.addEventListener('click', () => copy(b.dataset.pickerFormat)));
}

function drawPicker() {
  const canvas = $('#pickerCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, `hsl(${picker.h} 100% 50%)`);
  grad.addColorStop(1, '#fff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, '#000');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);

  picker.s = 100 * (1 - picker.x);
  picker.v = 100 * (1 - picker.y);
  const rgb = hsvToRgb({ h: picker.h, s: picker.s, v: picker.v });
  const hex = rgbToHex(rgb);
  const hsl = rgbToHsl(rgb);

  $('#pickerCrosshair').style.left = (picker.x * 100) + '%';
  $('#pickerCrosshair').style.top = (picker.y * 100) + '%';
  $('#pickerHue').value = Math.round(picker.h);
  $('#pickerHueOutput').textContent = Math.round(picker.h) + '°';
  $('#pickerHex').value = hex;
  $('#pickerRgb').value = rgbString(rgb);
  $('#pickerHsl').value = hslString(hsl);
  $('#pickerLargeSwatch').style.background = hex;
  $('#pickerColorName').textContent = colorName(hex);
  $('#pickerColorValue').textContent = hex;

  const psychEl = $('#pickerPsychology');
  if (psychEl) {
    const p = colorPsychology(hex);
    psychEl.innerHTML = `<strong>${escapeHtml(p.title)}</strong><span>${escapeHtml(p.temperature)} · ${escapeHtml(p.energy)}</span><div class="psych-mini-tags">${p.traits.map(t => `<span>${escapeHtml(t)}</span>`).join('')}</div>`;
  }

  state.recent = [hex, ...state.recent.filter(x => x !== hex)].slice(0, 8);
  $('#recentColors').innerHTML = state.recent.map(c => `<button title="${c}" style="background:${c}" data-recent="${c}"></button>`).join('');
  $$('[data-recent]').forEach(b => b.addEventListener('click', () => setPickerHex(b.dataset.recent)));
  renderPickerFormats();
  renderPickerSuggestions(hex);
  renderFancyCard(hex);
  renderToolCodePanel('pickerCodePanel', [hex], 'HEX');
}

function renderPickerSuggestions(hex) {
  const wrap = $('#pickerSuggestions');
  if (!wrap) return;
  const { h, s, l } = rgbToHsl(hexToRgb(hex));
  const mk = (hue, sat, lig) => rgbToHex(hslToRgb({ h: (hue + 360) % 360, s: clamp(sat, 0, 100), l: clamp(lig, 0, 100) }));

  const tailwind = [95, 88, 78, 66, 54, 44, 34, 24, 15, 8].map(lv => mk(h, s, lv));
  const shades = Array.from({ length: 8 }, (_, i) => mk(h, s, Math.max(6, l - i * (l / 8))));
  const tints = Array.from({ length: 8 }, (_, i) => mk(h, clamp(s * (1 - i * 0.08), 5, 100), Math.min(97, l + i * ((97 - l) / 8))));
  const tones = Array.from({ length: 8 }, (_, i) => mk(h, Math.max(4, s - i * (s / 8)), l));

  const harmonies = [
    ['Analogous', [mk(h - 30, s, l), hex, mk(h + 30, s, l)]],
    ['Complementary', [hex, mk(h + 180, s, l)]],
    ['Split Comp.', [hex, mk(h + 150, s, l), mk(h + 210, s, l)]],
    ['Triadic', [hex, mk(h + 120, s, l), mk(h + 240, s, l)]],
    ['Square', [hex, mk(h + 90, s, l), mk(h + 180, s, l), mk(h + 270, s, l)]]
  ];

  const duoPartners = [
    ['Light Tint Duo', mk(h, clamp(s * 0.45, 8, 55), 94)],
    ['Deep Ink Duo', mk(h, clamp(s * 0.6, 10, 60), 14)],
    ['Complement Duo', mk(h + 180, s, l > 50 ? 22 : 84)],
    ['Warm/Cool Split', mk(h + 150, clamp(s, 30, 85), l > 55 ? 25 : 85)]
  ];

  const renderStrip = (label, colors, markClosest = false) => {
    let closestIdx = 0;
    if (markClosest) {
      let bestDiff = Infinity;
      colors.forEach((c, idx) => {
        const diff = Math.abs(rgbToHsl(hexToRgb(c)).l - l);
        if (diff < bestDiff) { bestDiff = diff; closestIdx = idx; }
      });
    }
    return `
      <div class="sug-row">
        <span class="sug-label">${label}</span>
        <div class="sug-strip">${colors.map((c, idx) => `<button type="button" class="sug-chip${markClosest && idx === closestIdx ? ' is-dot' : ''}" style="background:${c}" data-sug-hex="${c}" title="${c}"></button>`).join('')}</div>
      </div>
    `;
  };

  wrap.innerHTML = `
    <div class="sug-block">
      <span class="micro-label">SHADE, TINT &amp; TONE EXPLORER</span>
      ${renderStrip('Tailwind', tailwind, true)}
      ${renderStrip('Shades', shades)}
      ${renderStrip('Tints', tints)}
      ${renderStrip('Tones', tones)}
    </div>
    <div class="sug-block">
      <span class="micro-label">HARMONY &amp; DUO PAIRINGS</span>
      ${harmonies.map(([lbl, cols]) => renderStrip(lbl, cols)).join('')}
      <div class="duo-grid">
        ${duoPartners.map(([lbl, partner]) => {
          const r = contrastRatio(hex, partner).toFixed(1);
          return `<button type="button" class="duo-pill" data-sug-hex="${partner}" title="Select ${partner}"><span class="duo-dots"><i style="background:${hex}"></i><i style="background:${partner}"></i></span><span>${lbl}</span><b>${r}:1</b></button>`;
        }).join('')}
      </div>
    </div>
  `;
  wrap.querySelectorAll('[data-sug-hex]').forEach(b => b.addEventListener('click', () => setPickerHex(b.dataset.sugHex)));
}

function renderFancyCard(hex) {
  const box = $('#fancyCardPreview');
  if (!box) return;
  const layout = $('#fancyCardLayout')?.value || 'specimen';
  const hsl = rgbToHsl(hexToRgb(hex));
  const lightTint = rgbToHex(hslToRgb({ h: hsl.h, s: clamp(hsl.s * 0.55, 10, 60), l: 94 }));
  const accentCircle = rgbToHex(hslToRgb({ h: hsl.h, s: clamp(hsl.s, 20, 85), l: 74 }));
  const fgOnDark = hsl.l < 58 ? '#FFFFFF' : '#171717';
  const ratio = contrastRatio(hex, lightTint).toFixed(2);
  const scale = [90, 78, 66, 54, 44, 34, 24, 14].map(lv => rgbToHex(hslToRgb({ h: hsl.h, s: hsl.s, l: lv })));
  const name = colorName(hex);

  const logoSrc = $('#brandLogo')?.src || 'assets/lumichrome-mark.svg';
  const logoHtml = `<img src="${escapeHtml(logoSrc)}" alt="" class="fancy-card-logo ${hsl.l < 58 ? 'is-on-dark' : 'is-on-light'}">`;

  if (layout === 'polaroid') {
    box.innerHTML = `
      <div class="fancy-card fancy-polaroid">
        <div class="polaroid-frame" style="background:${hex};color:${fgOnDark}">
          ${logoHtml}
        </div>
        <div class="polaroid-caption">
          <strong>${escapeHtml(name)}</strong>
          <span>${hex} · LUMICHROME</span>
        </div>
      </div>
    `;
    return;
  }

  if (layout === 'poster') {
    box.innerHTML = `
      <div class="fancy-card fancy-poster" style="background:${lightTint};color:#171717">
        <div class="poster-head"><span>CHROMATIC STUDY</span><span>${hex}</span></div>
        <div class="poster-block" style="background:${hex};color:${fgOnDark}">
          <div class="poster-aa">Aa</div>
          ${logoHtml}
        </div>
        <div class="poster-title">${escapeHtml(name)}</div>
        <div class="fancy-scale">${scale.map(s => `<i style="background:${s}"></i>`).join('')}</div>
        <div class="fancy-card-foot"><span>H ${Math.round(hsl.h)}° · S ${Math.round(hsl.s)}% · L ${Math.round(hsl.l)}%</span><span>${ratio}:1</span></div>
      </div>
    `;
    return;
  }

  if (layout === 'vertical') {
    box.innerHTML = `
      <div class="fancy-card fancy-vertical">
        <div class="vertical-swatch" style="background:${hex}"></div>
        <div class="vertical-info">
          <strong>${escapeHtml(name)}</strong>
          <span>${hex}</span>
          <small>${rgbString(hexToRgb(hex))} · HSL ${Math.round(hsl.h)}° ${Math.round(hsl.s)}% ${Math.round(hsl.l)}%</small>
        </div>
      </div>
    `;
    return;
  }

  box.innerHTML = `
    <div class="fancy-card">
      <div class="fancy-card-top">A palette of possibilities</div>
      <div class="fancy-card-split">
        <div class="fancy-left" style="background:${lightTint};color:${hex}">
          <div class="fancy-aa">Aa</div>
          <span>A perfect little pairing.</span>
        </div>
        <div class="fancy-right" style="background:${hex};color:${fgOnDark}">
          ${logoHtml}
          <div><strong>${escapeHtml(name)}</strong><small>${hex}</small></div>
        </div>
      </div>
      <div class="fancy-scale">${scale.map(s => `<i style="background:${s}"></i>`).join('')}</div>
      <div class="fancy-card-foot">
        <span>✓ Looks good. Reads well. <b>${ratio}:1</b></span>
        <span>${escapeHtml(name)}</span>
      </div>
    </div>
  `;
}

$('#fancyCardLayout')?.addEventListener('change', () => renderFancyCard($('#pickerHex').value));

function drawMonochromeLogoOnCanvas(ctx, x, y, size) {
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const off = document.createElement('canvas');
      off.width = size; off.height = size;
      const octx = off.getContext('2d', { willReadFrequently: true });
      octx.drawImage(img, 0, 0, size, size);
      try {
        const id = octx.getImageData(0, 0, size, size);
        const d = id.data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] === 0) continue;
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          const grey = Math.round(196 + (lum / 255) * 44);
          d[i] = grey; d[i + 1] = grey; d[i + 2] = grey;
        }
        octx.putImageData(id, 0, 0);
      } catch { /* fallback */ }
      ctx.save();
      ctx.globalAlpha = 0.65;
      ctx.drawImage(off, x, y, size, size);
      ctx.restore();
      resolve();
    };
    img.onerror = () => resolve();
    img.src = $('#brandLogo')?.src || 'assets/lumichrome-mark.svg';
  });
}

$('#downloadFancyCard')?.addEventListener('click', async () => {
  const layout = $('#fancyCardLayout')?.value || 'specimen';
  const hex = $('#pickerHex').value;
  const hsl = rgbToHsl(hexToRgb(hex));
  const lightTint = rgbToHex(hslToRgb({ h: hsl.h, s: clamp(hsl.s * 0.55, 10, 60), l: 94 }));
  const fgOnDark = hsl.l < 58 ? '#FFFFFF' : '#171717';
  const ratio = contrastRatio(hex, lightTint).toFixed(2);
  const name = colorName(hex);
  const scale = [90, 78, 66, 54, 44, 34, 24, 14].map(lv => rgbToHex(hslToRgb({ h: hsl.h, s: hsl.s, l: lv })));

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (layout === 'polaroid') {
    canvas.width = 1000; canvas.height = 1200;
    ctx.fillStyle = '#FAF8F4'; ctx.fillRect(0, 0, 1000, 1200);
    ctx.fillStyle = hex; ctx.fillRect(68, 68, 864, 864);
    await drawMonochromeLogoOnCanvas(ctx, 760, 120, 116);
    ctx.fillStyle = '#171717'; ctx.font = '700 44px "Plus Jakarta Sans", Montserrat, Arial';
    ctx.fillText(name, 72, 1045);
    ctx.fillStyle = '#66635C'; ctx.font = '500 28px "DM Mono", monospace';
    ctx.fillText(`${hex}  ·  LUMICHROME`, 72, 1100);
  } else if (layout === 'poster') {
    canvas.width = 1080; canvas.height = 1440;
    ctx.fillStyle = lightTint; ctx.fillRect(0, 0, 1080, 1440);
    ctx.fillStyle = '#171717'; ctx.font = '600 24px "DM Mono", monospace';
    ctx.fillText('LUMICHROME / CHROMATIC STUDY', 72, 92);
    ctx.fillText(hex, 880, 92);
    ctx.fillStyle = hex; ctx.fillRect(72, 136, 936, 900);
    ctx.fillStyle = fgOnDark; ctx.font = '700 260px "Plus Jakarta Sans", Montserrat, Arial';
    ctx.fillText('Aa', 120, 440);
    await drawMonochromeLogoOnCanvas(ctx, 810, 210, 140);
    ctx.fillStyle = '#171717'; ctx.font = '700 68px "Plus Jakarta Sans", Montserrat, Arial';
    ctx.fillText(name, 72, 1140);
    const sw = 936 / scale.length;
    scale.forEach((s, idx) => { ctx.fillStyle = s; ctx.fillRect(72 + idx * sw, 1190, Math.ceil(sw) + 1, 92); });
    ctx.fillStyle = '#55534E'; ctx.font = '500 24px "DM Mono", monospace';
    ctx.fillText(`H ${Math.round(hsl.h)}° · S ${Math.round(hsl.s)}% · L ${Math.round(hsl.l)}%`, 72, 1360);
    ctx.fillText(`CONTRAST ${ratio}:1`, 790, 1360);
  } else if (layout === 'vertical') {
    canvas.width = 900; canvas.height = 1350;
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 900, 1350);
    ctx.fillStyle = hex; ctx.fillRect(0, 0, 900, 980);
    ctx.fillStyle = '#171717'; ctx.font = '700 54px "Plus Jakarta Sans", Montserrat, Arial';
    ctx.fillText(name, 64, 1110);
    ctx.font = '500 34px "DM Mono", monospace';
    ctx.fillText(hex, 64, 1175);
    ctx.fillStyle = '#66635C'; ctx.font = '400 24px "DM Mono", monospace';
    ctx.fillText(`RGB(${rgbString(hexToRgb(hex))})  ·  HSL(${Math.round(hsl.h)}° ${Math.round(hsl.s)}% ${Math.round(hsl.l)}%)`, 64, 1245);
  } else {
    canvas.width = 1200; canvas.height = 820;
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 1200, 820);
    ctx.fillStyle = '#4B5563'; ctx.font = '600 26px "Plus Jakarta Sans", Montserrat, Arial';
    ctx.fillText('A palette of possibilities', 56, 68);
    ctx.fillStyle = lightTint; ctx.fillRect(56, 98, 534, 470);
    ctx.fillStyle = hex; ctx.font = '700 200px "Plus Jakarta Sans", Montserrat, Arial';
    ctx.fillText('Aa', 180, 360);
    ctx.font = '600 24px Montserrat, Arial';
    ctx.fillText('A perfect little pairing.', 185, 425);
    ctx.fillStyle = hex; ctx.fillRect(610, 98, 534, 470);
    await drawMonochromeLogoOnCanvas(ctx, 940, 155, 130);
    ctx.fillStyle = fgOnDark; ctx.font = '700 36px "Plus Jakarta Sans", Montserrat, Arial';
    ctx.fillText(name, 650, 490);
    ctx.font = '500 28px "DM Mono", monospace';
    ctx.fillText(hex, 650, 532);
    const sw = 1088 / scale.length;
    scale.forEach((s, idx) => { ctx.fillStyle = s; ctx.fillRect(56 + idx * sw, 594, Math.ceil(sw) + 1, 90); });
    ctx.fillStyle = '#171717'; ctx.font = '600 24px Montserrat, Arial';
    ctx.fillText(`✓ Looks good. Reads well. ${ratio}:1`, 56, 754);
    ctx.fillStyle = '#66635C'; ctx.font = '500 22px Montserrat, Arial';
    ctx.fillText('LUMICHROME SPECIMEN', 860, 754);
  }

  canvas.toBlob(blob => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `lumichrome-${layout}-${hex.slice(1).toLowerCase()}.png`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Downloaded ${layout} card.`);
  }, 'image/png');
});

$('#pickerEyedropper')?.addEventListener('click', async () => {
  if (!window.EyeDropper) {
    toast('Browser EyeDropper API unavailable — use Import image to sample pixels.');
    return;
  }
  try {
    const res = await new window.EyeDropper().open();
    if (res?.sRGBHex) { setPickerHex(res.sRGBHex); toast(`Sampled ${res.sRGBHex.toUpperCase()}`); }
  } catch { /* cancelled */ }
});

let pickerSourceCanvas = null;
const drawPickerImage = decoded => {
  const img = decoded?.img;
  const canvas = $('#pickerImageCanvas');
  if (!img || !canvas) return;
  const natW = Math.max(1, decoded.width || img.naturalWidth || img.width || 1);
  const natH = Math.max(1, decoded.height || img.naturalHeight || img.height || 1);
  if (!pickerSourceCanvas) pickerSourceCanvas = document.createElement('canvas');
  pickerSourceCanvas.width = natW;
  pickerSourceCanvas.height = natH;
  const sctx = pickerSourceCanvas.getContext('2d', { willReadFrequently: true });
  sctx.imageSmoothingEnabled = false;
  sctx.clearRect(0, 0, natW, natH);
  sctx.drawImage(img, 0, 0, natW, natH);

  const scale = Math.min(1, 640 / natW);
  canvas.width = Math.max(1, Math.round(natW * scale));
  canvas.height = Math.max(1, Math.round(natH * scale));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(pickerSourceCanvas, 0, 0, canvas.width, canvas.height);
  $('#pickerImageBox')?.classList.remove('hidden');
  toast(`Image ready (${natW}×${natH}). Click any pixel to sample.`);
};

if ($('#pickerImageUpload')) $('#pickerImageUpload').accept = IMAGE_ACCEPT_ATTR;
$('#pickerImageBtn')?.addEventListener('click', () => $('#pickerImageUpload')?.click());
$('#closePickerImage')?.addEventListener('click', () => $('#pickerImageBox')?.classList.add('hidden'));
bindImageDropzone({
  zoneEl: $('#pickerImageBox'),
  inputEl: $('#pickerImageUpload'),
  acceptPastes: false,
  onImage: drawPickerImage,
  onError: msg => toast(msg || 'Unsupported image file.')
});
$('#pickerImageCanvas')?.addEventListener('click', e => {
  const canvas = e.currentTarget;
  const src = pickerSourceCanvas || canvas;
  const mapped = mapPointerToSourcePixel(e.clientX, e.clientY, canvas, src.width, src.height);
  if (!mapped) return;
  const d = src.getContext('2d', { willReadFrequently: true }).getImageData(mapped.x, mapped.y, 1, 1).data;
  const hex = rgbToHex({ r: d[0], g: d[1], b: d[2] });
  setPickerHex(hex);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  const cx = ((mapped.x + 0.5) / src.width) * canvas.width;
  const cy = ((mapped.y + 0.5) / src.height) * canvas.height;
  ctx.save();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#171717';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  toast(`Picked ${hex} at (${mapped.x}, ${mapped.y}).`);
});

function setPickerHex(hex) {
  const h = normalizeHex(hex);
  if (!h) return;
  const hsv = rgbToHsv(hexToRgb(h));
  picker.h = hsv.h;
  picker.s = hsv.s;
  picker.v = hsv.v;
  picker.x = clamp(1 - hsv.s / 100);
  picker.y = clamp(1 - hsv.v / 100);
  drawPicker();
}

$('#pickerCanvas').addEventListener('pointerdown', e => {
  const r = e.currentTarget.getBoundingClientRect();
  picker.x = clamp((e.clientX - r.left) / r.width);
  picker.y = clamp((e.clientY - r.top) / r.height);
  drawPicker();
});
$('#pickerCanvas').addEventListener('pointermove', e => {
  if (e.buttons !== 1) return;
  const r = e.currentTarget.getBoundingClientRect();
  picker.x = clamp((e.clientX - r.left) / r.width);
  picker.y = clamp((e.clientY - r.top) / r.height);
  drawPicker();
});
$('#pickerHue').addEventListener('input', e => { picker.h = Number(e.target.value); drawPicker(); });
$('#pickerHex').addEventListener('change', e => setPickerHex(e.target.value));
$('#pickerRgb').addEventListener('change', e => {
  const parts = e.target.value.split(',').map(v => Number(v.trim()));
  if (parts.length === 3 && parts.every(n => !Number.isNaN(n))) {
    setPickerHex(rgbToHex({ r: parts[0], g: parts[1], b: parts[2] }));
  } else toast('Enter RGB as: 49, 87, 213');
});
$('#pickerHsl').addEventListener('change', e => {
  const parts = e.target.value.replace(/[%°]/g, '').split(',').map(v => Number(v.trim()));
  if (parts.length === 3 && parts.every(n => !Number.isNaN(n))) {
    setPickerHex(rgbToHex(hslToRgb({ h: parts[0], s: parts[1], l: parts[2] })));
  } else toast('Enter HSL as: 229, 66%, 51%');
});
$('#pickerCopy').addEventListener('click', () => copy($('#pickerHex').value));

// 03 / Image Extractor + Pixel Eyedropper
const upload = $('#imageUpload');
if (upload) upload.accept = IMAGE_ACCEPT_ATTR;

function showExtractError(message) {
  const errEl = $('#extractError');
  if (errEl) {
    errEl.textContent = message;
    errEl.classList.remove('hidden');
  }
  toast(message);
}

function clearExtractError() {
  const errEl = $('#extractError');
  if (errEl) {
    errEl.textContent = '';
    errEl.classList.add('hidden');
  }
}

function runImageExtraction(showToast = true) {
  if (!state.image) return;
  const count = Number($('#extractCount')?.value || 5);
  const mood = $('#extractMood')?.value || 'colorful';
  const res = extractColors(state.image, count, mood);
  if (Array.isArray(res) && !res.length) {
    state.extractPalette = [];
    state.extractProportions = [];
    renderExtractedSwatches();
    return showExtractError('No opaque pixels found in this image.');
  }
  state.extractPalette = res.colors || [];
  state.extractProportions = res.proportions || [];
  renderExtractedSwatches();
  if (showToast && state.extractPalette.length) toast('Color extraction complete.');
}

function handleExtractedImage(decoded) {
  clearExtractError();
  state.image = decoded.img;
  state.imageMeta = decoded;
  $('#sourceImage').src = decoded.src;
  $('#imagePreviewWrap')?.classList.remove('hidden');
  $('#uploadZone')?.classList.add('hidden');
  if ($('#extractButton')) $('#extractButton').disabled = false;
  runImageExtraction(false);
  toast(`Image ready (${decoded.width}×${decoded.height}${decoded.note ? ' · ' + decoded.note : ''}).`);
}

bindImageDropzone({
  zoneEl: $('#uploadZone'),
  inputEl: upload,
  acceptPastes: false,
  onImage: handleExtractedImage,
  onError: showExtractError
});

bindImageDropzone({
  zoneEl: $('#imagePreviewWrap'),
  inputEl: null,
  acceptPastes: false,
  onImage: handleExtractedImage,
  onError: showExtractError
});

$('#removeImage').addEventListener('click', () => {
  state.image = null;
  state.imageMeta = null;
  if (upload) upload.value = '';
  clearExtractError();
  $('#imagePreviewWrap').classList.add('hidden');
  $('#uploadZone').classList.remove('hidden');
  $('#extractButton').disabled = true;
  $('#exportExtracted').disabled = true;
  $('#saveExtracted').disabled = true;
  $('#copyExtracted').disabled = true;
  $('#extractedSwatches').innerHTML = '<div class="empty-extract">Your extracted colors will appear here.</div>';
  $('#extractedProportions')?.classList.add('hidden');
  state.extractProportions = [];
  $('#extractStatus').textContent = 'WAITING FOR IMAGE';
});

['extractCount', 'extractMood'].forEach(id => {
  $('#' + id)?.addEventListener('change', () => {
    if (state.image) runImageExtraction(false);
  });
});

function renderExtractedSwatches() {
  $('#extractStatus').textContent = `${state.extractPalette.length} COLORS FOUND`;
  $('#extractedSwatches').innerHTML = state.extractPalette.map((c, idx) => {
    const val = formatColorValue(c, state.extractFormat);
    const pct = state.extractProportions?.[idx];
    const fg = rgbToHsl(hexToRgb(c)).l < 55 ? 'white' : '#171717';
    return `<button type="button" class="extracted-specimen" style="background:${c};color:${fg}" data-extract-copy="${escapeHtml(val)}" title="Click to copy ${escapeHtml(val)}">${pct ? `<span class="extracted-pct">${pct}%</span>` : ''}<strong>${escapeHtml(val)}</strong></button>`;
  }).join('');

  const propEl = $('#extractedProportions');
  if (propEl && state.extractProportions?.length === state.extractPalette.length && state.extractPalette.length) {
    propEl.classList.remove('hidden');
    propEl.innerHTML = state.extractPalette.map((c, idx) => {
      const pct = Math.max(1, state.extractProportions[idx] || 1);
      const fg = rgbToHsl(hexToRgb(c)).l < 55 ? '#fff' : '#171717';
      return `<div class="proportion-seg" style="flex:${pct};background:${c};color:${fg}" title="${c}: ${pct}%">${pct >= 6 ? `${pct}%` : ''}</div>`;
    }).join('');
  } else {
    propEl?.classList.add('hidden');
  }

  $('#saveExtracted').disabled = !state.extractPalette.length;
  $('#copyExtracted').disabled = !state.extractPalette.length;
  $('#exportExtracted').disabled = !state.extractPalette.length;
  $$('[data-extract-copy]').forEach(b => b.addEventListener('click', () => copy(b.dataset.extractCopy)));
  renderToolCodePanel('extractorCodePanel', state.extractPalette, state.extractFormat);
}
$('#extractFormat')?.addEventListener('change', e => {
  state.extractFormat = e.target.value;
  $('#copyExtracted').textContent = `Copy ${state.extractFormat}`;
  if (state.extractPalette.length) renderExtractedSwatches();
});

$('#sourceImage')?.addEventListener('click', e => {
  const natW = state.image?.naturalWidth || state.imageMeta?.width || state.image?.width || 0;
  const natH = state.image?.naturalHeight || state.imageMeta?.height || state.image?.height || 0;
  if (!state.image || !natW || !natH) return;
  const mapped = mapPointerToSourcePixel(e.clientX, e.clientY, e.currentTarget, natW, natH);
  if (!mapped || !mapped.inside) return;
  const canvas = document.createElement('canvas');
  canvas.width = natW;
  canvas.height = natH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(state.image, 0, 0, natW, natH);
  const d = ctx.getImageData(mapped.x, mapped.y, 1, 1).data;
  const hex = rgbToHex({ r: d[0], g: d[1], b: d[2] });
  if (!state.extractPalette.includes(hex)) {
    state.extractPalette = [hex, ...state.extractPalette].slice(0, 12);
    renderExtractedSwatches();
  }
  copy(hex);
  toast(`Sampled ${hex} (${colorName(hex)}) — copied.`);
});

function extractColors(img, k, mood) {
  const natW = Math.max(1, img.naturalWidth || img.width || 120);
  const natH = Math.max(1, img.naturalHeight || img.height || 120);
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
  const scale = Math.min(1, 120 / Math.max(natW, natH));
  canvas.width = Math.max(1, Math.round(natW * scale));
  canvas.height = Math.max(1, Math.round(natH * scale));
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data, pixels = [];
  for (let i = 0; i < data.length; i += 4 * 2) {
    if (data[i + 3] < 100) continue;
    pixels.push([data[i], data[i + 1], data[i + 2]]);
  }
  if (!pixels.length) return [];
  const centers = [];
  for (let i = 0; i < k; i++) centers.push([...pixels[Math.floor((i + .5) * pixels.length / k)]]);
  let counts = centers.map(() => 0);
  for (let iter = 0; iter < 10; iter++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (const p of pixels) {
      let bi = 0, bd = Infinity;
      centers.forEach((c, j) => {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
        if (d < bd) { bd = d; bi = j; }
      });
      sums[bi][0] += p[0]; sums[bi][1] += p[1]; sums[bi][2] += p[2]; sums[bi][3]++;
    }
    sums.forEach((s, i) => {
      counts[i] = s[3];
      if (s[3]) centers[i] = s.slice(0, 3).map(v => v / s[3]);
    });
  }
  const ranked = centers.map((c, i) => ({
    hex: rgbToHex({ r: c[0], g: c[1], b: c[2] }),
    hsl: rgbToHsl({ r: c[0], g: c[1], b: c[2] }),
    pct: Math.max(1, Math.round((counts[i] / pixels.length) * 100))
  }));
  if (mood === 'bright') ranked.sort((a, b) => (b.hsl.s * b.hsl.l) - (a.hsl.s * a.hsl.l));
  if (mood === 'muted') ranked.sort((a, b) => a.hsl.s - b.hsl.s);
  if (mood === 'deep') ranked.sort((a, b) => b.hsl.s - a.hsl.s);
  if (mood === 'dark') ranked.sort((a, b) => a.hsl.l - b.hsl.l);
  if (mood === 'colorful') ranked.sort((a, b) => b.hsl.s - a.hsl.s);
  if (mood === 'none') ranked.sort((a, b) => b.pct - a.pct);
  return { colors: ranked.map(x => x.hex), proportions: ranked.map(x => x.pct) };
}

$('#extractButton').addEventListener('click', () => {
  if (!state.image) return;
  runImageExtraction(true);
});
$('#copyExtracted').addEventListener('click', () => copy(state.extractPalette.map(c => formatColorValue(c, state.extractFormat)).join('\n')));

// 04 / Interactive Color Wheel
const svgNS = 'http://www.w3.org/2000/svg';
function polar(cx, cy, r, deg) {
  const a = (deg - 90) * Math.PI / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}
function wheelOffsets(mode, spread) {
  const delta = spread - 30;
  switch (mode) {
    case 'analogous': return [-spread, -spread / 2, 0, spread / 2, spread];
    case 'complementary': return [0, 180 + delta * 0.5];
    case 'split': return [0, 180 - spread, 180 + spread];
    case 'triad':
    case 'triadic': return [0, 120 + delta * 0.6, 240 - delta * 0.6];
    case 'square': return [0, 90 + delta * 0.45, 180, 270 - delta * 0.45];
    case 'compound': return [0, spread, 180 - spread, 180, 180 + spread, 360 - spread];
    case 'shades':
    case 'monochromatic': return [0, 0, 0, 0, 0];
    default: return [0, spread, 180, 270];
  }
}

let wheelHuePositions = [], wheelSatPositions = [], wheelHandleRefs = [], wheelSpokeRefs = [];
function drawWheel() {
  const svg = $('#colorWheelSvg');
  if (!svg) return;
  const lines = $('#wheelLines'), handles = $('#wheelHandles');
  lines.innerHTML = ''; handles.innerHTML = ''; wheelHandleRefs = []; wheelSpokeRefs = [];
  const base = normalizeHex($('#wheelHex').value) || $('#wheelBase').value;
  if (!base) return;
  const baseHsl = rgbToHsl(hexToRgb(base));
  const spreadVal = Number($('#wheelSpread')?.value || 30);
  const bh = baseHsl.h, mode = $('#wheelHarmony').value, offsets = wheelOffsets(mode, spreadVal);
  const wheelL = Number($('#wheelLightness')?.value || 52);
  const tonalStep = clamp(Math.round(spreadVal * 0.35), 4, 18);

  for (let deg = 0; deg < 360; deg += 2) {
    const p1 = polar(210, 210, 178, deg), p2 = polar(210, 210, 178, deg + 2);
    const wedge = document.createElementNS(svgNS, 'path');
    wedge.setAttribute('d', `M 210 210 L ${p1.x} ${p1.y} A 178 178 0 0 1 ${p2.x} ${p2.y} Z`);
    wedge.setAttribute('fill', `hsl(${deg} 100% 50%)`);
    lines.append(wedge);
  }
  const radialFade = document.createElementNS(svgNS, 'circle');
  radialFade.setAttribute('cx', 210); radialFade.setAttribute('cy', 210); radialFade.setAttribute('r', 178);
  radialFade.setAttribute('fill', 'url(#wheelFade)');
  lines.append(radialFade);

  wheelHuePositions = offsets.map(off => (bh + off + 360) % 360);
  wheelSatPositions = offsets.map((_, i) => {
    if (mode === 'shades' || mode === 'monochromatic') return Math.max(25, 85 - i * 12);
    return i === 0 ? clamp(baseHsl.s, 15, 100) : 78;
  });

  state.wheelPalette = wheelHuePositions.map((h, i) => {
    const s = wheelSatPositions[i];
    const l = mode === 'shades'
      ? clamp(wheelL - i * (tonalStep * 0.75), 14, 92)
      : mode === 'monochromatic'
        ? clamp(wheelL + (i - 2) * tonalStep, 12, 92)
        : wheelL;
    const hex = rgbToHex(hslToRgb({ h, s, l }));
    const markerRadius = clamp((s / 100) * 178, 12, 178);
    const p = polar(210, 210, markerRadius, h);

    const spoke = document.createElementNS(svgNS, 'line');
    spoke.setAttribute('x1', 210); spoke.setAttribute('y1', 210);
    spoke.setAttribute('x2', p.x); spoke.setAttribute('y2', p.y);
    spoke.setAttribute('stroke', 'rgba(23,23,23,0.45)');
    spoke.setAttribute('stroke-width', '1.5');
    handles.append(spoke);
    wheelSpokeRefs.push(spoke);

    const group = document.createElementNS(svgNS, 'g');
    group.setAttribute('class', 'wheel-handle');
    group.setAttribute('data-wheel-index', i);
    group.setAttribute('tabindex', '0');
    group.setAttribute('role', 'slider');
    group.setAttribute('aria-label', `Palette color ${i + 1}, hue ${Math.round(h)} degrees`);
    group.setAttribute('aria-valuemin', '0');
    group.setAttribute('aria-valuemax', '359');
    group.setAttribute('aria-valuenow', Math.round(h));
    const ring = document.createElementNS(svgNS, 'circle');
    ring.setAttribute('cx', p.x); ring.setAttribute('cy', p.y); ring.setAttribute('r', '15'); ring.setAttribute('fill', '#fff'); ring.setAttribute('opacity', '.95');
    const dot = document.createElementNS(svgNS, 'circle');
    dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); dot.setAttribute('r', '10.5'); dot.setAttribute('fill', hex); dot.setAttribute('stroke', '#171717'); dot.setAttribute('stroke-width', '2.5');
    group.append(ring, dot);
    handles.append(group);
    wheelHandleRefs.push({ group, ring, dot, radius: markerRadius });
    return hex;
  });

  const center = document.createElementNS(svgNS, 'circle');
  center.setAttribute('cx', 210); center.setAttribute('cy', 210); center.setAttribute('r', 4.5); center.setAttribute('fill', '#171717');
  handles.append(center);

  renderWheelPalette();
  $('#wheelModeLabel').textContent = mode.toUpperCase();
  const names = {
    custom: 'Custom hue & saturation positions', analogous: 'Neighboring hue positions', complementary: 'Opposite hues · 180°',
    split: 'Base hue + split complement', triadic: 'Three hues · 120° apart', square: 'Four hues · 90° apart',
    compound: 'Complementary neighbors', shades: 'One hue · decreasing lightness', monochromatic: 'One hue · varied saturation and lightness'
  };
  $('#wheelFormula').textContent = names[mode] || names.custom;
  $('#wheelDescription').textContent = 'Drag any marker anywhere inside the wheel: angle adjusts hue, distance from center adjusts saturation.';
}

function renderWheelPalette() {
  const wrap = $('#wheelPalette');
  if (!wrap) return;
  wrap.innerHTML = state.wheelPalette.map((c, i) => {
    const val = formatColorValue(c, state.wheelFormat);
    const fg = rgbToHsl(hexToRgb(c)).l < 55 ? 'white' : '#171717';
    return `
      <div class="wheel-specimen">
        <button class="wheel-color" style="background:${c};color:${fg}" data-wheel-color-index="${i}" title="Edit ${c}">
          <span>${escapeHtml(val)}</span>
        </button>
        <button type="button" class="wheel-copy-btn" style="color:${fg}" data-wheel-copy="${escapeHtml(val)}" title="Copy ${state.wheelFormat}" aria-label="Copy ${escapeHtml(val)}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>
        </button>
      </div>
    `;
  }).join('');
  $$('[data-wheel-copy]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); copy(b.dataset.wheelCopy); }));
  $$('[data-wheel-color-index]').forEach(b => b.addEventListener('click', () => {
    const i = Number(b.dataset.wheelColorIndex), input = document.createElement('input');
    input.type = 'color'; input.value = state.wheelPalette[i];
    input.addEventListener('input', () => {
      const hsl = rgbToHsl(hexToRgb(input.value));
      wheelHuePositions[i] = hsl.h;
      wheelSatPositions[i] = hsl.s;
      state.wheelPalette[i] = input.value.toUpperCase();
      if (i === 0) { $('#wheelBase').value = input.value; $('#wheelHex').value = input.value.toUpperCase(); }
      drawWheelFromCurrentPositions();
    });
    input.click();
  }));
  renderToolCodePanel('wheelCodePanel', state.wheelPalette, state.wheelFormat);
}
$('#wheelFormat')?.addEventListener('change', e => {
  state.wheelFormat = e.target.value;
  renderWheelPalette();
});

function drawWheelFromCurrentPositions() {
  wheelHandleRefs.forEach((ref, i) => {
    const h = wheelHuePositions[i];
    const s = wheelSatPositions[i] ?? 75;
    const radius = clamp((s / 100) * 178, 0, 178);
    ref.radius = radius;
    const p = polar(210, 210, radius, h);
    const old = rgbToHsl(hexToRgb(state.wheelPalette[i]));
    const hex = rgbToHex(hslToRgb({ h, s, l: old.l }));
    state.wheelPalette[i] = hex;
    [ref.ring, ref.dot].forEach(el => { el.setAttribute('cx', p.x); el.setAttribute('cy', p.y); });
    if (wheelSpokeRefs[i]) { wheelSpokeRefs[i].setAttribute('x2', p.x); wheelSpokeRefs[i].setAttribute('y2', p.y); }
    ref.dot.setAttribute('fill', hex);
    ref.group.setAttribute('aria-valuenow', Math.round(h));
  });
  renderWheelPalette();
}

function wheelPointerPolar(event) {
  const svg = $('#colorWheelSvg'), pt = svg.createSVGPoint();
  pt.x = event.clientX; pt.y = event.clientY;
  const p = pt.matrixTransform(svg.getScreenCTM().inverse());
  const dx = p.x - 210, dy = p.y - 210;
  const h = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
  const dist = Math.min(178, Math.hypot(dx, dy));
  const s = clamp((dist / 178) * 100, 0, 100);
  return { h, s };
}

let activeWheelIndex = null;
$('#colorWheelSvg')?.addEventListener('pointerdown', e => {
  const handle = e.target.closest('[data-wheel-index]');
  if (!handle) return;
  activeWheelIndex = Number(handle.dataset.wheelIndex);
  $('#colorWheelSvg').setPointerCapture(e.pointerId);
  e.preventDefault();
});
$('#colorWheelSvg')?.addEventListener('pointermove', e => {
  if (activeWheelIndex === null) return;
  const { h, s } = wheelPointerPolar(e), i = activeWheelIndex;
  const linked = $('#wheelLinked')?.checked && $('#wheelHarmony').value !== 'custom';
  const deltaH = h - wheelHuePositions[i];
  if (linked) {
    wheelHuePositions = wheelHuePositions.map(oh => (oh + deltaH + 360) % 360);
    if (!['shades', 'monochromatic'].includes($('#wheelHarmony').value)) {
      wheelSatPositions = wheelSatPositions.map(() => s);
    } else {
      wheelSatPositions[i] = s;
    }
  } else {
    wheelHuePositions[i] = h;
    wheelSatPositions[i] = s;
  }
  drawWheelFromCurrentPositions();
  const base = state.wheelPalette[0];
  $('#wheelBase').value = base;
  $('#wheelHex').value = base;
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(evt => $('#colorWheelSvg')?.addEventListener(evt, () => { activeWheelIndex = null; }));
$('#colorWheelSvg')?.addEventListener('keydown', e => {
  const handle = e.target.closest('[data-wheel-index]');
  if (!handle || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
  e.preventDefault();
  const i = Number(handle.dataset.wheelIndex), step = (e.shiftKey ? 10 : 1) * (e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1);
  const linked = $('#wheelLinked')?.checked && $('#wheelHarmony').value !== 'custom';
  if (linked) {
    wheelHuePositions = wheelHuePositions.map(oh => (oh + step + 360) % 360);
  } else {
    wheelHuePositions[i] = (wheelHuePositions[i] + step + 360) % 360;
  }
  drawWheelFromCurrentPositions();
  $('#wheelBase').value = state.wheelPalette[0];
  $('#wheelHex').value = state.wheelPalette[0];
});

$('#wheelHarmony').addEventListener('change', drawWheel);
$('#wheelBase').addEventListener('input', e => { $('#wheelHex').value = e.target.value.toUpperCase(); drawWheel(); });
$('#wheelHex').addEventListener('change', e => { const h = normalizeHex(e.target.value); if (h) { $('#wheelHex').value = h; $('#wheelBase').value = h; drawWheel(); } });
$('#wheelSpread').addEventListener('input', e => { $('#wheelSpreadOutput').textContent = e.target.value + '°'; drawWheel(); });
$('#wheelLightness')?.addEventListener('input', e => { $('#wheelLightnessOutput').textContent = e.target.value + '%'; drawWheel(); });
$('#wheelApply').addEventListener('click', drawWheel);

// 05 / Contrast Checker + CVD + Auto-Fix
function renderContrastFormats() {
  const wrap = $('#contrastFormats');
  if (!wrap) return;
  const pairs = [['FOREGROUND', ...Object.entries(colorFormats($('#foregroundColor').value))], ['BACKGROUND', ...Object.entries(colorFormats($('#backgroundColor').value))]];
  wrap.innerHTML = pairs.map(([role, ...entries]) => `<div class="contrast-format-group"><span>${role}</span>${entries.map(([k, v]) => `<button type="button" data-contrast-copy="${escapeHtml(v)}">${k}</button>`).join('')}</div>`).join('');
  $$('[data-contrast-copy]').forEach(b => b.addEventListener('click', () => copy(b.dataset.contrastCopy)));
}

function updateContrast() {
  const rawFg = ($('#foregroundColor')?.value || '#171717').toUpperCase();
  const rawBg = ($('#backgroundColor')?.value || '#F2C400').toUpperCase();
  const cvd = $('#contrastCvd')?.value || 'normal';
  const fg = cvd === 'normal' ? rawFg : simulateCvd(rawFg, cvd);
  const bg = cvd === 'normal' ? rawBg : simulateCvd(rawBg, cvd);
  const lFg = relativeLuminance(fg);
  const lBg = relativeLuminance(bg);
  const l1 = Math.max(lFg, lBg);
  const l2 = Math.min(lFg, lBg);
  const ratio = contrastRatio(fg, bg);
  const preview = $('#contrastPreview');
  if (preview) {
    preview.style.color = fg;
    preview.style.background = bg;
    preview.style.backgroundColor = bg;
  }
  if ($('#foregroundHex')) $('#foregroundHex').textContent = rawFg;
  if ($('#backgroundHex')) $('#backgroundHex').textContent = rawBg;
  const fgInput = $('#foregroundHexInput');
  const bgInput = $('#backgroundHexInput');
  if (fgInput && document.activeElement !== fgInput) {
    fgInput.value = rawFg;
    fgInput.classList.remove('is-invalid');
  }
  if (bgInput && document.activeElement !== bgInput) {
    bgInput.value = rawBg;
    bgInput.classList.remove('is-invalid');
  }
  if ($('#contrastRatio')) $('#contrastRatio').textContent = ratio.toFixed(2) + ':1';
  const formulaEl = $('#contrastFormulaBreakdown');
  if (formulaEl) {
    formulaEl.innerHTML = `<span class="formula-label">WCAG 2.x FORMULA</span><code>L₁ = ${l1.toFixed(3)}, L₂ = ${l2.toFixed(3)} → (${l1.toFixed(3)} + 0.05) / (${l2.toFixed(3)} + 0.05) = ${ratio.toFixed(2)}:1</code>${cvd !== 'normal' ? ` <span class="contrast-cvd-pill">${escapeHtml(cvd)}</span>` : ''}`;
  }
  [['aaNormal', 4.5], ['aaLarge', 3], ['aaaNormal', 7], ['aaaLarge', 4.5]].forEach(([id, req]) => {
    const el = $('#' + id);
    if (!el) return;
    const pass = ratio >= req;
    el.classList.toggle('pass', pass);
    el.classList.toggle('fail', !pass);
    const badge = el.querySelector('strong');
    if (badge) badge.textContent = pass ? 'PASS' : 'FAIL';
  });
  renderContrastFormats();
  renderToolCodePanel('contrastCodePanel', [rawFg, rawBg], 'HEX');
}

function fixContrastFor(targetRatio) {
  const fg = $('#foregroundColor').value, bg = $('#backgroundColor').value;
  if (contrastRatio(fg, bg) >= targetRatio) return toast(`Already meets ${targetRatio}:1.`);
  const fgHsl = rgbToHsl(hexToRgb(fg));
  const bgHsl = rgbToHsl(hexToRgb(bg));
  const dir = bgHsl.l > 50 ? -1 : 1;
  let best = fg;
  for (let step = 0; step <= 100; step++) {
    const candidateL = clamp(fgHsl.l + dir * step, 0, 100);
    const candidate = rgbToHex(hslToRgb({ h: fgHsl.h, s: fgHsl.s, l: candidateL }));
    if (contrastRatio(candidate, bg) >= targetRatio) {
      best = candidate;
      break;
    }
    if (step === 100) best = dir < 0 ? '#000000' : '#FFFFFF';
  }
  $('#foregroundColor').value = best;
  if ($('#foregroundHexInput')) $('#foregroundHexInput').value = best.toUpperCase();
  updateContrast();
  toast(`Foreground adjusted to ${best} for ${targetRatio}:1.`);
}

const bindContrastHexField = (textId, pickerId) => {
  const textEl = $(textId);
  const pickerEl = $(pickerId);
  if (!textEl || !pickerEl) return;
  const apply = commit => {
    const parsed = parseHexColor(textEl.value.trim());
    if (parsed) {
      textEl.classList.remove('is-invalid');
      pickerEl.value = parsed.hex6;
      if (commit) textEl.value = parsed.hex6;
      updateContrast();
      return true;
    }
    textEl.classList.add('is-invalid');
    if (commit) {
      textEl.value = pickerEl.value.toUpperCase();
      textEl.classList.remove('is-invalid');
      toast('Enter a valid HEX color (e.g. #171717).');
    }
    return false;
  };
  textEl.addEventListener('input', () => apply(false));
  textEl.addEventListener('change', () => apply(true));
  textEl.addEventListener('blur', () => apply(true));
};

['foregroundColor', 'backgroundColor'].forEach(id => $('#' + id).addEventListener('input', updateContrast));
bindContrastHexField('#foregroundHexInput', '#foregroundColor');
bindContrastHexField('#backgroundHexInput', '#backgroundColor');
$('#contrastCvd')?.addEventListener('change', updateContrast);
$('#fixAaButton')?.addEventListener('click', () => fixContrastFor(4.5));
$('#fixAaaButton')?.addEventListener('click', () => fixContrastFor(7));
$('#swapContrast').addEventListener('click', () => {
  const a = $('#foregroundColor').value;
  $('#foregroundColor').value = $('#backgroundColor').value;
  $('#backgroundColor').value = a;
  updateContrast();
});

// 06 / Color Converter
function convertColor() {
  const hex = normalizeHex($('#converterInput').value) || $('#converterColor').value;
  $('#converterInput').value = hex;
  $('#converterColor').value = hex;
  $('#converterPreview').style.background = hex;
  const values = Object.entries(colorFormats(hex));
  $('#conversionList').innerHTML = values.map(([label, val]) => `<div class="conversion-item"><label>${label}</label><div class="conversion-value">${val}</div><button data-copy-value="${escapeHtml(val)}">Copy ${label}</button></div>`).join('');
  $$('[data-copy-value]').forEach(b => b.addEventListener('click', () => copy(b.dataset.copyValue)));
  renderToolCodePanel('converterCodePanel', [hex], 'HEX');
}

// Close any modal when clicking outside its dialog box
$$('dialog.modal').forEach(modal => {
  modal.addEventListener('click', e => {
    const r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) {
      modal.close();
    }
  });
});
$('#convertButton').addEventListener('click', convertColor);
$('#converterColor').addEventListener('input', e => { $('#converterInput').value = e.target.value.toUpperCase(); convertColor(); });
$('#converterInput').addEventListener('change', convertColor);

// Specimen Cabinet + Collections
function syncCollectionControls() {
  const names = allCollectionNames();
  const select = $('#collectionFilter');
  if (select) {
    const prev = state.collectionFilter;
    select.innerHTML = `<option value="all">All collections</option>${names.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('')}`;
    select.value = names.includes(prev) ? prev : 'all';
    state.collectionFilter = select.value;
  }
  const datalist = $('#collectionSuggestions');
  if (datalist) {
    datalist.innerHTML = names.map(n => `<option value="${escapeHtml(n)}">`).join('');
  }
}

function renderCabinet() {
  updateCabinetCount();
  syncCollectionControls();
  const query = $('#cabinetSearch').value.toLowerCase();
  const items = state.cabinet.filter(x =>
    (state.filter === 'all' || x.type === state.filter) &&
    (state.collectionFilter === 'all' || x.collection === state.collectionFilter) &&
    (x.name + ' ' + (x.description || '') + ' ' + (x.collection || '') + ' ' + (x.colors || []).join(' ')).toLowerCase().includes(query)
  );
  const grid = $('#cabinetGrid');
  if (!items.length) {
    grid.innerHTML = `<div class="cabinet-empty"><div class="empty-mark"><span class="lumi-icon lumi-icon-lg" data-icon="palette" aria-hidden="true"></span></div><h2>${state.cabinet.length ? 'No specimens found.' : 'Your cabinet is waiting.'}</h2><p>${state.cabinet.length ? 'Try another search, collection or filter.' : 'Save a palette or a color from any tool and it will appear here.'}</p><a href="#generator" class="button button-dark"><span>Create your first palette</span><span class="lumi-icon lumi-icon-xs" data-icon="external" aria-hidden="true"></span></a></div>`;
    return;
  }
  grid.innerHTML = items.map(x => `
    <article class="saved-card" data-saved-id="${x.id}">
      <div class="saved-card-colors">${(x.colors || []).map(c => `<i style="background:${c}"></i>`).join('')}</div>
      <div class="saved-card-body">
        <small>${x.type === 'palette' ? 'PALETTE' : 'COLOR SPECIMEN'} / ${new Date(x.created).toLocaleDateString()}</small>
        ${x.collection ? `<div><span class="saved-card-collection">${escapeHtml(x.collection)}</span></div>` : ''}
        <h3>${escapeHtml(x.name)}</h3>
        <p>${escapeHtml(x.description || x.method || 'Collected in LUMICHROME.')}</p>
        <div class="saved-card-actions">
          <button data-card-load="${x.id}">${x.type === 'palette' ? 'Open' : 'Pick'}</button>
          <button data-card-copy="${x.id}">Copy</button>
          <button data-card-export="${x.id}">Export</button>
          <button data-card-delete="${x.id}">Delete</button>
        </div>
      </div>
    </article>
  `).join('');

  $$('[data-card-load]').forEach(b => b.addEventListener('click', () => {
    const x = state.cabinet.find(i => i.id === b.dataset.cardLoad);
    if (!x) return;
    if (x.type === 'palette') {
      state.palette = x.colors.map(hex => ({ hex, locked: false }));
      $('#baseColor').value = x.colors[0];
      $('#baseHex').value = x.colors[0];
      $('#paletteSize').value = String(x.colors.length);
      renderPalette();
      skipNextToolRandomize = true;
      location.hash = '#generator';
      toast(`${x.name} loaded into generator.`);
    } else {
      setPickerHex(x.colors[0]);
      skipNextToolRandomize = true;
      location.hash = '#picker';
      toast(`${x.name} loaded into picker.`);
    }
  }));
  $$('[data-card-copy]').forEach(b => b.addEventListener('click', () => {
    const x = state.cabinet.find(i => i.id === b.dataset.cardCopy);
    copy(x.colors.join('\n'));
  }));
  $$('[data-card-export]').forEach(b => b.addEventListener('click', () => {
    const x = state.cabinet.find(i => i.id === b.dataset.cardExport);
    state.exportColors = x.colors;
    $('#exportModal').showModal();
  }));
  $$('[data-card-delete]').forEach(b => b.addEventListener('click', () => {
    state.cabinet = state.cabinet.filter(i => i.id !== b.dataset.cardDelete);
    persist();
    renderCabinet();
    toast('Specimen deleted.');
  }));
}

$$('.cabinet-tab').forEach(b => b.addEventListener('click', () => {
  $$('.cabinet-tab').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  state.filter = b.dataset.filter;
  renderCabinet();
}));
$('#collectionFilter')?.addEventListener('change', e => { state.collectionFilter = e.target.value; renderCabinet(); });
$('#cabinetSearch').addEventListener('input', renderCabinet);
$('#newCollection').addEventListener('click', () => {
  const name = window.prompt('Enter a new collection name (e.g. Editorial 2026):');
  if (!name || !name.trim()) return;
  const clean = name.trim().slice(0, 36);
  if (!state.collections.includes(clean)) {
    state.collections.push(clean);
    persist();
  }
  state.collectionFilter = clean;
  renderCabinet();
  toast(`Collection "${clean}" ready.`);
});

// Save & Export modals
function openSave(target) {
  state.saveTarget = target;
  $('#saveName').value = target.defaultName || '';
  if ($('#saveCollection')) $('#saveCollection').value = state.collectionFilter !== 'all' ? state.collectionFilter : '';
  $('#saveDescription').value = '';
  syncCollectionControls();
  $('#saveModal').showModal();
}
$('#savePaletteButton').addEventListener('click', () => openSave({ type: 'palette', colors: state.palette.map(c => c.hex), method: $('#generationMethod').value, base: currentSettings().base, params: currentSettings(), defaultName: 'Untitled color study' }));
$('#pickerSave').addEventListener('click', () => openSave({ type: 'color', colors: [$('#pickerHex').value], defaultName: colorName($('#pickerHex').value) }));
$('#saveExtracted').addEventListener('click', () => openSave({ type: 'palette', colors: state.extractPalette, method: 'image-extraction', mood: $('#extractMood').value, defaultName: 'Image color study' }));
$('#saveWheelPalette').addEventListener('click', () => openSave({ type: 'palette', colors: state.wheelPalette, method: 'color-harmony', harmony: $('#wheelHarmony').value, defaultName: 'Harmony study' }));

$('#confirmSave').addEventListener('click', e => {
  e.preventDefault();
  if (!$('#saveName').value.trim()) return;
  const t = state.saveTarget;
  if (!t) return;
  const collection = ($('#saveCollection')?.value || '').trim();
  if (collection && !state.collections.includes(collection)) state.collections.push(collection);
  state.cabinet.unshift({
    id: crypto.randomUUID?.() || String(Date.now()),
    type: t.type,
    name: $('#saveName').value.trim(),
    collection,
    description: $('#saveDescription').value.trim(),
    colors: t.colors,
    method: t.method || '',
    metadata: t.params || { mood: t.mood, harmony: t.harmony },
    created: new Date().toISOString()
  });
  persist();
  $('#saveModal').close();
  state.saveTarget = null;
  toast('Saved to the Specimen Cabinet.');
  if (location.hash === '#cabinet') renderCabinet();
});

function closeExportPreview() {
  $('#exportPreviewPane')?.classList.add('hidden');
  $('#exportGroups')?.classList.remove('hidden');
  const img = $('#exportPreviewImg');
  if (img?.dataset.url) { URL.revokeObjectURL(img.dataset.url); delete img.dataset.url; }
  img?.classList.add('hidden');
  $('#exportPreviewCode')?.classList.add('hidden');
}

function openExportModal(colors) {
  state.exportColors = colors;
  closeExportPreview();
  $('#exportModal').showModal();
}

$('#exportPaletteButton').addEventListener('click', () => openExportModal(state.palette.map(c => c.hex)));
$('#exportWheelPalette')?.addEventListener('click', () => openExportModal(state.wheelPalette));
$('#exportExtracted')?.addEventListener('click', () => openExportModal(state.extractPalette));
$('#pickerExport')?.addEventListener('click', () => openExportModal([$('#pickerHex').value]));
$('#pickerExploreInspiration')?.addEventListener('click', () => {
  const liveHex = normalizeHex($('#pickerHex')?.value) || normalizeHex($('#pickerColorValue')?.textContent) || '#3157D5';
  skipNextToolRandomize = true;
  location.hash = `#inspiration?hex=${liveHex.replace(/^#/, '')}`;
});
$('#exportContrast')?.addEventListener('click', () => openExportModal([$('#foregroundColor').value, $('#backgroundColor').value]));
$('#exportConverted')?.addEventListener('click', () => openExportModal([$('#converterInput').value]));
$('#closeExport').addEventListener('click', () => { closeExportPreview(); $('#exportModal').close(); });
$('#exportPreviewClose')?.addEventListener('click', closeExportPreview);

let currentPreviewFormat = null;
$$('[data-export-preview]').forEach(b => b.addEventListener('click', async () => {
  const fmt = b.dataset.exportPreview;
  const colors = state.exportColors || state.palette.map(c => c.hex);
  const asset = buildExportAsset(fmt, colors, 'lumichrome-color-study');
  if (!asset) return toast('No colors to preview.');
  currentPreviewFormat = fmt;
  $('#exportPreviewTitle').textContent = `PREVIEW · ${asset.filename.toUpperCase()}`;
  $('#exportGroups').classList.add('hidden');
  $('#exportPreviewPane').classList.remove('hidden');

  const imgEl = $('#exportPreviewImg');
  const codeEl = $('#exportPreviewCode');
  const copyBtn = $('#exportPreviewCopy');

  if (asset.kind === 'text') {
    imgEl.classList.add('hidden');
    codeEl.classList.remove('hidden');
    codeEl.textContent = asset.text;
    copyBtn.classList.remove('hidden');
  } else {
    codeEl.classList.add('hidden');
    copyBtn.classList.toggle('hidden', asset.kind !== 'svg');
    const blob = await asset.getBlob();
    if (!blob) return toast('Preview not supported for this format.');
    if (imgEl.dataset.url) URL.revokeObjectURL(imgEl.dataset.url);
    const url = URL.createObjectURL(blob);
    imgEl.dataset.url = url;
    imgEl.src = url;
    imgEl.classList.remove('hidden');
  }
}));

$('#exportPreviewCopy')?.addEventListener('click', () => {
  if (!currentPreviewFormat) return;
  const asset = buildExportAsset(currentPreviewFormat, state.exportColors || state.palette.map(c => c.hex), 'lumichrome-color-study');
  if (asset?.text) copy(asset.text);
});

$('#exportPreviewDownload')?.addEventListener('click', () => {
  if (!currentPreviewFormat) return;
  exportPalette(currentPreviewFormat, state.exportColors || state.palette.map(c => c.hex), 'lumichrome-color-study');
  closeExportPreview();
  $('#exportModal').close();
  state.exportColors = null;
});

$$('[data-export]').forEach(b => b.addEventListener('click', () => {
  exportPalette(b.dataset.export, state.exportColors || state.palette.map(c => c.hex), 'lumichrome-color-study');
  closeExportPreview();
  $('#exportModal').close();
  state.exportColors = null;
}));

// Curated Palette Index
const LUMI_PRESETS = [
  { name: 'Signal / Primary', category: 'vibrant', note: 'A punchy primary palette for bold graphic systems.', colors: ['#F2C400', '#E94B35', '#2447D8', '#111111', '#F5F1E8'] },
  { name: 'Sunset Index', category: 'vibrant', note: 'Warm orange, coral and dusk violet.', colors: ['#F9A03F', '#F25C54', '#C94C8A', '#694E91', '#26345C'] },
  { name: 'Electric Garden', category: 'vibrant', note: 'High-energy greens with vivid violet accents.', colors: ['#D8F20A', '#13B67A', '#087E8B', '#4B3F9E', '#F45B69'] },
  { name: 'Mineral Archive', category: 'nature', note: 'Stone, clay, mineral blue and oxidized green.', colors: ['#D8C9B6', '#A66B4F', '#596D70', '#355C67', '#25343A'] },
  { name: 'Botanical Press', category: 'nature', note: 'Leaf greens, parchment and botanical ink.', colors: ['#243E32', '#557A55', '#A5B58A', '#D8CBA8', '#F1E9D2'] },
  { name: 'Quiet Neutrals', category: 'neutral', note: 'A flexible neutral system for editorial layouts.', colors: ['#F3EFE7', '#D8D0C3', '#A79D91', '#625D57', '#242321'] },
  { name: 'Soft Signal', category: 'neutral', note: 'Muted lavender, rose and cool grey.', colors: ['#E8DCE8', '#C7B4CC', '#A5AFC0', '#71818A', '#414B57'] },
  { name: 'Night Transmission', category: 'vibrant', note: 'Dark foundations with bright digital accents.', colors: ['#101820', '#1C3F60', '#2E86AB', '#F6AE2D', '#F26430'] },
  { name: 'Skin Tone Reference', category: 'skin', note: 'An inclusive illustrative range of skin-tone color references. These are color samples, not categories of beauty or identity.', colors: ['#F7DDC8', '#EFC5A4', '#DDA47D', '#B97855', '#87563F', '#59382D'] },
  { name: 'Warm Undertone Study', category: 'skin', note: 'Warm peach, golden, caramel and deep umber references.', colors: ['#F4D5B5', '#E8B98F', '#C98B61', '#A96843', '#75432F', '#43291F'] },
  { name: 'Cool Undertone Study', category: 'skin', note: 'Neutral and cool-leaning illustrative skin-tone references.', colors: ['#F0D8D0', '#DDB9AE', '#C79A91', '#A87875', '#795454', '#493638'] },
  { name: 'Deep Complexion Study', category: 'skin', note: 'A range of deep brown references with varied undertones.', colors: ['#9A654B', '#80513D', '#673F31', '#4E3028', '#39231F', '#241716'] },
  { name: 'Blue / Full Spectrum', category: 'family', note: 'A practical blue family from airy tint to midnight shade.', colors: ['#E6F2FA', '#B8D7EC', '#79AED0', '#397FAE', '#205477', '#102C45'] },
  { name: 'Red / Full Spectrum', category: 'family', note: 'Red tints, balanced mid-tones and deep oxblood shades.', colors: ['#F9E2DF', '#F2B6AE', '#E77D70', '#C94C48', '#8D292D', '#4D171F'] },
  { name: 'Green / Full Spectrum', category: 'family', note: 'A green scale moving from pale celadon to forest.', colors: ['#E5F0E4', '#BED7B8', '#8EB58D', '#588B65', '#315E48', '#183B30'] },
  { name: 'Violet / Full Spectrum', category: 'family', note: 'Lavender, orchid, violet and deep plum.', colors: ['#F0E9F7', '#D4C2E8', '#B092D0', '#8965B2', '#60417F', '#352448'] },
  { name: 'Neutral / Full Spectrum', category: 'family', note: 'A useful grey scale for interface and editorial contrast.', colors: ['#F4F3F0', '#DAD8D2', '#B6B3AB', '#85827A', '#514F4A', '#242321'] }
];

function renderCuratedPalettes(filter = 'all') {
  const grid = $('#curatedGrid');
  if (!grid) return;
  const items = LUMI_PRESETS.filter(p => filter === 'all' || p.category === filter);
  grid.innerHTML = items.map(p => `
    <article class="curated-card">
      <div class="curated-swatches">${p.colors.map(c => `<button type="button" class="curated-chip" style="background:${c}" data-copy-curated="${c}" aria-label="Copy ${c}" title="Copy ${c}"></button>`).join('')}</div>
      <div class="curated-card-body">
        <div>
          <span class="curated-category">${p.category === 'skin' ? 'REFERENCE RANGE' : p.category.toUpperCase()}</span>
          <h3>${p.name}</h3>
          <p>${p.note}</p>
        </div>
        <button class="curated-use" type="button" data-use-preset="${LUMI_PRESETS.indexOf(p)}">Use palette <span>↗</span></button>
      </div>
    </article>
  `).join('');
  $$('[data-use-preset]').forEach(b => b.addEventListener('click', () => {
    const p = LUMI_PRESETS[Number(b.dataset.usePreset)];
    state.palette = p.colors.map(hex => ({ hex, locked: false }));
    $('#baseColor').value = p.colors[0];
    $('#baseHex').value = p.colors[0];
    $('#paletteSize').value = String(p.colors.length);
    renderPalette();
    $('#specimenId').textContent = `LC / ${String(state.specimen++).padStart(3, '0')}`;
    skipNextToolRandomize = true;
    location.hash = '#generator';
    toast(`${p.name} loaded into the generator.`);
  }));
  $$('[data-copy-curated]').forEach(b => b.addEventListener('click', () => copy(b.dataset.copyCurated)));
}
$$('[data-palette-filter]').forEach(b => b.addEventListener('click', () => {
  $$('[data-palette-filter]').forEach(x => x.classList.toggle('active', x === b));
  renderCuratedPalettes(b.dataset.paletteFilter);
}));

// Custom logo upload
const logoInput = $('#logoUpload');
const resetLogoBtn = $('#resetLogo');
$('#editLogo')?.addEventListener('click', () => logoInput.click());
resetLogoBtn?.addEventListener('click', () => {
  localStorage.removeItem('lumichrome-custom-logo');
  $('#brandLogo').src = 'assets/lumichrome-mark.svg';
  $$('.footer-brand img').forEach(img => { img.src = 'assets/lumichrome-mark.svg'; });
  resetLogoBtn.classList.add('hidden');
  renderFancyCard($('#pickerHex').value);
  toast('Default LUMICHROME logo restored.');
});
logoInput?.addEventListener('change', () => {
  const file = logoInput.files?.[0];
  if (!file) return;
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type)) return toast('Choose PNG, JPG, WebP or SVG.');
  if (file.size > 500 * 1024) return toast('Logo must be smaller than 500 KB.');
  const reader = new FileReader();
  reader.onload = () => {
    const data = String(reader.result);
    try {
      localStorage.setItem('lumichrome-custom-logo', data);
      $('#brandLogo').src = data;
      $$('.footer-brand img').forEach(img => img.src = data);
      resetLogoBtn?.classList.remove('hidden');
      renderFancyCard($('#pickerHex').value);
      toast('Custom logo applied in this browser.');
    } catch { toast('Logo could not be saved. Try a smaller image.'); }
  };
  reader.readAsDataURL(file);
});
const savedLogo = localStorage.getItem('lumichrome-custom-logo');
if (savedLogo) {
  $('#brandLogo').src = savedLogo;
  $$('.footer-brand img').forEach(img => img.src = savedLogo);
  resetLogoBtn?.classList.remove('hidden');
}

// Science & Psychology Lab initialization
scienceApi = initScienceLab({
  getActivePalette: () => state.palette.map(c => c.hex),
  onCopy: copy,
  onLoadPalette: (colors, label) => {
    state.palette = colors.map(hex => ({ hex, locked: false }));
    $('#baseColor').value = colors[0];
    $('#baseHex').value = colors[0];
    $('#paletteSize').value = String(colors.length);
    renderPalette();
    skipNextToolRandomize = true;
    location.hash = '#generator';
    toast(`${label} loaded into the generator.`);
  },
  onSaveColor: (hex, title) => openSave({ type: 'color', colors: [hex], defaultName: title })
});

// Colour Mixer Studio initialization
blenderApi = initColorBlender({
  openSave,
  openExportModal,
  toast,
  copy
});

// Palette Library initialization
initPaletteLibrary({
  copy,
  toast,
  openSave,
  openExportModal,
  onLoadToGenerator: (colors, name) => {
    state.palette = colors.map(hex => ({ hex, locked: false }));
    $('#baseColor').value = colors[0];
    $('#baseHex').value = colors[0];
    $('#paletteSize').value = String(colors.length);
    renderPalette();
    $('#specimenId').textContent = `LC / ${String(state.specimen++).padStart(3, '0')}`;
    skipNextToolRandomize = true;
    location.hash = '#generator';
    toast(`Loaded "${name}" into Palette Generator.`);
  },
  onLoadToBlender: (colors, name) => {
    if (blenderApi?.loadPalette(colors, name)) {
      skipNextToolRandomize = true;
      location.hash = '#blender';
    }
  },
  onLoadToGradient: (colors, name) => {
    if (gradientApi?.loadPalette(colors, name)) {
      skipNextToolRandomize = true;
      location.hash = '#gradient';
    }
  }
});

// Gradient Studio initialization
gradientApi = initGradientStudio({
  openSave,
  toast,
  copy,
  getCabinet: () => state.cabinet,
  onOpenInStudio: () => {
    skipNextToolRandomize = true;
    location.hash = '#gradient';
  }
});

// Color Shades Index initialization
initColorShades({
  copy,
  openSave,
  onOpenInPicker: hex => {
    setPickerHex(hex);
    skipNextToolRandomize = true;
    location.hash = '#picker';
    toast(`Opened ${hex} in Color Picker.`);
  }
});

// Duo Archive (Colour Pairings) initialization
pairingsApi = initColourPairings({
  copy,
  toast,
  openSave,
  openExportModal,
  onLoadToGenerator: (colors, name) => {
    state.palette = colors.map(hex => ({ hex, locked: false }));
    $('#baseColor').value = colors[0];
    $('#baseHex').value = colors[0];
    $('#paletteSize').value = String(colors.length);
    renderPalette();
    $('#specimenId').textContent = `LC / ${String(state.specimen++).padStart(3, '0')}`;
    skipNextToolRandomize = true;
    location.hash = '#generator';
    toast(`Loaded "${name}" into Palette Generator.`);
  },
  onLoadToBlender: (colors, name) => {
    if (blenderApi?.loadPalette(colors, name)) {
      skipNextToolRandomize = true;
      location.hash = '#blender';
    }
  },
  onLoadToGradient: (colors, name) => {
    if (gradientApi?.loadPalette(colors, name)) {
      skipNextToolRandomize = true;
      location.hash = '#gradient';
    }
  }
});

// Color Intelligence initialization
intelApi = initColorIntelligence({
  copy,
  toast,
  openSave,
  openExportModal,
  onLoadToGenerator: (colors, name) => {
    state.palette = colors.map(hex => ({ hex, locked: false }));
    $('#baseColor').value = colors[0];
    $('#baseHex').value = colors[0];
    $('#paletteSize').value = String(colors.length);
    renderPalette();
    skipNextToolRandomize = true;
    location.hash = '#generator';
    toast(`Loaded "${name}" into Palette Generator.`);
  }
});

// Color Inspiration initialization
inspirationApi = initColorInspiration({
  copy,
  toast,
  openSave,
  onLoadToGenerator: (colors, name) => {
    state.palette = colors.map(hex => ({ hex, locked: false }));
    $('#baseColor').value = colors[0];
    $('#baseHex').value = colors[0];
    $('#paletteSize').value = String(colors.length);
    renderPalette();
    skipNextToolRandomize = true;
    location.hash = '#generator';
    toast(`Loaded "${name}" into Palette Generator.`);
  }
});

// Color Learning Lab initialization
learningApi = initColorLearningLab({ copy, toast });
knowledgeApi = initKnowledgeBase();

// 3-Mode Generator Switcher + Organic & Scale Mode Controllers
const organicState = {
  anchors: [
    { x: 0.16, y: 0.24, hex: '#3157D5' },
    { x: 0.52, y: 0.72, hex: '#F5C400' },
    { x: 0.84, y: 0.28, hex: '#D94E34' }
  ],
  selected: 0
};

function hexToAnchorCoords(hex) {
  const clean = normalizeHex(hex) || '#3157D5';
  const ok = rgbToOklch(hexToRgb(clean));
  return {
    x: clamp((ok.h || 0) / 360, 0.05, 0.95),
    y: clamp((0.92 - ok.L) / 0.72, 0.06, 0.94),
    hex: clean
  };
}

function coordsToAnchorHex(x, y, refHex = null) {
  const prevOk = refHex ? rgbToOklch(hexToRgb(refHex)) : null;
  const C = clamp(prevOk && prevOk.C > 0.05 ? prevOk.C : 0.17, 0.08, 0.27);
  const h = clamp(x, 0, 1) * 360;
  const L = clamp(0.92 - clamp(y, 0, 1) * 0.72, 0.16, 0.92);
  return gamutMapOklch(L, C, h).hex;
}

function randomizeOrganicAnchors(keepPrimaryBase = false) {
  const countAnchors = organicState.anchors.length || 3;
  organicState.anchors = Array.from({ length: countAnchors }, (_, i) => {
    if (i === 0 && keepPrimaryBase) {
      const base = normalizeHex($('#baseHex')?.value) || organicState.anchors[0]?.hex || '#3157D5';
      return hexToAnchorCoords(base);
    }
    const x = 0.08 + Math.random() * 0.84;
    const y = 0.1 + Math.random() * 0.8;
    return { x, y, hex: coordsToAnchorHex(x, y) };
  });
}

function runOrganicMode(skipAnchorRebuild = false) {
  const count = Number($('#paletteSize')?.value || 5);
  const distribution = $('#organicDistSelect')?.value || 'sinusoidal';
  const arc = Number($('#organicArcRange')?.value || 22) / 100;
  const hueShift = Number($('#organicHueShift')?.value || 0);
  const closedLoop = Boolean($('#organicClosedLoop')?.checked);
  const res = generateOrganicPalette({
    anchors: organicState.anchors,
    count,
    distribution,
    closedLoop,
    hueShift,
    arc
  });

  // Render interactive Hue x Lightness perceptual field + curve
  const canvas = $('#organicCanvasBg');
  const layer = $('#organicAnchorsLayer');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const hueGrad = ctx.createLinearGradient(0, 0, w, 0);
    [0, 60, 120, 180, 240, 300, 360].forEach((deg, idx, arr) => {
      hueGrad.addColorStop(idx / (arr.length - 1), `hsl(${deg}, 78%, 54%)`);
    });
    ctx.globalAlpha = 0.44;
    ctx.fillStyle = hueGrad;
    ctx.fillRect(0, 0, w, h);

    const lightGrad = ctx.createLinearGradient(0, 0, 0, h);
    lightGrad.addColorStop(0, 'rgba(255,255,255,0.62)');
    lightGrad.addColorStop(0.5, 'rgba(128,128,128,0)');
    lightGrad.addColorStop(1, 'rgba(10,12,16,0.72)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = lightGrad;
    ctx.fillRect(0, 0, w, h);

    // Curve path & intermediate sample dots
    if (res.points.length >= 2) {
      ctx.beginPath();
      res.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x * w, pt.y * h);
        else ctx.lineTo(pt.x * w, pt.y * h);
      });
      if (closedLoop) ctx.closePath();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      res.points.forEach(pt => {
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = pt.hex;
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
    }
  }

  if (layer && !skipAnchorRebuild) {
    layer.innerHTML = organicState.anchors.map((a, i) => `
      <button type="button" class="organic-anchor-node${i === organicState.selected ? ' is-selected' : ''}" data-org-idx="${i}" style="left:${a.x * 100}%;top:${a.y * 100}%;background:${a.hex}" aria-label="Anchor ${i + 1} (${a.hex})"></button>
    `).join('');
    layer.querySelectorAll('.organic-anchor-node').forEach(btn => {
      btn.addEventListener('pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        const idx = Number(btn.dataset.orgIdx);
        organicState.selected = idx;
        layer.querySelectorAll('.organic-anchor-node').forEach((n, ni) => n.classList.toggle('is-selected', ni === idx));
        const wrap = $('#organicCanvasWrap');
        btn.setPointerCapture?.(e.pointerId);
        const onMove = mv => {
          const r = wrap.getBoundingClientRect();
          const nx = clamp((mv.clientX - r.left) / r.width, 0.04, 0.96);
          const ny = clamp((mv.clientY - r.top) / r.height, 0.04, 0.96);
          const nextHex = coordsToAnchorHex(nx, ny, organicState.anchors[idx].hex);
          organicState.anchors[idx].x = nx;
          organicState.anchors[idx].y = ny;
          organicState.anchors[idx].hex = nextHex;
          btn.style.left = `${nx * 100}%`;
          btn.style.top = `${ny * 100}%`;
          btn.style.background = nextHex;
          if (idx === 0) {
            if ($('#baseColor')) $('#baseColor').value = nextHex;
            if ($('#baseHex')) $('#baseHex').value = nextHex;
            syncBaseSliders(nextHex);
          }
          runOrganicMode(true);
        };
        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          pushGenHistory(state.palette);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });
    });
  }

  const list = $('#organicAnchorList');
  if (list) {
    if (skipAnchorRebuild && list.children.length === organicState.anchors.length) {
      organicState.anchors.forEach((a, i) => {
        const row = list.children[i];
        if (!row) return;
        const inp = row.querySelector('[data-org-col]');
        const span = row.querySelector('span');
        if (inp && document.activeElement !== inp) inp.value = a.hex;
        if (span) span.textContent = `Anchor ${i + 1} · ${a.hex}`;
      });
    } else {
      list.innerHTML = organicState.anchors.map((a, i) => `
        <div class="organic-anchor-row">
          <input type="color" value="${a.hex}" data-org-col="${i}" aria-label="Anchor ${i + 1} color">
          <span>Anchor ${i + 1} · ${a.hex}</span>
          ${organicState.anchors.length > 2 ? `<button type="button" class="tiny-action" data-org-del="${i}">Remove</button>` : ''}
        </div>
      `).join('');
      list.querySelectorAll('[data-org-col]').forEach(inp => inp.addEventListener('input', e => {
        const idx = Number(inp.dataset.orgCol);
        const coords = hexToAnchorCoords(e.target.value);
        organicState.anchors[idx] = coords;
        const node = $('#organicAnchorsLayer')?.querySelector(`[data-org-idx="${idx}"]`);
        if (node) {
          node.style.left = `${coords.x * 100}%`;
          node.style.top = `${coords.y * 100}%`;
          node.style.background = coords.hex;
        }
        runOrganicMode(true);
      }));
      list.querySelectorAll('[data-org-del]').forEach(b => b.addEventListener('click', () => {
        organicState.anchors.splice(Number(b.dataset.orgDel), 1);
        runOrganicMode();
      }));
    }
  }

  state.palette = res.colors.map(hex => ({ hex, locked: false }));
  if (!skipAnchorRebuild) pushGenHistory(state.palette);
  renderPalette();
  syncGenMethodBadge();
  if ($('#formulaText')) $('#formulaText').textContent = `Poline-inspired OKLCH (${distribution})`;
  if ($('#formulaDescription')) $('#formulaDescription').textContent = 'Spatial anchor interpolation across polar OKLCH coordinates.';
}

function runScaleMode() {
  const s = currentSettings();
  const steps = Number($('#scaleStepsRange')?.value || 9);
  const lightestL = Number($('#scaleLightestRange')?.value || 96) / 100;
  const darkestL = Number($('#scaleDarkestRange')?.value || 16) / 100;
  const hueShift = Number($('#scaleHueShift')?.value || 0);
  const satCurve = Number($('#scaleSatCurve')?.value || 0) / 100;
  const lightCurve = Number($('#scaleLightCurve')?.value || 0) / 100;
  const { scale } = generateColorScale({ baseHex: s.base, steps, lightestL, darkestL, hueShift, satCurve, lightCurve });
  state.palette = scale.map(item => ({ hex: item.hex, locked: item.isBase }));
  pushGenHistory(state.palette);
  renderPalette();
  syncGenMethodBadge();
  $('#formulaText').textContent = `Perceptual Scale (${steps} steps · base preserved)`;
  $('#formulaDescription').textContent = 'Smooth OKLCH lightness & chroma ramp anchored on your exact base colour.';
}

$$('[data-gen-mode]').forEach(btn => btn.addEventListener('click', () => {
  activeGenMode = btn.dataset.genMode;
  $$('[data-gen-mode]').forEach(b => {
    const active = b === btn;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
  $('#genModeHarmony')?.classList.toggle('hidden', activeGenMode !== 'harmony');
  $('#genModeOrganic')?.classList.toggle('hidden', activeGenMode !== 'organic');
  $('#genModeScale')?.classList.toggle('hidden', activeGenMode !== 'scale');
  $('#genSizeField')?.classList.toggle('hidden', activeGenMode === 'scale');
  if (activeGenMode === 'organic') runOrganicMode();
  else if (activeGenMode === 'scale') runScaleMode();
  else generate(true);
}));

$('#organicAddAnchor')?.addEventListener('click', () => {
  if (organicState.anchors.length >= 6) return toast('Maximum 6 anchors.');
  const hex = rgbToHex({ r: Math.random() * 255, g: Math.random() * 255, b: Math.random() * 255 });
  organicState.anchors.push({ x: 0.2 + Math.random() * 0.6, y: 0.2 + Math.random() * 0.6, hex });
  runOrganicMode();
});
$('#organicRandomBtn')?.addEventListener('click', () => {
  randomizeOrganicAnchors(false);
  runOrganicMode();
});
$('#organicResetBtn')?.addEventListener('click', () => {
  organicState.anchors = [
    hexToAnchorCoords(currentSettings().base),
    hexToAnchorCoords('#F5C400'),
    hexToAnchorCoords('#D94E34')
  ];
  runOrganicMode();
});
['organicDistSelect', 'organicArcRange', 'organicHueShift', 'organicClosedLoop'].forEach(id => $('#' + id)?.addEventListener('input', () => {
  if ($('#organicArcOut')) $('#organicArcOut').textContent = `${$('#organicArcRange').value}%`;
  if ($('#organicHueOut')) $('#organicHueOut').textContent = `${$('#organicHueShift').value}°`;
  if (activeGenMode === 'organic') runOrganicMode();
}));
['scaleStepsRange', 'scaleLightestRange', 'scaleDarkestRange', 'scaleHueShift', 'scaleSatCurve', 'scaleLightCurve'].forEach(id => $('#' + id)?.addEventListener('input', () => {
  if ($('#scaleStepsOut')) $('#scaleStepsOut').textContent = $('#scaleStepsRange').value;
  if ($('#scaleLightestOut')) $('#scaleLightestOut').textContent = `${$('#scaleLightestRange').value}%`;
  if ($('#scaleDarkestOut')) $('#scaleDarkestOut').textContent = `${$('#scaleDarkestRange').value}%`;
  if ($('#scaleHueOut')) $('#scaleHueOut').textContent = `${$('#scaleHueShift').value}°`;
  if ($('#scaleSatOut')) $('#scaleSatOut').textContent = `${$('#scaleSatCurve').value}%`;
  if ($('#scaleLightCurveOut')) $('#scaleLightCurveOut').textContent = `${$('#scaleLightCurve').value}%`;
  if (activeGenMode === 'scale') runScaleMode();
}));
$('#copyScaleExportBtn')?.addEventListener('click', () => {
  const s = currentSettings();
  const { scale } = generateColorScale({
    baseHex: s.base,
    steps: Number($('#scaleStepsRange')?.value || 9),
    lightestL: Number($('#scaleLightestRange')?.value || 96) / 100,
    darkestL: Number($('#scaleDarkestRange')?.value || 16) / 100,
    hueShift: Number($('#scaleHueShift')?.value || 0),
    satCurve: Number($('#scaleSatCurve')?.value || 0) / 100,
    lightCurve: Number($('#scaleLightCurve')?.value || 0) / 100
  });
  copy(exportScaleCode($('#scaleExportFmt')?.value || 'css', scale, colorName(s.base)));
});

// Initial state (randomized base colors on boot; navigate() also randomizes on tool entry)
painterLabApi = initPaintersLab({
  copy,
  toast,
  openSave,
  openExportModal,
  getToolPalettes: () => {
    const out = [];
    if (state.palette?.length) out.push({ name: 'Current Palette Generator', source: 'Palette Generator', colors: state.palette.map(c => c.hex) });
    if (state.extractPalette?.length) out.push({ name: 'Extracted Image Palette', source: 'Image Extractor', colors: [...state.extractPalette] });
    if (state.wheelPalette?.length) out.push({ name: 'Current Color Wheel Study', source: 'Color Wheel', colors: [...state.wheelPalette] });
    if (state.cabinet?.length) {
      for (const item of state.cabinet) {
        if (Array.isArray(item.colors) && item.colors.length) {
          out.push({ name: item.name || 'Saved Study', source: 'Specimen Cabinet', colors: [...item.colors] });
        }
      }
    }
    return out;
  },
  navigateTo: hash => {
    skipNextToolRandomize = true;
    location.hash = hash;
  }
});
applyToolThumbnails();
renderCuratedPalettes();
randomizeToolEntry('generator');
randomizeToolEntry('picker');
randomizeToolEntry('wheel');
randomizeToolEntry('contrast');
randomizeToolEntry('converter');
renderCabinet();
scienceApi?.randomize?.();
initHomeExperience({ copy });
navigate();
hydrateIcons();
observeIcons();
preloadIcons();
