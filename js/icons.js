/* ============================================================
   LUMICHROME — Centralized SVG Icon Loader & Registry
   Loads individually replaceable 24x24 currentColor SVG files
   from assets/icons/<category>/<name>.svg with in-memory caching.
   ============================================================ */

export const ICON_PATHS = {
  // Navigation
  home: 'assets/icons/navigation/home.svg',
  library: 'assets/icons/navigation/library.svg',
  tools: 'assets/icons/navigation/tools.svg',
  cabinet: 'assets/icons/navigation/cabinet.svg',
  about: 'assets/icons/navigation/about.svg',
  info: 'assets/icons/navigation/about.svg',

  // Color
  wheel: 'assets/icons/color/wheel.svg',
  eyedropper: 'assets/icons/color/eyedropper.svg',
  picker: 'assets/icons/color/picker.svg',
  dropper: 'assets/icons/color/dropper.svg',
  hue: 'assets/icons/color/hue.svg',
  saturation: 'assets/icons/color/saturation.svg',
  lightness: 'assets/icons/color/lightness.svg',
  contrast: 'assets/icons/color/contrast.svg',
  spectrum: 'assets/icons/color/spectrum.svg',

  // Palette
  palette: 'assets/icons/palette/palette.svg',
  generate: 'assets/icons/palette/generate.svg',
  shuffle: 'assets/icons/palette/shuffle.svg',
  harmony: 'assets/icons/palette/harmony.svg',
  lock: 'assets/icons/palette/lock.svg',
  unlock: 'assets/icons/palette/unlock.svg',
  'add-color': 'assets/icons/palette/add-color.svg',
  'remove-color': 'assets/icons/palette/remove-color.svg',
  swap: 'assets/icons/palette/swap.svg',
  edit: 'assets/icons/actions/edit.svg',

  // Editing
  drag: 'assets/icons/editing/drag.svg',
  image: 'assets/icons/editing/image.svg',

  // Actions
  copy: 'assets/icons/actions/copy.svg',
  delete: 'assets/icons/actions/delete.svg',
  save: 'assets/icons/actions/save.svg',
  import: 'assets/icons/actions/import.svg',
  upload: 'assets/icons/actions/upload.svg',
  share: 'assets/icons/actions/share.svg',
  search: 'assets/icons/actions/search.svg',
  undo: 'assets/icons/actions/undo.svg',
  redo: 'assets/icons/actions/redo.svg',
  reset: 'assets/icons/actions/reset.svg',
  settings: 'assets/icons/actions/settings.svg',
  history: 'assets/icons/actions/history.svg',

  // Gradient
  linear: 'assets/icons/gradient/linear.svg',
  radial: 'assets/icons/gradient/radial.svg',
  angular: 'assets/icons/gradient/angular.svg',
  conic: 'assets/icons/gradient/conic.svg',
  warp: 'assets/icons/gradient/warp.svg',
  mesh: 'assets/icons/gradient/mesh.svg',
  layers: 'assets/icons/gradient/layers.svg',
  stop: 'assets/icons/gradient/stop.svg',

  // Export
  css: 'assets/icons/export/css.svg',
  scss: 'assets/icons/export/scss.svg',
  tailwind: 'assets/icons/export/tailwind.svg',
  svg: 'assets/icons/export/svg.svg',
  png: 'assets/icons/export/png.svg',
  jpg: 'assets/icons/export/jpg.svg',
  download: 'assets/icons/export/download.svg',

  // Accessibility
  wcag: 'assets/icons/accessibility/wcag.svg',
  cvd: 'assets/icons/accessibility/cvd.svg',
  warning: 'assets/icons/accessibility/warning.svg',

  // Tools
  'tool-extractor': 'assets/icons/tools/extractor.svg',
  'tool-converter': 'assets/icons/tools/converter.svg',
  'tool-blender': 'assets/icons/tools/blender.svg',
  'tool-gradient': 'assets/icons/tools/gradient.svg',
  'tool-pairings': 'assets/icons/tools/pairings.svg',

  // Interface
  expand: 'assets/icons/interface/expand.svg',
  collapse: 'assets/icons/interface/collapse.svg',
  close: 'assets/icons/interface/close.svg',
  plus: 'assets/icons/interface/plus.svg',
  minus: 'assets/icons/interface/minus.svg',
  check: 'assets/icons/interface/check.svg',
  arrow: 'assets/icons/interface/arrow.svg',
  'arrow-left': 'assets/icons/interface/arrow-left.svg',
  'arrow-right': 'assets/icons/interface/arrow-right.svg',
  'arrow-up': 'assets/icons/interface/arrow-up.svg',
  'chevron-down': 'assets/icons/interface/chevron-down.svg',
  'chevron-right': 'assets/icons/interface/chevron-right.svg',
  external: 'assets/icons/interface/external.svg',
  'light-theme': 'assets/icons/interface/light-theme.svg',
  'dark-theme': 'assets/icons/interface/dark-theme.svg',
  menu: 'assets/icons/interface/menu.svg',
  eye: 'assets/icons/interface/eye.svg',
  'eye-off': 'assets/icons/interface/eye-off.svg',
  pin: 'assets/icons/interface/pin.svg',
  'zoom-in': 'assets/icons/interface/zoom-in.svg',
  'zoom-out': 'assets/icons/interface/zoom-out.svg'
};

const svgCache = new Map();
const svgSyncCache = new Map();
let autoObserver = null;

export async function fetchIconSvg(name) {
  const path = ICON_PATHS[name];
  if (!path) return '';
  if (svgSyncCache.has(name)) return svgSyncCache.get(name);
  if (svgCache.has(name)) return svgCache.get(name);
  const url = new URL(`../${path}`, import.meta.url).href;
  const promise = fetch(url)
    .then(r => (r.ok ? r.text() : ''))
    .then(txt => {
      if (txt) svgSyncCache.set(name, txt);
      return txt;
    })
    .catch(() => '');
  svgCache.set(name, promise);
  return promise;
}

export async function preloadIcons(names = Object.keys(ICON_PATHS)) {
  await Promise.all(names.map(n => fetchIconSvg(n)));
}

export function iconSlot(name, size = 'sm', extraClass = '') {
  const cls = `lumi-icon lumi-icon-${size}${extraClass ? ' ' + extraClass : ''}`;
  const inline = svgSyncCache.get(name) || '';
  return `<span class="${cls}" data-icon="${name}"${inline ? ` data-icon-loaded="${name}"` : ''} aria-hidden="true">${inline}</span>`;
}

export function hydrateIcons(root = document) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  const slots = root.querySelectorAll('[data-icon]');
  slots.forEach(async slot => {
    const name = slot.dataset.icon;
    if (!name || slot.dataset.iconLoaded === name) return;
    const svg = await fetchIconSvg(name);
    if (svg && slot.dataset.icon === name) {
      slot.innerHTML = svg;
      slot.dataset.iconLoaded = name;
    }
  });
}

export function observeIcons(root = document.body) {
  if (autoObserver || typeof MutationObserver === 'undefined' || !root) return;
  autoObserver = new MutationObserver(mutations => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.hasAttribute?.('data-icon') || node.querySelector?.('[data-icon]')) {
          hydrateIcons(node.hasAttribute?.('data-icon') ? node.parentElement || document : node);
        }
      }
    }
  });
  autoObserver.observe(root, { childList: true, subtree: true });
}
