/* ============================================================
   LUMICHROME — PAINTER'S LAB: PIGMENT REFERENCE DATABASE
   Organised with Primary & Essential paints first, followed by
   Earth Colours and Additional Specialist pigments.
   Swatches are typical visual references; real paint varies by
   brand, pigment concentration, binder and application thickness.
   ============================================================ */

import {
  DEFAULT_MIXER_SET_ID,
  getCommercialSetById,
  getSetColours,
  combineSetColours,
  colourToInventoryPaint
} from './colour-sets-data.js';

export const PIGMENT_CATEGORIES = [
  'Primary & Essential',
  'Earth Colours',
  'Additional Colours'
];

export const PIGMENT_CATALOG = [
  // 1. Primary & Essential
  {
    id: 'titanium-white-pw6',
    name: 'Titanium White',
    ci: 'PW6',
    family: 'Neutral',
    category: 'Primary & Essential',
    swatch: '#F7F7F5',
    transparency: 'Opaque',
    tintingStrength: 'High',
    granulation: 'Non-granulating',
    staining: 'Non-staining',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Bright, highly opaque white for raising value and creating clean tints. Slightly cools warm reds and yellows.',
    defaultInInventory: true
  },
  {
    id: 'cadmium-yellow-py35',
    name: 'Cadmium Yellow Medium',
    ci: 'PY35',
    family: 'Yellow',
    category: 'Primary & Essential',
    swatch: '#F2B705',
    transparency: 'Opaque',
    tintingStrength: 'High',
    granulation: 'Low',
    staining: 'Low',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Warm, opaque primary yellow. Produces warm olive greens with Ultramarine and bright oranges with warm reds.',
    defaultInInventory: true
  },
  {
    id: 'lemon-yellow-py3',
    name: 'Lemon Yellow (Hansa Yellow Light)',
    ci: 'PY3',
    family: 'Yellow',
    category: 'Primary & Essential',
    swatch: '#F4E033',
    transparency: 'Semi-Transparent',
    tintingStrength: 'Medium',
    granulation: 'Non-granulating',
    staining: 'Low',
    lightfastness: 'ASTM II (Very Good)',
    mixingNotes: 'Cool green-leaning yellow ideal for crisp, high-chroma greens with Phthalo Blue.',
    defaultInInventory: true
  },
  {
    id: 'pyrrole-red-pr254',
    name: 'Pyrrole Red',
    ci: 'PR254',
    family: 'Red',
    category: 'Primary & Essential',
    swatch: '#D92B2B',
    transparency: 'Semi-Opaque',
    tintingStrength: 'High',
    granulation: 'Non-granulating',
    staining: 'Moderate',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Clean, lightfast warm-neutral primary red. Bridges scarlet reds and crimson without cadmium heavy metals.',
    defaultInInventory: true
  },
  {
    id: 'alizarin-crimson-pr177',
    name: 'Alizarin Crimson (Permanent / PR177)',
    ci: 'PR177',
    family: 'Red',
    category: 'Primary & Essential',
    swatch: '#9E1B32',
    transparency: 'Transparent',
    tintingStrength: 'High',
    granulation: 'Non-granulating',
    staining: 'High',
    lightfastness: 'ASTM I–II (PR177; traditional PR83 is fugitive)',
    mixingNotes: 'Cool blue-leaning deep crimson. Produces deep purples with Ultramarine and rich darks with Viridian.',
    defaultInInventory: true
  },
  {
    id: 'ultramarine-pb29',
    name: 'Ultramarine Blue',
    ci: 'PB29',
    family: 'Blue',
    category: 'Primary & Essential',
    swatch: '#233B96',
    transparency: 'Transparent',
    tintingStrength: 'Medium',
    granulation: 'High',
    staining: 'Low',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Warm red-leaning blue. Mixes rich darks with Burnt Umber and natural muted greens with Yellow Ochre.',
    defaultInInventory: true
  },
  {
    id: 'phthalo-blue-pb15-3',
    name: 'Phthalo Blue (Green Shade)',
    ci: 'PB15:3',
    family: 'Blue',
    category: 'Primary & Essential',
    swatch: '#0E4C92',
    transparency: 'Transparent',
    tintingStrength: 'Very High',
    granulation: 'Non-granulating',
    staining: 'High',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Clean green-leaning cyan-blue with intense tinting power. Add in tiny increments; mixes vivid greens with cool yellows.',
    defaultInInventory: true
  },

  // 2. Earth Colours
  {
    id: 'yellow-ochre-py43',
    name: 'Yellow Ochre',
    ci: 'PY43',
    family: 'Earth',
    category: 'Earth Colours',
    swatch: '#C89232',
    transparency: 'Semi-Opaque',
    tintingStrength: 'Medium',
    granulation: 'Moderate',
    staining: 'Low',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Natural hydrated iron oxide. Essential for muted landscape greens, stone, skin undertones and warm glazes.',
    defaultInInventory: true
  },
  {
    id: 'burnt-sienna-pbr7',
    name: 'Burnt Sienna',
    ci: 'PBr7',
    family: 'Earth',
    category: 'Earth Colours',
    swatch: '#9E472A',
    transparency: 'Transparent',
    tintingStrength: 'Medium',
    granulation: 'Moderate',
    staining: 'Moderate',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Warm translucent orange-brown iron oxide. Classic pairing with Ultramarine Blue for balanced warm/cool greys.',
    defaultInInventory: true
  },
  {
    id: 'burnt-umber-pbr7',
    name: 'Burnt Umber',
    ci: 'PBr7',
    family: 'Earth',
    category: 'Earth Colours',
    swatch: '#4F3224',
    transparency: 'Semi-Transparent',
    tintingStrength: 'Medium',
    granulation: 'Low',
    staining: 'Low',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Deep warm chocolate earth. Mixes chromatic blacks with Ultramarine Blue and rich darks without flat deadening.',
    defaultInInventory: true
  },
  {
    id: 'raw-umber-pbr7',
    name: 'Raw Umber',
    ci: 'PBr7',
    family: 'Earth',
    category: 'Earth Colours',
    swatch: '#6B5842',
    transparency: 'Semi-Opaque',
    tintingStrength: 'Low',
    granulation: 'Moderate',
    staining: 'Low',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Cool greenish-brown earth ideal for underpaintings, muted shadows and toning down overly bright colours.',
    defaultInInventory: true
  },

  // 3. Additional & Specialist Colours
  {
    id: 'ivory-black-pbk9',
    name: 'Ivory Black',
    ci: 'PBk9',
    family: 'Neutral',
    category: 'Additional Colours',
    swatch: '#222224',
    transparency: 'Semi-Opaque',
    tintingStrength: 'Medium',
    granulation: 'Low',
    staining: 'Low',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Slightly cool/blue-leaning black; in the Zorn limited palette it acts as a low-chroma cool "blue" with Yellow Ochre.',
    defaultInInventory: true
  },
  {
    id: 'viridian-pg18',
    name: 'Viridian',
    ci: 'PG18',
    family: 'Green',
    category: 'Additional Colours',
    swatch: '#1E6B5C',
    transparency: 'Transparent',
    tintingStrength: 'Low',
    granulation: 'High',
    staining: 'Non-staining',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Cool blue-green with gentle tinting strength. Neutralizes cleanly with crimson or burnt sienna.',
    defaultInInventory: false
  },
  {
    id: 'cadmium-red-pr108',
    name: 'Cadmium Red Light',
    ci: 'PR108',
    family: 'Red',
    category: 'Additional Colours',
    swatch: '#D93B2B',
    transparency: 'Opaque',
    tintingStrength: 'High',
    granulation: 'Low',
    staining: 'Moderate',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Warm orange-leaning opaque red. Mixes vibrant oranges with yellow and warm muted browns with greens.',
    defaultInInventory: false
  },
  {
    id: 'quinacridone-rose-pv19',
    name: 'Quinacridone Rose',
    ci: 'PV19',
    family: 'Red',
    category: 'Additional Colours',
    swatch: '#C92B65',
    transparency: 'Transparent',
    tintingStrength: 'High',
    granulation: 'Non-granulating',
    staining: 'High',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Clean magenta-leaning transparent red; mixes luminous violets with Ultramarine and clean corals with warm yellow.',
    defaultInInventory: false
  },
  {
    id: 'cobalt-blue-pb28',
    name: 'Cobalt Blue',
    ci: 'PB28',
    family: 'Blue',
    category: 'Additional Colours',
    swatch: '#2D5DA1',
    transparency: 'Semi-Transparent',
    tintingStrength: 'Medium',
    granulation: 'Moderate',
    staining: 'Low',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Balanced, clean mid-blue ideal for skies and gentle neutral shadows without overpowering warm colours.',
    defaultInInventory: false
  },
  {
    id: 'cerulean-blue-pb35',
    name: 'Cerulean Blue',
    ci: 'PB35',
    family: 'Blue',
    category: 'Additional Colours',
    swatch: '#3B82B8',
    transparency: 'Semi-Opaque',
    tintingStrength: 'Low',
    granulation: 'High',
    staining: 'Non-staining',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Cool, granulating sky blue. Low tinting strength makes it easy to control in delicate atmospheric washes.',
    defaultInInventory: false
  },
  {
    id: 'phthalo-green-pg7',
    name: 'Phthalo Green (Blue Shade)',
    ci: 'PG7',
    family: 'Green',
    category: 'Additional Colours',
    swatch: '#0D5E4A',
    transparency: 'Transparent',
    tintingStrength: 'Very High',
    granulation: 'Non-granulating',
    staining: 'High',
    lightfastness: 'ASTM I (Excellent)',
    mixingNotes: 'Powerful blue-green; pair with earth reds or warm yellows to tame saturation into natural foliage tones.',
    defaultInInventory: false
  }
];

