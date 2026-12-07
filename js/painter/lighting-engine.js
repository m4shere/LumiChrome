/* ============================================================
   LUMICHROME — PAINTER'S LAB: LIGHT & ATMOSPHERE ENGINE
   Colour-focused illumination, shadow temperature, ambient sky fill,
   and reflected bounce light approximation.
   ============================================================ */

import { clamp, hexToRgb, rgbToHex } from '../color.js';
import { srgbToLin, linToSrgb, drawScaledImageToCanvas } from './painter.js';

export const LIGHTING_PRESETS = [
  { id: 'noon', label: 'Noon Sunlight', kelvin: 5600, lightHex: '#FFF9F0', intensity: 1.05, highlight: 0.55, midtone: 0.90, ambient: 0.34, ambientHex: '#9EC5FF', shadowInt: 0.65, shadowTemp: -25, bounce: 0.38, bounceHex: '#C7B69D', spread: 0.50 },
  { id: 'golden', label: 'Golden Hour', kelvin: 3400, lightHex: '#FFBD66', intensity: 0.98, highlight: 0.62, midtone: 0.92, ambient: 0.28, ambientHex: '#7A97C9', shadowInt: 0.72, shadowTemp: -35, bounce: 0.44, bounceHex: '#D8A26A', spread: 0.52 },
  { id: 'blue-hour', label: 'Blue Hour', kelvin: 9500, lightHex: '#7DA8FF', intensity: 0.68, highlight: 0.35, midtone: 0.80, ambient: 0.48, ambientHex: '#4E6FA8', shadowInt: 0.55, shadowTemp: -30, bounce: 0.25, bounceHex: '#5B7096', spread: 0.50 },
  { id: 'overcast', label: 'Overcast Daylight', kelvin: 6800, lightHex: '#DCE8F5', intensity: 0.85, highlight: 0.30, midtone: 0.92, ambient: 0.58, ambientHex: '#C5D3E3', shadowInt: 0.35, shadowTemp: -10, bounce: 0.32, bounceHex: '#A7B4BE', spread: 0.58 },
  { id: 'moonlight', label: 'Moonlight', kelvin: 7500, lightHex: '#9AB8E8', intensity: 0.38, highlight: 0.30, midtone: 0.70, ambient: 0.24, ambientHex: '#253659', shadowInt: 0.82, shadowTemp: -40, bounce: 0.16, bounceHex: '#334663', spread: 0.45 },
  { id: 'candlelight', label: 'Candlelight', kelvin: 1900, lightHex: '#FF8A2B', intensity: 0.84, highlight: 0.65, midtone: 0.88, ambient: 0.16, ambientHex: '#33222A', shadowInt: 0.85, shadowTemp: -15, bounce: 0.48, bounceHex: '#B66335', spread: 0.46 },
  { id: 'warm-indoor', label: 'Warm Indoor (Tungsten)', kelvin: 2800, lightHex: '#FFC680', intensity: 0.92, highlight: 0.52, midtone: 0.90, ambient: 0.28, ambientHex: '#63534A', shadowInt: 0.62, shadowTemp: -10, bounce: 0.40, bounceHex: '#B59B82', spread: 0.50 },
  { id: 'fluorescent', label: 'Fluorescent Lighting', kelvin: 4800, lightHex: '#E5FFE8', intensity: 0.92, highlight: 0.46, midtone: 0.92, ambient: 0.44, ambientHex: '#BFD6CC', shadowInt: 0.48, shadowTemp: 5, bounce: 0.30, bounceHex: '#A0B3AA', spread: 0.54 },
  { id: 'red-light', label: 'Red Light (Monochromatic)', kelvin: 2000, lightHex: '#FF3830', intensity: 0.95, highlight: 0.50, midtone: 0.92, ambient: 0.14, ambientHex: '#3A1010', shadowInt: 0.80, shadowTemp: 0, bounce: 0.35, bounceHex: '#7A2420', spread: 0.50 },
  { id: 'blue-light', label: 'Blue Light (Monochromatic)', kelvin: 11000, lightHex: '#2E6BFF', intensity: 0.95, highlight: 0.50, midtone: 0.92, ambient: 0.16, ambientHex: '#0F1B3D', shadowInt: 0.80, shadowTemp: 0, bounce: 0.35, bounceHex: '#24407A', spread: 0.50 },
  { id: 'green-light', label: 'Green Light (Monochromatic)', kelvin: 5500, lightHex: '#33E666', intensity: 0.95, highlight: 0.50, midtone: 0.92, ambient: 0.16, ambientHex: '#0F381C', shadowInt: 0.80, shadowTemp: 0, bounce: 0.35, bounceHex: '#226939', spread: 0.50 },
  { id: 'custom', label: 'Custom Lighting', kelvin: 5500, lightHex: '#FFF6E8', intensity: 1.0, highlight: 0.52, midtone: 0.90, ambient: 0.32, ambientHex: '#8FB4E8', shadowInt: 0.60, shadowTemp: -20, bounce: 0.35, bounceHex: '#BAA88F', spread: 0.50 }
];

