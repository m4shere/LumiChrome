/* ============================================================
   LUMICHROME — Duo Archive (Colour Pairings) Dataset
   Separates:
   1. Historical Sanzo Wada Vol. 1 combinations (№ 001–120)
   2. Curated modern designer pairings
   3. User-created pairings (persisted in localStorage by pairings.js)
   ============================================================ */

import { SANZO_WADA_PALETTES } from './library-sources/sanzo-wada.js';
import { contrastRatio, hexToRgb, rgbToHsl } from './color.js';

export const PAIRING_CATEGORY_GROUPS = [
  {
    id: 'aesthetic',
    label: 'Aesthetic',
    categories: ['Minimal', 'Pastel', 'Vintage', 'Retro', 'Classic', 'Neon', 'Editorial', 'Brutalist']
  },
  {
    id: 'mood',
    label: 'Mood',
    categories: ['Calm', 'Dreamy', 'Romantic', 'Energetic', 'Melancholic', 'Playful', 'Mysterious']
  },
  {
    id: 'relationship',
    label: 'Colour Relationships',
    categories: ['Complementary', 'Analogous', 'Warm and cool', 'Light and dark', 'Muted combinations', 'High intensity', 'Monochromatic']
  },
  {
    id: 'application',
    label: 'Design Applications',
    categories: ['Branding', 'Logo design', 'Poster design', 'Editorial', 'Illustration', 'Packaging', 'UI design', 'Typography']
  }
];

function isWarmHue(h) {
  return h <= 65 || h >= 300;
}

export function classifyPairingRelationships([hexA, hexB]) {
  const a = rgbToHsl(hexToRgb(hexA));
  const b = rgbToHsl(hexToRgb(hexB));
  const rawDiff = Math.abs(a.h - b.h);
  const hueDist = Math.min(rawDiff, 360 - rawDiff);
  const lightDiff = Math.abs(a.l - b.l);
  const avgSat = (a.s + b.s) / 2;
  const rels = [];

  if (hueDist >= 145) rels.push('Complementary');
  else if (hueDist <= 42 && (a.s > 12 || b.s > 12)) rels.push('Analogous');
  if (hueDist <= 16 || a.s < 10 || b.s < 10) rels.push('Monochromatic');
  if (a.s >= 12 && b.s >= 12 && isWarmHue(a.h) !== isWarmHue(b.h)) rels.push('Warm and cool');
  if (lightDiff >= 38) rels.push('Light and dark');
  if (avgSat <= 38) rels.push('Muted combinations');
  if (avgSat >= 68) rels.push('High intensity');

  return rels;
}

