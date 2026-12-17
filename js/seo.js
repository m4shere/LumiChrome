/* ============================================================
   LUMICHROME — Runtime SEO & Document Metadata Sync
   Updates document <title>, <meta name="description">, Open Graph,
   and Twitter Card metadata per active SPA view, while preserving
   the root URL as the single HTTP canonical resource.
   ============================================================ */

export const ROUTE_SEO = {
  home: {
    title: 'LUMICHROME — The Art & Science of Color Studio',
    description: 'Explore perceptual colour science, OKLCH palette generation, Painter\'s Lab pigment physics, Color Intelligence, gradients, and open colour libraries.'
  },
  tools: {
    title: 'All Color Tools Directory | LUMICHROME',
    description: 'Browse every digital colour instrument, mathematical palette generator, contrast checker, gradient studio, and Painter\'s Lab tool inside LUMICHROME.'
  },
  generator: {
    title: 'Palette Generator — Golden Angle, OKLCH & Scale | LUMICHROME',
    description: 'Generate balanced palettes using Golden Angle, OKLCH, Scale ramp, and Organic field modes with CVD simulation and CSS, Tailwind, and JSON export.'
  },
  picker: {
    title: 'Color Picker & Image Pixel Sampler | LUMICHROME',
    description: 'Select and inspect colours with an interactive HSV canvas, EyeDropper API, image pixel sampler, tonal scales, and printable specimen card export.'
  },
  extractor: {
    title: 'Image Color Extractor — K-Means Palette Extraction | LUMICHROME',
    description: 'Extract dominant colours from artwork, photos, and scanned illustrations with k-means clustering, mood presets, and direct click-to-sample eyedropper.'
  },
  wheel: {
    title: 'Interactive Color Wheel & Harmony Rules | LUMICHROME',
    description: 'Explore complementary, analogous, triadic, split-complementary, and tetradic harmonies on a continuous 2D hue-saturation colour wheel.'
  },
  contrast: {
    title: 'WCAG Contrast Checker & CVD Readability | LUMICHROME',
    description: 'Verify WCAG 2.x AA and AAA contrast ratios for normal and large typography with auto-tuned lightness and colour vision deficiency simulation.'
  },
  converter: {
    title: 'Color Format Converter — HEX, RGB, OKLCH, OKLAB & CMYK | LUMICHROME',
    description: 'Translate any colour accurately across HEX, RGB, RGBA, HSL, OKLCH, OKLAB, and CMYK coordinates with instant code snippet export.'
  },
  science: {
    title: 'Color Science, Psychology & Vision Simulation | LUMICHROME',
    description: 'Inspect perceptual lightness, emotional resonance profiles, OKLCH versus sRGB interpolation differences, and simulated colour vision deficiencies.'
  },
  blender: {
    title: 'Colour Mixer & W3C Blend Modes Studio | LUMICHROME',
    description: 'Interpolate multi-step gradients in OKLab, OKLCH, and sRGB with easing curves or test 16 W3C layer blend modes with adjustable opacity.'
  },
  gradient: {
    title: 'Gradient Studio — Linear, Radial, Conic & Mesh | LUMICHROME',
    description: 'Author Linear, Radial, Conic, Organic Warp, and Multi-Point Mesh gradients with live stops, film grain, and PNG, SVG, or CSS export.'
  },
  'gradient-library': {
    title: 'Curated Gradient Library (533 Gradients) | LUMICHROME',
    description: 'Browse and filter 533 curated gradients across multi-stop palettes, copy CSS code instantly, save specimens, or open them in Gradient Studio.'
  },
  library: {
    title: 'Curated Palette Library — 151 Named Palettes | LUMICHROME',
    description: 'Search 151 categorized colour palettes with instant HEX copying, CSS/JSON code export, and direct loading into Palette Generator.'
  },
  shades: {
    title: 'Color Library — Named Color Families & Swatches | LUMICHROME',
    description: 'Browse named colours organized across 11 chromatic families with accurate HEX, RGB, and HSL values ready to inspect, copy, or save.'
  },
  pairings: {
    title: 'Duo Archive & Sanzo Wada Color Pairings | LUMICHROME',
    description: 'Explore two-colour editorial pairings and Sanzo Wada Vol. 1 combinations with live poster, typography, and custom pairing studio previews.'
  },
  intelligence: {
    title: 'Color Intelligence — Perceptual Analysis & Contexts | LUMICHROME',
    description: 'Analyze any colour with full coordinate specs, tonal variations, Machado (2009) CVD simulation, real-world UI/product contexts, and similar brand colours.'
  },
  inspiration: {
    title: 'Color Inspiration — Search Colours, Palettes & Design References | LUMICHROME',
    description: 'Discover related colours and curated palettes across CSS4, XKCD, Sanzo Wada, ColorBrewer, CARTO and Tableau via OKLab matching, with live Dribbble, Behance, Designspiration and TinEye links.'
  },
  'brand-archive': {
    title: 'Brand Color Archive — Documented Brand Palettes | LUMICHROME',
    description: 'Search documented brand colour systems with source provenance badges, primary and secondary colour roles, historical transitions, and OKLab ΔE sorting.'
  },
  learning: {
    title: 'Color Learning Lab — Interactive Color Theory | LUMICHROME',
    description: 'Study colour perception, harmony geometry, accessibility contrast, UI design tokens, and additive versus subtractive mixing through interactive drills.'
  },
  knowledge: {
    title: 'Color Reference & Technical Guides | LUMICHROME',
    description: 'Read technical reference documentation covering pigment classification, Kubelka–Munk mixing physics, OKLCH colour spaces, and painter\'s terminology.'
  },
  cabinet: {
    title: 'Specimen Cabinet — Saved Colors & Palettes | LUMICHROME',
    description: 'Organize saved colours, custom palettes, and studio experiments inside your local browser Specimen Cabinet grouped by named collections.'
  },
  about: {
    title: 'About LUMICHROME — Digital Color Science & Painter\'s Lab',
    description: 'Learn how LUMICHROME brings mathematical colour models, accessibility audits, and traditional painting media together in a local-first studio.'
  },
  'pigment-mixer': {
    title: 'Pigment Mixer — Commercial Sets & K/S Paint Recipes | LUMICHROME',
    description: 'Reverse-mix target colours using documented watercolour, gouache, poster, alcohol marker, and C.I. mineral pigment inventories with K/S models.'
  },
  'lighting-lab': {
    title: 'Light & Atmosphere Simulator — Ambient Colour Shifts | LUMICHROME',
    description: 'Observe how warm sunlight, cool skylight, bounce light, and shadow temperatures shift extracted image palettes and painted colour swatches.'
  },
  modifier: {
    title: 'Colour Modifier — Hue, Value, Saturation & Film Adjust | LUMICHROME',
    description: 'Adjust uploaded artwork and colour palettes with interactive tint, shade, tone, exposure, hue spin, temperature, and original-image comparison.'
  },
  'value-checker': {
    title: 'Value & Tonal Checker — True Rec. 709 Luminance | LUMICHROME',
    description: 'Evaluate true relative luminance grayscale values on 5, 9, or 11 value steps independently of aesthetic exposure and contrast adjustments.'
  },
  'optical-mixer': {
    title: 'Optical Mixing Studio — Pointillism, Halftones & Hatching | LUMICHROME',
    description: 'Simulate pointillism, comic halftone screening, multi-pen crosshatching, and juxtaposed strokes at real viewing zoom distances.'
  },
  'layering-lab': {
    title: 'Watercolour Layering Lab — Subtractive Glazing Physics | LUMICHROME',
    description: 'Layer semi-transparent washes over cold-pressed white, warm cream, or toned paper to compare glaze order, absorption, and opacity.'
  },
  'limited-palette': {
    title: 'Limited Palette Generator — 3 to 12 Pigment Quantization | LUMICHROME',
    description: 'Reduce complex reference images into 3 to 12 perceptual OKLab colours and inspect split before-and-after value and colour simplifications.'
  },
  'pigment-encyclopedia': {
    title: 'Pigment Encyclopedia & Commercial Art-Supply Index | LUMICHROME',
    description: 'Explore commercial marker, watercolour, gouache, coloured pencil, and poster paint sets alongside documented Colour Index mineral pigments.'
  }
};

function setMetaContent(selector, content) {
  const el = document.querySelector(selector);
  if (el && content) el.setAttribute('content', content);
}

/**
 * Updates document title and social/meta descriptions for the active SPA view.
 * Canonical stays locked to the root indexable HTML URL because search engines
 * do not treat client-side #hash fragments as separate indexable documents.
 */
export function updateRouteSeo(routeKey) {
  const entry = ROUTE_SEO[routeKey] || ROUTE_SEO.home;
  document.title = entry.title;
  setMetaContent('meta[name="description"]', entry.description);
  setMetaContent('meta[property="og:title"]', entry.title);
  setMetaContent('meta[property="og:description"]', entry.description);
  setMetaContent('meta[name="twitter:title"]', entry.title);
  setMetaContent('meta[name="twitter:description"]', entry.description);

  const canonical = document.getElementById('canonicalLink');
  if (canonical && /^https?:/.test(window.location.protocol)) {
    canonical.setAttribute('href', `${window.location.origin}${window.location.pathname}`);
  }
}
