/* ============================================================
   LUMICHROME — Unified Palette Library Dataset & Categories
   Sources:
   - LUMICHROME Curated Archive (Original & Portrait References)
   - Dictionary of Color Combinations (Sanzo Wada, CC BY 4.0)
   - Dicopal.js Discrete Palettes (ColorBrewer, CARTOColors,
     Matplotlib, Tableau, Crameri, cmocean, Okabe-Ito, D3)
   ============================================================ */

import { SANZO_WADA_PALETTES } from './library-sources/sanzo-wada.js';
import { DICOPAL_PALETTES } from './library-sources/dicopal-palettes.js';
import { SKIN_TONE_PALETTES } from './library-sources/skin-tones.js';

export const LIBRARY_CATEGORY_GROUPS = [
  {
    id: 'aesthetic',
    label: 'Aesthetic',
    categories: ['Pastel', 'Vintage', 'Retro', 'Classic', 'Neon', 'Minimal', 'Editorial', 'Brutalist']
  },
  {
    id: 'nature',
    label: 'Nature',
    categories: ['Summer', 'Spring', 'Winter', 'Autumn', 'Nature', 'Earth', 'Ocean', 'Sky', 'Sunset', 'Forest']
  },
  {
    id: 'mood',
    label: 'Mood',
    categories: ['Happy', 'Dreamy', 'Romantic', 'Calm', 'Melancholic', 'Energetic', 'Mysterious']
  },
  {
    id: 'materials',
    label: 'Materials',
    categories: ['Gold', 'Silver', 'Cream', 'Coffee', 'Metallic', 'Stone', 'Glass']
  },
  {
    id: 'people-occasions',
    label: 'People & Occasions',
    categories: ['Skin Tones', 'Wedding', 'Traditional', 'Japanese', 'Indian', 'Christmas', 'Halloween']
  },
  {
    id: 'skin-tones',
    label: 'Skin Tones & Complexions',
    categories: [
      'Light skin tones',
      'Medium skin tones',
      'Deep skin tones',
      'Warm undertones',
      'Cool undertones',
      'Neutral undertones',
      'Olive undertones',
      'Golden undertones',
      'Rosy undertones',
      'Portrait illustration',
      'Natural complexion'
    ]
  },
  {
    id: 'design-apps',
    label: 'Design Applications',
    categories: ['Branding', 'UI Design', 'Poster Design', 'Illustration', 'Editorial', 'Data Visualization']
  }
];

