/* ============================================================
   LUMICHROME — Perceptual OKLCH Palette Generator Engine
   - Preserves exact base colour (index 0) and all locked slots
   - Binary-search OKLCH -> sRGB gamut mapping
   - Distinct harmony algorithms + balancing + quality validation
   ============================================================ */

import {
  clamp,
  contrastRatio,
  hexToRgb,
  normalizeHex,
  oklabDistance,
  rgbToHex,
  rgbToOklch
} from './color.js';

function oklchToLinearSrgb(L, C, hDeg) {
  const rad = (hDeg * Math.PI) / 180;
  const a = C * Math.cos(rad);
  const b = C * Math.sin(rad);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  };
}

function inSrgbGamut({ r, g, b }) {
  const eps = 1e-5;
  return r >= -eps && r <= 1 + eps && g >= -eps && g <= 1 + eps && b >= -eps && b <= 1 + eps;
}

function linearToHex({ r, g, b }) {
  const delin = v => {
    const c = clamp(v, 0, 1);
    return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  };
  return rgbToHex({ r: delin(r) * 255, g: delin(g) * 255, b: delin(b) * 255 });
}

export function gamutMapOklch(L, C, h) {
  const safeL = clamp(L, 0.03, 0.97);
  const safeH = ((h % 360) + 360) % 360;
  let safeC = Math.max(0, C);

  const direct = oklchToLinearSrgb(safeL, safeC, safeH);
  if (inSrgbGamut(direct)) {
    return { hex: linearToHex(direct), L: safeL, C: safeC, h: safeH, clipped: false };
  }

  let lo = 0;
  let hi = safeC;
  for (let iter = 0; iter < 18; iter++) {
    const mid = (lo + hi) / 2;
    if (inSrgbGamut(oklchToLinearSrgb(safeL, mid, safeH))) lo = mid;
    else hi = mid;
  }
  const mapped = oklchToLinearSrgb(safeL, lo, safeH);
  return { hex: linearToHex(mapped), L: safeL, C: lo, h: safeH, clipped: true };
}

