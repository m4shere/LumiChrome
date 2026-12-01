import {
  clamp,
  normalizeHex,
  hexToRgb,
  rgbToHex,
  rgbToOklab,
  oklabToRgb,
  rgbToOklch,
  oklchToRgb
} from './color.js';

export const BLENDER_MIN_STEPS = 3;
export const BLENDER_MAX_STEPS = 20;

export const EASINGS = {
  linear: {
    id: 'linear',
    label: 'Linear',
    formula: 'f(t) = t',
    fn: t => t,
    path: 'M 4 28 L 36 4'
  },
  'ease-in': {
    id: 'ease-in',
    label: 'Ease in',
    formula: 'f(t) = t²',
    fn: t => t * t,
    path: 'M 4 28 Q 24 28 36 4'
  },
  'ease-out': {
    id: 'ease-out',
    label: 'Ease out',
    formula: 'f(t) = 1 − (1 − t)²',
    fn: t => 1 - (1 - t) * (1 - t),
    path: 'M 4 28 Q 16 4 36 4'
  },
  'in-out': {
    id: 'in-out',
    label: 'In-out',
    formula: 'f(t) = 3t² − 2t³',
    fn: t => 3 * t * t - 2 * t * t * t,
    path: 'M 4 28 C 18 28 22 4 36 4'
  }
};

export const INTERPOLATION_SPACES = {
  oklab: {
    id: 'oklab',
    name: 'Smooth',
    spaceLabel: 'OKLab',
    description: 'Perceptually balanced interpolation without muddy midtones.'
  },
  oklch: {
    id: 'oklch',
    name: 'Vivid',
    spaceLabel: 'OKLCH',
    description: 'Interpolates lightness, chroma and hue along the shortest arc.'
  },
  srgb: {
    id: 'srgb',
    name: 'Classic',
    spaceLabel: 'sRGB',
    description: 'Traditional encoded RGB channel interpolation.'
  },
  'linear-srgb': {
    id: 'linear-srgb',
    name: 'sRGB Linear',
    spaceLabel: 'Linear RGB',
    description: 'Linear-light RGB blending before gamma re-encoding.'
  }
};

