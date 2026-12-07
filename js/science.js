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

function rgbToCieLab({ r, g, b }) {
  const lin = v => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const lr = lin(r), lg = lin(g), lb = lin(b);
  const x = (lr * 0.4124564 + lg * 0.3575761 + lb * 0.1804375) / 0.95047;
  const y = (lr * 0.2126729 + lg * 0.7151522 + lb * 0.0721750) / 1.00000;
  const z = (lr * 0.0193339 + lg * 0.1191920 + lb * 0.9503041) / 1.08883;
  const f = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x), fy = f(y), fz = f(z);
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

function deltaE76(lab1, lab2) {
  return Math.sqrt((lab1.L - lab2.L) ** 2 + (lab1.a - lab2.a) ** 2 + (lab1.b - lab2.b) ** 2);
}

function ciede2000(lab1, lab2) {
  const rad = d => (d * Math.PI) / 180;
  const deg = r => (r * 180) / Math.PI;
  const C1 = Math.sqrt(lab1.a ** 2 + lab1.b ** 2);
  const C2 = Math.sqrt(lab2.a ** 2 + lab2.b ** 2);
  const Cbar = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Math.pow(Cbar, 7) / (Math.pow(Cbar, 7) + Math.pow(25, 7))));
  const a1p = (1 + G) * lab1.a;
  const a2p = (1 + G) * lab2.a;
  const C1p = Math.sqrt(a1p ** 2 + lab1.b ** 2);
  const C2p = Math.sqrt(a2p ** 2 + lab2.b ** 2);
  const h1p = (deg(Math.atan2(lab1.b, a1p)) + 360) % 360;
  const h2p = (deg(Math.atan2(lab2.b, a2p)) + 360) % 360;
  const dLp = lab2.L - lab1.L;
  const dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) {
    if (Math.abs(h2p - h1p) <= 180) dhp = h2p - h1p;
    else if (h2p - h1p > 180) dhp = h2p - h1p - 360;
    else dhp = h2p - h1p + 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dhp / 2));
  const Lbarp = (lab1.L + lab2.L) / 2;
  const Cbarp = (C1p + C2p) / 2;
  let hbarp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hbarp = (h1p + h2p) / 2;
    else if (h1p + h2p < 360) hbarp = (h1p + h2p + 360) / 2;
    else hbarp = (h1p + h2p - 360) / 2;
  }
  const T = 1 - 0.17 * Math.cos(rad(hbarp - 30)) + 0.24 * Math.cos(rad(2 * hbarp)) + 0.32 * Math.cos(rad(3 * hbarp + 6)) - 0.20 * Math.cos(rad(4 * hbarp - 63));
  const dTheta = 30 * Math.exp(-Math.pow((hbarp - 275) / 25, 2));
  const RC = 2 * Math.sqrt(Math.pow(Cbarp, 7) / (Math.pow(Cbarp, 7) + Math.pow(25, 7)));
  const SL = 1 + (0.015 * Math.pow(Lbarp - 50, 2)) / Math.sqrt(20 + Math.pow(Lbarp - 50, 2));
  const SC = 1 + 0.045 * Cbarp;
  const SH = 1 + 0.015 * Cbarp * T;
  const RT = -Math.sin(rad(2 * dTheta)) * RC;
  return Math.sqrt(
    Math.pow(dLp / SL, 2) +
    Math.pow(dCp / SC, 2) +
    Math.pow(dHp / SH, 2) +
    RT * (dCp / SC) * (dHp / SH)
  );
}

