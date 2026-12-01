/* ============================================================
   LUMICHROME — Organic Anchor-Based Palette Engine (Poline-inspired)
   Polar-OKLCH interpolation between draggable spatial anchors
   with 8 distribution curves, arc tension, and closed-loop mode.
   ============================================================ */

import { clamp, hexToRgb, normalizeHex, rgbToOklch } from '../color.js';
import { gamutMapOklch } from '../generator-engine.js';

export const ORGANIC_DISTRIBUTIONS = [
  { id: 'linear', label: 'Linear', fn: t => t },
  { id: 'easeIn', label: 'Ease In', fn: t => t * t },
  { id: 'easeOut', label: 'Ease Out', fn: t => 1 - (1 - t) * (1 - t) },
  { id: 'easeInOut', label: 'Ease In-Out', fn: t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2) },
  { id: 'quadratic', label: 'Quadratic', fn: t => Math.pow(t, 2.2) },
  { id: 'cubic', label: 'Cubic', fn: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) },
  { id: 'quartic', label: 'Quartic', fn: t => (t < 0.5 ? 8 * Math.pow(t, 4) : 1 - Math.pow(-2 * t + 2, 4) / 2) },
  { id: 'sinusoidal', label: 'Sinusoidal', fn: t => -(Math.cos(Math.PI * t) - 1) / 2 }
];

function lerpHue(h1, h2, t) {
  let diff = ((h2 - h1 + 540) % 360) - 180;
  return (h1 + diff * t + 360) % 360;
}

export function generateOrganicPalette({
  anchors = [],
  count = 6,
  distribution = 'sinusoidal',
  closedLoop = false,
  hueShift = 0,
  satScale = 1,
  lightBias = 0,
  arc = 0.22
}) {
  const valid = (anchors || [])
    .map(a => ({
      x: clamp(Number(a.x ?? 0.5), 0.04, 0.96),
      y: clamp(Number(a.y ?? 0.5), 0.04, 0.96),
      hex: normalizeHex(a.hex) || '#3157D5'
    }));

  if (valid.length < 2) {
    return { colors: valid.map(v => v.hex), points: valid };
  }

  const distObj = ORGANIC_DISTRIBUTIONS.find(d => d.id === distribution) || ORGANIC_DISTRIBUTIONS[7];
  const ease = distObj.fn;
  const totalSegments = closedLoop ? valid.length : valid.length - 1;
  const colors = [];
  const points = [];

  const okAnchors = valid.map(a => ({ ...a, ok: rgbToOklch(hexToRgb(a.hex)) }));

  for (let i = 0; i < count; i++) {
    const rawT = count === 1 ? 0 : i / (closedLoop ? count : count - 1);
    const segFloat = rawT * totalSegments;
    const segIdx = Math.min(totalSegments - 1, Math.floor(segFloat));
    const localT = ease(clamp(segFloat - segIdx, 0, 1));

    const a = okAnchors[segIdx];
    const b = okAnchors[(segIdx + 1) % okAnchors.length];

    // Spatial curve interpolation with perpendicular arc offset
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const arcBump = Math.sin(Math.PI * localT) * arc * 0.25;
    const px = clamp(a.x + dx * localT - dy * arcBump, 0.04, 0.96);
    const py = clamp(a.y + dy * localT + dx * arcBump, 0.04, 0.96);

    // Exact anchor colors at endpoints when not shifted
    if (i === 0 && hueShift === 0 && satScale === 1 && lightBias === 0) {
      colors.push(a.hex);
      points.push({ x: a.x, y: a.y, hex: a.hex });
      continue;
    }
    if (!closedLoop && i === count - 1 && hueShift === 0 && satScale === 1 && lightBias === 0) {
      const last = okAnchors[okAnchors.length - 1];
      colors.push(last.hex);
      points.push({ x: last.x, y: last.y, hex: last.hex });
      continue;
    }

    const h = lerpHue(a.ok.h, b.ok.h, localT) + hueShift + arc * Math.sin(Math.PI * localT) * 24;
    const C = clamp((a.ok.C + (b.ok.C - a.ok.C) * localT) * satScale, 0, 0.32);
    const L = clamp(a.ok.L + (b.ok.L - a.ok.L) * localT + lightBias, 0.08, 0.95);
    const mapped = gamutMapOklch(L, C, h).hex;

    colors.push(mapped);
    points.push({ x: px, y: py, hex: mapped });
  }

  return { colors, points };
}