// Approximate CCT (Kelvin) to sRGB light colour
export function kelvinToHex(kelvin) {
  const k = Number(kelvin);
  if (!Number.isFinite(k)) return null;
  const temp = clamp(k, 1500, 12000) / 100;
  let r, g, b;
  if (temp <= 66) {
    r = 255;
    g = clamp(99.4708025861 * Math.log(temp) - 161.1195681661, 0, 255);
    b = temp <= 19 ? 0 : clamp(138.5177312231 * Math.log(temp - 10) - 305.0447927307, 0, 255);
  } else {
    r = clamp(329.698727446 * ((temp - 60) ** -0.1332047592), 0, 255);
    g = clamp(288.1221695283 * ((temp - 60) ** -0.0755148492), 0, 255);
    b = 255;
  }
  return rgbToHex({ r: Math.round(r), g: Math.round(g), b: Math.round(b) });
}

// Compute Highlight, Midtone, Shadow, Reflected & Progressive Gradient Stops for a base colour
export function computeColorLightingStudy(baseHex, env) {
  const base = hexToRgb(baseHex);
  const key = hexToRgb(env?.lightHex);
  const amb = hexToRgb(env?.ambientHex);
  const bounceSurface = hexToRgb(env?.bounceHex || '#BAA88F');
  if (!base || !key || !amb || !bounceSurface) return null;

  const br = srgbToLin(base.r), bg = srgbToLin(base.g), bb = srgbToLin(base.b);
  const kr = srgbToLin(key.r), kg = srgbToLin(key.g), kb = srgbToLin(key.b);
  const ar = srgbToLin(amb.r), ag = srgbToLin(amb.g), ab = srgbToLin(amb.b);
  const bsr = srgbToLin(bounceSurface.r), bsg = srgbToLin(bounceSurface.g), bsb = srgbToLin(bounceSurface.b);

  const I = env.intensity ?? 1.0;
  const hlBoost = env.highlight ?? 0.52;
  const midWeight = env.midtone ?? 0.90;
  const A = env.ambient ?? 0.30;
  const shFactor = 1 - (env.shadowInt ?? 0.6) * 0.82;
  const shCool = (env.shadowTemp ?? 0) / 100; // negative = cool, positive = warm
  const bounceAmt = (env.bounce ?? 0.35) * 0.68;

  // Midtone: local reflectance receiving key light + ambient sky fill
  const midR = br * (kr * I * 0.78 * midWeight + ar * A);
  const midG = bg * (kg * I * 0.78 * midWeight + ag * A);
  const midB = bb * (kb * I * 0.78 * midWeight + ab * A);

  // Highlight: intensified key light + partial broad surface sheen
  const hlR = midR * (1 + hlBoost * 0.45) + kr * I * hlBoost * 0.34;
  const hlG = midG * (1 + hlBoost * 0.45) + kg * I * hlBoost * 0.34;
  const hlB = midB * (1 + hlBoost * 0.45) + kb * I * hlBoost * 0.34;

  // Core Shadow: mostly ambient illumination, attenuated by shadow intensity & shifted subtly by shadow temperature
  const lumBase = 0.2126 * br + 0.7152 * bg + 0.0722 * bb;
  const tempScale = 0.025 + lumBase * 0.06;
  const shR = clamp(br * (ar * A * shFactor + 0.015) + shCool * tempScale * 0.7, 0, 1);
  const shG = clamp(bg * (ag * A * shFactor + 0.015), 0, 1);
  const shB = clamp(bb * (ab * A * shFactor + 0.02) - shCool * tempScale * 0.9, 0, 1);

  // Terminator / transition between lit midtone and shadow
  const termR = midR * 0.45 + shR * 0.55;
  const termG = midG * 0.45 + shG * 0.55;
  const termB = midB * 0.45 + shB * 0.55;

  // Reflected Bounce Light: shadow side catching secondary bounce light from surrounding surface
  const refR = shR + br * bsr * bounceAmt * I;
  const refG = shG + bg * bsg * bounceAmt * I;
  const refB = shB + bb * bsb * bounceAmt * I;

  const toHex = (r, g, b) => rgbToHex({ r: linToSrgb(r), g: linToSrgb(g), b: linToSrgb(b) });
  const highlight = toHex(hlR, hlG, hlB);
  const midtone = toHex(midR, midG, midB);
  const terminator = toHex(termR, termG, termB);
  const shadow = toHex(shR, shG, shB);
  const reflected = toHex(refR, refG, refB);

  // Spread determines highlight-to-shadow position along the continuous tonal ramp
  const s = clamp(env.spread ?? 0.50, 0.25, 0.75);
  const pMid = Math.round(s * 65);
  const pTerm = Math.round(pMid + (100 - pMid) * 0.36);
  const pShadow = Math.round(pMid + (100 - pMid) * 0.70);

  return {
    base: baseHex,
    highlight,
    midtone,
    terminator,
    shadow,
    reflected,
    gradientCss: `linear-gradient(90deg, ${highlight} 0%, ${midtone} ${pMid}%, ${terminator} ${pTerm}%, ${shadow} ${pShadow}%, ${reflected} 100%)`
  };
}

