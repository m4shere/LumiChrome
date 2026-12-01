/* ============================================================
   LUMICHROME — Central Icons & Tool Thumbnails Registry
   Swap any thumbnail file in assets/thumbs/ or update paths below.
   ============================================================ */

export const UI_ICONS = {
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  unlock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  tints: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.7 6.3 10a7 7 0 1 0 11.4 0Z"/></svg>',
  info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>'
};

export const TOOL_THUMBNAIL_FILES = {
  generator: 'assets/thumbs/generator.webp',
  picker: 'assets/thumbs/picker.webp',
  extractor: 'assets/thumbs/extractor.webp',
  wheel: 'assets/thumbs/wheel.webp',
  contrast: 'assets/thumbs/contrast.webp',
  converter: 'assets/thumbs/converter.webp',
  science: 'assets/thumbs/science.webp',
  blender: 'assets/thumbs/blender.webp',
  gradient: 'assets/thumbs/gradient.webp',
  shades: 'assets/thumbs/library.webp',
  pairings: 'assets/thumbs/blender.webp',
  intelligence: 'assets/thumbs/science.webp',
  learning: 'assets/thumbs/wheel.webp'
};

export const TOOL_EXTRA_INFO = {
  generator: 'Supports Golden Angle (137.5°), Silver Angle, Fibonacci, Tints, Shades, CVD simulation, drag reordering and CSS/Tailwind/JSON code export.',
  picker: 'Includes 2D HSV field, EyeDropper API, image pixel sampler, Tailwind/Shade/Tint/Tone scales, duo pairings and Poster/Polaroid card export.',
  extractor: 'Runs k-means pixel clustering with mood ranking (Colorful, Bright, Muted, Deep, Dark) plus direct click-to-sample on uploaded images.',
  wheel: 'Adobe-style 2D radial dragging (angle = hue, radius = saturation) with linked harmony lock, lightness slider and keyboard control.',
  contrast: 'Tests WCAG 2.x AA/AAA ratios for normal and large text, simulates color vision deficiency and auto-tunes foreground lightness.',
  converter: 'Translates any color simultaneously across HEX, RGB, RGBA, HSL, OKLCH, OKLAB and CMYK with one-click copy and code snippets.',
  science: 'Profiles psychological resonance, simulates Protanopia/Deuteranopia/Tritanopia/Achromatopsia with ΔE warnings and compares OKLCH vs sRGB mixing.',
  blender: 'Interpolates 3–20 stops across OKLab, OKLCH, sRGB and Linear RGB with 4 easing curves, manual stop locking, URL sharing and Cabinet saving.',
  gradient: 'Interactive Linear, Radial, Conic, Organic Warp and Multi-Point Mesh gradients with live handles, noise grain, image extraction and SVG/PNG/CSS export.',
  shades: 'Color Library: browse 11 named color families (Black, Blue, Brown, Gray, Green, Orange, Pink, Purple, Red, White and Yellow) with HEX, RGB and HSL.',
  pairings: 'Duo Archive: explore curated two-colour combinations, Sanzo Wada Vol. 1 (№ 1–120), Pairing Dynamics, 6 composition previews and Custom Pairing Studio.',
  intelligence: 'Color Intelligence: inspect HEX/RGB/HSL/HSV/CMYK/OKLCH/OKLAB, shades & tints, Machado (2009) CVD simulation, ΔE similarity, brands and real-world scenes.',
  learning: 'Color Learning Lab: 5 interactive modules covering Fundamentals, Harmony, Contrast & Accessibility, Design Systems, and Color Perception & Science.'
};

const COVER_THUMBS = new Set(['generator', 'gradient', 'shades']);

export function applyToolThumbnails() {
  document.querySelectorAll('[data-tool-thumb]').forEach(slot => {
    const key = slot.dataset.toolThumb;
    const src = TOOL_THUMBNAIL_FILES[key];
    if (src) {
      slot.className = 'tool-thumb-frame';
      slot.innerHTML = `<img src="${src}" alt="${key} tool thumbnail" class="${COVER_THUMBS.has(key) ? 'is-cover' : ''}" loading="lazy">`;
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
