/* ============================================================
   LUMICHROME — Color in Context (Real-World Scene Visualizer)
   Renders Car (Glossy/Matte + Before/After), Interior Wall,
   Website UI, Abstract Poster, and Product Packaging scenes
   with CVD simulation support and PNG export.
   ============================================================ */

import { hexToRgb, rgbToHsl } from '../color.js';
import { downloadBlob } from '../export.js';
import { simulateVision } from './vision-engine.js';

export const CONTEXT_SCENES = [
  { id: 'car', label: 'Car Body' },
  { id: 'interior', label: 'Interior Wall' },
  { id: 'ui', label: 'Website UI' },
  { id: 'poster', label: 'Poster' },
  { id: 'packaging', label: 'Packaging' }
];

export const INTERIOR_PRESETS = {
  oak: { label: 'Warm Oak & Linen', floor: '#C9A882', trim: '#F4F1EA', sofa: '#DDD6CA', wood: '#8C6239' },
  slate: { label: 'Slate & Charcoal', floor: '#6F7378', trim: '#E8E6E1', sofa: '#2F3136', wood: '#1E1E20' },
  walnut: { label: 'Cream & Walnut', floor: '#7A5438', trim: '#FAF7F0', sofa: '#E9DFD1', wood: '#4E3422' }
};

function inkFor(hex) {
  return rgbToHsl(hexToRgb(hex)).l < 55 ? '#FFFFFF' : '#191919';
}