export const CURATED_PAIRINGS = [
  {
    id: 'duo-signal-ink',
    title: 'Signal Acid / Carbon Ink',
    colors: ['#D8F20A', '#171717'],
    colorNames: ['Electric Acid', 'Carbon Ink'],
    description: 'High-voltage studio chartreuse against dense charcoal ink for brutalist posters and kinetic UI.',
    categories: ['Brutalist', 'Neon', 'Energetic', 'Playful', 'Poster design', 'Typography', 'UI design', 'Branding'],
    applications: ['Poster design', 'Typography', 'UI design', 'Branding'],
    featured: true,
    curatedOrder: 1,
    createdOrder: 501,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-ultramarine-cream',
    title: 'Yves Klein / Warm Chalk',
    colors: ['#2447D8', '#F5F3ED'],
    colorNames: ['Cobalt Ultramarine', 'Warm Chalk'],
    description: 'Crisp gallery-grade ultramarine balanced by warm archival paper for editorial grids.',
    categories: ['Classic', 'Minimal', 'Editorial', 'Calm', 'Branding', 'Logo design', 'Typography'],
    applications: ['Editorial', 'Branding', 'Logo design', 'Typography'],
    featured: true,
    curatedOrder: 2,
    createdOrder: 502,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-terracotta-sage',
    title: 'Baked Clay / Pale Lichen',
    colors: ['#C95B42', '#DCE5D7'],
    colorNames: ['Baked Terracotta', 'Pale Lichen'],
    description: 'Earthy mineral warmth paired with cool botanical sage for tactile packaging and identity work.',
    categories: ['Vintage', 'Calm', 'Romantic', 'Packaging', 'Branding', 'Illustration'],
    applications: ['Packaging', 'Branding', 'Illustration'],
    featured: true,
    curatedOrder: 3,
    createdOrder: 503,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-coral-espresso',
    title: 'Vermilion Coral / Espresso',
    colors: ['#FF5D3B', '#2A1B16'],
    colorNames: ['Vermilion Coral', 'Dark Espresso'],
    description: 'Punchy editorial coral anchored by deep roasted brown instead of pure black.',
    categories: ['Retro', 'Editorial', 'Energetic', 'Poster design', 'Branding', 'Packaging'],
    applications: ['Poster design', 'Branding', 'Packaging'],
    featured: true,
    curatedOrder: 4,
    createdOrder: 504,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-lilac-forest',
    title: 'Cloud Lilac / Deep Pine',
    colors: ['#E2D4F4', '#163828'],
    colorNames: ['Cloud Lilac', 'Deep Pine'],
    description: 'Soft powdery lavender contrasted against nocturnal evergreen for serene editorial spreads.',
    categories: ['Pastel', 'Dreamy', 'Romantic', 'Mysterious', 'Editorial', 'Packaging', 'UI design'],
    applications: ['Editorial', 'Packaging', 'UI design'],
    featured: true,
    curatedOrder: 5,
    createdOrder: 505,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-butter-navy',
    title: 'Buttercream / Midnight Ink',
    colors: ['#FBE7A1', '#101F38'],
    colorNames: ['Buttercream', 'Midnight Ink'],
    description: 'Luminous pale yellow and deep marine blue delivering effortless readability and classic poise.',
    categories: ['Classic', 'Minimal', 'Calm', 'Typography', 'Logo design', 'UI design'],
    applications: ['Typography', 'Logo design', 'UI design'],
    featured: true,
    curatedOrder: 6,
    createdOrder: 506,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-mint-plum',
    title: 'Glacier Mint / Aubergine',
    colors: ['#B8F0D4', '#4B1D48'],
    colorNames: ['Glacier Mint', 'Deep Aubergine'],
    description: 'Cool mint highlight meeting velvety plum for modern illustration and bold packaging.',
    categories: ['Retro', 'Playful', 'Mysterious', 'Illustration', 'Packaging', 'Poster design'],
    applications: ['Illustration', 'Packaging', 'Poster design'],
    featured: true,
    curatedOrder: 7,
    createdOrder: 507,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-ochre-slate',
    title: 'Raw Ochre / Slate Blue',
    colors: ['#D69A32', '#2E4352'],
    colorNames: ['Raw Ochre', 'Slate Blue'],
    description: 'Weathered mineral gold beside muted architectural slate for timeless monograph covers.',
    categories: ['Vintage', 'Classic', 'Melancholic', 'Editorial', 'Branding', 'Typography'],
    applications: ['Editorial', 'Branding', 'Typography'],
    featured: true,
    curatedOrder: 8,
    createdOrder: 508,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-peach-cobalt',
    title: 'Apricot Blush / Electric Cobalt',
    colors: ['#FBC8B5', '#1B3DE6'],
    colorNames: ['Apricot Blush', 'Electric Cobalt'],
    description: 'Warm skin-soft apricot charged with saturated cobalt blue for high-impact exhibition graphics.',
    categories: ['Playful', 'Energetic', 'Editorial', 'Poster design', 'Branding', 'Illustration'],
    applications: ['Poster design', 'Branding', 'Illustration'],
    featured: false,
    curatedOrder: 9,
    createdOrder: 509,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-matcha-ivory',
    title: 'Matcha Leaf / Rice Paper',
    colors: ['#638042', '#F7F4EA'],
    colorNames: ['Matcha Leaf', 'Rice Paper'],
    description: 'Organic tea-green against warm off-white for calm, tactile brand systems.',
    categories: ['Minimal', 'Calm', 'Packaging', 'Logo design', 'Branding', 'UI design'],
    applications: ['Packaging', 'Logo design', 'Branding', 'UI design'],
    featured: false,
    curatedOrder: 10,
    createdOrder: 510,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-magenta-oxblood',
    title: 'Electric Rose / Oxblood',
    colors: ['#FF4D94', '#3D0F1E'],
    colorNames: ['Electric Rose', 'Deep Oxblood'],
    description: 'High-chroma magenta layered over dark wine for expressive poster and album typography.',
    categories: ['Neon', 'Romantic', 'Energetic', 'Poster design', 'Typography', 'Illustration'],
    applications: ['Poster design', 'Typography', 'Illustration'],
    featured: false,
    curatedOrder: 11,
    createdOrder: 511,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-sand-charcoal',
    title: 'Dune Sand / Graphite',
    colors: ['#DDD2C0', '#2B2B29'],
    colorNames: ['Dune Sand', 'Graphite'],
    description: 'Restrained stone-beige and matte graphite for architectural portfolios and Swiss typography.',
    categories: ['Minimal', 'Classic', 'Calm', 'Editorial', 'Typography', 'UI design'],
    applications: ['Editorial', 'Typography', 'UI design'],
    featured: false,
    curatedOrder: 12,
    createdOrder: 512,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-sky-rust',
    title: 'Cerulean Mist / Burnt Rust',
    colors: ['#A6D5EC', '#8C321D'],
    colorNames: ['Cerulean Mist', 'Burnt Rust'],
    description: 'Atmospheric pale blue balanced by iron-oxide rust for nostalgic mid-century illustration.',
    categories: ['Retro', 'Vintage', 'Melancholic', 'Illustration', 'Poster design', 'Packaging'],
    applications: ['Illustration', 'Poster design', 'Packaging'],
    featured: false,
    curatedOrder: 13,
    createdOrder: 513,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-cyan-obsidian',
    title: 'Phosphor Cyan / Obsidian',
    colors: ['#34E5E5', '#0D131A'],
    colorNames: ['Phosphor Cyan', 'Obsidian'],
    description: 'Crisp terminal cyan over deep blue-black for technical interfaces and brutalist signage.',
    categories: ['Neon', 'Brutalist', 'Mysterious', 'UI design', 'Logo design', 'Poster design'],
    applications: ['UI design', 'Logo design', 'Poster design'],
    featured: false,
    curatedOrder: 14,
    createdOrder: 514,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-rose-champagne',
    title: 'Dusty Rose / Champagne',
    colors: ['#B86B77', '#F5E7DE'],
    colorNames: ['Dusty Rose', 'Champagne'],
    description: 'Soft romantic rose and warm ivory for stationery, editorial headlines, and fragrance packaging.',
    categories: ['Pastel', 'Romantic', 'Dreamy', 'Packaging', 'Editorial', 'Branding'],
    applications: ['Packaging', 'Editorial', 'Branding'],
    featured: false,
    curatedOrder: 15,
    createdOrder: 515,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-olive-lemon',
    title: 'Citron Zest / Olive Drab',
    colors: ['#F1E04A', '#434A27'],
    colorNames: ['Citron Zest', 'Olive Drab'],
    description: 'Sharp acidic lemon against utilitarian olive green for experimental zines and streetwear marks.',
    categories: ['Retro', 'Brutalist', 'Playful', 'Poster design', 'Logo design', 'Branding'],
    applications: ['Poster design', 'Logo design', 'Branding'],
    featured: false,
    curatedOrder: 16,
    createdOrder: 516,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-periwinkle-indigo',
    title: 'Periwinkle / Indigo Dusk',
    colors: ['#B6C2FF', '#1F2359'],
    colorNames: ['Periwinkle', 'Indigo Dusk'],
    description: 'Monochromatic twilight blues moving from airy lavender-blue to deep night indigo.',
    categories: ['Dreamy', 'Calm', 'Melancholic', 'UI design', 'Illustration', 'Typography'],
    applications: ['UI design', 'Illustration', 'Typography'],
    featured: false,
    curatedOrder: 17,
    createdOrder: 517,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'duo-tangerine-cream',
    title: 'Tangerine / Warm Alabaster',
    colors: ['#F06418', '#FAF5EC'],
    colorNames: ['Tangerine', 'Warm Alabaster'],
    description: 'Vibrant citrus orange on clean gallery paper for unmistakable brand marks and calls to action.',
    categories: ['Minimal', 'Energetic', 'Playful', 'Branding', 'Logo design', 'UI design'],
    applications: ['Branding', 'Logo design', 'UI design'],
    featured: false,
    curatedOrder: 18,
    createdOrder: 518,
    sourceType: 'curated',
    source: 'LUMICHROME Duo Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  }
].map((p, idx) => {
  const rels = classifyPairingRelationships(p.colors);
  const cats = Array.from(new Set([...p.categories, ...rels]));
  const ratio = Number(contrastRatio(p.colors[0], p.colors[1]).toFixed(2));
  return {
    ...p,
    categories: cats,
    tags: Array.from(new Set([...cats.map(c => c.toLowerCase()), ...p.colorNames.map(n => n.toLowerCase())])),
    contrastRatio: ratio,
    curatedOrder: p.curatedOrder || idx + 1
  };
});

// Sanzo Wada Vol. 1 historical two-colour combinations (No. 001–120)
export const SANZO_WADA_PAIRINGS = SANZO_WADA_PALETTES.slice(0, 120).map((p, idx) => {
  const rels = classifyPairingRelationships(p.colors);
  const ratio = Number(contrastRatio(p.colors[0], p.colors[1]).toFixed(2));
  const num = idx + 1;
  const padded = String(num).padStart(3, '0');
  const cats = Array.from(new Set([...(p.categories || []), ...rels, 'Editorial', 'Illustration']));
  return {
    id: p.id,
    number: num,
    title: `Wada № ${padded} · ${p.colorNames.join(' / ')}`,
    colors: p.colors,
    colorNames: p.colorNames,
    description: `Historical two-colour combination № ${padded} from Sanzo Wada's A Dictionary of Color Combinations (Vol. 1, 1933).`,
    categories: cats,
    applications: ['Editorial', 'Illustration', 'Poster design', 'Branding'],
    tags: Array.from(new Set([...(p.tags || []), ...rels.map(r => r.toLowerCase()), 'wada', 'historical', 'vol 1'])),
    featured: num <= 8,
    curatedOrder: 200 + num,
    createdOrder: num,
    contrastRatio: ratio,
    sourceType: 'historical',
    source: 'Sanzo Wada · Dictionary of Color Combinations (Vol. 1)',
    attribution: 'Sanzo Wada (1933) · Digitized by mattdesl & contributors (MIT / CC BY 4.0)',
    license: 'MIT / CC BY 4.0'
  };
});

export const ALL_PAIRINGS = [...CURATED_PAIRINGS, ...SANZO_WADA_PAIRINGS];