export const STARTER_INVENTORY_PRESETS = {
  essentials: {
    label: 'Essentials + Earths (12)',
    enabledIds: new Set([
      'titanium-white-pw6', 'cadmium-yellow-py35', 'lemon-yellow-py3',
      'pyrrole-red-pr254', 'alizarin-crimson-pr177', 'ultramarine-pb29', 'phthalo-blue-pb15-3',
      'yellow-ochre-py43', 'burnt-sienna-pbr7', 'burnt-umber-pbr7', 'raw-umber-pbr7',
      'ivory-black-pbk9'
    ])
  },
  primaries: {
    label: 'Split-Primary Box (7)',
    enabledIds: new Set([
      'titanium-white-pw6', 'cadmium-yellow-py35', 'lemon-yellow-py3',
      'pyrrole-red-pr254', 'alizarin-crimson-pr177', 'ultramarine-pb29', 'phthalo-blue-pb15-3'
    ])
  },
  zorn: {
    label: 'Zorn Portrait Box (4)',
    enabledIds: new Set([
      'titanium-white-pw6', 'yellow-ochre-py43', 'cadmium-red-pr108', 'ivory-black-pbk9'
    ])
  },
  full: {
    label: 'All Pigments (18)',
    enabledIds: null // enable all
  }
};

