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
  if (blenderState.activeTab === 'blend') {
    params.set('tab', 'blend');
    params.set('b', (normalizeHex(blenderState.blendBase) || '#C0844A').replace('#', ''));
    params.set('t', (normalizeHex(blenderState.blendTop) || '#2DA6A2').replace('#', ''));
    params.set('m', BLEND_MODE_MAP[blenderState.blendMode] ? blenderState.blendMode : 'multiply');
    params.set('o', String(clamp(Math.round(Number(blenderState.blendOpacity ?? 100)), 0, 100)));
    const base = `${location.origin}${location.pathname}`;
    return `${base}#blender?${params.toString()}`;
  }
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

  if (params.get('tab') === 'blend' || params.has('b')) {
    const blendBase = normalizeHex(params.get('b'));
    const blendTop = normalizeHex(params.get('t'));
    if (!blendBase || !blendTop) return null;
    const rawMode = params.get('m');
    const blendMode = BLEND_MODE_MAP[rawMode] ? rawMode : 'multiply';
    const opRaw = Number(params.get('o'));
    const blendOpacity = Number.isFinite(opRaw) ? clamp(Math.round(opRaw), 0, 100) : 100;
    return {
      activeTab: 'blend',
      blendBase,
      blendTop,
      blendMode,
      blendOpacity
    };
  }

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
    activeTab: 'mix',
    start,
    end,
    steps: parsedStops.length >= BLENDER_MIN_STEPS ? parsedStops.length : steps,
    space: validSpace,
    easing: validEasing,
    stops: parsedStops
  };
}

// ============================================================
// W3C Compositing & Blending Level 1 (16 Digital Blend Modes)
// ============================================================
export const BLEND_MODES = [
  { id: 'normal', label: 'Normal', group: 'Basic', kind: 'separable', formula: 'B(b, s) = s', summary: 'Replaces the base pixel with the blend colour (scaled by layer opacity).' },
  { id: 'multiply', label: 'Multiply', group: 'Darken', kind: 'separable', formula: 'B(b, s) = b × s', summary: 'Multiplies base and blend channels, always darkening unless blended with pure white (#FFFFFF).' },
  { id: 'darken', label: 'Darken', group: 'Darken', kind: 'separable', formula: 'B(b, s) = min(b, s)', summary: 'Retains whichever RGB channel is darker between base and blend.' },
  { id: 'color-burn', label: 'Color Burn', group: 'Darken', kind: 'separable', formula: '1 − min(1, (1 − b) / s)', summary: 'Increases contrast while darkening base tones toward the blend colour; white leaves base unchanged.' },
  { id: 'screen', label: 'Screen', group: 'Lighten', kind: 'separable', formula: '1 − (1 − b)(1 − s)', summary: 'Inverts, multiplies and re-inverts both colours—similar to projecting two lights together.' },
  { id: 'lighten', label: 'Lighten', group: 'Lighten', kind: 'separable', formula: 'B(b, s) = max(b, s)', summary: 'Keeps whichever RGB channel is brighter between base and blend.' },
  { id: 'color-dodge', label: 'Color Dodge', group: 'Lighten', kind: 'separable', formula: 'min(1, b / (1 − s))', summary: 'Brightens base tones by lowering contrast toward the blend colour; black leaves base unchanged.' },
  { id: 'overlay', label: 'Overlay', group: 'Contrast', kind: 'separable', formula: 'HardLight(s, b)', summary: 'Multiplies dark base regions and screens light base regions—preserving base highlights and shadows.' },
  { id: 'hard-light', label: 'Hard Light', group: 'Contrast', kind: 'separable', formula: 'b ≤ 0.5 ? 2bs : 1 − 2(1−b)(1−s)...', summary: 'Depends on blend colour lightness: dark blend multiplies, light blend screens like a harsh spotlight.' },
  { id: 'soft-light', label: 'Soft Light', group: 'Contrast', kind: 'separable', formula: 'W3C Soft-Light spline', summary: 'Subtly dodges or burns based on blend lightness, yielding diffused contrast without harsh clipping.' },
  { id: 'difference', label: 'Difference', group: 'Comparative', kind: 'separable', formula: '|b − s|', summary: 'Subtracts the dimmer channel from the brighter channel; identical colours cancel to #000000.' },
  { id: 'exclusion', label: 'Exclusion', group: 'Comparative', kind: 'separable', formula: 'b + s − 2bs', summary: 'Softer version of Difference: blending with 50% grey yields 50% grey rather than sharpening extremes.' },
  { id: 'hue', label: 'Hue', group: 'Component', kind: 'non-separable', formula: 'SetLum(SetSat(s, Sat(b)), Lum(b))', summary: 'Applies the blend hue while keeping the base colour’s saturation and Rec. 601 luminosity.' },
  { id: 'saturation', label: 'Saturation', group: 'Component', kind: 'non-separable', formula: 'SetLum(SetSat(b, Sat(s)), Lum(b))', summary: 'Takes saturation from the blend colour while retaining base hue and luminosity.' },
  { id: 'color', label: 'Color', group: 'Component', kind: 'non-separable', formula: 'SetLum(s, Lum(b))', summary: 'Combines blend hue and saturation with the base colour’s luminosity—classic digital tinting mode.' },
  { id: 'luminosity', label: 'Luminosity', group: 'Component', kind: 'non-separable', formula: 'SetLum(b, Lum(s))', summary: 'Applies the blend colour’s luminosity to the base hue and saturation.' }
];