function pseudoNoise(seed, idx) {
  const x = Math.sin((seed + 1) * 12.9898 + (idx + 1) * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1; // -1..1
}

const VARIATION_PROFILE = {
  subtle: { lSpan: 0.14, cScale: 0.10, lJitter: 0.04, cJitter: 0.015 },
  balanced: { lSpan: 0.28, cScale: 0.22, lJitter: 0.08, cJitter: 0.03 },
  expressive: { lSpan: 0.40, cScale: 0.34, lJitter: 0.13, cJitter: 0.05 }
};

function candidateSpecs(baseOklch, method, n, options) {
  const { spread = 28, variation = 'balanced', seed = 0, lightnessBias = 0 } = options;
  const prof = VARIATION_PROFILE[variation] || VARIATION_PROFILE.balanced;
  const isNeutralBase = baseOklch.C < 0.015;
  const workC = isNeutralBase ? (variation === 'subtle' ? 0.07 : variation === 'expressive' ? 0.15 : 0.11) : clamp(baseOklch.C, 0.04, 0.26);
  const h0 = isNeutralBase ? (seed * 53) % 360 : baseOklch.h;
  const l0 = baseOklch.L;
  const specs = [{ exactBase: true, L: l0, C: baseOklch.C, h: baseOklch.h }];

  // Alternating light/dark targets relative to base lightness
  const lOffsets = [-0.22, 0.22, -0.34, 0.34, -0.12, 0.12, -0.42, 0.42];
  const jitterL = i => (seed > 0 ? pseudoNoise(seed, i) * prof.lJitter : 0) + (lightnessBias / 100) * (i % 2 === 0 ? 0.35 : -0.35);
  const jitterC = i => (seed > 0 ? pseudoNoise(seed + 7, i) * prof.cJitter : 0);

  for (let i = 1; i < n; i++) {
    const step = i - 1;
    let h = h0;
    let L = l0;
    let C = workC;

    switch (method) {
      case 'analogous': {
        const side = i % 2 === 1 ? 1 : -1;
        const ring = Math.ceil(i / 2);
        h = h0 + side * ring * spread + (seed > 0 ? pseudoNoise(seed, i) * 5 : 0);
        L = clamp(l0 + (i % 2 === 1 ? 0.12 : -0.14) * (ring * 0.65) + jitterL(i), 0.14, 0.92);
        C = clamp(workC * (1 - 0.06 * ring) + jitterC(i), 0.03, 0.28);
        break;
      }
      case 'complementary': {
        const onComp = i % 2 === 1;
        const ring = Math.floor(step / 2);
        h = onComp ? h0 + 180 + (ring ? (ring % 2 ? 12 : -12) : 0) : h0 + (ring ? (ring % 2 ? 10 : -10) : 0);
        if (i === 1) {
          L = l0 < 0.55 ? clamp(l0 + 0.26 + jitterL(i), 0.2, 0.9) : clamp(l0 - 0.26 + jitterL(i), 0.15, 0.85);
          C = clamp(workC * (0.95 + (seed > 0 ? pseudoNoise(seed, i) * 0.12 : 0)), 0.04, 0.27);
        } else {
          L = clamp(l0 + lOffsets[step % lOffsets.length] * (prof.lSpan / 0.28) + jitterL(i), 0.12, 0.92);
          C = clamp(workC * (0.72 + (i % 3) * 0.15) + jitterC(i), 0.03, 0.26);
        }
        break;
      }
      case 'split': {
        const angles = [150, 210, 24, -24, 180];
        h = h0 + angles[step % angles.length];
        L = clamp(l0 + lOffsets[step % lOffsets.length] * 0.85 + jitterL(i), 0.14, 0.92);
        C = clamp(workC * (i <= 2 ? 0.95 : 0.78) + jitterC(i), 0.03, 0.27);
        break;
      }
      case 'triadic': {
        const angles = [120, 240, 120, 240, 0];
        h = h0 + angles[step % angles.length] + (i >= 3 ? (i % 2 ? 14 : -14) : 0);
        L = clamp(l0 + (i === 1 ? 0.16 : i === 2 ? -0.18 : lOffsets[step % lOffsets.length]) + jitterL(i), 0.14, 0.92);
        C = clamp(workC * (i <= 2 ? 0.96 : 0.75) + jitterC(i), 0.03, 0.27);
        break;
      }
      case 'square': {
        const angles = [90, 180, 270, 45, 135, 225, 315];
        h = h0 + angles[step % angles.length];
        L = clamp(l0 + [0.16, -0.20, 0.08, -0.28, 0.26][step % 5] + jitterL(i), 0.14, 0.92);
        C = clamp(workC * (i <= 3 ? 0.94 : 0.72) + jitterC(i), 0.03, 0.26);
        break;
      }
      case 'tetradic': {
        const angles = [60, 180, 240, 30, 210, 300];
        h = h0 + angles[step % angles.length];
        L = clamp(l0 + [0.18, -0.22, 0.10, -0.28, 0.24][step % 5] + jitterL(i), 0.14, 0.92);
        C = clamp(workC * (i <= 3 ? 0.92 : 0.74) + jitterC(i), 0.03, 0.26);
        break;
      }
      case 'compound': {
        const angles = [24, 180, 156, 204, -24, 12, -12];
        h = h0 + angles[step % angles.length];
        L = clamp(l0 + lOffsets[step % lOffsets.length] + jitterL(i), 0.13, 0.92);
        C = clamp(workC * (0.82 + (i % 2) * 0.18) + jitterC(i), 0.03, 0.27);
        break;
      }
      case 'shades': {
        const t = i / Math.max(1, n - 1);
        const minL = 0.14;
        const maxL = 0.92;
        const targetL = l0 > 0.55 ? l0 - t * (l0 - minL) : l0 + (i % 2 === 1 ? 1 : -1) * t * 0.42;
        L = clamp(targetL + jitterL(i) * 0.4, minL, maxL);
        C = isNeutralBase ? 0 : clamp(baseOklch.C * (1 - Math.abs(L - l0) * 0.55), 0.015, 0.26);
        h = baseOklch.h;
        break;
      }
      case 'monochromatic': {
        const ladder = [0.88, 0.72, 0.56, 0.40, 0.24, 0.93, 0.64, 0.32, 0.48, 0.80, 0.18];
        let candL = ladder[step % ladder.length];
        if (Math.abs(candL - l0) < 0.09) candL = clamp(candL + (candL > 0.5 ? -0.14 : 0.14), 0.12, 0.94);
        L = clamp(candL + jitterL(i) * 0.4, 0.12, 0.94);
        C = isNeutralBase ? 0 : clamp(baseOklch.C * (0.45 + 0.65 * Math.sin(Math.PI * L)), 0.015, 0.26);
        h = baseOklch.h;
        break;
      }
      case 'golden': {
        h = h0 + i * 137.508 + (seed > 0 ? seed * 19 : 0);
        L = clamp(l0 + lOffsets[step % lOffsets.length] * 0.9 + jitterL(i), 0.15, 0.91);
        C = clamp(workC * (0.85 + (i % 3) * 0.1) + jitterC(i), 0.03, 0.26);
        break;
      }
      case 'custom':
      default: {
        h = h0 + i * 32 + (seed > 0 ? pseudoNoise(seed, i) * 18 : 0);
        L = clamp(l0 + lOffsets[step % lOffsets.length] * 0.75 + jitterL(i), 0.15, 0.92);
        C = clamp(workC + jitterC(i), 0.03, 0.26);
        break;
      }
    }

    specs.push({ exactBase: false, L, C, h: ((h % 360) + 360) % 360 });
  }
  return specs;
}

function balanceAndDeduplicate(specs, baseHex, method, lockedPalette) {
  const isMono = method === 'monochromatic' || method === 'shades';
  const result = [];
  let clippedCount = 0;

  for (let i = 0; i < specs.length; i++) {
    if (lockedPalette?.[i]?.locked) {
      result.push({ hex: lockedPalette[i].hex, locked: true });
      continue;
    }
    if (i === 0 && specs[0].exactBase) {
      result.push({ hex: baseHex, locked: Boolean(lockedPalette?.[0]?.locked) });
      continue;
    }

    let { L, C, h } = specs[i];
    let mapped = gamutMapOklch(L, C, h);
    if (mapped.clipped) clippedCount++;

    // Ensure perceptual distinction from all already-placed colours
    let attempts = 0;
    while (attempts < 10) {
      const tooClose = result.some(r => oklabDistance(r.hex, mapped.hex) < 8);
      if (!tooClose) break;
      attempts++;
      const dir = attempts % 2 === 1 ? 1 : -1;
      L = clamp(L + dir * 0.11 * Math.ceil(attempts / 2), 0.10, 0.95);
      if (!isMono) h = (h + dir * 9) % 360;
      else C = clamp(C + dir * 0.025, 0, 0.26);
      mapped = gamutMapOklch(L, C, h);
    }

    result.push({ hex: mapped.hex, locked: false });
  }

  return { palette: result, clippedCount };
}

export function validatePaletteQuality(colors) {
  const hexes = colors.map(c => (typeof c === 'string' ? c : c.hex));
  const warnings = [];
  let minDistance = Infinity;
  let maxContrast = 1;
  let minL = 1;
  let maxL = 0;
  let excessiveChroma = false;

  const seen = new Set();
  let duplicates = 0;
  for (let i = 0; i < hexes.length; i++) {
    const h = hexes[i];
    if (seen.has(h)) duplicates++;
    seen.add(h);
    const ok = rgbToOklch(hexToRgb(h));
    if (ok.L < minL) minL = ok.L;
    if (ok.L > maxL) maxL = ok.L;
    if (ok.C > 0.29) excessiveChroma = true;

    for (let j = i + 1; j < hexes.length; j++) {
      const d = oklabDistance(h, hexes[j]);
      if (d < minDistance) minDistance = d;
      const cr = contrastRatio(h, hexes[j]);
      if (cr > maxContrast) maxContrast = cr;
    }
  }

  let adjacentClose = false;
  for (let i = 0; i < hexes.length - 1; i++) {
    if (oklabDistance(hexes[i], hexes[i + 1]) < 7.5) adjacentClose = true;
  }

  if (duplicates > 0) warnings.push(`${duplicates} duplicate colour${duplicates > 1 ? 's' : ''} detected`);
  if (adjacentClose) warnings.push('Very similar adjacent colours');
  if (maxContrast < 3.0 && hexes.length >= 2) warnings.push('Low contrast across palette (< 3:1)');
  if (excessiveChroma) warnings.push('Very high chroma (> 0.29)');
  if (maxL - minL < 0.16 && hexes.length >= 3) warnings.push('Narrow lightness range');

  return {
    warnings,
    stats: {
      minDistance: minDistance === Infinity ? 0 : Number(minDistance.toFixed(1)),
      maxContrast: Number(maxContrast.toFixed(2)),
      lightnessSpan: Number(((maxL - minL) * 100).toFixed(0))
    }
  };
}

export function generateOklchPalette({
  baseHex,
  method = 'analogous',
  size = 5,
  spread = 28,
  variation = 'balanced',
  lightnessBias = 0,
  seed = 0,
  existingPalette = null,
  preserveLocked = false
}) {
  const safeBase = normalizeHex(baseHex) || '#3157D5';
  const baseOklch = rgbToOklch(hexToRgb(safeBase));
  const lockedRef = preserveLocked && Array.isArray(existingPalette) ? existingPalette : null;

  if (method === 'custom' && preserveLocked && Array.isArray(existingPalette) && existingPalette.length) {
    const out = existingPalette.slice(0, size).map((c, idx) => {
      if (c.locked) return { ...c };
      if (idx === 0) return { hex: safeBase, locked: false };
      const ok = rgbToOklch(hexToRgb(c.hex));
      const mapped = gamutMapOklch(
        clamp(ok.L + pseudoNoise(seed, idx) * 0.08, 0.12, 0.94),
        ok.C,
        ok.h + pseudoNoise(seed + 3, idx) * 12
      );
      return { hex: mapped.hex, locked: false };
    });
    while (out.length < size) {
      const idx = out.length;
      const mapped = gamutMapOklch(clamp(baseOklch.L + (idx % 2 ? 0.2 : -0.2), 0.15, 0.9), Math.max(0.08, baseOklch.C), baseOklch.h + idx * 35);
      out.push({ hex: mapped.hex, locked: false });
    }
    return { palette: out, quality: validatePaletteQuality(out), clippedCount: 0 };
  }

  const specs = candidateSpecs(baseOklch, method, size, {
    spread,
    variation,
    seed,
    lightnessBias
  });

  const { palette, clippedCount } = balanceAndDeduplicate(specs, safeBase, method, lockedRef);
  return {
    palette,
    clippedCount,
    quality: validatePaletteQuality(palette)
  };
}
