/* ============================================================
   LUMICHROME — Gradient Archive Engine (500+ Curated Gradients)
   Perceptual OKLab similarity, dataset validation, balanced
   diversity ranking, 14 sort modes, and related-gradient lookup.
   ============================================================ */

import {
  clamp,
  hexToRgb,
  normalizeHex,
  oklabDistance,
  rgbToHsl,
  rgbToOklch
} from './color.js';
import { DEFAULT_GRADIENT_PRESETS } from './gradient-presets.js';
import { NATURE_GRADIENTS } from './gradient-library-data/nature.js';
import { ATMOSPHERIC_GRADIENTS } from './gradient-library-data/atmospheric.js';
import { MINIMAL_GRADIENTS } from './gradient-library-data/minimal.js';
import { HISTORICAL_GRADIENTS } from './gradient-library-data/historical.js';
import { MODERN_GRADIENTS } from './gradient-library-data/modern.js';
import { ARTISTIC_GRADIENTS } from './gradient-library-data/artistic.js';
import { EARTHY_GRADIENTS } from './gradient-library-data/earthy.js';
import { OCEANIC_GRADIENTS } from './gradient-library-data/oceanic.js';
import { EXPERIMENTAL_GRADIENTS } from './gradient-library-data/experimental.js';
import { DUOTONE_GRADIENTS } from './gradient-library-data/duotone.js';
import { MESH_GRADIENTS } from './gradient-library-data/mesh.js';
import { SEASONAL_GRADIENTS } from './gradient-library-data/seasonal.js';

export const GRADIENT_CATEGORIES = [
  'All',
  'Nature & Landscapes',
  'Atmospheric & Cosmic',
  'Minimal & Monochromatic',
  'Vintage & Historical',
  'Modern & Digital',
  'Artistic & Editorial',
  'Warm & Earthy',
  'Cool & Oceanic',
  'Vibrant & Experimental',
  'Duotone & Multitone',
  'Mesh & Fluid',
  'Seasonal & Cultural'
];

export const GRADIENT_SORT_OPTIONS = [
  { id: 'recommended', label: 'Recommended — Balanced Diversity' },
  { id: 'recent', label: 'Recently Added' },
  { id: 'alpha-asc', label: 'Alphabetical A–Z' },
  { id: 'alpha-desc', label: 'Alphabetical Z–A' },
  { id: 'warm-cool', label: 'Warm to Cool' },
  { id: 'cool-warm', label: 'Cool to Warm' },
  { id: 'light-dark', label: 'Light to Dark' },
  { id: 'dark-light', label: 'Dark to Light' },
  { id: 'vibrant', label: 'Most Vibrant' },
  { id: 'muted', label: 'Most Muted' },
  { id: 'stops-desc', label: 'Most Color Stops' },
  { id: 'stops-asc', label: 'Fewest Color Stops' },
  { id: 'type', label: 'Gradient Type' },
  { id: 'random', label: 'Random Discovery' }
];

