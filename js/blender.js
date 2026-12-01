import {
  clamp,
  normalizeHex,
  hexToRgb,
  rgbToHex,
  rgbToHsl,
  colorName,
  colorFormats,
  randomHex
} from './color.js';
import {
  BLENDER_MIN_STEPS,
  BLENDER_MAX_STEPS,
  EASINGS,
  INTERPOLATION_SPACES,
  interpolateColor,
  buildBlendedStops,
  encodeBlenderShareUrl,
  decodeBlenderShareUrl
} from './blender-math.js';
import { escapeHtml, generateCodeSnippet, downloadBlob } from './export.js';
import { UI_ICONS as ICONS } from './assets.js';

const DEFAULT_CONFIG = {
  start: '#C0844A',
  end: '#2DA6A2',
  steps: 5,
  space: 'oklab',
  easing: 'linear'
};

export function initColorBlender({ openSave, openExportModal, toast, copy }) {
  const root = document.getElementById('page-blender');
  if (!root) return null;

  const $ = sel => root.querySelector(sel);
  const $$ = sel => [...root.querySelectorAll(sel)];

  const state = {
    start: DEFAULT_CONFIG.start,
    end: DEFAULT_CONFIG.end,
    steps: DEFAULT_CONFIG.steps,
    space: DEFAULT_CONFIG.space,
    easing: DEFAULT_CONFIG.easing,
    stops: [],
    selectedIndex: 0,
    format: 'HEX',
    codeTab: 'css',
    exportLayout: 'labelled',
    panelCollapsed: sessionStorage.getItem('lumichrome-blender-collapsed') === '1',
    mobileTab: 'blend',
    dragIndex: null
  };

  function formatStopValue(hex) {
    return colorFormats(hex)[state.format] || hex;
  }

  function rebuildStops(preserveManual = true) {
    const prev = preserveManual ? state.stops : [];
    state.stops = buildBlendedStops(state.start, state.end, state.steps, state.space, state.easing, prev);
    state.selectedIndex = clamp(state.selectedIndex, 0, state.stops.length - 1);
  }

  function syncEndpointInputs() {
    $('#blendStartColor').value = state.start;
    $('#blendStartHex').value = state.start;
    $('#blendEndColor').value = state.end;
    $('#blendEndHex').value = state.end;
    $('#blendSteps').value = String(state.steps);
    $('#blendStepsOut').textContent = String(state.steps);
  }

  function renderSpaceCards() {
    const container = $('#blendSpaceList');
    if (!container) return;
    container.innerHTML = Object.values(INTERPOLATION_SPACES).map(sp => {
      const preview = Array.from({ length: 5 }, (_, i) => interpolateColor(state.start, state.end, i / 4, sp.id));
      const active = state.space === sp.id;
      return `
        <button type="button" class="blend-space-card${active ? ' active' : ''}" data-blend-space="${sp.id}" aria-pressed="${active}">
          <div class="blend-space-head">
            <strong>${sp.name}</strong>
            <span>${sp.spaceLabel}</span>
          </div>
          <p>${sp.description}</p>
          <div class="blend-mini-strip">${preview.map(c => `<i style="background:${c}"></i>`).join('')}</div>
        </button>
      `;
    }).join('');
    $$('[data-blend-space]').forEach(btn => btn.addEventListener('click', () => {
      state.space = btn.dataset.blendSpace;
      rebuildStops(true);
      renderAll();
    }));
  }

  function renderEasingCards() {
    const container = $('#blendEasingList');
    if (!container) return;
    container.innerHTML = Object.values(EASINGS).map(ea => {
      const active = state.easing === ea.id;
      return `
        <button type="button" class="blend-easing-card${active ? ' active' : ''}" data-blend-easing="${ea.id}" aria-pressed="${active}" title="${ea.formula}">
          <svg viewBox="0 0 40 32" class="easing-curve" aria-hidden="true">
            <line x1="4" y1="28" x2="36" y2="28" stroke="currentColor" stroke-opacity="0.2" stroke-width="1"/>
            <line x1="4" y1="4" x2="4" y2="28" stroke="currentColor" stroke-opacity="0.2" stroke-width="1"/>
            <path d="${ea.path}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
          </svg>
          <strong>${ea.label}</strong>
          <small>${ea.formula}</small>
        </button>
      `;
    }).join('');
    $$('[data-blend-easing]').forEach(btn => btn.addEventListener('click', () => {
      state.easing = btn.dataset.blendEasing;
      rebuildStops(true);
      renderAll();
    }));
  }

  function renderSamplingBar() {
    const bar = $('#blendSamplingBar');
    if (!bar) return;
    const gradientStops = Array.from({ length: 11 }, (_, i) => {
      const t = i / 10;
      return `${interpolateColor(state.start, state.end, t, state.space)} ${Math.round(t * 100)}%`;
    }).join(', ');
    bar.style.background = `linear-gradient(90deg, ${gradientStops})`;
    bar.innerHTML = state.stops.map((st, idx) => {
      const leftPct = (clamp(st.t, 0, 1) * 100).toFixed(2);
      const isEndpoint = idx === 0 || idx === state.stops.length - 1;
      const isSel = idx === state.selectedIndex;
      return `<button type="button" class="sample-dot${isEndpoint ? ' is-endpoint' : ''}${isSel ? ' is-selected' : ''}" style="left:${leftPct}%;background:${st.hex}" data-select-stop="${idx}" title="Stop ${idx + 1} (${Math.round(st.t * 100)}%)" aria-label="Select stop ${idx + 1}"></button>`;
    }).join('');
    bar.querySelectorAll('[data-select-stop]').forEach(dot => dot.addEventListener('click', () => {
      state.selectedIndex = Number(dot.dataset.selectStop);
      renderWorkspace();
    }));
  }

  function renderInspector() {
    const box = $('#blendSelectedInspector');
    if (!box) return;
    const idx = clamp(state.selectedIndex, 0, state.stops.length - 1);
    const st = state.stops[idx];
    if (!st) return;
    const isEndpoint = idx === 0 || idx === state.stops.length - 1;
    const fmtVal = formatStopValue(st.hex);
    const posPct = Math.round(clamp(st.t, 0, 1) * 100);
    box.innerHTML = `
      <div class="inspector-swatch" style="background:${st.hex}"></div>
      <div class="inspector-meta">
        <span class="micro-label">STOP ${String(idx + 1).padStart(2, '0')} · ${isEndpoint ? (idx === 0 ? 'START ENDPOINT' : 'END ENDPOINT') : (st.manual ? 'MANUAL STOP' : 'INTERPOLATED')}</span>
        <strong>${escapeHtml(colorName(st.hex))} · ${escapeHtml(fmtVal)}</strong>
      </div>
      <div class="inspector-controls">
        ${!isEndpoint ? `
          <label class="inspector-pos">
            <span>POS ${posPct}%</span>
            <input type="range" id="blendStopPos" min="1" max="99" value="${clamp(posPct, 1, 99)}" aria-label="Stop interpolation position">
          </label>
        ` : ''}
        <button type="button" class="small-button" id="blendStopEdit">Edit color</button>
        ${!isEndpoint ? `<button type="button" class="small-button" id="blendStopLock">${st.locked ? 'Unlock' : 'Lock'}</button>` : ''}
        <button type="button" class="small-button" id="blendStopCopy">Copy ${state.format}</button>
      </div>
    `;
    $('#blendStopEdit')?.addEventListener('click', () => editStopColor(idx));
    $('#blendStopCopy')?.addEventListener('click', () => copy(fmtVal));
    $('#blendStopLock')?.addEventListener('click', () => {
      st.locked = !st.locked;
      renderWorkspace();
    });
    $('#blendStopPos')?.addEventListener('input', e => {
      const t = clamp(Number(e.target.value) / 100, 0.01, 0.99);
      st.t = t;
      if (!st.manual) st.hex = interpolateColor(state.start, state.end, t, state.space);
      renderWorkspace();
    });
  }

  function editStopColor(idx) {
    const st = state.stops[idx];
    if (!st) return;
    const input = document.createElement('input');
    input.type = 'color';
    input.value = st.hex;
    input.addEventListener('input', () => {
      const newHex = input.value.toUpperCase();
      st.hex = newHex;
      if (idx === 0) {
        state.start = newHex;
        syncEndpointInputs();
      } else if (idx === state.stops.length - 1) {
        state.end = newHex;
        syncEndpointInputs();
      } else {
        st.manual = true;
      }
      renderAll();
    });
    input.click();
  }

  function insertStopAfter(idx) {
    if (state.stops.length >= BLENDER_MAX_STEPS) {
      toast(`Maximum ${BLENDER_MAX_STEPS} color stops reached.`);
      return;
    }
    const curr = state.stops[idx];
    const next = state.stops[idx + 1];
    if (!curr || !next) return;
    const midT = (curr.t + next.t) / 2;
    const hex = interpolateColor(curr.hex, next.hex, 0.5, state.space);
    state.stops.splice(idx + 1, 0, {
      hex,
      t: midT,
      locked: false,
      manual: true,
      endpoint: null
    });
    state.steps = state.stops.length;
    state.selectedIndex = idx + 1;
    syncEndpointInputs();
    renderAll();
    toast('Intermediate stop added.');
  }

  function removeStopAt(idx) {
    if (state.stops.length <= BLENDER_MIN_STEPS) {
      toast(`Minimum ${BLENDER_MIN_STEPS} color stops required.`);
      return;
    }
    if (idx === 0 || idx === state.stops.length - 1) {
      toast('Endpoint colors cannot be removed.');
      return;
    }
    state.stops.splice(idx, 1);
    state.steps = state.stops.length;
    state.selectedIndex = clamp(state.selectedIndex, 0, state.stops.length - 1);
    syncEndpointInputs();
    renderAll();
    toast('Color stop removed.');
  }

  function renderWorkspace() {
    const wrap = $('#blendSwatches');
    if (!wrap) return;
    wrap.innerHTML = '';

    state.stops.forEach((st, i) => {
      const isEndpoint = i === 0 || i === state.stops.length - 1;
      const isSelected = i === state.selectedIndex;
      const dark = rgbToHsl(hexToRgb(st.hex)).l < 55;
      const fg = dark ? '#FFFFFF' : '#171717';
      const val = formatStopValue(st.hex);

      const el = document.createElement('article');
      el.className = `blend-swatch${isSelected ? ' is-selected' : ''}${isEndpoint ? ' is-endpoint' : ''}${st.locked ? ' is-locked' : ''}`;
      el.style.background = st.hex;
      el.style.color = fg;
      el.draggable = true;
      el.tabIndex = 0;
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', `Color stop ${i + 1}, ${st.hex}${st.locked ? ', locked' : ''}`);

      const badges = [];
      if (i === 0) badges.push('START');
      else if (i === state.stops.length - 1) badges.push('END');
      else if (st.locked) badges.push('LOCKED');
      else if (st.manual) badges.push('MANUAL');

      el.innerHTML = `
        <div class="blend-swatch-top">
          <span class="blend-stop-num">${String(i + 1).padStart(2, '0')}</span>
          <div class="blend-swatch-actions">
            ${!isEndpoint ? `<button type="button" class="blend-icon-btn${st.locked ? ' active' : ''}" data-action="lock" title="${st.locked ? 'Unlock stop' : 'Lock stop'}" aria-label="${st.locked ? 'Unlock stop' : 'Lock stop'}">${st.locked ? ICONS.lock : ICONS.unlock}</button>` : ''}
            <button type="button" class="blend-icon-btn" data-action="edit" title="Edit color" aria-label="Edit color">${ICONS.edit}</button>
            ${!isEndpoint && state.stops.length > BLENDER_MIN_STEPS ? `<button type="button" class="blend-icon-btn" data-action="remove" title="Remove stop" aria-label="Remove stop">${ICONS.trash}</button>` : ''}
            <button type="button" class="blend-icon-btn" data-action="copy" title="Copy ${state.format}" aria-label="Copy ${state.format}">${ICONS.copy}</button>
          </div>
        </div>
        <div class="blend-swatch-bottom">
          ${badges.length ? `<span class="blend-badge">${badges.join(' · ')}</span>` : ''}
          <strong class="blend-hex">${escapeHtml(val)}</strong>
          <span class="blend-name">${escapeHtml(colorName(st.hex))}</span>
        </div>
        ${i < state.stops.length - 1 && state.stops.length < BLENDER_MAX_STEPS ? `<button type="button" class="blend-insert-btn" data-action="insert" title="Insert color stop" aria-label="Insert color stop after ${i + 1}">${ICONS.plus}</button>` : ''}
      `;

      el.addEventListener('click', () => {
        state.selectedIndex = i;
        renderWorkspace();
      });
      el.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          state.selectedIndex = i;
          renderWorkspace();
        }
      });

      el.querySelector('[data-action="copy"]')?.addEventListener('click', e => {
        e.stopPropagation();
        copy(val);
      });
      el.querySelector('[data-action="edit"]')?.addEventListener('click', e => {
        e.stopPropagation();
        editStopColor(i);
      });
      el.querySelector('[data-action="lock"]')?.addEventListener('click', e => {
        e.stopPropagation();
        st.locked = !st.locked;
        renderWorkspace();
      });
      el.querySelector('[data-action="remove"]')?.addEventListener('click', e => {
        e.stopPropagation();
        removeStopAt(i);
      });
      el.querySelector('[data-action="insert"]')?.addEventListener('click', e => {
        e.stopPropagation();
        insertStopAfter(i);
      });

      el.addEventListener('dragstart', e => {
        state.dragIndex = i;
        el.classList.add('is-dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(i));
      });
      el.addEventListener('dragend', () => {
        state.dragIndex = null;
        $$('.blend-swatch').forEach(x => x.classList.remove('is-dragging', 'drop-target'));
      });
      el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('drop-target'); });
      el.addEventListener('dragleave', () => el.classList.remove('drop-target'));
      el.addEventListener('drop', e => {
        e.preventDefault();
        el.classList.remove('drop-target');
        const from = state.dragIndex, to = i;
        if (from == null || from === to) return;
        const [moved] = state.stops.splice(from, 1);
        state.stops.splice(to, 0, moved);
        state.stops.forEach((item, idx) => {
          item.endpoint = idx === 0 ? 'start' : idx === state.stops.length - 1 ? 'end' : null;
        });
        state.start = state.stops[0].hex;
        state.end = state.stops[state.stops.length - 1].hex;
        state.selectedIndex = to;
        syncEndpointInputs();
        renderAll();
      });

      wrap.append(el);
    });

    renderSamplingBar();
    renderInspector();
    renderCodeExport();
  }

  function renderCodeExport() {
    const pre = $('#blendCodePreview');
    if (!pre) return;
    const colors = state.stops.map(s => s.hex);
    if (state.codeTab === 'html') {
      pre.textContent = `<div class="lumichrome-blend">\n${colors.map(c => `  <div style="background:${c}">${formatStopValue(c)}</div>`).join('\n')}\n</div>`;
      return;
    }
    pre.textContent = generateCodeSnippet(state.codeTab, colors, state.format, 'lumichrome-blend');
  }

  function downloadBlenderImage(imgFormat) {
    const colors = state.stops.map(s => s.hex);
    const layout = state.exportLayout;
    const filename = `lumichrome-blend-${layout}`;

    if (imgFormat === 'svg') {
      const w = 1400, h = layout === 'strip' ? 320 : 520;
      const sw = w / colors.length;
      const rects = colors.map((c, i) => {
        const dark = rgbToHsl(hexToRgb(c)).l < 55;
        const txt = dark ? '#FFFFFF' : '#171717';
        const label = layout === 'labelled'
          ? `<text x="${i * sw + 18}" y="${h - 54}" font-family="DM Mono, monospace" font-size="22" font-weight="700" fill="${txt}">${c}</text><text x="${i * sw + 18}" y="${h - 26}" font-family="Space Grotesk, sans-serif" font-size="14" fill="${txt}">${escapeHtml(colorName(c))}</text>`
          : '';
        return `<rect x="${i * sw}" y="0" width="${sw + 1}" height="${h}" fill="${c}"/>${label}`;
      }).join('');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${rects}</svg>`;
      downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `${filename}.svg`);
      toast('SVG exported.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1800;
    canvas.height = layout === 'strip' ? 420 : 720;
    const ctx = canvas.getContext('2d');
    const sw = canvas.width / colors.length;
    colors.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(i * sw, 0, Math.ceil(sw) + 1, canvas.height);
      if (layout === 'labelled') {
        const dark = rgbToHsl(hexToRgb(c)).l < 55;
        ctx.fillStyle = dark ? '#FFFFFF' : '#171717';
        ctx.font = '600 26px DM Mono, monospace';
        ctx.fillText(c, i * sw + 22, canvas.height - 58);
        ctx.font = '18px Space Grotesk, sans-serif';
        ctx.fillText(colorName(c), i * sw + 22, canvas.height - 26);
      }
    });
    const mime = imgFormat === 'jpg' ? 'image/jpeg' : imgFormat === 'webp' ? 'image/webp' : 'image/png';
    canvas.toBlob(blob => {
      if (!blob) return toast('Format not supported by this browser.');
      downloadBlob(blob, `${filename}.${imgFormat}`);
      toast(`${imgFormat.toUpperCase()} exported.`);
    }, mime, 0.94);
  }

  function applyLayoutState() {
    const layoutGrid = $('#blenderGrid');
    const toggleBtn = $('#blendTogglePanel');
    if (layoutGrid) layoutGrid.classList.toggle('is-collapsed', state.panelCollapsed);
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', String(!state.panelCollapsed));
      toggleBtn.textContent = state.panelCollapsed ? 'Show settings' : 'Hide settings';
    }
    root.dataset.mobileTab = state.mobileTab;
    $$('[data-blender-tab]').forEach(btn => btn.classList.toggle('active', btn.dataset.blenderTab === state.mobileTab));
  }

  function renderAll() {
    syncEndpointInputs();
    renderSpaceCards();
    renderEasingCards();
    renderWorkspace();
    applyLayoutState();
  }

  // Event bindings
  $('#blendStartColor')?.addEventListener('input', e => {
    state.start = e.target.value.toUpperCase();
    rebuildStops(true);
    renderAll();
  });
  $('#blendStartHex')?.addEventListener('change', e => {
    const hex = normalizeHex(e.target.value);
    if (!hex) { toast('Enter a valid HEX color (e.g. #C0844A).'); e.target.value = state.start; return; }
    state.start = hex;
    rebuildStops(true);
    renderAll();
  });
  $('#blendEndColor')?.addEventListener('input', e => {
    state.end = e.target.value.toUpperCase();
    rebuildStops(true);
    renderAll();
  });
  $('#blendEndHex')?.addEventListener('change', e => {
    const hex = normalizeHex(e.target.value);
    if (!hex) { toast('Enter a valid HEX color (e.g. #2DA6A2).'); e.target.value = state.end; return; }
    state.end = hex;
    rebuildStops(true);
    renderAll();
  });

  $('#blendSwap')?.addEventListener('click', () => {
    [state.start, state.end] = [state.end, state.start];
    state.stops.reverse();
    state.stops.forEach((st, idx) => {
      st.t = 1 - st.t;
      st.endpoint = idx === 0 ? 'start' : idx === state.stops.length - 1 ? 'end' : null;
    });
    renderAll();
  });

  $('#blendRandom')?.addEventListener('click', () => {
    state.start = rgbToHex({ r: Math.random() * 255, g: Math.random() * 255, b: Math.random() * 255 });
    state.end = rgbToHex({ r: Math.random() * 255, g: Math.random() * 255, b: Math.random() * 255 });
    rebuildStops(true);
    renderAll();
  });

  $('#blendReset')?.addEventListener('click', () => {
    state.start = DEFAULT_CONFIG.start;
    state.end = DEFAULT_CONFIG.end;
    state.steps = DEFAULT_CONFIG.steps;
    state.space = DEFAULT_CONFIG.space;
    state.easing = DEFAULT_CONFIG.easing;
    rebuildStops(false);
    renderAll();
    toast('Color Blender reset.');
  });

  $('#blendSteps')?.addEventListener('input', e => {
    state.steps = clamp(Number(e.target.value), BLENDER_MIN_STEPS, BLENDER_MAX_STEPS);
    rebuildStops(true);
    renderAll();
  });

  $('#blendRegenerate')?.addEventListener('click', () => {
    state.stops = state.stops.map(st => st.locked ? st : { ...st, manual: false });
    rebuildStops(true);
    renderAll();
    toast('Unlocked intermediate stops recalculated.');
  });

  $('#blendFormat')?.addEventListener('change', e => {
    state.format = e.target.value;
    $('#blendCopyAll').textContent = `Copy all (${state.format})`;
    renderWorkspace();
  });

  $('#blendCopyAll')?.addEventListener('click', () => {
    copy(state.stops.map(s => formatStopValue(s.hex)).join('\n'));
  });

  $('#blendCopyCss')?.addEventListener('click', () => {
    const css = generateCodeSnippet('css', state.stops.map(s => s.hex), state.format, 'lumichrome-blend');
    copy(css);
  });

  $('#blendCopyJson')?.addEventListener('click', () => {
    const json = generateCodeSnippet('json', state.stops.map(s => s.hex), state.format, 'lumichrome-blend');
    copy(json);
  });

  $('#blendCopyCode')?.addEventListener('click', () => {
    copy($('#blendCodePreview')?.textContent || '');
  });

  $$('[data-blend-code-tab]').forEach(btn => btn.addEventListener('click', () => {
    $$('[data-blend-code-tab]').forEach(b => b.classList.toggle('active', b === btn));
    state.codeTab = btn.dataset.blendCodeTab;
    renderCodeExport();
  }));

  $$('[data-blend-layout]').forEach(btn => btn.addEventListener('click', () => {
    $$('[data-blend-layout]').forEach(b => b.classList.toggle('active', b === btn));
    state.exportLayout = btn.dataset.blendLayout;
  }));

  $$('[data-blend-img]').forEach(btn => btn.addEventListener('click', () => {
    downloadBlenderImage(btn.dataset.blendImg);
  }));

  $('#blendExportModalBtn')?.addEventListener('click', () => {
    openExportModal(state.stops.map(s => s.hex));
  });

  $('#blendSaveBtn')?.addEventListener('click', () => {
    openSave({
      type: 'palette',
      colors: state.stops.map(s => s.hex),
      method: `color-blender (${state.space} · ${state.easing})`,
      defaultName: `${colorName(state.start)} → ${colorName(state.end)}`,
      params: {
        start: state.start,
        end: state.end,
        steps: state.steps,
        space: state.space,
        easing: state.easing,
        stops: state.stops
      }
    });
  });

  function shareBlenderLink() {
    const url = encodeBlenderShareUrl(state);
    history.replaceState(null, '', '#blender' + url.slice(url.indexOf('?')));
    copy(url);
    toast('Shareable Color Blender link copied.');
  }
  $('#blendShareLink')?.addEventListener('click', shareBlenderLink);
  $('#blendShareBottom')?.addEventListener('click', shareBlenderLink);

  $('#blendTogglePanel')?.addEventListener('click', () => {
    state.panelCollapsed = !state.panelCollapsed;
    sessionStorage.setItem('lumichrome-blender-collapsed', state.panelCollapsed ? '1' : '0');
    applyLayoutState();
  });

  $$('[data-blender-tab]').forEach(btn => btn.addEventListener('click', () => {
    state.mobileTab = btn.dataset.blenderTab;
    applyLayoutState();
  }));

  function restoreFromHash(hashStr) {
    const decoded = decodeBlenderShareUrl(hashStr);
    if (!decoded) return false;
    state.start = decoded.start;
    state.end = decoded.end;
    state.steps = decoded.steps;
    state.space = decoded.space;
    state.easing = decoded.easing;
    if (decoded.stops.length >= BLENDER_MIN_STEPS) {
      state.stops = decoded.stops;
    } else {
      rebuildStops(false);
    }
    renderAll();
    return true;
  }

  function loadPalette(colors, name = 'Library palette') {
    const hasCustom = state.stops.some(st => st.manual || st.locked);
    if (hasCustom && !confirm('Replace your current Color Blender stops with this library palette?')) {
      return false;
    }
    const clean = (colors || []).map(c => normalizeHex(c)).filter(Boolean).slice(0, BLENDER_MAX_STEPS);
    if (clean.length < 2) return false;
    state.start = clean[0];
    state.end = clean[clean.length - 1];
    state.steps = clean.length;
    state.stops = clean.map((hex, idx) => ({
      hex,
      t: idx / (clean.length - 1),
      locked: false,
      manual: idx > 0 && idx < clean.length - 1,
      endpoint: idx === 0 ? 'start' : idx === clean.length - 1 ? 'end' : null
    }));
    state.selectedIndex = 0;
    renderAll();
    toast(`Loaded "${name}" into Color Blender.`);
    return true;
  }

  function randomizePair() {
    state.start = randomHex();
    state.end = randomHex();
    rebuildStops(false);
    renderAll();
  }

  // Initial boot
  if (!restoreFromHash(location.hash)) {
    randomizePair();
  }

  return { renderAll, restoreFromHash, loadPalette, randomizePair };
}
