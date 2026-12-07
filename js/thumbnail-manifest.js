/* ============================================================
   LUMICHROME — Central Tool & Library Thumbnail Manifest
   Single configuration point for all tool card thumbnails.
   Replace any asset in assets/tool-thumbnails/<category>/ or
   update its path entry here — all cards update automatically.
   ============================================================ */

export const TOOL_THUMBNAIL_MANIFEST = {
  generator: {
    category: 'palette-generator',
    path: 'assets/tool-thumbnails/palette-generator/generator.webp',
    alt: 'Palette Generator tool thumbnail',
    cover: true
  },
  picker: {
    category: 'color-picker',
    path: 'assets/tool-thumbnails/color-picker/picker.webp',
    alt: 'Color Picker tool thumbnail',
    cover: false
  },
  extractor: {
    category: 'image-extractor',
    path: 'assets/tool-thumbnails/image-extractor/extractor.webp',
    alt: 'Image Extractor tool thumbnail',
    cover: false
  },
  blender: {
    category: 'color-mixer',
    path: 'assets/tool-thumbnails/color-mixer/blender.webp',
    alt: 'Colour Mixer tool thumbnail',
    cover: false
  },
  gradient: {
    category: 'color-mixer',
    path: 'assets/tool-thumbnails/color-mixer/gradient.webp',
    alt: 'Gradient Studio tool thumbnail',
    cover: true
  },
  pairings: {
    category: 'color-mixer',
    path: 'assets/tool-thumbnails/color-mixer/blender.webp',
    alt: 'Color Pairing tool thumbnail',
    cover: false
  },
  wheel: {
    category: 'color-science',
    path: 'assets/tool-thumbnails/color-science/wheel.webp',
    alt: 'Color Wheel tool thumbnail',
    cover: false
  },
  contrast: {
    category: 'contrast-checker',
    path: 'assets/tool-thumbnails/contrast-checker/contrast.webp',
    alt: 'Contrast Checker tool thumbnail',
    cover: false
  },
  converter: {
    category: 'contrast-checker',
    path: 'assets/tool-thumbnails/contrast-checker/converter.webp',
    alt: 'Color Converter tool thumbnail',
    cover: false
  },
  science: {
    category: 'color-science',
    path: 'assets/tool-thumbnails/color-science/science.webp',
    alt: 'Science & Psychology tool thumbnail',
    cover: false
  },
  intelligence: {
    category: 'color-science',
    path: 'assets/tool-thumbnails/color-science/science.webp',
    alt: 'Color Intelligence tool thumbnail',
    cover: false
  },
  learning: {
    category: 'color-science',
    path: 'assets/tool-thumbnails/color-science/wheel.webp',
    alt: 'Color Learning Lab tool thumbnail',
    cover: false
  },
  shades: {
    category: 'libraries',
    path: 'assets/tool-thumbnails/libraries/library.webp',
    alt: 'Color Library tool thumbnail',
    cover: true
  },
  library: {
    category: 'libraries',
    path: 'assets/tool-thumbnails/libraries/library.webp',
    alt: 'Palette Library thumbnail',
    cover: true
  },
  'pigment-mixer': {
    category: 'painter-lab',
    path: 'assets/tool-thumbnails/painter-lab/pigment-mixer.webp',
    alt: 'Pigment Mixer tool thumbnail',
    cover: true
  },
  'lighting-lab': {
    category: 'painter-lab',
    path: 'assets/tool-thumbnails/painter-lab/lighting-lab.webp',
    alt: 'Light & Atmosphere Simulator thumbnail',
    cover: true
  },
  modifier: {
    category: 'painter-lab',
    path: 'assets/tool-thumbnails/painter-lab/modifier.webp',
    alt: 'Colour Modifier thumbnail',
    cover: true
  },
  'value-checker': {
    category: 'painter-lab',
    path: 'assets/tool-thumbnails/painter-lab/value-checker.webp',
    alt: 'Value & Tonal Checker thumbnail',
    cover: true
  },
  'optical-mixer': {
    category: 'painter-lab',
    path: 'assets/tool-thumbnails/painter-lab/optical-mixer.webp',
    alt: 'Optical Mixing Studio thumbnail',
    cover: true
  },
  'layering-lab': {
    category: 'painter-lab',
    path: 'assets/tool-thumbnails/painter-lab/layering-lab.webp',
    alt: 'Watercolour Layering Lab thumbnail',
    cover: true
  },
  'limited-palette': {
    category: 'painter-lab',
    path: 'assets/tool-thumbnails/painter-lab/limited-palette.webp',
    alt: 'Limited Palette Generator thumbnail',
    cover: true
  },
  'pigment-encyclopedia': {
    category: 'painter-lab',
    path: 'assets/tool-thumbnails/painter-lab/pigment-encyclopedia.webp',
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