function deltaEVerdict(de) {
  if (de < 1) return { band: 0, title: 'Imperceptible (< 1.0)', note: 'Not perceptible by human eyes — virtually identical.' };
  if (de < 2) return { band: 1, title: 'Close Observation (1.0 – 2.0)', note: 'Perceptible only through close side-by-side inspection.' };
  if (de < 10) return { band: 2, title: 'Perceptible at a Glance (2.0 – 10.0)', note: 'Clearly distinct shades, often within UI or print tolerance.' };
  if (de < 50) return { band: 3, title: 'Similar Family (10.0 – 49.0)', note: 'More similar than opposite — related chromatic territory.' };
  return { band: 4, title: 'Opposite / Distinct (50.0+)', note: 'Completely different colors across lightness and hue.' };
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
  const deltaColorA = document.getElementById('deltaColorA');
  const deltaHexA = document.getElementById('deltaHexA');
  const deltaColorB = document.getElementById('deltaColorB');
  const deltaHexB = document.getElementById('deltaHexB');
  const deltaSwapBtn = document.getElementById('deltaSwapBtn');
  const deltaRandomBtn = document.getElementById('deltaRandomBtn');
  const deltaResults = document.getElementById('deltaEResults');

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

  function renderDeltaE() {
    if (!deltaResults || !deltaHexA || !deltaHexB) return;
    const hexA = normalizeHex(deltaHexA.value) || deltaColorA?.value.toUpperCase() || '#3157D5';
    const hexB = normalizeHex(deltaHexB.value) || deltaColorB?.value.toUpperCase() || '#25C7C9';
    deltaHexA.value = hexA;
    deltaHexB.value = hexB;
    if (deltaColorA) deltaColorA.value = hexA;
    if (deltaColorB) deltaColorB.value = hexB;

    const labA = rgbToCieLab(hexToRgb(hexA));
    const labB = rgbToCieLab(hexToRgb(hexB));
    const de2000 = ciede2000(labA, labB);
    const de76 = deltaE76(labA, labB);
    const deOklab = oklabDistance(hexA, hexB);
    const verdict = deltaEVerdict(de2000);
    const inkA = rgbToHsl(hexToRgb(hexA)).l < 56 ? '#fff' : '#171717';
    const inkB = rgbToHsl(hexToRgb(hexB)).l < 56 ? '#fff' : '#171717';

    const bands = [
      ['< 1.0', 'Imperceptible'],
      ['1 – 2', 'Close inspection'],
      ['2 – 10', 'At a glance'],
      ['10 – 49', 'Similar family'],
      ['50+', 'Distinct / Opposite']
    ];

    deltaResults.innerHTML = `
      <div class="delta-split-swatch">
        <button type="button" style="background:${hexA};color:${inkA}" data-science-copy="${hexA}"><span>Reference</span><strong>${hexA}</strong></button>
        <button type="button" style="background:${hexB};color:${inkB}" data-science-copy="${hexB}"><span>Sample</span><strong>${hexB}</strong></button>
      </div>
      <div class="delta-metrics-grid">
        <div class="delta-metric-card is-primary">
          <span class="micro-label">CIEDE2000 (ΔE₀₀)</span>
          <strong>${de2000.toFixed(2)}</strong>
          <small>${verdict.title}</small>
        </div>
        <div class="delta-metric-card">
          <span class="micro-label">CIE76 (ΔE₇₆)</span>
          <strong>${de76.toFixed(2)}</strong>
          <small>Euclidean CIELAB</small>
        </div>
        <div class="delta-metric-card">
          <span class="micro-label">OKLab ΔE</span>
          <strong>${deOklab.toFixed(2)}</strong>
          <small>Perceptual uniform</small>
        </div>
      </div>
      <p class="delta-verdict-note">${verdict.note} · ΔL* ${(labB.L - labA.L).toFixed(1)}, Δa* ${(labB.a - labA.a).toFixed(1)}, Δb* ${(labB.b - labA.b).toFixed(1)}</p>
      <div class="delta-scale-grid">
        ${bands.map(([rng, lbl], idx) => `
          <div class="delta-scale-step${verdict.band === idx ? ' active' : ''}">
            <strong>${rng}</strong>
            <span>${lbl}</span>
          </div>
        `).join('')}
      </div>
    `;
    deltaResults.querySelectorAll('[data-science-copy]').forEach(btn => {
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
    renderDeltaE();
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
    if (deltaHexA && deltaColorA) { deltaHexA.value = c1; deltaColorA.value = c1; }
    if (deltaHexB && deltaColorB) { deltaHexB.value = c2; deltaColorB.value = c2; }
    renderAll();
  }

  deltaColorA?.addEventListener('input', () => { if (deltaHexA) deltaHexA.value = deltaColorA.value.toUpperCase(); renderDeltaE(); });
  deltaColorB?.addEventListener('input', () => { if (deltaHexB) deltaHexB.value = deltaColorB.value.toUpperCase(); renderDeltaE(); });
  deltaHexA?.addEventListener('change', renderDeltaE);
  deltaHexB?.addEventListener('change', renderDeltaE);
  deltaSwapBtn?.addEventListener('click', () => {
    if (!deltaHexA || !deltaHexB) return;
    const t = deltaHexA.value;
    deltaHexA.value = deltaHexB.value;
    deltaHexB.value = t;
    renderDeltaE();
  });
  deltaRandomBtn?.addEventListener('click', () => {
    const a = randomHex(), b = randomHex();
    if (deltaHexA) deltaHexA.value = a;
    if (deltaHexB) deltaHexB.value = b;
    renderDeltaE();
  });

  return { render: renderAll, randomize };
}
