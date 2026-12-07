/* ============================================================
   LUMICHROME — PAINTER'S LAB: PIGMENT MIXING ENGINE
   Separates Quick Approximation from Kubelka–Munk (K/S)
   subtractive reflectance estimation with tinting-strength weights.
   Uses LumiChrome's standard OKLab ΔE scaling (oklabDistance).
   ============================================================ */

import { clamp, hexToRgb, rgbToHex, rgbToOklab, oklabDistance } from '../color.js';
import { srgbToLin, linToSrgb } from './painter.js';

const TINT_WEIGHTS = {
  'Low': 0.45,
  'Medium': 1.0,
  'High': 1.65,
  'Very High': 2.5
};

// Kubelka-Munk K/S from reflectance R in (0.015 .. 0.985)
function rToKS(R) {
  const r = clamp(R, 0.015, 0.985);
  return ((1 - r) * (1 - r)) / (2 * r);
}
function ksToR(KS) {
  const ks = Math.max(0, KS);
  return clamp(1 + ks - Math.sqrt(ks * ks + 2 * ks), 0.01, 0.99);
}

// Largest-remainder normalization so integer proportions always sum to 100
export function normalizeRatiosTo100(weights) {
  const clean = weights.map(w => Math.max(0, Number(w) || 0));
  const total = clean.reduce((s, x) => s + x, 0);
  if (total <= 0) return clean.map(() => 0);

  const exact = clean.map(w => (w / total) * 100);
  const floored = exact.map(v => Math.floor(v));
  let remainder = 100 - floored.reduce((s, x) => s + x, 0);
  const order = exact
    .map((v, i) => ({ i, frac: v - floored[i] }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < remainder; k++) {
    floored[order[k % order.length].i] += 1;
  }
  return floored;
}

export function mixPigmentsKubelkaMunk(pigments, ratios) {
  if (!Array.isArray(pigments) || !Array.isArray(ratios)) return null;
  let sumW = 0;
  let ksR = 0, ksG = 0, ksB = 0;

  for (let i = 0; i < pigments.length; i++) {
    const rawRatio = Number(ratios[i]);
    if (!Number.isFinite(rawRatio) || rawRatio <= 0) continue;
    const pig = pigments[i];
    const rgb = hexToRgb(pig?.swatch);
    if (!rgb) continue;
    const tw = TINT_WEIGHTS[pig.tintingStrength] || 1.0;
    const w = rawRatio * tw;
    ksR += w * rToKS(srgbToLin(rgb.r));
    ksG += w * rToKS(srgbToLin(rgb.g));
    ksB += w * rToKS(srgbToLin(rgb.b));
    sumW += w;
  }

  if (sumW <= 0) return '#808080';
  const outR = linToSrgb(ksToR(ksR / sumW));
  const outG = linToSrgb(ksToR(ksG / sumW));
  const outB = linToSrgb(ksToR(ksB / sumW));
  return rgbToHex({ r: outR, g: outG, b: outB });
}

export function mixPigmentsQuickApprox(pigments, ratios) {
  if (!Array.isArray(pigments) || !Array.isArray(ratios)) return null;
  let sum = 0;
  let L = 0, a = 0, b = 0;
  for (let i = 0; i < pigments.length; i++) {
    const w = Number(ratios[i]);
    if (!Number.isFinite(w) || w <= 0) continue;
    const rgb = hexToRgb(pigments[i]?.swatch);
    if (!rgb) continue;
    const lab = rgbToOklab(rgb);
    L += w * lab.L;
    a += w * lab.a;
    b += w * lab.b;
    sum += w;
  }
  if (sum <= 0) return '#808080';
  const l_ = (L / sum) + 0.3963377774 * (a / sum) + 0.2158037573 * (b / sum);
  const m_ = (L / sum) - 0.1055613458 * (a / sum) - 0.0638541728 * (b / sum);
  const s_ = (L / sum) - 0.0894841775 * (a / sum) - 1.2914855480 * (b / sum);
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
  return rgbToHex({ r: linToSrgb(lr), g: linToSrgb(lg), b: linToSrgb(lb) });
}

export function mixPigments(pigments, ratios, mode = 'kubelka-munk') {
  return mode === 'quick'
    ? mixPigmentsQuickApprox(pigments, ratios)
    : mixPigmentsKubelkaMunk(pigments, ratios);
}

// Perceptual OKLab ΔE (consistent with LumiChrome science.js & similarity-engine.js)
// Typical scale: <3 close match, 3..8 noticeable, >15 distinct.
export function estimateDeltaE(hexA, hexB) {
  const d = oklabDistance(hexA, hexB);
  return Number.isFinite(d) ? Math.round(d * 10) / 10 : NaN;
}

// Search 1..maxPigments combinations from active inventory to approximate targetHex
export function solvePigmentRecipes(targetHex, inventory, { maxPigments = 3, mode = 'kubelka-munk', limit = 6 } = {}) {
  const fullPool = (inventory || []).filter(p => hexToRgb(p?.swatch));
  if (!fullPool.length) return [];

  // For 3-4 pigment search, prioritize paints in inventory (up to 18 paints keeps search < 15ms)
  const comboPool = fullPool.slice(0, 18);
  const candidates = [];

  const evalCombo = (pigs, weights) => {
    const norm = normalizeRatiosTo100(weights);
    if (norm.reduce((s, x) => s + x, 0) === 0) return;
    // Strip zero-percentage participants cleanly
    const cleanPigs = [];
    const cleanNorm = [];
    for (let i = 0; i < pigs.length; i++) {
      if (norm[i] > 0) {
        cleanPigs.push(pigs[i]);
        cleanNorm.push(norm[i]);
      }
    }
    if (!cleanPigs.length) return;
    const mixHex = mixPigments(cleanPigs, cleanNorm, mode);
    if (!mixHex) return;
    const delta = estimateDeltaE(targetHex, mixHex);
    const score = delta + (cleanPigs.length - 1) * 0.45; // slight simplicity preference
    candidates.push({
      pigments: cleanPigs,
      ratios: cleanNorm,
      mixHex,
      delta,
      score
    });
  };

  // 1-pigment matches across ALL enabled inventory
  for (let i = 0; i < fullPool.length; i++) {
    evalCombo([fullPool[i]], [100]);
  }

  // 2-pigment matches across ALL enabled inventory
  if (maxPigments >= 2) {
    const steps2 = [10, 20, 30, 40, 50, 60, 70, 80, 90];
    for (let i = 0; i < fullPool.length; i++) {
      for (let j = i + 1; j < fullPool.length; j++) {
        for (const w of steps2) {
          evalCombo([fullPool[i], fullPool[j]], [w, 100 - w]);
        }
      }
    }
  }

  // 3-pigment combinations
  if (maxPigments >= 3 && comboPool.length >= 3) {
    const triWeights = [
      [60, 25, 15], [50, 35, 15], [50, 25, 25], [70, 20, 10],
      [40, 40, 20], [34, 33, 33], [20, 60, 20], [15, 25, 60]
    ];
    for (let i = 0; i < comboPool.length; i++) {
      for (let j = i + 1; j < comboPool.length; j++) {
        for (let k = j + 1; k < comboPool.length; k++) {
          for (const tw of triWeights) {
            evalCombo([comboPool[i], comboPool[j], comboPool[k]], tw);
          }
        }
      }
    }
  }

  candidates.sort((a, b) => a.score - b.score);

  // 4-pigment combinations seeded from top 3-pigment matches + 4th pigment modifier
  if (maxPigments >= 4 && comboPool.length >= 4) {
    const top3 = candidates.filter(c => c.pigments.length === 3).slice(0, 6);
    for (const base of top3) {
      for (const extra of fullPool) {
        if (base.pigments.some(p => p.id === extra.id)) continue;
        for (const w4 of [10, 20, 30]) {
          const scale = (100 - w4) / 100;
          evalCombo(
            [...base.pigments, extra],
            [...base.ratios.map(r => r * scale), w4]
          );
        }
      }
    }
    candidates.sort((a, b) => a.score - b.score);
  }

  const unique = [];
  const seen = new Set();
  for (const c of candidates) {
    const key = c.pigments.map(p => p.id).sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(c);
    if (unique.length >= limit) break;
  }
  return unique;
}