function normalizeStops(entry) {
  const raw = entry.colors || entry.stops || [];
  return raw
    .map((s, idx, arr) => {
      const hex = normalizeHex(s.color || s.hex);
      if (!hex) return null;
      const pos = s.position ?? s.pos ?? Math.round((idx / Math.max(1, arr.length - 1)) * 100);
      return {
        hex,
        pos: clamp(Number(pos) || 0, 0, 100),
        alpha: clamp(Number(s.alpha ?? 100), 0, 100),
        locked: false
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.pos - b.pos);
}

function enrichGradient(raw, orderIdx) {
  const stops = normalizeStops(raw);
  const hexes = stops.map(s => s.hex);
  const hsls = hexes.map(h => rgbToHsl(hexToRgb(h)));
  const okls = hexes.map(h => rgbToOklch(hexToRgb(h)));

  const avgSat = hsls.reduce((sum, c) => sum + c.s, 0) / hsls.length;
  const avgLight = hsls.reduce((sum, c) => sum + c.l, 0) / hsls.length;
  const avgChroma = okls.reduce((sum, c) => sum + c.C, 0) / okls.length;
  const domHsl = hsls[0];
  const secHsl = hsls[hsls.length - 1];

  const isNeutral = avgSat < 15;
  const isWarm = !isNeutral && (domHsl.h <= 68 || domHsl.h >= 295);
  const temperature = raw.metadata?.temperature || (isNeutral ? 'neutral' : isWarm ? 'warm' : 'cool');
  const tempScore = temperature === 'warm' ? 0 : temperature === 'neutral' ? 1 : 2;

  const type = raw.type || 'linear';
  const category = raw.category || 'Modern & Digital';
  const tags = Array.isArray(raw.tags) && raw.tags.length ? raw.tags : [type, temperature];
  const mood = Array.isArray(raw.mood) && raw.mood.length ? raw.mood : [temperature];

  return {
    id: String(raw.id),
    name: String(raw.name).trim(),
    type,
    category,
    tags,
    mood,
    stops,
    points: raw.points || null,
    angle: raw.settings?.angle ?? raw.angle ?? 135,
    centerX: raw.settings?.centerX ?? raw.centerX ?? 50,
    centerY: raw.settings?.centerY ?? raw.centerY ?? 50,
    radialShape: raw.radialShape || 'ellipse',
    radialSize: raw.radialSize || 'farthest-corner',
    warpIntensity: raw.warpIntensity ?? 42,
    warpSize: raw.warpSize ?? 48,
    noiseIntensity: raw.noiseIntensity ?? 6,
    smoothness: raw.smoothness ?? 75,
    repeating: Boolean(raw.settings?.repeating || String(type).startsWith('repeating-')),
    interpolation: raw.settings?.interpolation || 'oklch',
    dominantHex: hexes[0],
    secondaryHex: hexes[hexes.length - 1],
    dominantHue: Math.round(domHsl.h),
    secondaryHue: Math.round(secHsl.h),
    avgSaturation: Number(avgSat.toFixed(1)),
    avgLightness: Number(avgLight.toFixed(1)),
    avgChroma: Number(avgChroma.toFixed(3)),
    temperature,
    tempScore,
    colorCount: stops.length,
    complexity: raw.metadata?.complexity || (stops.length <= 2 ? 'simple' : stops.length >= 4 ? 'complex' : 'medium'),
    source: raw.metadata?.source || 'LumiChrome Original',
    license: raw.metadata?.license || 'Original',
    orderIdx
  };
}

export function validateGradientDataset(rawList) {
  const seenIds = new Set();
  const seenColorSigs = new Set();
  const valid = [];
  const warnings = [];

  rawList.forEach((raw, idx) => {
    if (!raw || !raw.id || !raw.name || !raw.category) {
      warnings.push(`Invalid entry at index ${idx}`);
      return;
    }
    if (seenIds.has(raw.id)) {
      warnings.push(`Duplicate ID skipped: ${raw.id}`);
      return;
    }
    const stops = normalizeStops(raw);
    if (stops.length < 2) {
      warnings.push(`Insufficient valid stops for ${raw.id}`);
      return;
    }
    // Deduplicate identical or reversed-direction color signatures
    const fwdSig = stops.map(s => s.hex).join(',');
    const revSig = [...stops].reverse().map(s => s.hex).join(',');
    const canonical = `${raw.type || 'linear'}|${fwdSig < revSig ? fwdSig : revSig}`;
    if (seenColorSigs.has(canonical)) {
      warnings.push(`Duplicate gradient colors skipped: ${raw.id}`);
      return;
    }

    seenIds.add(raw.id);
    seenColorSigs.add(canonical);
    valid.push(enrichGradient(raw, valid.length));
  });

  return { gradients: valid, warnings };
}

export function gradientSimilarityDistance(a, b) {
  // Order-independent dominant/secondary perceptual distance so reversed gradients stay close
  const dDirect = (oklabDistance(a.dominantHex, b.dominantHex) + oklabDistance(a.secondaryHex, b.secondaryHex)) * 0.5;
  const dSwapped = (oklabDistance(a.dominantHex, b.secondaryHex) + oklabDistance(a.secondaryHex, b.dominantHex)) * 0.5;
  const colorDist = Math.min(dDirect, dSwapped);

  const rawHueDiff = Math.abs(a.dominantHue - b.dominantHue);
  const hueDist = Math.min(rawHueDiff, 360 - rawHueDiff) / 180;
  const lightDiff = Math.abs(a.avgLightness - b.avgLightness) / 100;
  const satDiff = Math.abs(a.avgSaturation - b.avgSaturation) / 100;
  const geomPenalty = a.type === b.type ? 0 : 4.5;

  return colorDist + hueDist * 12 + lightDiff * 10 + satDiff * 8 + geomPenalty;
}

export function sortByBalancedDiversity(list) {
  if (list.length <= 2) return [...list];
  const remaining = [...list];
  const result = [remaining.shift()];
  const windowSize = 4;

  while (remaining.length) {
    const recent = result.slice(-windowSize);
    let bestIdx = 0;
    let bestScore = -Infinity;

    // Sample up to 60 candidates for fast O(N) performance on 500+ items
    const step = remaining.length > 60 ? Math.floor(remaining.length / 60) : 1;
    for (let i = 0; i < remaining.length; i += step) {
      const cand = remaining[i];
      let minDist = Infinity;
      for (const prev of recent) {
        const d = gradientSimilarityDistance(cand, prev);
        const catPenalty = cand.category === prev.category ? 10 : 0;
        const score = d - catPenalty;
        if (score < minDist) minDist = score;
      }
      if (minDist > bestScore) {
        bestScore = minDist;
        bestIdx = i;
      }
    }
    result.push(remaining.splice(bestIdx, 1)[0]);
  }
  return result;
}

const RAW_BUILTINS = DEFAULT_GRADIENT_PRESETS.map((p, idx) => ({
  ...p,
  category: 'Modern & Digital',
  tags: [p.category || 'studio', p.type || 'linear', 'builtin'],
  mood: ['curated'],
  colors: p.stops.map(s => ({ color: s.hex, position: s.pos, alpha: s.alpha })),
  metadata: { source: 'LumiChrome Studio', license: 'Original' },
  orderIdx: idx
}));

const { gradients: ARCHIVE_GRADIENTS, warnings: ARCHIVE_WARNINGS } = validateGradientDataset([
  ...NATURE_GRADIENTS,
  ...ATMOSPHERIC_GRADIENTS,
  ...MINIMAL_GRADIENTS,
  ...HISTORICAL_GRADIENTS,
  ...MODERN_GRADIENTS,
  ...ARTISTIC_GRADIENTS,
  ...EARTHY_GRADIENTS,
  ...OCEANIC_GRADIENTS,
  ...EXPERIMENTAL_GRADIENTS,
  ...DUOTONE_GRADIENTS,
  ...MESH_GRADIENTS,
  ...SEASONAL_GRADIENTS,
  ...RAW_BUILTINS
]);

export { ARCHIVE_GRADIENTS, ARCHIVE_WARNINGS };

let cachedDiverseOrder = null;
function getDiverseRankMap() {
  if (!cachedDiverseOrder) {
    const ordered = sortByBalancedDiversity(ARCHIVE_GRADIENTS);
    cachedDiverseOrder = new Map(ordered.map((g, i) => [g.id, i]));
  }
  return cachedDiverseOrder;
}

export function sortGradients(list, sortKey = 'recommended', randomSeedMap = null) {
  const arr = [...list];
  if (sortKey === 'recommended') {
    const rank = getDiverseRankMap();
    return arr.sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
  }
  if (sortKey === 'recent') return arr.sort((a, b) => b.orderIdx - a.orderIdx);
  if (sortKey === 'alpha-asc') return arr.sort((a, b) => a.name.localeCompare(b.name));
  if (sortKey === 'alpha-desc') return arr.sort((a, b) => b.name.localeCompare(a.name));
  if (sortKey === 'warm-cool') return arr.sort((a, b) => a.tempScore - b.tempScore || a.dominantHue - b.dominantHue);
  if (sortKey === 'cool-warm') return arr.sort((a, b) => b.tempScore - a.tempScore || b.dominantHue - a.dominantHue);
  if (sortKey === 'light-dark') return arr.sort((a, b) => b.avgLightness - a.avgLightness);
  if (sortKey === 'dark-light') return arr.sort((a, b) => a.avgLightness - b.avgLightness);
  if (sortKey === 'vibrant') return arr.sort((a, b) => b.avgSaturation - a.avgSaturation);
  if (sortKey === 'muted') return arr.sort((a, b) => a.avgSaturation - b.avgSaturation);
  if (sortKey === 'stops-desc') return arr.sort((a, b) => b.colorCount - a.colorCount);
  if (sortKey === 'stops-asc') return arr.sort((a, b) => a.colorCount - b.colorCount);
  if (sortKey === 'type') return arr.sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
  if (sortKey === 'random' && randomSeedMap) {
    return arr.sort((a, b) => (randomSeedMap.get(a.id) ?? 0) - (randomSeedMap.get(b.id) ?? 0));
  }
  return arr;
}

export function getRelatedGradients(target, limit = 6) {
  if (!target) return [];
  return ARCHIVE_GRADIENTS
    .filter(g => g.id !== target.id)
    .map(g => ({ item: g, dist: gradientSimilarityDistance(target, g) }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, limit)
    .map(x => x.item);
}

export function toStudioPreset(entry) {
  return {
    id: entry.id,
    name: entry.name,
    type: entry.type,
    angle: entry.angle,
    centerX: entry.centerX,
    centerY: entry.centerY,
    radialShape: entry.radialShape,
    radialSize: entry.radialSize,
    warpIntensity: entry.warpIntensity,
    warpSize: entry.warpSize,
    noiseIntensity: entry.noiseIntensity,
    smoothness: entry.smoothness,
    repeating: entry.repeating,
    stops: entry.stops.map(s => ({ ...s })),
    points: entry.points
      ? entry.points.map(p => ({ ...p }))
      : entry.stops.map((s, i, a) => ({
          x: 0.18 + (i / Math.max(1, a.length - 1)) * 0.64,
          y: i % 2 === 0 ? 0.32 : 0.68,
          hex: s.hex,
          alpha: s.alpha ?? 100,
          radius: 0.55,
          strength: 1
        }))
  };
}
