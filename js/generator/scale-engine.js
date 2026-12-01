/* ============================================================
   LUMICHROME — Perceptual Scale Generator (hihayk Scale-inspired)
   Generates 5–15 step UI/design scales around an exact base colour.
   ============================================================ */

import { clamp, colorFormats, hexToRgb, normalizeHex, rgbToOklch } from '../color.js';
import { gamutMapOklch } from '../generator-engine.js';

export function generateColorScale({
  baseHex,
  steps = 9,
  lightestL = 0.96,
  darkestL = 0.16,
  hueShift = 0,
  satCurve = 0,
  lightCurve = 0
}) {
  const safeBase = normalizeHex(baseHex) || '#3157D5';
  const baseOk = rgbToOklch(hexToRgb(safeBase));
  const total = clamp(Math.round(steps), 5, 15);
  const hiL = clamp(lightestL, 0.72, 0.99);
  const loL = clamp(darkestL, 0.05, 0.45);

  // Place base color at the step closest to its natural lightness
  const normPos = clamp((hiL - baseOk.L) / Math.max(0.05, hiL - loL), 0.1, 0.9);
  const baseIndex = clamp(Math.round(normPos * (total - 1)), 1, total - 2);

  const scale = [];
  for (let i = 0; i < total; i++) {
    if (i === baseIndex) {
      scale.push({
        step: i + 1,
        hex: safeBase,
        isBase: true,
        ...colorFormats(safeBase)
      });
      continue;
    }

    let L;
    let rel;
    if (i < baseIndex) {
      const t = i / baseIndex; // 0 (lightest) -> 1 (base)
      const curved = Math.pow(t, 1 + lightCurve * 0.45);
      L = hiL + (baseOk.L - hiL) * curved;
      rel = -(1 - t);
    } else {
      const t = (i - baseIndex) / (total - 1 - baseIndex); // 0 (base) -> 1 (darkest)
      const curved = Math.pow(t, 1 - lightCurve * 0.35);
      L = baseOk.L + (loL - baseOk.L) * curved;
      rel = t;
    }

    const h = baseOk.h + rel * hueShift;
    const edgeDamp = 1 - Math.abs(rel) * (0.45 - satCurve * 0.25);
    const C = baseOk.C < 0.01 ? 0 : clamp(baseOk.C * Math.max(0.22, edgeDamp), 0.01, 0.32);
    const mapped = gamutMapOklch(L, C, h).hex;
    scale.push({
      step: i + 1,
      hex: mapped,
      isBase: false,
      ...colorFormats(mapped)
    });
  }

  return { scale, baseIndex };
}

export function exportScaleCode(format, scale, name = 'primary') {
  const slug = String(name || 'primary').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'primary';
  if (format === 'scss') {
    return scale.map(s => `$${slug}-${s.step * 100}: ${s.hex};${s.isBase ? ' // base' : ''}`).join('\n');
  }
  if (format === 'tailwind') {
    const rows = scale.map(s => `  '${s.step * 100}': '${s.hex}',`).join('\n');
    return `'${slug}': {\n${rows}\n}`;
  }
  if (format === 'json') {
    return JSON.stringify(Object.fromEntries(scale.map(s => [String(s.step * 100), s.hex])), null, 2);
  }
  // CSS variables
  return `:root {\n${scale.map(s => `  --${slug}-${s.step * 100}: ${s.hex};`).join('\n')}\n}`;
}