export function renderContextScene({
  scene = 'car',
  hex = '#6628A4',
  finish = 'glossy',
  compare = false,
  interiorPreset = 'oak',
  uiDark = false,
  cvdType = 'normal',
  cvdSeverity = 1
}) {
  const sim = c => (cvdType === 'normal' ? c : simulateVision(c, cvdType, cvdSeverity));
  const paint = sim(hex);
  const ink = inkFor(paint);

  if (scene === 'car') {
    const beforePaint = sim('#D8D4CC');
    const isGlossy = finish === 'glossy';
    return `
      <svg class="ctx-scene-svg" viewBox="0 0 800 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Car paint visualization in ${paint}">
        <defs>
          <linearGradient id="carStudioBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${sim('#E8E5DC')}"/>
            <stop offset="68%" stop-color="${sim('#D6D2C7')}"/>
            <stop offset="100%" stop-color="${sim('#B8B3A7')}"/>
          </linearGradient>
          <linearGradient id="carBodyAfter" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${paint}" stop-opacity="1"/>
            <stop offset="52%" stop-color="${paint}" stop-opacity="0.92"/>
            <stop offset="100%" stop-color="#000000" stop-opacity="0.28"/>
          </linearGradient>
          <linearGradient id="carGloss" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#FFFFFF" stop-opacity="${isGlossy ? '0.58' : '0.12'}"/>
            <stop offset="45%" stop-color="#FFFFFF" stop-opacity="${isGlossy ? '0.14' : '0.03'}"/>
            <stop offset="100%" stop-color="#000000" stop-opacity="${isGlossy ? '0.26' : '0.16'}"/>
          </linearGradient>
          <clipPath id="carSplitLeft"><rect x="0" y="0" width="400" height="420"/></clipPath>
          <clipPath id="carSplitRight"><rect x="400" y="0" width="400" height="420"/></clipPath>
        </defs>
        <rect width="800" height="420" fill="url(#carStudioBg)"/>
        <ellipse cx="400" cy="340" rx="290" ry="26" fill="rgba(0,0,0,0.28)"/>

        ${(() => {
          const drawCar = (bodyColor, labelTag) => `
            <g>
              <!-- Chassis / 3/4 Coupe Body -->
              <path d="M126 266 C126 232 146 210 198 198 L286 140 C328 118 424 114 504 134 L608 186 C654 196 680 218 682 256 L682 284 C682 294 672 300 658 300 L146 300 C132 300 126 292 126 266 Z" fill="${bodyColor}"/>
              <path d="M126 266 C126 232 146 210 198 198 L286 140 C328 118 424 114 504 134 L608 186 C654 196 680 218 682 256 L682 284 C682 294 672 300 658 300 L146 300 C132 300 126 292 126 266 Z" fill="url(#carGloss)"/>
              <!-- Cabin Glass -->
              <path d="M294 148 C332 128 420 126 492 142 L566 184 L244 188 Z" fill="${sim('#20262E')}"/>
              <path d="M312 150 L414 142 L396 184 L268 184 Z" fill="rgba(255,255,255,0.16)"/>
              <!-- Character Line & Specular Highlight -->
              ${isGlossy ? `<path d="M180 216 Q400 198 638 214" stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="3" fill="none"/>` : ''}
              <path d="M236 238 Q410 232 574 238" stroke="rgba(0,0,0,0.28)" stroke-width="2" fill="none"/>
              <!-- Headlight & Taillight (sculpted LED clusters) -->
              <g>
                <path d="M614 212 Q646 213 674 221 L668 238 Q638 236 610 227 Z" fill="#171A21" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
                <path d="M618 216 Q646 218 669 224" stroke="${sim('#FFFFFF')}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
                <circle cx="645" cy="227" r="4.5" fill="${sim('#E8F2FF')}"/>
                <circle cx="645" cy="227" r="2" fill="#FFFFFF"/>
                <circle cx="660" cy="229" r="3.5" fill="${sim('#D6E6FF')}" opacity="0.88"/>
                <path d="M615 224 L624 226 L622 230 L613 228 Z" fill="${sim('#FFB020')}" opacity="0.9"/>
              </g>
              <g>
                <path d="M130 221 Q150 216 168 215 L164 235 Q144 238 129 236 Z" fill="#2A0B0B"/>
                <path d="M133 224 L163 219 L161 226 L132 230 Z" fill="${sim('#FF3B30')}"/>
                <path d="M134 232 L158 229" stroke="${sim('#FF8A80')}" stroke-width="1.8" stroke-linecap="round"/>
              </g>
              <!-- Wheel Arches & Wheels -->
              <circle cx="242" cy="296" r="50" fill="#181818"/>
              <circle cx="242" cy="296" r="32" fill="#3A3D42"/>
              <circle cx="242" cy="296" r="14" fill="#A6ABB2"/>
              <circle cx="576" cy="296" r="50" fill="#181818"/>
              <circle cx="576" cy="296" r="32" fill="#3A3D42"/>
              <circle cx="576" cy="296" r="14" fill="#A6ABB2"/>
              ${labelTag ? `<text x="${labelTag.x}" y="44" font-family="DM Mono, monospace" font-size="13" fill="#191919" font-weight="600">${labelTag.text}</text>` : ''}
            </g>
          `;
          if (compare) {
            return `
              <g clip-path="url(#carSplitLeft)">${drawCar(beforePaint, { x: 28, text: 'BEFORE · NEUTRAL' })}</g>
              <g clip-path="url(#carSplitRight)">${drawCar(paint, { x: 424, text: `AFTER · ${paint} (${finish.toUpperCase()})` })}</g>
              <line x1="400" y1="0" x2="400" y2="420" stroke="#191919" stroke-width="2" stroke-dasharray="6 4"/>
            `;
          }
          return drawCar(paint, { x: 28, text: `PAINT SPECIMEN · ${paint} · ${finish.toUpperCase()}` });
        })()}
      </svg>
    `;
  }

  if (scene === 'interior') {
    const p = INTERIOR_PRESETS[interiorPreset] || INTERIOR_PRESETS.oak;
    return `
      <svg class="ctx-scene-svg" viewBox="0 0 800 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Interior painted wall in ${paint}">
        <defs>
          <linearGradient id="wallLight" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.24"/>
            <stop offset="55%" stop-color="#FFFFFF" stop-opacity="0.02"/>
            <stop offset="100%" stop-color="#000000" stop-opacity="0.24"/>
          </linearGradient>
          <radialGradient id="lampGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FFF2CC" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#FFF2CC" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <!-- Painted Wall -->
        <rect x="0" y="0" width="800" height="310" fill="${paint}"/>
        <rect x="0" y="0" width="800" height="310" fill="url(#wallLight)"/>
        <!-- Window with Sill & Daylight Beam -->
        <rect x="52" y="42" width="144" height="192" fill="${sim('#DCEAF4')}" stroke="${sim(p.trim)}" stroke-width="10"/>
        <line x1="124" y1="42" x2="124" y2="234" stroke="${sim(p.trim)}" stroke-width="5"/>
        <line x1="52" y1="138" x2="196" y2="138" stroke="${sim(p.trim)}" stroke-width="5"/>
        <rect x="44" y="232" width="160" height="10" rx="2" fill="${sim(p.trim)}"/>
        <polygon points="196,42 368,310 196,310" fill="#FFFFFF" fill-opacity="0.11"/>
        <!-- Baseboard & Floor -->
        <rect x="0" y="296" width="800" height="14" fill="${sim(p.trim)}"/>
        <rect x="0" y="310" width="800" height="110" fill="${sim(p.floor)}"/>
        <!-- Area Rug -->
        <rect x="190" y="334" width="430" height="58" rx="6" fill="${sim(p.trim)}" opacity="0.72"/>
        <rect x="202" y="342" width="406" height="42" rx="4" fill="none" stroke="${paint}" stroke-opacity="0.28" stroke-width="2"/>
        <!-- Framed Artwork -->
        <rect x="332" y="54" width="150" height="116" fill="${sim(p.trim)}" stroke="${sim(p.wood)}" stroke-width="6"/>
        <circle cx="407" cy="112" r="30" fill="${paint}" opacity="0.88"/>
        <rect x="368" y="148" width="78" height="4" rx="2" fill="${sim(p.wood)}" opacity="0.35"/>
        <!-- Potted Plant -->
        <path d="M126 266 L154 266 L149 306 L131 306 Z" fill="${sim(p.wood)}"/>
        <path d="M140 266 Q124 238 118 224 Q134 236 140 256 Z" fill="${sim('#3A6B4C')}"/>
        <path d="M140 266 Q142 230 146 212 Q150 232 142 260 Z" fill="${sim('#4D8660')}"/>
        <path d="M140 266 Q158 240 166 228 Q154 246 142 262 Z" fill="${sim('#3A6B4C')}"/>
        <!-- Sofa with Cushions & Throw Pillows -->
        <rect x="252" y="214" width="320" height="86" rx="14" fill="${sim(p.sofa)}"/>
        <rect x="240" y="240" width="30" height="60" rx="8" fill="${sim(p.sofa)}"/>
        <rect x="554" y="240" width="30" height="60" rx="8" fill="${sim(p.sofa)}"/>
        <rect x="272" y="256" width="138" height="26" rx="6" fill="rgba(0,0,0,0.06)"/>
        <rect x="414" y="256" width="138" height="26" rx="6" fill="rgba(0,0,0,0.06)"/>
        <rect x="278" y="226" width="40" height="34" rx="6" transform="rotate(-6 278 226)" fill="${paint}" opacity="0.82"/>
        <rect x="506" y="224" width="40" height="34" rx="6" transform="rotate(6 506 224)" fill="${sim(p.wood)}" opacity="0.72"/>
        <rect x="270" y="300" width="12" height="18" fill="${sim(p.wood)}"/>
        <rect x="542" y="300" width="12" height="18" fill="${sim(p.wood)}"/>
        <!-- Coffee Table & Decor -->
        <rect x="336" y="328" width="152" height="10" rx="3" fill="${sim(p.wood)}"/>
        <rect x="352" y="338" width="8" height="24" fill="${sim(p.wood)}"/>
        <rect x="464" y="338" width="8" height="24" fill="${sim(p.wood)}"/>
        <rect x="364" y="320" width="36" height="8" rx="1" fill="${sim(p.trim)}"/>
        <rect x="432" y="310" width="14" height="18" rx="3" fill="${paint}"/>
        <!-- Side Table & Glowing Lamp -->
        <circle cx="672" cy="212" r="56" fill="url(#lampGlow)"/>
        <rect x="634" y="256" width="76" height="10" rx="2" fill="${sim(p.wood)}"/>
        <rect x="667" y="266" width="10" height="52" fill="${sim(p.wood)}"/>
        <polygon points="652,198 692,198 702,232 642,232" fill="${sim(p.trim)}"/>
        <rect x="669" y="232" width="6" height="24" fill="${sim(p.wood)}"/>
      </svg>
    `;
  }

  if (scene === 'ui') {
    const outerBg = uiDark ? '#0E1015' : '#F3F0E7';
    const cardBg = uiDark ? '#171A21' : '#FAF8F3';
    const borderCol = uiDark ? '#2B303C' : '#D8D3C8';
    const titleCol = uiDark ? '#F4F2EC' : '#191919';
    const mutedCol = uiDark ? '#9CA3AF' : '#77746E';
    const navMuted = uiDark ? '#6B7280' : '#9D9990';
    return `
      <svg class="ctx-scene-svg" viewBox="0 0 800 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Website UI preview in ${paint}">
        <rect width="800" height="420" fill="${sim(outerBg)}"/>
        <rect x="44" y="32" width="712" height="356" rx="14" fill="${sim(cardBg)}" stroke="${sim(borderCol)}" stroke-width="2"/>
        <!-- Top Nav -->
        <circle cx="80" cy="64" r="12" fill="${paint}"/>
        <rect x="104" y="58" width="84" height="12" rx="4" fill="${sim(titleCol)}"/>
        <rect x="520" y="58" width="54" height="10" rx="4" fill="${sim(navMuted)}"/>
        <rect x="590" y="58" width="54" height="10" rx="4" fill="${sim(navMuted)}"/>
        <rect x="662" y="50" width="72" height="26" rx="6" fill="${paint}"/>
        <text x="698" y="67" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="11" font-weight="600" fill="${ink}">Start</text>
        <!-- Hero Split -->
        <rect x="70" y="112" width="320" height="28" rx="6" fill="${sim(titleCol)}"/>
        <rect x="70" y="152" width="260" height="14" rx="4" fill="${sim(mutedCol)}"/>
        <rect x="70" y="176" width="220" height="14" rx="4" fill="${sim(mutedCol)}"/>
        <rect x="70" y="214" width="144" height="40" rx="8" fill="${paint}"/>
        <text x="142" y="239" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="14" font-weight="600" fill="${ink}">Primary CTA</text>
        <rect x="228" y="214" width="120" height="40" rx="8" fill="none" stroke="${paint}" stroke-width="2"/>
        <text x="288" y="239" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="14" font-weight="600" fill="${sim(titleCol)}">Secondary</text>
        <!-- Feature Card -->
        <rect x="440" y="108" width="294" height="240" rx="12" fill="${paint}"/>
        <circle cx="486" cy="154" r="22" fill="${ink}" fill-opacity="0.16"/>
        <text x="468" y="212" font-family="Space Grotesk, sans-serif" font-size="22" font-weight="700" fill="${ink}">${paint}</text>
        <text x="468" y="238" font-family="Space Grotesk, sans-serif" font-size="13" fill="${ink}" opacity="0.88">Surface &amp; typography contrast</text>
        <rect x="468" y="274" width="236" height="44" rx="8" fill="${ink}" fill-opacity="0.14"/>
      </svg>
    `;
  }

  if (scene === 'poster') {
    return `
      <svg class="ctx-scene-svg" viewBox="0 0 800 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Poster preview in ${paint}">
        <rect width="800" height="420" fill="${sim('#EAE6DC')}"/>
        <rect x="260" y="22" width="280" height="376" fill="${paint}" stroke="${sim('#191919')}" stroke-width="2"/>
        <text x="282" y="54" font-family="DM Mono, monospace" font-size="11" fill="${ink}">LUMICHROME / EXHIBITION</text>
        <line x1="282" y1="64" x2="518" y2="64" stroke="${ink}" stroke-width="1.5"/>
        <circle cx="400" cy="186" r="78" fill="${ink}" fill-opacity="0.15"/>
        <circle cx="400" cy="186" r="46" fill="${ink}"/>
        <text x="282" y="318" font-family="Space Grotesk, sans-serif" font-size="34" font-weight="700" fill="${ink}">${paint}</text>
        <text x="282" y="348" font-family="DM Mono, monospace" font-size="12" fill="${ink}" opacity="0.88">FORM · LIGHT · PIGMENT</text>
        <rect x="282" y="366" width="236" height="16" fill="${ink}"/>
      </svg>
    `;
  }

  // Product Packaging (Studio Box, Cosmetic Jar, Dropper Bottle & Cream Tube)
  return `
    <svg class="ctx-scene-svg" viewBox="0 0 800 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Product packaging in ${paint}">
      <rect width="800" height="420" fill="${sim('#ECE8DF')}"/>
      <ellipse cx="400" cy="350" rx="285" ry="20" fill="rgba(0,0,0,0.16)"/>
      <!-- Foreground Cosmetic Jar / Tin -->
      <rect x="132" y="264" width="96" height="78" rx="10" fill="${paint}"/>
      <rect x="132" y="264" width="96" height="20" rx="6" fill="#191919"/>
      <rect x="148" y="294" width="64" height="32" rx="3" fill="${sim('#FAF8F3')}"/>
      <circle cx="180" cy="310" r="8" fill="${paint}"/>
      <!-- Packaging Box with Lid Seam & Seal -->
      <rect x="252" y="94" width="186" height="248" rx="6" fill="${paint}"/>
      <rect x="438" y="94" width="58" height="248" fill="${paint}"/>
      <rect x="438" y="94" width="58" height="248" fill="#000000" fill-opacity="0.18"/>
      <line x1="252" y1="126" x2="496" y2="126" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
      <rect x="276" y="144" width="138" height="122" rx="4" fill="${sim('#FAF8F3')}"/>
      <text x="345" y="184" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="17" font-weight="700" fill="#191919">ATELIER</text>
      <text x="345" y="206" text-anchor="middle" font-family="DM Mono, monospace" font-size="11" fill="#555">${paint}</text>
      <line x1="296" y1="224" x2="394" y2="224" stroke="#D5D0C5" stroke-width="1.5"/>
      <text x="345" y="244" text-anchor="middle" font-family="DM Mono, monospace" font-size="9" fill="#777">BOTANICAL SERUM · 50ML</text>
      <!-- Dropper Serum Bottle -->
      <rect x="520" y="168" width="80" height="174" rx="14" fill="${paint}"/>
      <rect x="542" y="144" width="36" height="24" rx="3" fill="#C9C4B8"/>
      <rect x="548" y="114" width="24" height="30" rx="10" fill="#191919"/>
      <rect x="530" y="212" width="60" height="74" rx="3" fill="${sim('#FAF8F3')}"/>
      <circle cx="560" cy="240" r="12" fill="${paint}"/>
      <line x1="542" y1="266" x2="578" y2="266" stroke="#191919" stroke-opacity="0.35" stroke-width="2"/>
      <!-- Studio Cream Tube -->
      <polygon points="620,162 688,162 678,318 630,318" fill="${sim('#FAF8F3')}" stroke="${paint}" stroke-width="2"/>
      <rect x="620" y="152" width="68" height="12" rx="2" fill="${paint}"/>
      <rect x="642" y="318" width="24" height="22" rx="3" fill="#191919"/>
      <rect x="634" y="204" width="40" height="58" rx="3" fill="${paint}"/>
      <text x="654" y="236" text-anchor="middle" font-family="DM Mono, monospace" font-size="9" font-weight="600" fill="${ink}">BALM</text>
    </svg>
  `;
}

export function exportScenePng(containerEl, filename = 'lumichrome-context.png') {
  const svg = containerEl?.querySelector('svg');
  if (!svg) return Promise.resolve(false);
  const xml = new XMLSerializer().serializeToString(svg);
  const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1600;
      canvas.height = 840;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(png => {
        if (png) downloadBlob(png, filename);
        resolve(Boolean(png));
      }, 'image/png');
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(false);
    };
    img.src = url;
  });
}