const INVENTORY_KEY = 'lumichrome_pigment_inventory_v3';
const INVENTORY_META_KEY = 'lumichrome_pigment_inventory_meta_v3';
const LEGACY_INVENTORY_V2_KEY = 'lumichrome_pigment_inventory_v2';
const LEGACY_INVENTORY_V1_KEY = 'lumichrome_pigment_inventory_v1';
const SAVED_SETS_KEY = 'lumichrome_pigment_sets_v1';

export function buildInventoryFromPreset(presetKey = 'essentials') {
  const preset = STARTER_INVENTORY_PRESETS[presetKey] || STARTER_INVENTORY_PRESETS.essentials;
  return PIGMENT_CATALOG.map(p => ({
    ...p,
    medium: 'Traditional Pigments',
    valueSource: 'estimated',
    sourceType: 'traditional-pigment',
    enabled: preset.enabledIds ? preset.enabledIds.has(p.id) : true,
    custom: false
  }));
}

export function buildInventoryFromCommercialSet(setId = DEFAULT_MIXER_SET_ID) {
  const setMeta = getCommercialSetById(setId) || getCommercialSetById(DEFAULT_MIXER_SET_ID);
  const colours = setMeta ? getSetColours(setMeta.id) : [];
  const paints = colours.map(c => colourToInventoryPaint(c, setMeta));
  return {
    inventory: paints,
    meta: {
      mode: 'commercial-set',
      sourceType: 'commercial-set',
      setIds: setMeta ? [setMeta.id] : [],
      label: setMeta ? setMeta.setName : 'Commercial Colour Set',
      brand: setMeta ? setMeta.brand : '',
      category: setMeta ? setMeta.category : '',
      activeMedium: setMeta ? setMeta.medium : 'Poster Paint',
      valueSources: setMeta ? [setMeta.valueSource] : ['estimated'],
      hasMixedMedia: false
    }
  };
}