// Render Original image transformed pixel-by-pixel using the lighting model
export function renderLitImageComparison(sourceImg, targetCanvas, env) {
  if (!sourceImg || !targetCanvas) return false;
  const off = document.createElement('canvas');
  const maxW = sourceImg instanceof HTMLCanvasElement && sourceImg.width ? sourceImg.width : 560;
  const fit = drawScaledImageToCanvas(sourceImg, off, maxW);
  if (!fit) return false;
  const { w, h, ctx2d } = fit;

  const key = hexToRgb(env?.lightHex);
  const amb = hexToRgb(env?.ambientHex);
  const bounceSurface = hexToRgb(env?.bounceHex || '#BAA88F');
  if (!key || !amb || !bounceSurface) return false;

  const kr = srgbToLin(key.r), kg = srgbToLin(key.g), kb = srgbToLin(key.b);
  const ar = srgbToLin(amb.r), ag = srgbToLin(amb.g), ab = srgbToLin(amb.b);
  const bsr = srgbToLin(bounceSurface.r), bsg = srgbToLin(bounceSurface.g), bsb = srgbToLin(bounceSurface.b);

  const I = env.intensity ?? 1.0;
  const hlBoost = env.highlight ?? 0.52;
  const midWeight = env.midtone ?? 0.90;
  const A = env.ambient ?? 0.30;
  const shFactor = 1 - (env.shadowInt ?? 0.6) * 0.82;
  const shCool = (env.shadowTemp ?? 0) / 100;
  const bounceAmt = (env.bounce ?? 0.35) * 0.42;

  const imgData = ctx2d.getImageData(0, 0, w, h);
  const px = imgData.data;

  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 10) continue;
    const br = srgbToLin(px[i]), bg = srgbToLin(px[i + 1]), bb = srgbToLin(px[i + 2]);
    const Y = clamp(0.2126 * br + 0.7152 * bg + 0.0722 * bb, 0, 1);

    // Weight pixel across shadow (low luminance), midtone, and highlight (high luminance)
    const hlW = Y * Y;
    const shW = (1 - Y) * (1 - Y);
    const keyFactor = (Y * midWeight + hlW * hlBoost * 0.45) * I;
    const ambFactor = A * (1 - Y * (1 - shFactor));

    let outR = br * (kr * keyFactor + ar * ambFactor) + kr * I * hlW * hlBoost * 0.18;
    let outG = bg * (kg * keyFactor + ag * ambFactor) + kg * I * hlW * hlBoost * 0.18;
    let outB = bb * (kb * keyFactor + ab * ambFactor) + kb * I * hlW * hlBoost * 0.18;

    // Shadow temp & reflected bounce on shadow pixels
    outR += shW * (shCool * (0.015 + Y * 0.03) + br * bsr * bounceAmt * I);
    outG += shW * (bg * bsg * bounceAmt * I);
    outB += shW * (-shCool * (0.02 + Y * 0.035) + bb * bsb * bounceAmt * I);

    px[i] = linToSrgb(outR);
    px[i + 1] = linToSrgb(outG);
    px[i + 2] = linToSrgb(outB);
  }

  targetCanvas.width = w;
  targetCanvas.height = h;
  targetCanvas.getContext('2d').putImageData(imgData, 0, 0);
  return true;
}