function srgbToLinear(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgb(v) {
  const c = clamp(v, 0, 1);
  return (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055) * 255;
}

export function interpolateColor(hexA, hexB, t, space = 'oklab') {
  const u = clamp(t, 0, 1);
  const aHex = normalizeHex(hexA) || '#C0844A';
  const bHex = normalizeHex(hexB) || '#2DA6A2';

  if (u === 0) return aHex;
  if (u === 1) return bHex;

  if (space === 'srgb') {
    const a = hexToRgb(aHex), b = hexToRgb(bHex);
    return rgbToHex({
      r: a.r + (b.r - a.r) * u,
      g: a.g + (b.g - a.g) * u,
      b: a.b + (b.b - a.b) * u
    });
  }

  if (space === 'linear-srgb') {
    const a = hexToRgb(aHex), b = hexToRgb(bHex);
    const lr = srgbToLinear(a.r) + (srgbToLinear(b.r) - srgbToLinear(a.r)) * u;
    const lg = srgbToLinear(a.g) + (srgbToLinear(b.g) - srgbToLinear(a.g)) * u;
    const lb = srgbToLinear(a.b) + (srgbToLinear(b.b) - srgbToLinear(a.b)) * u;
    return rgbToHex({
      r: linearToSrgb(lr),
      g: linearToSrgb(lg),
      b: linearToSrgb(lb)
    });
  }

  if (space === 'oklch') {
    const a = rgbToOklch(hexToRgb(aHex));
    const b = rgbToOklch(hexToRgb(bHex));
    const aAchromatic = a.C < 0.002;
    const bAchromatic = b.C < 0.002;
    let h1 = a.h, h2 = b.h;
    if (aAchromatic && !bAchromatic) h1 = h2;
    else if (bAchromatic && !aAchromatic) h2 = h1;
    const dh = ((h2 - h1 + 540) % 360) - 180;
    const h = (h1 + dh * u + 360) % 360;
    return rgbToHex(oklchToRgb({
      L: a.L + (b.L - a.L) * u,
      C: a.C + (b.C - a.C) * u,
      h
    }));
  }

  // Default: OKLab
  const a = rgbToOklab(hexToRgb(aHex));
  const b = rgbToOklab(hexToRgb(bHex));
  return rgbToHex(oklabToRgb({
    L: a.L + (b.L - a.L) * u,
    a: a.a + (b.a - a.a) * u,
    b: a.b + (b.b - a.b) * u
  }));
}

export function buildBlendedStops(startHex, endHex, steps, space, easing, prevStops = []) {
  const count = clamp(Math.round(Number(steps) || 5), BLENDER_MIN_STEPS, BLENDER_MAX_STEPS);
  const easeFn = EASINGS[easing]?.fn || EASINGS.linear.fn;
  const sHex = normalizeHex(startHex) || '#C0844A';
  const eHex = normalizeHex(endHex) || '#2DA6A2';

  const stops = [];
  for (let i = 0; i < count; i++) {
    const linearT = count === 1 ? 0 : i / (count - 1);
    const easedT = easeFn(linearT);

    if (i === 0) {
      stops.push({
        hex: sHex,
        t: 0,
        locked: Boolean(prevStops[0]?.locked),
        manual: false,
        endpoint: 'start'
      });
      continue;
    }
    if (i === count - 1) {
      stops.push({
        hex: eHex,
        t: 1,
        locked: Boolean(prevStops[prevStops.length - 1]?.locked),
        manual: false,
        endpoint: 'end'
      });
      continue;
    }

    const existing = prevStops[i];
    if (existing && !existing.endpoint && (existing.locked || existing.manual)) {
      stops.push({
        hex: normalizeHex(existing.hex) || interpolateColor(sHex, eHex, easedT, space),
        t: typeof existing.t === 'number' ? clamp(existing.t, 0, 1) : easedT,
        locked: Boolean(existing.locked),
        manual: Boolean(existing.manual),
        endpoint: null
      });
    } else {
      stops.push({
        hex: interpolateColor(sHex, eHex, easedT, space),
        t: easedT,
        locked: false,
        manual: false,
        endpoint: null
      });
    }
  }
  return stops;
}

export function encodeBlenderShareUrl(blenderState) {
  const params = new URLSearchParams();
  params.set('s', (blenderState.start || '#C0844A').replace('#', ''));
  params.set('e', (blenderState.end || '#2DA6A2').replace('#', ''));
  params.set('n', String(clamp(blenderState.steps, BLENDER_MIN_STEPS, BLENDER_MAX_STEPS)));
  params.set('sp', blenderState.space);
  params.set('ea', blenderState.easing);
  const stopTokens = (blenderState.stops || []).map((st, idx, arr) => {
    const code = st.hex.replace('#', '');
    const flags = `${st.manual ? 'm' : ''}${st.locked ? 'l' : ''}`;
    const pos = idx > 0 && idx < arr.length - 1 ? `@${Math.round(clamp(st.t, 0, 1) * 100)}` : '';
    return `${code}${flags ? '.' + flags : ''}${pos}`;
  });
  params.set('st', stopTokens.join(','));
  const base = `${location.origin}${location.pathname}`;
  return `${base}#blender?${params.toString()}`;
}

export function decodeBlenderShareUrl(hashString) {
  const qIndex = String(hashString || '').indexOf('?');
  if (qIndex === -1) return null;
  const params = new URLSearchParams(hashString.slice(qIndex + 1));
  const start = normalizeHex(params.get('s'));
  const end = normalizeHex(params.get('e'));
  const stepsRaw = Number(params.get('n'));
  const space = params.get('sp');
  const easing = params.get('ea');
  const rawStops = params.get('st');

  if (!start || !end) return null;
  const steps = Number.isFinite(stepsRaw) ? clamp(Math.round(stepsRaw), BLENDER_MIN_STEPS, BLENDER_MAX_STEPS) : 5;
  const validSpace = INTERPOLATION_SPACES[space] ? space : 'oklab';
  const validEasing = EASINGS[easing] ? easing : 'linear';

  let parsedStops = [];
  if (rawStops) {
    const parts = rawStops.split(',').slice(0, BLENDER_MAX_STEPS);
    if (parts.length >= BLENDER_MIN_STEPS) {
      parsedStops = parts.map((token, idx) => {
        const [hexAndFlags, posStr] = token.split('@');
        const [hexPart, flags = ''] = hexAndFlags.split('.');
        const hex = normalizeHex(hexPart) || start;
        const t = posStr !== undefined && !Number.isNaN(Number(posStr))
          ? clamp(Number(posStr) / 100, 0, 1)
          : idx / Math.max(1, parts.length - 1);
        return {
          hex,
          t,
          manual: flags.includes('m'),
          locked: flags.includes('l'),
          endpoint: idx === 0 ? 'start' : idx === parts.length - 1 ? 'end' : null
        };
      });
    }
  }

  return {
    start,
    end,
    steps: parsedStops.length >= BLENDER_MIN_STEPS ? parsedStops.length : steps,
    space: validSpace,
    easing: validEasing,
    stops: parsedStops
  };
}