export const BLEND_MODE_MAP = Object.fromEntries(BLEND_MODES.map(m => [m.id, m]));

function blendChannel(mode, b, s) {
  switch (mode) {
    case 'normal': return s;
    case 'multiply': return b * s;
    case 'screen': return b + s - b * s;
    case 'darken': return Math.min(b, s);
    case 'lighten': return Math.max(b, s);
    case 'color-dodge':
      if (b <= 0) return 0;
      if (s >= 1) return 1;
      return Math.min(1, b / (1 - s));
    case 'color-burn':
      if (b >= 1) return 1;
      if (s <= 0) return 0;
      return 1 - Math.min(1, (1 - b) / s);
    case 'hard-light':
      return s <= 0.5 ? (2 * b * s) : (1 - 2 * (1 - b) * (1 - s));
    case 'overlay':
      return b <= 0.5 ? (2 * b * s) : (1 - 2 * (1 - b) * (1 - s));
    case 'soft-light': {
      if (s <= 0.5) return b - (1 - 2 * s) * b * (1 - b);
      const d = b <= 0.25 ? ((16 * b - 12) * b + 4) * b : Math.sqrt(b);
      return b + (2 * s - 1) * (d - b);
    }
    case 'difference': return Math.abs(b - s);
    case 'exclusion': return b + s - 2 * b * s;
    default: return s;
  }
}

function w3cLum(c) {
  return 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
}

function w3cClipColor(c) {
  const l = w3cLum(c);
  const n = Math.min(c.r, c.g, c.b);
  const x = Math.max(c.r, c.g, c.b);
  let { r, g, b } = c;
  if (n < 0 && (l - n) > 1e-9) {
    r = l + ((r - l) * l) / (l - n);
    g = l + ((g - l) * l) / (l - n);
    b = l + ((b - l) * l) / (l - n);
  }
  if (x > 1 && (x - l) > 1e-9) {
    r = l + ((r - l) * (1 - l)) / (x - l);
    g = l + ((g - l) * (1 - l)) / (x - l);
    b = l + ((b - l) * (1 - l)) / (x - l);
  }
  return { r: clamp(r, 0, 1), g: clamp(g, 0, 1), b: clamp(b, 0, 1) };
}

function w3cSetLum(c, l) {
  const d = l - w3cLum(c);
  return w3cClipColor({ r: c.r + d, g: c.g + d, b: c.b + d });
}

function w3cSat(c) {
  return Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
}

function w3cSetSat(c, s) {
  const keys = ['r', 'g', 'b'].sort((k1, k2) => c[k1] - c[k2]);
  const [minK, midK, maxK] = keys;
  const out = { r: 0, g: 0, b: 0 };
  if (c[maxK] > c[minK]) {
    out[midK] = ((c[midK] - c[minK]) * s) / (c[maxK] - c[minK]);
    out[maxK] = s;
  }
  return out;
}

export function blendColors(baseHex, blendHex, mode = 'normal', opacity = 100) {
  const bHex = normalizeHex(baseHex) || '#C0844A';
  const sHex = normalizeHex(blendHex) || '#2DA6A2';
  const m = BLEND_MODE_MAP[mode] ? mode : 'normal';
  const alpha = clamp((Number.isFinite(Number(opacity)) ? Number(opacity) : 100) / 100, 0, 1);

  const bRgb = hexToRgb(bHex);
  const sRgb = hexToRgb(sHex);
  const Cb = { r: bRgb.r / 255, g: bRgb.g / 255, b: bRgb.b / 255 };
  const Cs = { r: sRgb.r / 255, g: sRgb.g / 255, b: sRgb.b / 255 };

  let B;
  if (m === 'hue') {
    B = w3cSetLum(w3cSetSat(Cs, w3cSat(Cb)), w3cLum(Cb));
  } else if (m === 'saturation') {
    B = w3cSetLum(w3cSetSat(Cb, w3cSat(Cs)), w3cLum(Cb));
  } else if (m === 'color') {
    B = w3cSetLum(Cs, w3cLum(Cb));
  } else if (m === 'luminosity') {
    B = w3cSetLum(Cb, w3cLum(Cs));
  } else {
    B = {
      r: blendChannel(m, Cb.r, Cs.r),
      g: blendChannel(m, Cb.g, Cs.g),
      b: blendChannel(m, Cb.b, Cs.b)
    };
  }

  // Alpha compositing over opaque backdrop: Cr = (1 - alpha) * Cb + alpha * B(Cb, Cs)
  const outUnit = {
    r: clamp((1 - alpha) * Cb.r + alpha * B.r, 0, 1),
    g: clamp((1 - alpha) * Cb.g + alpha * B.g, 0, 1),
    b: clamp((1 - alpha) * Cb.b + alpha * B.b, 0, 1)
  };

  const blendedOpaqueHex = rgbToHex({ r: B.r * 255, g: B.g * 255, b: B.b * 255 });
  const r = Math.round(outUnit.r * 255);
  const g = Math.round(outUnit.g * 255);
  const b = Math.round(outUnit.b * 255);
  const hex = rgbToHex({ r, g, b });

  return {
    baseHex: bHex,
    blendHex: sHex,
    blendedOpaqueHex,
    hex,
    mode: m,
    opacity: Math.round(alpha * 100),
    r,
    g,
    b
  };
}
