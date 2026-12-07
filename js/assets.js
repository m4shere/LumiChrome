/* ============================================================
   LUMICHROME — Central Icons & Tool Thumbnails Registry
   Thumbnails resolve from js/thumbnail-manifest.js.
   ============================================================ */

import { TOOL_THUMBNAIL_MANIFEST, getToolThumbnail } from './thumbnail-manifest.js';

const svgAttr = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

export const UI_ICONS = {
  copy: `<svg ${svgAttr}><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
  edit: `<svg ${svgAttr}><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`,
  lock: `<svg ${svgAttr}><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/></svg>`,
  unlock: `<svg ${svgAttr}><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 7.6-1.7"/></svg>`,
  trash: `<svg ${svgAttr}><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>`,
  plus: `<svg ${svgAttr}><path d="M12 5v14M5 12h14"/></svg>`,
  tints: `<svg ${svgAttr}><path d="M12 2.7 6.3 10a7 7 0 1 0 11.4 0Z"/></svg>`,
  info: `<svg ${svgAttr}><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>`,
  save: `<svg ${svgAttr}><path d="M5 3h11l4 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M8 3v5h7V3"/><path d="M8 21v-6h8v6"/></svg>`,
  import: `<svg ${svgAttr}><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>`,
  upload: `<svg ${svgAttr}><path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>`,
  undo: `<svg ${svgAttr}><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>`,
  redo: `<svg ${svgAttr}><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg>`,
  reset: `<svg ${svgAttr}><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
  pin: `<svg ${svgAttr}><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1Z"/></svg>`,
  eye: `<svg ${svgAttr}><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>`,
  'eye-off': `<svg ${svgAttr}><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>`,
  eyedropper: `<svg ${svgAttr}><path d="m14.5 5.5 4 4"/><path d="m16.5 3.5 4 4-2 2-4-4z"/><path d="M15 9 6.5 17.5 4 20l2.5-2.5L15 9z"/><path d="M4 20h3"/></svg>`,
  chevronDown: `<svg ${svgAttr}><path d="m6 9 6 6 6-6"/></svg>`
};

export const TOOL_THUMBNAIL_FILES = Object.fromEntries(
  Object.entries(TOOL_THUMBNAIL_MANIFEST).map(([k, entry]) => [k, entry.path])
);

export const TOOL_EXTRA_INFO = {
  generator: 'Supports Golden Angle (137.5°), Silver Angle, Fibonacci, Tints, Shades, CVD simulation, drag reordering and CSS/Tailwind/JSON code export.',
  picker: 'Includes 2D HSV field, EyeDropper API, image pixel sampler, Tailwind/Shade/Tint/Tone scales, duo pairings and Poster/Polaroid card export.',
  extractor: 'Runs k-means pixel clustering with mood ranking (Colorful, Bright, Muted, Deep, Dark) plus direct click-to-sample on uploaded images.',
  wheel: 'Adobe-style 2D radial dragging (angle = hue, radius = saturation) with linked harmony lock, lightness slider and keyboard control.',
  contrast: 'Tests WCAG 2.x AA/AAA ratios for normal and large text, simulates color vision deficiency and auto-tunes foreground lightness.',
  converter: 'Translates any color simultaneously across HEX, RGB, RGBA, HSL, OKLCH, OKLAB and CMYK with one-click copy and code snippets.',
  science: 'Profiles psychological resonance, simulates Protanopia/Deuteranopia/Tritanopia/Achromatopsia with ΔE warnings and compares OKLCH vs sRGB mixing.',
  blender: 'Colour Mixer: Mix Mode interpolates 3–20 stops across OKLab/OKLCH/sRGB with easing curves, and Blend Mode applies 16 W3C layer blend modes with opacity.',
  gradient: 'Interactive Linear, Radial, Conic, Organic Warp and Multi-Point Mesh gradients with live handles, noise grain, image extraction and SVG/PNG/CSS export.',
  shades: 'Color Library: browse 11 named color families (Black, Blue, Brown, Gray, Green, Orange, Pink, Purple, Red, White and Yellow) with HEX, RGB and HSL.',
  pairings: 'Duo Archive: explore curated two-colour combinations, Sanzo Wada Vol. 1 (№ 1–120), Pairing Dynamics, 6 composition previews and Custom Pairing Studio.',
  intelligence: 'Color Intelligence: inspect HEX/RGB/HSL/HSV/CMYK/OKLCH/OKLAB, shades & tints, Machado (2009) CVD simulation, ΔE similarity, brands and real-world scenes.',
  learning: 'Color Learning Lab: 5 interactive modules covering Fundamentals, Harmony, Contrast & Accessibility, Design Systems, and Color Perception & Science.',
  'pigment-mixer': 'Pigment Mixer: reverse-mix target colours from your paint inventory using Quick Approximation or Kubelka–Munk-style pigment estimates.',
  'lighting-lab': 'Light & Atmosphere Simulator: study how light temperature, highlights, midtones, ambient sky fill, shadow temperature and bounce light shift palette and image colours.',
  modifier: 'Colour Modifier: upload images or adjust palettes with Exposure, Tint, Shade, Tone, Hue Spin, Temperature and Contrast with undo/redo.',
  'value-checker': 'Value & Tonal Checker: separate aesthetic image edits from true relative luminance analysis, 5/9/11-step value scales and tonal separation.',
  'optical-mixer': 'Optical Mixing Studio: experiment with Pointillism, Halftone printing, Crosshatching and Colour Juxtaposition at real viewing scales.',
  'layering-lab': 'Watercolour Layering Lab: layer transparent washes over white, cream or custom paper to study glazing order, opacity and blend behaviour.',
  'limited-palette': 'Limited Palette Generator: simplify an image into 3–12 dominant OKLab colours and compare Original vs Reduced-Colour previews side by side.',
  'pigment-encyclopedia': 'Pigment Encyclopedia: browse 464 commercial art-supply colours (Copics, Ohuhu, watercolours, poster & gouache sets) and documented C.I. mineral pigments.'
};

