/* ============================================================
   LUMICHROME — Perceptual Color Similarity Engine (OKLab ΔE)
   Compares any active colour against Palette Library & Color Library.
   ============================================================ */

import { colorName, normalizeHex, oklabDistance } from '../color.js';
import { LIBRARY_PALETTES } from '../library-data.js';
import { SHADE_FAMILIES } from '../shades-data.js';

export function deltaELabel(dE) {
  if (dE < 5) return 'Very close';
  if (dE < 11) return 'Close';
  if (dE < 19) return 'Similar';
  return 'Noticeably different';
}

export function findSimilarLibraryColors(targetHex, limit = 8) {
  const safe = normalizeHex(targetHex);
  if (!safe) return { libraryMatches: [], shadeMatches: [] };

  const seenLib = new Set();
  const libMatches = [];
  for (const p of LIBRARY_PALETTES) {
    for (let i = 0; i < (p.colors || []).length; i++) {
      const hex = p.colors[i];
      if (seenLib.has(hex)) continue;
      seenLib.add(hex);
      const dE = oklabDistance(safe, hex);
      libMatches.push({
        hex,
        name: p.colorNames?.[i] || colorName(hex),
        paletteName: p.name,
        source: p.source || 'LUMICHROME',
        deltaE: Number(dE.toFixed(1)),
        label: deltaELabel(dE)
      });
    }
  }
  libMatches.sort((a, b) => a.deltaE - b.deltaE);

  const seenShade = new Set();
  const shadeMatches = [];
  for (const fam of SHADE_FAMILIES) {
    for (const item of fam.shades || []) {
      if (seenShade.has(item.hex)) continue;
      seenShade.add(item.hex);
      const dE = oklabDistance(safe, item.hex);
      shadeMatches.push({
        hex: item.hex,
        name: item.name,
        family: fam.name,
        deltaE: Number(dE.toFixed(1)),
        label: deltaELabel(dE)
      });
    }
  }
  shadeMatches.sort((a, b) => a.deltaE - b.deltaE);

  return {
    libraryMatches: libMatches.slice(0, limit),
    shadeMatches: shadeMatches.slice(0, limit)
  };
}
