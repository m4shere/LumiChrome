import {
  normalizeHex,
  hexToRgb,
  rgbToHsl,
  simulateCvd,
  oklabDistance,
  mixOklch,
  mixSrgb,
  colorPsychology,
  randomHex
} from './color.js';

const CVD_MODES = [
  { id: 'normal', label: 'Trichromatic (Standard)', note: 'Full L, M, and S cone sensitivity.' },
  { id: 'protanopia', label: 'Protanopia (L-Cone Absent)', note: 'Reduced red sensitivity; reds shift darker.' },
  { id: 'deuteranopia', label: 'Deuteranopia (M-Cone Absent)', note: 'Most common CVD; red-green axis compresses.' },
  { id: 'tritanopia', label: 'Tritanopia (S-Cone Absent)', note: 'Blue-yellow axis compresses into cyan/rose.' },
  { id: 'achromatopsia', label: 'Achromatopsia (Luminance Only)', note: 'Relies purely on relative luminance contrast.' }
];

function minPairwiseDistance(colors) {
  if (colors.length < 2) return null;
  let min = Infinity;
  let pair = [0, 1];
  for (let i = 0; i < colors.length; i++) {
    for (let j = i + 1; j < colors.length; j++) {
      const d = oklabDistance(colors[i], colors[j]);
      if (d < min) {
        min = d;
        pair = [i + 1, j + 1];
      }
    }
  }
  return { min, pair };
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function initScienceLab({ getActivePalette, onCopy, onLoadPalette, onSaveColor }) {
  const colorInput = document.getElementById('scienceColor');
  const hexInput = document.getElementById('scienceHex');
  const psychCard = document.getElementById('sciencePsychCard');
  const cvdGrid = document.getElementById('scienceCvdGrid');
  const mixA = document.getElementById('mixColorA');
  const mixB = document.getElementById('mixColorB');
  const mixSteps = document.getElementById('mixSteps');
  const mixOklchRow = document.getElementById('mixOklchRow');
  const mixSrgbRow = document.getElementById('mixSrgbRow');
  const loadRampBtn = document.getElementById('loadOklchRamp');
  const savePsychBtn = document.getElementById('saveScienceColor');
  const syncBtn = document.getElementById('syncSciencePalette');

  if (!colorInput || !psychCard) return () => {};

  function renderPsychology(hex) {
    const p = colorPsychology(hex);
    const dark = rgbToHsl(hexToRgb(hex)).l < 56;
    psychCard.innerHTML = `
      <div class="psych-swatch-banner" style="background:${hex};color:${dark ? '#fff' : '#171717'}">
        <div>
          <span class="micro-label">PSYCHOLOGICAL PROFILE</span>
          <h2>${escapeHtml(p.title)}</h2>
          <p class="psych-sub">${escapeHtml(p.name)} · ${hex}</p>
        </div>
        <div class="psych-metrics">
          <span>OKLCH L ${p.metrics.oklchL}%</span>
          <span>CHROMA ${p.metrics.oklchC}</span>
          <span>HUE ${p.metrics.hue}°</span>
        </div>
      </div>
      <div class="psych-body">
        <p class="psych-note">${escapeHtml(p.note)}</p>
        <div class="psych-axes">
          <div><span class="micro-label">TEMPERATURE</span><strong>${escapeHtml(p.temperature)}</strong></div>
          <div><span class="micro-label">OPTICAL WEIGHT</span><strong>${escapeHtml(p.weight)}</strong></div>
          <div><span class="micro-label">CHROMATIC ENERGY</span><strong>${escapeHtml(p.energy)}</strong></div>
        </div>
        <div class="psych-lists">
          <div>
            <span class="micro-label">EXPRESSION TRAITS</span>
            <div class="psych-tags">${p.traits.map(t => `<span>${escapeHtml(t)}</span>`).join('')}</div>
          </div>
          <div>
            <span class="micro-label">CREATIVE CONTEXTS</span>
            <div class="psych-tags">${p.contexts.map(c => `<span>${escapeHtml(c)}</span>`).join('')}</div>
          </div>
        </div>
      </div>
    `;
  }

  function renderCvd() {
    if (!cvdGrid) return;
    const palette = getActivePalette();
    const colors = palette.length ? palette : ['#F2C400', '#EF563B', '#3157D5', '#171717', '#F4F1E9'];
    cvdGrid.innerHTML = CVD_MODES.map(mode => {
      const simulated = mode.id === 'normal' ? colors : colors.map(c => simulateCvd(c, mode.id));
      const dist = minPairwiseDistance(simulated);
      const alert = dist && dist.min < 10;
      const badge = dist
        ? `MIN ΔE ${dist.min.toFixed(1)} (SWATCH ${dist.pair[0]} & ${dist.pair[1]})${alert ? ' · LOW SEPARATION' : ' · CLEAR'}`
        : '';
      return `
        <article class="cvd-card ${alert ? 'cvd-alert' : ''}">
          <div class="cvd-head">
            <div>
              <strong>${mode.label}</strong>
              <p>${mode.note}</p>
            </div>
            ${badge ? `<span class="cvd-badge">${badge}</span>` : ''}
          </div>
          <div class="cvd-strip">
            ${simulated.map(c => `<button type="button" style="background:${c};color:${rgbToHsl(hexToRgb(c)).l < 56 ? '#fff' : '#171717'}" data-science-copy="${c}" title="Copy ${c}"><span>${c}</span></button>`).join('')}
          </div>
        </article>
      `;
    }).join('');
    cvdGrid.querySelectorAll('[data-science-copy]').forEach(btn => {
      btn.addEventListener('click', () => onCopy(btn.dataset.scienceCopy));
    });
  }

  function currentRampColors() {
    const a = normalizeHex(mixA?.value) || '#3157D5';
    const b = normalizeHex(mixB?.value) || '#F2C400';
    const n = Number(mixSteps?.value || 7);
    const oklch = [];
    const srgb = [];
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0 : i / (n - 1);
      oklch.push(mixOklch(a, b, t));
      srgb.push(mixSrgb(a, b, t));
    }
    return { oklch, srgb };
  }

  function renderMixing() {
    if (!mixOklchRow || !mixSrgbRow) return;
    const { oklch, srgb } = currentRampColors();
    const renderRow = (list) => list.map(c => `
      <button type="button" class="mix-chip" style="background:${c};color:${rgbToHsl(hexToRgb(c)).l < 56 ? '#fff' : '#171717'}" data-science-copy="${c}" title="Copy ${c}">
        <span>${c}</span>
      </button>
    `).join('');
    mixOklchRow.innerHTML = renderRow(oklch);
    mixSrgbRow.innerHTML = renderRow(srgb);
    document.querySelectorAll('#page-science [data-science-copy]').forEach(btn => {
      btn.addEventListener('click', () => onCopy(btn.dataset.scienceCopy));
    });
  }

  function renderAll() {
    const hex = normalizeHex(hexInput.value) || colorInput.value.toUpperCase();
    hexInput.value = hex;
    colorInput.value = hex;
    renderPsychology(hex);
    renderCvd();
    renderMixing();
  }

  colorInput.addEventListener('input', () => {
    hexInput.value = colorInput.value.toUpperCase();
    renderPsychology(hexInput.value);
  });

  hexInput.addEventListener('change', () => {
    const h = normalizeHex(hexInput.value);
    if (h) {
      hexInput.value = h;
      colorInput.value = h;
      renderPsychology(h);
    }
  });

  [mixA, mixB, mixSteps].forEach(el => el?.addEventListener('input', renderMixing));

  loadRampBtn?.addEventListener('click', () => {
    const { oklch } = currentRampColors();
    onLoadPalette(oklch, 'OKLCH Perceptual Ramp');
  });

  savePsychBtn?.addEventListener('click', () => {
    const hex = normalizeHex(hexInput.value) || colorInput.value.toUpperCase();
    onSaveColor(hex, colorPsychology(hex).title);
  });

  syncBtn?.addEventListener('click', () => {
    const palette = getActivePalette();
    if (palette.length) {
      hexInput.value = palette[0];
      colorInput.value = palette[0];
      if (mixA && mixB && palette.length >= 2) {
        mixA.value = palette[0];
        mixB.value = palette[palette.length - 1];
      }
    }
    renderAll();
  });

  function randomize() {
    const c1 = randomHex();
    const c2 = randomHex();
    if (hexInput && colorInput) {
      hexInput.value = c1;
      colorInput.value = c1;
    }
    if (mixA) mixA.value = c1;
    if (mixB) mixB.value = c2;
    renderAll();
  }

  return { render: renderAll, randomize };
}