export const CURATED_PALETTES = [
  {
    id: 'signal-primary',
    name: 'Signal / Primary',
    description: 'A punchy primary palette for bold graphic systems and Bauhaus-inspired print layouts.',
    colors: ['#F2C400', '#E94B35', '#2447D8', '#111111', '#F5F1E8'],
    categories: ['Classic', 'Brutalist', 'Editorial', 'Branding', 'Poster Design', 'Energetic'],
    tags: ['bauhaus', 'graphic', 'primary', 'warm', 'light'],
    popularity: 98,
    createdOrder: 1,
    featured: true,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'quiet-neutrals',
    name: 'Quiet Neutrals',
    description: 'A flexible warm-neutral system designed for editorial typography and gallery framing.',
    colors: ['#F3EFE7', '#D8D0C3', '#A79D91', '#625D57', '#242321'],
    categories: ['Classic', 'Minimal', 'Editorial', 'Cream', 'Stone', 'Calm', 'UI Design'],
    tags: ['editorial', 'paper', 'minimal', 'neutral', 'light', 'muted'],
    popularity: 95,
    createdOrder: 2,
    featured: true,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'cyber-acid',
    name: 'Electric Garden',
    description: 'High-energy lime and teal paired with deep violet and coral accents.',
    colors: ['#D8F20A', '#13B67A', '#087E8B', '#4B3F9E', '#F45B69'],
    categories: ['Neon', 'Happy', 'Energetic', 'Spring', 'Summer', 'Poster Design', 'Branding'],
    tags: ['vivid', 'digital', 'synth', 'vibrant', 'cool'],
    popularity: 92,
    createdOrder: 3,
    featured: true,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'retro-cassette',
    name: 'Cassette 1979',
    description: 'Mustard ochre, burnt tangerine, and faded teal rooted in late-70s industrial print.',
    colors: ['#E09F3E', '#D1495B', '#00798C', '#30638E', '#F4E8C1'],
    categories: ['Retro', 'Vintage', 'Autumn', 'Poster Design', 'Branding'],
    tags: ['70s', 'analog', 'poster', 'warm'],
    popularity: 89,
    createdOrder: 4,
    featured: true,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'pastel-atelier',
    name: 'Pastel Atelier',
    description: 'Soft chalky lavender, buttercream, sage, and powder rose for gentle interfaces.',
    colors: ['#F7D6E0', '#F2E2BA', '#D0E6D8', '#C6D8F0', '#DCD0FF'],
    categories: ['Pastel', 'Dreamy', 'Romantic', 'Spring', 'Wedding', 'Illustration'],
    tags: ['soft', 'chalk', 'airy', 'light', 'muted'],
    popularity: 91,
    createdOrder: 5,
    featured: true,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'night-transmission',
    name: 'Night Transmission',
    description: 'Deep nocturnal navy foundations illuminated by amber and signal orange.',
    colors: ['#101820', '#1C3F60', '#2E86AB', '#F6AE2D', '#F26430'],
    categories: ['Mysterious', 'UI Design', 'Branding', 'Editorial'],
    tags: ['nocturnal', 'ui', 'dark', 'cool'],
    popularity: 93,
    createdOrder: 6,
    featured: true,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'gilded-folio',
    name: 'Gilded Folio',
    description: 'Warm leaf gold, antique brass, and deep obsidian for luxury packaging.',
    colors: ['#F3D58D', '#D4A843', '#9A7126', '#4A3718', '#1A1714'],
    categories: ['Gold', 'Metallic', 'Classic', 'Branding', 'Mysterious'],
    tags: ['foil', 'brass', 'luxury', 'warm', 'dark'],
    popularity: 87,
    createdOrder: 7,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'sunset-index',
    name: 'Sunset Index',
    description: 'Warm apricot, coral, and dusk violet transitioning into twilight indigo.',
    colors: ['#F9A03F', '#F25C54', '#C94C8A', '#694E91', '#26345C'],
    categories: ['Sunset', 'Summer', 'Sky', 'Romantic', 'Poster Design', 'Illustration'],
    tags: ['dusk', 'horizon', 'warm'],
    popularity: 95,
    createdOrder: 8,
    featured: true,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'botanical-press',
    name: 'Botanical Press',
    description: 'Pressed fern greens, unbleached parchment, and botanical ink.',
    colors: ['#243E32', '#557A55', '#A5B58A', '#D8CBA8', '#F1E9D2'],
    categories: ['Nature', 'Forest', 'Earth', 'Spring', 'Calm', 'Editorial'],
    tags: ['herbarium', 'leaves', 'organic', 'neutral', 'muted'],
    popularity: 92,
    createdOrder: 9,
    featured: true,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'mineral-archive',
    name: 'Mineral Archive',
    description: 'Raw limestone, terracotta clay, slate blue, and oxidized copper.',
    colors: ['#D8C9B6', '#A66B4F', '#596D70', '#355C67', '#25343A'],
    categories: ['Earth', 'Stone', 'Autumn', 'Vintage', 'Minimal'],
    tags: ['stone', 'clay', 'ceramic', 'muted', 'neutral'],
    popularity: 88,
    createdOrder: 10,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'pelagic-sea',
    name: 'Pelagic Drift',
    description: 'Sunlit seafoam, turquoise shallows, and abyssal ocean slate.',
    colors: ['#D9F0F4', '#72C6D4', '#26899E', '#13536B', '#0A2838'],
    categories: ['Ocean', 'Sky', 'Nature', 'Summer', 'Calm', 'Glass'],
    tags: ['ocean', 'coastal', 'cool'],
    popularity: 89,
    createdOrder: 11,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'nordic-frost',
    name: 'Nordic Frost',
    description: 'Crisp glacier white, ice blue, and cool pewter shadows.',
    colors: ['#F4F8FB', '#D7E6F2', '#9DBAD1', '#5D768E', '#2A3947'],
    categories: ['Winter', 'Sky', 'Glass', 'Silver', 'Minimal', 'Melancholic'],
    tags: ['ice', 'snow', 'cool', 'light'],
    popularity: 85,
    createdOrder: 12,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'jaipur-terracotta',
    name: 'Jaipur Sandstone & Indigo',
    description: 'Sun-baked sandstone rose, marigold saffron, and deep natural indigo.',
    colors: ['#F4E1C1', '#E89954', '#C8524B', '#284B70', '#1A2436'],
    categories: ['Indian', 'Traditional', 'Earth', 'Branding', 'Illustration'],
    tags: ['jaipur', 'saffron', 'indigo', 'warm'],
    popularity: 88,
    createdOrder: 13,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'espresso-crema',
    name: 'Espresso & Crema',
    description: 'Roasted arabica, oat milk foam, and warm caramel.',
    colors: ['#FAF4EB', '#E6D2B5', '#B98E62', '#6F4E37', '#2E1D12'],
    categories: ['Coffee', 'Cream', 'Earth', 'Calm', 'Branding'],
    tags: ['cafe', 'roast', 'warm'],
    popularity: 92,
    createdOrder: 14,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'bridal-parchment',
    name: 'Linen & Eucalyptus',
    description: 'Ivory silk, champagne mist, dusty sage, and warm taupe for invitations.',
    colors: ['#FAF7F2', '#EAE1D5', '#C8C2B8', '#98A89A', '#5E685F'],
    categories: ['Wedding', 'Cream', 'Pastel', 'Romantic', 'Minimal', 'Editorial'],
    tags: ['stationery', 'linen', 'light', 'muted', 'neutral'],
    popularity: 84,
    createdOrder: 15,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'solstice-holly',
    name: 'Solstice Holly',
    description: 'Deep pine needle, cranberry velvet, antique gold, and snow cream.',
    colors: ['#163828', '#2C5E43', '#9E2A2B', '#E09F3E', '#F8F4EC'],
    categories: ['Christmas', 'Winter', 'Gold', 'Classic', 'Forest'],
    tags: ['holiday', 'evergreen', 'festive'],
    popularity: 81,
    createdOrder: 16,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'october-lantern',
    name: 'October Lantern',
    description: 'Pumpkin ember, plum midnight, moss, and candlelit parchment.',
    colors: ['#1A1423', '#3D314A', '#D95D39', '#F0A202', '#EFE6DD'],
    categories: ['Halloween', 'Autumn', 'Mysterious', 'Poster Design'],
    tags: ['autumn', 'lantern', 'dark'],
    popularity: 82,
    createdOrder: 17,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'skin-light-rosy',
    name: 'Light Complexion · Rosy Undertone',
    description: 'Highlight, base, midtone, blush, and cool-rose shadow for fair skin illustration.',
    colors: ['#FFF0E8', '#F9DDD0', '#EEC2B2', '#D89E8E', '#A86E65'],
    categories: ['Skin Tones', 'Pastel', 'Illustration'],
    tags: ['portrait', 'rosy', 'light', 'warm'],
    popularity: 93,
    createdOrder: 18,
    source: 'LUMICHROME Portrait Reference',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'skin-medium-golden',
    name: 'Medium Complexion · Golden Undertone',
    description: 'Sunlit amber highlight, golden-honey base, and rich umber shadow.',
    colors: ['#F5D5B2', '#E8BC8E', '#D19966', '#AE7345', '#7B4C2C'],
    categories: ['Skin Tones', 'Gold', 'Illustration'],
    tags: ['portrait', 'golden', 'warm'],
    popularity: 94,
    createdOrder: 19,
    source: 'LUMICHROME Portrait Reference',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'skin-medium-olive',
    name: 'Medium Complexion · Olive Undertone',
    description: 'Balanced neutral-olive midtones with muted sage-ochre warmth and espresso shadow.',
    colors: ['#EED7BA', '#DFC09C', '#C49F78', '#9B7854', '#694D35'],
    categories: ['Skin Tones', 'Earth', 'Illustration'],
    tags: ['portrait', 'olive', 'neutral', 'muted'],
    popularity: 89,
    createdOrder: 20,
    source: 'LUMICHROME Portrait Reference',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'skin-deep-warm',
    name: 'Deep Complexion · Warm Mahogany',
    description: 'Luminous bronze highlight, deep sienna base, and warm mahogany shadow.',
    colors: ['#C98A63', '#A66945', '#834B2F', '#5E321E', '#3A1E12'],
    categories: ['Skin Tones', 'Illustration'],
    tags: ['portrait', 'deep', 'dark', 'warm'],
    popularity: 92,
    createdOrder: 21,
    source: 'LUMICHROME Portrait Reference',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'skin-deep-cool',
    name: 'Deep Complexion · Cool Espresso',
    description: 'Subtle plum-neutral midtones and cool espresso shadows for rich lighting contrast.',
    colors: ['#9B6E60', '#7E5449', '#613E36', '#462A25', '#2B1817'],
    categories: ['Skin Tones', 'Illustration'],
    tags: ['portrait', 'deep', 'dark', 'cool'],
    popularity: 91,
    createdOrder: 22,
    source: 'LUMICHROME Portrait Reference',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  },
  {
    id: 'arch-brutalist-concrete',
    name: 'Brutalist Concrete & Brass',
    description: 'Poured concrete grays anchored by weathered steel and brushed brass.',
    colors: ['#E2E0DA', '#B8B5AD', '#82807A', '#494845', '#C29B52'],
    categories: ['Brutalist', 'Stone', 'Silver', 'Metallic', 'Minimal', 'UI Design'],
    tags: ['concrete', 'brutalist', 'neutral', 'muted'],
    popularity: 86,
    createdOrder: 23,
    source: 'LUMICHROME Archive',
    attribution: 'LUMICHROME Studio',
    license: 'Open'
  }
];

// Deduplicate by color signature while preserving source order
const seenSignatures = new Set();
export const LIBRARY_PALETTES = [...CURATED_PALETTES, ...SKIN_TONE_PALETTES, ...DICOPAL_PALETTES, ...SANZO_WADA_PALETTES].filter(p => {
  const sig = (p.colors || []).join(',').toUpperCase();
  if (!sig || seenSignatures.has(sig)) return false;
  seenSignatures.add(sig);
  return true;
});
