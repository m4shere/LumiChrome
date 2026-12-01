/* ============================================================
   LUMICHROME — Color Vision Deficiency Simulation Engine
   Based on Machado, Oliveira & Fernandes (2009) linearized sRGB
   matrices with adjustable severity (0.0 – 1.0).
   ============================================================ */

import { clamp, hexToRgb, normalizeHex, rgbToHex } from '../color.js';

function srgbToLin(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linToSrgb(v) {
  const c = clamp(v, 0, 1);
  const s = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return s * 255;
}

// Machado et al. (2009) 100% severity matrices in linearized sRGB
const MACHADO_MATRICES = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998]
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.011820, 0.042940, 0.968881]
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.303900]
  ]
};

export function simulateVision(hex, type = 'normal', severity = 1) {
  const safe = normalizeHex(hex);
  if (!safe || type === 'normal' || severity <= 0) return safe || '#000000';

  const rgb = hexToRgb(safe);
  const r = srgbToLin(rgb.r);
  const g = srgbToLin(rgb.g);
  const b = srgbToLin(rgb.b);
  const sev = clamp(severity, 0, 1);

  if (type === 'achromatopsia') {
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return rgbToHex({
      r: linToSrgb(r + (lum - r) * sev),
      g: linToSrgb(g + (lum - g) * sev),
      b: linToSrgb(b + (lum - b) * sev)
    });
  }

  const m = MACHADO_MATRICES[type];
  if (!m) return safe;

  const simR = m[0][0] * r + m[0][1] * g + m[0][2] * b;
  const simG = m[1][0] * r + m[1][1] * g + m[1][2] * b;
  const simB = m[2][0] * r + m[2][1] * g + m[2][2] * b;

  return rgbToHex({
    r: linToSrgb(r + (simR - r) * sev),
    g: linToSrgb(g + (simG - g) * sev),
    b: linToSrgb(b + (simB - b) * sev)
  });
}
