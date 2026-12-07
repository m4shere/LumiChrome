/* ============================================================
   LUMICHROME — Central Tool & Library Thumbnail Manifest
   Single configuration point for all tool card thumbnails.
   Replace any asset in assets/tool-thumbnails/<category>/ or
   update its path entry here — all cards update automatically.
   ============================================================ */

export const TOOL_THUMBNAIL_MANIFEST = {
  generator: {
    category: 'creation-and-generation',
    path: 'assets/tool-thumbnails/creation-and-generation/generator.webp',
    alt: 'Palette Generator tool thumbnail',
    cover: true
  },
  picker: {
    category: 'creation-and-generation',
    path: 'assets/tool-thumbnails/creation-and-generation/picker.webp',
    alt: 'Color Picker tool thumbnail',
    cover: false
  },
  extractor: {
    category: 'creation-and-generation',
    path: 'assets/tool-thumbnails/creation-and-generation/extractor.webp',
    alt: 'Image Extractor tool thumbnail',
    cover: false
  },
  blender: {
    category: 'creation-and-generation',
    path: 'assets/tool-thumbnails/creation-and-generation/mixer.webp',
    alt: 'Colour Mixer tool thumbnail',
    cover: false
  },
  gradient: {
    category: 'creation-and-generation',
    path: 'assets/tool-thumbnails/creation-and-generation/gradient.webp',
    alt: 'Gradient Studio tool thumbnail',
    cover: true
  },
  pairings: {
    category: 'creation-and-generation',
    path: 'assets/tool-thumbnails/creation-and-generation/pairing.webp',
    alt: 'Color Pairing tool thumbnail',
    cover: false
  },
  wheel: {
    category: 'utility-and-experiments',
    path: 'assets/tool-thumbnails/utility-and-experiments/wheel.webp',
    alt: 'Color Wheel tool thumbnail',
    cover: false
  },
  contrast: {
    category: 'utility-and-experiments',
    path: 'assets/tool-thumbnails/utility-and-experiments/contrast.webp',
    alt: 'Contrast Checker tool thumbnail',
    cover: false
  },
  converter: {
    category: 'utility-and-experiments',
    path: 'assets/tool-thumbnails/utility-and-experiments/converter.webp',
    alt: 'Color Converter tool thumbnail',
    cover: false
  },
  science: {
    category: 'theory-and-learning',
    path: 'assets/tool-thumbnails/theory-and-learning/science.webp',
    alt: 'Science & Psychology tool thumbnail',
    cover: false
  },
  intelligence: {
    category: 'theory-and-learning',
    path: 'assets/tool-thumbnails/theory-and-learning/intelligence.webp',
    alt: 'Color Intelligence tool thumbnail',
    cover: false
  },
  learning: {
    category: 'theory-and-learning',
    path: 'assets/tool-thumbnails/theory-and-learning/learning.webp',
    alt: 'Color Learning Lab tool thumbnail',
    cover: false
  },
  shades: {
    category: 'theory-and-learning',
    path: 'assets/tool-thumbnails/theory-and-learning/library.webp',
    alt: 'Color Library tool thumbnail',
    cover: true
  },
  library: {
    category: 'theory-and-learning',
    path: 'assets/tool-thumbnails/theory-and-learning/library.webp',
    alt: 'Palette Library thumbnail',
    cover: true
  },
  'pigment-mixer': {
    category: 'painters-lab',
    path: 'assets/tool-thumbnails/painters-lab/pigment-mixer.webp',
    alt: 'Pigment Mixer tool thumbnail',
    cover: true
  },
  'lighting-lab': {
    category: 'painters-lab',
    path: 'assets/tool-thumbnails/painters-lab/lighting-lab.webp',
    alt: 'Light & Atmosphere Simulator thumbnail',
    cover: true
  },
  modifier: {
    category: 'painters-lab',
    path: 'assets/tool-thumbnails/painters-lab/modifier.webp',
    alt: 'Colour Modifier thumbnail',
    cover: true
  },
  'value-checker': {
    category: 'painters-lab',
    path: 'assets/tool-thumbnails/painters-lab/value-checker.webp',
    alt: 'Value & Tonal Checker thumbnail',
    cover: true
  },
  'optical-mixer': {
    category: 'painters-lab',
    path: 'assets/tool-thumbnails/painters-lab/optical-mixer.webp',
    alt: 'Optical Mixing Studio thumbnail',
    cover: true
  },
  'layering-lab': {
    category: 'painters-lab',
    path: 'assets/tool-thumbnails/painters-lab/layering-lab.webp',
    alt: 'Watercolour Layering Lab thumbnail',
    cover: true
  },
  'limited-palette': {
    category: 'painters-lab',
    path: 'assets/tool-thumbnails/painters-lab/limited-palette.webp',
    alt: 'Limited Palette Generator thumbnail',
    cover: true
  },
  'pigment-encyclopedia': {
    category: 'painters-lab',
    path: 'assets/tool-thumbnails/painters-lab/pigment-encyclopedia.webp',
    alt: 'Pigment & Colour Set Library thumbnail',
    cover: true
  }
};

export function getToolThumbnail(key) {
  return TOOL_THUMBNAIL_MANIFEST[key] || null;
}

export function getToolThumbnailPath(key) {
  return TOOL_THUMBNAIL_MANIFEST[key]?.path || '';
}

export function getAllToolThumbnails() {
  return Object.entries(TOOL_THUMBNAIL_MANIFEST).map(([key, entry]) => ({ key, ...entry }));
}