export function applyToolThumbnails() {
  document.querySelectorAll('[data-tool-thumb]').forEach(slot => {
    const key = slot.dataset.toolThumb;
    const entry = getToolThumbnail(key);
    const src = entry?.path || TOOL_THUMBNAIL_FILES[key];
    if (src) {
      slot.className = 'tool-thumb-frame';
      slot.innerHTML = `<img src="${src}" alt="${entry?.alt || `${key} tool thumbnail`}" class="${entry?.cover ? 'is-cover' : ''}" loading="lazy">`;
    }

    const card = slot.closest('.tool-card, .directory-card');
    if (!card || !TOOL_EXTRA_INFO[key]) return;

    // 3D Flip Card setup for .tool-card on homepage
    if (card.classList.contains('tool-card') && !card.querySelector('.tool-card-inner')) {
      const titleEl = card.querySelector('h3');
      const titleText = titleEl ? titleEl.textContent.replace('↗', '').trim() : key;
      const inner = document.createElement('div');
      inner.className = 'tool-card-inner';

      const front = document.createElement('div');
      front.className = 'tool-card-front';
      while (card.firstChild) front.appendChild(card.firstChild);

      const infoBtn = document.createElement('button');
      infoBtn.type = 'button';
      infoBtn.className = 'tool-info-btn';
      infoBtn.setAttribute('aria-expanded', 'false');
      infoBtn.setAttribute('aria-label', `More info about ${titleText}`);
      infoBtn.title = 'Tool details';
      infoBtn.innerHTML = UI_ICONS.info;
      front.appendChild(infoBtn);

      const back = document.createElement('div');
      back.className = 'tool-card-back';
      back.innerHTML = `
        <div class="tool-back-head">
          <strong>${titleText}</strong>
        </div>
        <p>${TOOL_EXTRA_INFO[key]}</p>
        <span class="tool-back-open">Open tool</span>
        <button type="button" class="tool-flip-back" aria-label="Flip back to thumbnail" title="Close"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      `;

      const toggleFlip = e => {
        e.preventDefault();
        e.stopPropagation();
        const flipped = card.classList.toggle('is-flipped');
        infoBtn.setAttribute('aria-expanded', String(flipped));
        infoBtn.classList.toggle('active', flipped);
      };
      infoBtn.addEventListener('click', toggleFlip);
      back.querySelector('.tool-flip-back')?.addEventListener('click', toggleFlip);

      inner.append(front, back);
      card.appendChild(inner);
      return;
    }

    if (!card.querySelector('.tool-info-btn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tool-info-btn';
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-label', `More info about ${key}`);
      btn.title = 'More info';
      btn.innerHTML = UI_ICONS.info;

      const extra = document.createElement('div');
      extra.className = 'tool-extra-info';
      extra.textContent = TOOL_EXTRA_INFO[key];

      btn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        const open = extra.classList.toggle('is-open');
        btn.setAttribute('aria-expanded', String(open));
        btn.classList.toggle('active', open);
      });

      card.append(btn, extra);
    }
  });
}