export function buildInventoryFromCombinedSets(setIds) {
  const combined = combineSetColours(setIds);
  const firstSet = combined.sets[0] || null;
  const paints = combined.colours.map(c => colourToInventoryPaint(c, firstSet));
  const label = combined.sets.length === 1
    ? combined.sets[0].setName
    : `Combined (${combined.sets.length} sets · ${paints.length} colours)`;
  return {
    inventory: paints,
    meta: {
      mode: combined.sets.length > 1 ? 'combined-sets' : 'commercial-set',
      sourceType: combined.sets.length > 1 ? 'combined-sets' : 'commercial-set',
      setIds: combined.sets.map(s => s.id),
      label,
      brand: [...new Set(combined.sets.map(s => s.brand))].join(' + '),
      category: combined.categories.join(' + '),
      activeMedium: combined.activeMedium,
      valueSources: combined.valueSources,
      hasMixedMedia: combined.hasMixedMedia
    }
  };
}

export function loadPigmentInventoryMeta() {
  try {
    const raw = localStorage.getItem(INVENTORY_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore storage errors
  }
  const def = buildInventoryFromCommercialSet(DEFAULT_MIXER_SET_ID);
  return def.meta;
}

export function savePigmentInventoryMeta(meta) {
  try {
    localStorage.setItem(INVENTORY_META_KEY, JSON.stringify(meta || {}));
  } catch {
    // ignore storage errors
  }
}

export function loadPigmentInventory() {
  try {
    const raw = localStorage.getItem(INVENTORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
    const customLegacy = [];
    for (const k of [LEGACY_INVENTORY_V2_KEY, LEGACY_INVENTORY_V1_KEY]) {
      const legRaw = localStorage.getItem(k);
      if (legRaw) {
        const arr = JSON.parse(legRaw);
        if (Array.isArray(arr)) {
          arr.filter(p => p && p.custom).forEach(p => {
            if (!customLegacy.some(x => x.id === p.id)) customLegacy.push(p);
          });
        }
      }
    }
    const def = buildInventoryFromCommercialSet(DEFAULT_MIXER_SET_ID);
    savePigmentInventoryMeta(def.meta);
    return [...customLegacy, ...def.inventory];
  } catch {
    const def = buildInventoryFromCommercialSet(DEFAULT_MIXER_SET_ID);
    return def.inventory;
  }
}

export function savePigmentInventory(list) {
  try {
    localStorage.setItem(INVENTORY_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function addPigmentToInventory(pigment) {
  const list = loadPigmentInventory();
  const existing = list.find(p => p.id === pigment.id);
  if (!existing) {
    list.unshift({ ...pigment, enabled: true });
    savePigmentInventory(list);
    return { added: true, list };
  }
  if (existing.enabled === false) {
    existing.enabled = true;
    savePigmentInventory(list);
    return { added: true, list };
  }
  return { added: false, list };
}

export function loadSavedInventorySets() {
  try {
    const raw = localStorage.getItem(SAVED_SETS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomInventorySet(name, inventory) {
  const cleanName = String(name || '').trim().slice(0, 48);
  if (!cleanName) return loadSavedInventorySets();
  const sets = loadSavedInventorySets().filter(s => s.name !== cleanName);
  sets.unshift({
    id: `set-${Date.now()}`,
    name: cleanName,
    created: new Date().toISOString(),
    inventory: inventory.map(p => ({ ...p }))
  });
  try {
    localStorage.setItem(SAVED_SETS_KEY, JSON.stringify(sets.slice(0, 20)));
  } catch {
    // ignore storage errors
  }
  return sets;
}

export function deleteCustomInventorySet(id) {
  const sets = loadSavedInventorySets().filter(s => s.id !== id);
  try {
    localStorage.setItem(SAVED_SETS_KEY, JSON.stringify(sets));
  } catch {
    // ignore storage errors
  }
  return sets;
}
