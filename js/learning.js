/* ============================================================
   LUMICHROME — Color Learning Lab (11 Interactive Topics)
   Smooth in-place slider updates (never destroys range inputs mid-drag)
   ============================================================ */

import {
  clamp,
  colorName,
  contrastRatio,
  hexToRgb,
  hslToRgb,
  hsvToRgb,
  oklabDistance,
  randomContrastPair,
  randomHex,
  rgbToHex,
  rgbToHsl,
  rgbToOklch
} from './color.js';
import { escapeHtml } from './export.js';
import { gamutMapOklch } from './generator-engine.js';
import { exportScaleCode, generateColorScale } from './generator/scale-engine.js';
import { hydrateIcons, iconSlot } from './icons.js';
import { simulateVision } from './intelligence/vision-engine.js';
import { LEARNING_TOPICS } from './learning-data.js';

function inkFor(hex) {
  return rgbToHsl(hexToRgb(hex)).l < 55 ? '#FFFFFF' : '#191919';
}

function cmykToRgb({ c, m, y, k }) {
  const cn = c / 100, mn = m / 100, yn = y / 100, kn = k / 100;
  return {
    r: Math.round(255 * (1 - cn) * (1 - kn)),
    g: Math.round(255 * (1 - mn) * (1 - kn)),
    b: Math.round(255 * (1 - yn) * (1 - kn))
  };
}

function suggestAccessibleFg(bgHex, fgHex) {
  const bgL = rgbToOklch(hexToRgb(bgHex)).L;
  const fgOk = rgbToOklch(hexToRgb(fgHex));
  const dir = bgL > 0.52 ? -1 : 1;
  let L = fgOk.L;
  for (let i = 0; i < 18; i++) {
    const cand = gamutMapOklch(L, fgOk.C, fgOk.h).hex;
    if (contrastRatio(bgHex, cand) >= 4.5) return cand;
    L = clamp(L + dir * 0.06, 0.04, 0.98);
  }
  return bgL > 0.52 ? '#141414' : '#FAFAFA';
}

const RGB_TARGETS = ['#7858FF', '#E85D3F', '#18A974', '#F5C400', '#1E3A8A'];
const CMYK_TARGETS = ['#59C7EB', '#D94E34', '#2D6A4F', '#C5892F', '#7B3FE4'];

export function initColorLearningLab({ copy }) {
  const root = document.getElementById('page-learning');
  if (!root) return null;

  const state = {
    activeTopic: 'rgb',
    rgb: { r: 120, g: 88, b: 255 },
    rgbTargetIdx: 0,
    rgbTargetHex: randomHex(),
    cmyk: { c: 62, m: 15, y: 0, k: 8 },
    cmykTargetIdx: 0,
    cmykTargetHex: randomHex(),
    hv: { h: 212, s: 74, lv: 90 },
    hueAngle: 189,
    satPct: 44,
    satHue: 205,
    lightPct: 50,
    lightHue: 225,
    scaleBase: '#3157D5',
    scaleSteps: 9,
    scaleHueShift: 0,
    fg: '#F5C400',
    bg: '#1E2438',
    simType: 'protanopia',
    simSeverity: 100,
    simPalette: ['#2447D8', '#F5C400', '#D94E34', '#13B67A', '#FAF8F3'],
    gamutL: 65,
    gamutC: 0.28,
    gamutH: 145,
    bitDepth: 4,
    bitDither: false,
    bitA: '#1B3DE6',
    bitB: '#F5C400'
  };

  function randomizeBaseColors() {
    const rHex = randomHex();
    const rRgb = hexToRgb(rHex);
    state.rgb = { r: Math.round(rRgb.r), g: Math.round(rRgb.g), b: Math.round(rRgb.b) };
    state.rgbTargetHex = randomHex();
    state.cmyk = {
      c: Math.floor(Math.random() * 75),
      m: Math.floor(Math.random() * 75),
      y: Math.floor(Math.random() * 75),
      k: Math.floor(Math.random() * 25)
    };
    state.cmykTargetHex = randomHex({ minS: 35, maxS: 85, minL: 30, maxL: 72 });
    state.hv = { h: Math.floor(Math.random() * 360), s: 55 + Math.floor(Math.random() * 35), lv: 55 + Math.floor(Math.random() * 35) };
    state.hueAngle = Math.floor(Math.random() * 360);
    state.satPct = 35 + Math.floor(Math.random() * 50);
    state.satHue = Math.floor(Math.random() * 360);
    state.lightPct = 35 + Math.floor(Math.random() * 35);
    state.lightHue = Math.floor(Math.random() * 360);
    state.scaleBase = randomHex();
    const pair = randomContrastPair(7);
    state.fg = pair.fg;
    state.bg = pair.bg;
    state.simPalette = [randomHex(), randomHex(), randomHex(), randomHex(), '#FAF8F3'];
    state.gamutH = Math.floor(Math.random() * 360);
    state.bitA = randomHex({ minS: 50, maxS: 92, minL: 28, maxL: 55 });
    state.bitB = randomHex({ minS: 50, maxS: 92, minL: 45, maxL: 76 });
    render();
  }

  function renderNav() {
    const cardsHost = document.getElementById('learnModuleCards');
    const tabsHost = document.getElementById('learnModuleTabs');
    if (cardsHost) {
      cardsHost.innerHTML = LEARNING_TOPICS.map(t => `
        <button type="button" class="learn-topic-pill${state.activeTopic === t.id ? ' active' : ''}" data-learn-topic="${t.id}">
          <span class="learn-topic-num">${t.num}</span>
          <span>${escapeHtml(t.title.replace(' Color System', ''))}</span>
        </button>
      `).join('');
      cardsHost.querySelectorAll('[data-learn-topic]').forEach(b => b.addEventListener('click', () => {
        state.activeTopic = b.dataset.learnTopic;
        render();
      }));
    }
    if (tabsHost) tabsHost.innerHTML = '';
  }

  function wrapTopic(topic, leftHtml, centerHtml) {
    return `
      <article class="learn-lesson">
        <header class="learn-topic-header">
          <div>
            <span class="micro-label">${topic.num} / INTERACTIVE LAB</span>
            <h2>${escapeHtml(topic.title)}</h2>
          </div>
          <p class="learn-lead">${escapeHtml(topic.subtitle)}</p>
        </header>
        <div class="learn-3col">
          <div class="learn-panel">${leftHtml}</div>
          <div class="learn-panel learn-stage-panel">${centerHtml}</div>
          <aside class="learn-takeaways">
            ${topic.points.map((pt, idx) => `
              <div class="learn-point-card">
                <span class="learn-point-num">${idx + 1}</span>
                <p>${escapeHtml(pt)}</p>
              </div>
            `).join('')}
          </aside>
        </div>
      </article>
    `;
  }

  // 01 RGB
  function renderRgb(host) {
    const topic = LEARNING_TOPICS[0];
    const left = `
      <span class="micro-label">ADDITIVE LIGHT</span>
      <div class="learn-panel-head">
        <h3>Move the channels</h3>
        <span class="learn-mini-chip" id="m1MiniChip"></span>
      </div>
      <div class="learn-sliders">
        <div class="learn-ch-row">
          <div class="learn-ch-head"><label for="m1R">Red</label><output id="m1ROut"></output></div>
          <input type="range" class="color-slider-track" id="m1R" min="0" max="255" value="${state.rgb.r}" style="background:linear-gradient(to right,#000,#FF0000)">
        </div>
        <div class="learn-ch-row">
          <div class="learn-ch-head"><label for="m1G">Green</label><output id="m1GOut"></output></div>
          <input type="range" class="color-slider-track" id="m1G" min="0" max="255" value="${state.rgb.g}" style="background:linear-gradient(to right,#000,#00FF00)">
        </div>
        <div class="learn-ch-row">
          <div class="learn-ch-head"><label for="m1B">Blue</label><output id="m1BOut"></output></div>
          <input type="range" class="color-slider-track" id="m1B" min="0" max="255" value="${state.rgb.b}" style="background:linear-gradient(to right,#000,#0000FF)">
        </div>
      </div>
      <div class="learn-readout-row">
        <div><span class="micro-label">RGB</span><code id="m1RgbCode"></code></div>
        <div><span class="micro-label">HEX</span><code id="m1HexCode"></code></div>
        <div><span class="micro-label">HSL</span><code id="m1HslCode"></code></div>
      </div>
      <div class="learn-challenge-box">
        <div class="learn-ch-head">
          <span class="micro-label">PRACTICAL TEST · MATCH TARGET</span>
          <div class="learn-target-actions">
            <div class="lumi-color-control">
              <input type="color" class="lumi-color-swatch" id="rgbTargetPicker" value="${state.rgbTargetHex}" aria-label="Change RGB test color">
              <input type="text" class="lumi-color-hex" id="rgbTargetHex" value="${state.rgbTargetHex}" maxlength="7" spellcheck="false" aria-label="RGB target HEX">
            </div>
            <button type="button" class="button button-dark learn-target-cta" id="rgbNextTarget">New test color</button>
          </div>
        </div>
        <div class="learn-match-pair">
          <div class="learn-match-swatch" id="m1TargetBox"><span>Target</span><strong id="m1TargetHex"></strong></div>
          <div class="learn-match-swatch" id="m1YoursBox"><span>Yours</span><strong id="m1YoursHex"></strong></div>
        </div>
        <div class="learn-match-status" id="m1MatchStatus"></div>
      </div>
    `;
    const center = `
      <div class="pixel-matrix-dark">
        <div class="pixel-matrix-left">
          <div class="subpixel-grid" id="m1SubpixelGrid"></div>
          <p class="pixel-caption">A display pixel is a cluster of red, green, and blue subpixels. Your eye blends these light intensities into one color.</p>
        </div>
        <div class="pixel-matrix-right">
          <div class="pixel-ref-card" style="background:#FFFFFF;color:#191919"><span>White</span><strong>255, 255, 255</strong></div>
          <div class="pixel-ref-card" style="background:#000000;color:#FFFFFF"><span>Black</span><strong>0, 0, 0</strong></div>
          <div class="pixel-ref-card" id="m1CurrentCard"><span>Current</span><strong id="m1CurrentHex"></strong></div>
        </div>
      </div>
    `;
    host.innerHTML = wrapTopic(topic, left, center);

    const syncRgb = () => {
      const hex = rgbToHex(state.rgb);
      const hsl = rgbToHsl(state.rgb);
      const targetHex = state.rgbTargetHex;
      const dE = oklabDistance(hex, targetHex);
      const matched = dE < 4;

      const picker = document.getElementById('rgbTargetPicker');
      if (picker && document.activeElement !== picker) picker.value = targetHex;

      document.getElementById('m1MiniChip').style.background = hex;
      document.getElementById('m1ROut').textContent = state.rgb.r;
      document.getElementById('m1GOut').textContent = state.rgb.g;
      document.getElementById('m1BOut').textContent = state.rgb.b;
      document.getElementById('m1RgbCode').textContent = `${state.rgb.r}, ${state.rgb.g}, ${state.rgb.b}`;
      document.getElementById('m1HexCode').textContent = hex;
      document.getElementById('m1HslCode').textContent = `${Math.round(hsl.h)}° ${Math.round(hsl.s)}% ${Math.round(hsl.l)}%`;

      const tBox = document.getElementById('m1TargetBox');
      tBox.style.background = targetHex;
      tBox.style.color = inkFor(targetHex);
      document.getElementById('m1TargetHex').textContent = targetHex;

      const yBox = document.getElementById('m1YoursBox');
      yBox.style.background = hex;
      yBox.style.color = inkFor(hex);
      document.getElementById('m1YoursHex').textContent = hex;

      const st = document.getElementById('m1MatchStatus');
      st.className = `learn-match-status${matched ? ' is-ok' : ''}`;
      st.textContent = matched ? `Matched! (ΔE ${dE.toFixed(1)})` : `Adjust R, G, B sliders to match · ΔE ${dE.toFixed(1)}`;

      const rOp = 0.18 + 0.82 * (state.rgb.r / 255);
      const gOp = 0.18 + 0.82 * (state.rgb.g / 255);
      const bOp = 0.18 + 0.82 * (state.rgb.b / 255);
      document.getElementById('m1SubpixelGrid').innerHTML = Array.from({ length: 16 }, () => `
        <div class="subpixel-cell">
          <i style="background:rgb(${state.rgb.r},0,0);opacity:${rOp}"></i>
          <i style="background:rgb(0,${state.rgb.g},0);opacity:${gOp}"></i>
          <i style="background:rgb(0,0,${state.rgb.b});opacity:${bOp}"></i>
        </div>
      `).join('');

      const curCard = document.getElementById('m1CurrentCard');
      curCard.style.background = hex;
      curCard.style.color = inkFor(hex);
      document.getElementById('m1CurrentHex').textContent = hex;
    };

    syncRgb();
    const bind = (id, k) => document.getElementById(id)?.addEventListener('input', e => {
      state.rgb[k] = Number(e.target.value);
      syncRgb();
    });
    bind('m1R', 'r'); bind('m1G', 'g'); bind('m1B', 'b');
    document.getElementById('rgbTargetPicker')?.addEventListener('input', e => {
      state.rgbTargetHex = e.target.value.toUpperCase();
      const hx = document.getElementById('rgbTargetHex');
      if (hx) hx.value = state.rgbTargetHex;
      syncRgb();
    });
    document.getElementById('rgbTargetHex')?.addEventListener('input', e => {
      const n = normalizeHex(e.target.value);
      if (!n) return;
      state.rgbTargetHex = n;
      const pk = document.getElementById('rgbTargetPicker');
      if (pk) pk.value = n;
      syncRgb();
    });
    document.getElementById('rgbNextTarget')?.addEventListener('click', () => {
      state.rgbTargetIdx++;
      state.rgbTargetHex = Math.random() < 0.5 ? randomHex() : RGB_TARGETS[state.rgbTargetIdx % RGB_TARGETS.length];
      syncRgb();
    });
  }

  // 02 CMYK
  function renderCmyk(host) {
    const topic = LEARNING_TOPICS[1];
    const left = `
      <span class="micro-label">SUBTRACTIVE INK</span>
      <h3>Mix the print channels</h3>
      <div class="learn-sliders">
        <div class="learn-ch-row"><div class="learn-ch-head"><label for="m2C">Cyan</label><output id="m2COut"></output></div><input type="range" class="color-slider-track" id="m2C" min="0" max="100" value="${state.cmyk.c}" style="background:linear-gradient(to right,#FFF,#00BCD4)"></div>
        <div class="learn-ch-row"><div class="learn-ch-head"><label for="m2M">Magenta</label><output id="m2MOut"></output></div><input type="range" class="color-slider-track" id="m2M" min="0" max="100" value="${state.cmyk.m}" style="background:linear-gradient(to right,#FFF,#E91E63)"></div>
        <div class="learn-ch-row"><div class="learn-ch-head"><label for="m2Y">Yellow</label><output id="m2YOut"></output></div><input type="range" class="color-slider-track" id="m2Y" min="0" max="100" value="${state.cmyk.y}" style="background:linear-gradient(to right,#FFF,#F5C400)"></div>
        <div class="learn-ch-row"><div class="learn-ch-head"><label for="m2K">Black (K)</label><output id="m2KOut"></output></div><input type="range" class="color-slider-track" id="m2K" min="0" max="100" value="${state.cmyk.k}" style="background:linear-gradient(to right,#FFF,#191919)"></div>
      </div>
      <div class="learn-challenge-box">
        <div class="learn-ch-head">
          <span class="micro-label">PRACTICAL TEST · MIX INK TO MATCH</span>
          <div class="learn-target-actions">
            <div class="lumi-color-control">
              <input type="color" class="lumi-color-swatch" id="cmykTargetPicker" value="${state.cmykTargetHex}" aria-label="Change CMYK test color">
              <input type="text" class="lumi-color-hex" id="cmykTargetHex" value="${state.cmykTargetHex}" maxlength="7" spellcheck="false" aria-label="CMYK target HEX">
            </div>
            <button type="button" class="button button-dark learn-target-cta" id="cmykNextTarget">New test ink</button>
          </div>
        </div>
        <div class="learn-match-pair">
          <div class="learn-match-swatch" id="m2TargetBox"><span>Target</span><strong id="m2TargetHex"></strong></div>
          <div class="learn-match-swatch" id="m2MixedBox"><span>Mixed</span><strong id="m2MixedHex"></strong></div>
        </div>
        <div class="learn-match-status" id="m2MatchStatus"></div>
      </div>
    `;
    const center = `
      <div class="cmyk-paper-card" id="m2PaperCard">
        <span class="micro-label" style="color:inherit;opacity:.85">INK ON PAPER · PRINT PREVIEW</span>
        <strong class="cmyk-hex-big" id="m2PaperHex"></strong>
        <div class="cmyk-chips">
          <div><b id="m2ChipC"></b><span>CYAN</span></div>
          <div><b id="m2ChipM"></b><span>MAGENTA</span></div>
          <div><b id="m2ChipY"></b><span>YELLOW</span></div>
          <div><b id="m2ChipK"></b><span>BLACK</span></div>
        </div>
      </div>
      <div class="cmyk-compare-row">
        <div id="m2NoK"><span class="micro-label" style="color:inherit">Without K (CMY only)</span><strong>Lighter / Muddy</strong></div>
        <div id="m2WithK"><span class="micro-label" style="color:inherit" id="m2WithKLabel"></span><strong>Ink absorbs brightness</strong></div>
      </div>
    `;
    host.innerHTML = wrapTopic(topic, left, center);

    const syncCmyk = () => {
      const hex = rgbToHex(cmykToRgb(state.cmyk));
      const noK = rgbToHex(cmykToRgb({ c: state.cmyk.c, m: state.cmyk.m, y: state.cmyk.y, k: 0 }));
      const targetHex = state.cmykTargetHex;
      const dE = oklabDistance(hex, targetHex);
      const matched = dE < 4.5;

      const picker = document.getElementById('cmykTargetPicker');
      if (picker && document.activeElement !== picker) picker.value = targetHex;

      document.getElementById('m2COut').textContent = `${state.cmyk.c}%`;
      document.getElementById('m2MOut').textContent = `${state.cmyk.m}%`;
      document.getElementById('m2YOut').textContent = `${state.cmyk.y}%`;
      document.getElementById('m2KOut').textContent = `${state.cmyk.k}%`;

      const tb = document.getElementById('m2TargetBox');
      tb.style.background = targetHex; tb.style.color = inkFor(targetHex);
      document.getElementById('m2TargetHex').textContent = targetHex;
      const mb = document.getElementById('m2MixedBox');
      mb.style.background = hex; mb.style.color = inkFor(hex);
      document.getElementById('m2MixedHex').textContent = hex;

      const st = document.getElementById('m2MatchStatus');
      st.className = `learn-match-status${matched ? ' is-ok' : ''}`;
      st.textContent = matched ? `Matched! (ΔE ${dE.toFixed(1)})` : `Adjust C, M, Y, K sliders · ΔE ${dE.toFixed(1)}`;

      const pc = document.getElementById('m2PaperCard');
      pc.style.background = hex; pc.style.color = inkFor(hex);
      document.getElementById('m2PaperHex').textContent = hex;
      document.getElementById('m2ChipC').textContent = `${state.cmyk.c}%`;
      document.getElementById('m2ChipM').textContent = `${state.cmyk.m}%`;
      document.getElementById('m2ChipY').textContent = `${state.cmyk.y}%`;
      document.getElementById('m2ChipK').textContent = `${state.cmyk.k}%`;

      const nk = document.getElementById('m2NoK');
      nk.style.background = noK; nk.style.color = inkFor(noK);
      const wk = document.getElementById('m2WithK');
      wk.style.background = hex; wk.style.color = inkFor(hex);
      document.getElementById('m2WithKLabel').textContent = `With ${state.cmyk.k}% Black Ink`;
    };

    syncCmyk();
    const bind = (id, k) => document.getElementById(id)?.addEventListener('input', e => {
      state.cmyk[k] = Number(e.target.value);
      syncCmyk();
    });
    bind('m2C', 'c'); bind('m2M', 'm'); bind('m2Y', 'y'); bind('m2K', 'k');
    document.getElementById('cmykTargetPicker')?.addEventListener('input', e => {
      state.cmykTargetHex = e.target.value.toUpperCase();
      const hx = document.getElementById('cmykTargetHex');
      if (hx) hx.value = state.cmykTargetHex;
      syncCmyk();
    });
    document.getElementById('cmykTargetHex')?.addEventListener('input', e => {
      const n = normalizeHex(e.target.value);
      if (!n) return;
      state.cmykTargetHex = n;
      const pk = document.getElementById('cmykTargetPicker');
      if (pk) pk.value = n;
      syncCmyk();
    });
    document.getElementById('cmykNextTarget')?.addEventListener('click', () => {
      state.cmykTargetIdx++;
      state.cmykTargetHex = Math.random() < 0.5 ? randomHex({ minS: 35, maxS: 85, minL: 30, maxL: 72 }) : CMYK_TARGETS[state.cmykTargetIdx % CMYK_TARGETS.length];
      syncCmyk();
    });
  }

  // 03 HSL vs HSV (with live coloured slider tracks!)
  function renderHslHsv(host) {
    const topic = LEARNING_TOPICS[2];
    const left = `
      <span class="micro-label">SHARED INPUTS</span>
      <div class="learn-sliders">
        <div class="learn-ch-row">
          <div class="learn-ch-head"><label for="m3H">Hue</label><output id="m3HOut"></output></div>
          <input type="range" class="color-slider-track hue-spectrum-track" id="m3H" min="0" max="359" value="${state.hv.h}">
        </div>
        <div class="learn-ch-row">
          <div class="learn-ch-head"><label for="m3S">Saturation</label><output id="m3SOut"></output></div>
          <input type="range" class="color-slider-track" id="m3S" min="0" max="100" value="${state.hv.s}">
        </div>
        <div class="learn-ch-row">
          <div class="learn-ch-head"><label for="m3LV">Lightness / Value</label><output id="m3LVOut"></output></div>
          <input type="range" class="color-slider-track" id="m3LV" min="0" max="100" value="${state.hv.lv}">
        </div>
      </div>
      <p class="learn-caption">Notice how at 90% Lightness/Value, HSL produces a pale pastel tint while HSV keeps strong colour intensity.</p>
    `;
    const center = `
      <div class="hsl-hsv-compare">
        <div class="hsl-hsv-card">
          <div class="hsl-hsv-swatch" id="m3HslSwatch"></div>
          <strong id="m3HslTitle"></strong>
          <code id="m3HslCode"></code>
          <p>Lightness moves toward black at 0% and pure white at 100%.</p>
        </div>
        <div class="hsl-hsv-card">
          <div class="hsl-hsv-swatch" id="m3HsvSwatch"></div>
          <strong id="m3HsvTitle"></strong>
          <code id="m3HsvCode"></code>
          <p>Value controls the strongest RGB channel directly without washing to white.</p>
        </div>
      </div>
    `;
    host.innerHTML = wrapTopic(topic, left, center);

    const syncHV = () => {
      const { h, s, lv } = state.hv;
      const hslHex = rgbToHex(hslToRgb({ h, s, l: lv }));
      const hsvHex = rgbToHex(hsvToRgb({ h, s, v: lv }));

      document.getElementById('m3HOut').textContent = `${h}°`;
      document.getElementById('m3SOut').textContent = `${s}%`;
      document.getElementById('m3LVOut').textContent = `${lv}%`;

      const sTrack = document.getElementById('m3S');
      const g0 = rgbToHex(hslToRgb({ h, s: 0, l: 50 }));
      const g1 = rgbToHex(hslToRgb({ h, s: 100, l: 50 }));
      sTrack.style.background = `linear-gradient(to right, ${g0}, ${g1})`;

      const lvTrack = document.getElementById('m3LV');
      const mid = rgbToHex(hslToRgb({ h, s, l: 50 }));
      lvTrack.style.background = `linear-gradient(to right, #000000, ${mid}, #FFFFFF)`;

      document.getElementById('m3HslSwatch').style.background = hslHex;
      document.getElementById('m3HslTitle').textContent = `HSL · ${hslHex}`;
      document.getElementById('m3HslCode').textContent = `hsl(${h} ${s}% ${lv}%)`;

      document.getElementById('m3HsvSwatch').style.background = hsvHex;
      document.getElementById('m3HsvTitle').textContent = `HSV · ${hsvHex}`;
      document.getElementById('m3HsvCode').textContent = `hsv(${h} ${s}% ${lv}%)`;
    };

    syncHV();
    document.getElementById('m3H')?.addEventListener('input', e => { state.hv.h = Number(e.target.value); syncHV(); });
    document.getElementById('m3S')?.addEventListener('input', e => { state.hv.s = Number(e.target.value); syncHV(); });
    document.getElementById('m3LV')?.addEventListener('input', e => { state.hv.lv = Number(e.target.value); syncHV(); });
  }

  // 04 Hue
  function renderHue(host) {
    const topic = LEARNING_TOPICS[3];
    const ring = Array.from({ length: 36 }, (_, i) => {
      const a0 = ((i * 10 - 90) * Math.PI) / 180, a1 = (((i + 1) * 10 - 90) * Math.PI) / 180;
      const x1 = 100 + 82 * Math.cos(a0), y1 = 100 + 82 * Math.sin(a0);
      const x2 = 100 + 82 * Math.cos(a1), y2 = 100 + 82 * Math.sin(a1);
      return `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} A 82 82 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${rgbToHex(hslToRgb({ h: i * 10, s: 86, l: 52 }))}" stroke-width="18" fill="none"/>`;
    }).join('');

    const left = `
      <div class="learn-wheel-wrap">
        <svg viewBox="0 0 200 200" width="200" height="200">
          ${ring}
          <circle id="m4RingDot" r="8" stroke="#fff" stroke-width="2.5"/>
          <text x="100" y="92" text-anchor="middle" font-family="DM Mono, monospace" font-size="10" fill="currentColor" opacity=".7">HUE ANGLE</text>
          <text id="m4RingText" x="100" y="118" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="28" font-weight="700" fill="currentColor"></text>
        </svg>
      </div>
    `;
    const center = `
      <div class="learn-hue-banner" id="m4Banner">
        <span class="micro-label" id="m4BannerKicker" style="color:inherit;opacity:.85"></span>
        <h3>Color identity changes</h3>
        <p>Saturation (86%) and lightness (52%) stay fixed here.</p>
      </div>
      <div class="learn-ch-row">
        <div class="learn-ch-head"><label for="m4Hue">Hue</label><output id="m4HueOut"></output></div>
        <input type="range" class="hue-spectrum-track color-slider-track" id="m4Hue" min="0" max="359" value="${state.hueAngle}">
      </div>
      <div class="learn-temp-strip">
        ${[0, 60, 120, 180, 240, 300].map(a => `<button type="button" style="background:${rgbToHex(hslToRgb({ h: a, s: 86, l: 52 }))}" data-m4-jump="${a}" title="${a}°"></button>`).join('')}
      </div>
    `;
    host.innerHTML = wrapTopic(topic, left, center);

    const syncHue = () => {
      const h = state.hueAngle;
      const hex = rgbToHex(hslToRgb({ h, s: 86, l: 52 }));
      const ang = ((h - 90) * Math.PI) / 180;
      const dot = document.getElementById('m4RingDot');
      dot.setAttribute('cx', (100 + 82 * Math.cos(ang)).toFixed(1));
      dot.setAttribute('cy', (100 + 82 * Math.sin(ang)).toFixed(1));
      dot.setAttribute('fill', hex);
      document.getElementById('m4RingText').textContent = `${h}°`;
      document.getElementById('m4HueOut').textContent = `${h}°`;
      const ban = document.getElementById('m4Banner');
      ban.style.background = hex; ban.style.color = inkFor(hex);
      document.getElementById('m4BannerKicker').textContent = `CURRENT HUE · ${hex}`;
    };

    syncHue();
    document.getElementById('m4Hue')?.addEventListener('input', e => { state.hueAngle = Number(e.target.value); syncHue(); });
    host.querySelectorAll('[data-m4-jump]').forEach(b => b.addEventListener('click', () => {
      state.hueAngle = Number(b.dataset.m4Jump);
      document.getElementById('m4Hue').value = state.hueAngle;
      syncHue();
    }));
  }

  // 05 Saturation
  function renderSaturation(host) {
    const topic = LEARNING_TOPICS[4];
    const left = `
      <div class="sat-atmosphere">
        <div class="sat-bloom" id="m5B1"></div>
        <div class="sat-bloom" id="m5B2"></div>
        <div class="sat-bloom" id="m5B3"></div>
        <div class="sat-bloom" id="m5B4"></div>
        <div class="sat-center-card"><span class="micro-label">INTENSITY</span><strong id="m5CenterVal"></strong></div>
      </div>
    `;
    const center = `
      <div class="learn-hue-banner" id="m5Banner">
        <span class="micro-label" id="m5Kicker" style="color:inherit"></span>
        <h3 id="m5Title"></h3>
      </div>
      <div class="learn-ch-row">
        <div class="learn-ch-head"><label for="m5Sat">Saturation</label><output id="m5SatOut"></output></div>
        <input type="range" class="color-slider-track" id="m5Sat" min="0" max="100" value="${state.satPct}">
      </div>
      <div class="learn-temp-strip">
        ${[0, 25, 50, 75, 100].map(v => {
          const c = rgbToHex(hslToRgb({ h: state.satHue, s: v, l: 52 }));
          return `<button type="button" style="background:${c};color:${inkFor(c)}" data-m5-jump="${v}">${v}%</button>`;
        }).join('')}
      </div>
    `;
    host.innerHTML = wrapTopic(topic, left, center);

    const syncSat = () => {
      const s = state.satPct;
      const hex = rgbToHex(hslToRgb({ h: state.satHue, s, l: 52 }));
      document.getElementById('m5B1').style.background = `hsl(0 ${s}% 55%)`;
      document.getElementById('m5B2').style.background = `hsl(48 ${s}% 55%)`;
      document.getElementById('m5B3').style.background = `hsl(150 ${s}% 48%)`;
      document.getElementById('m5B4').style.background = `hsl(210 ${s}% 55%)`;
      document.getElementById('m5CenterVal').textContent = `${s}%`;
      document.getElementById('m5SatOut').textContent = `${s}%`;

      const g0 = rgbToHex(hslToRgb({ h: state.satHue, s: 0, l: 52 }));
      const g1 = rgbToHex(hslToRgb({ h: state.satHue, s: 100, l: 52 }));
      document.getElementById('m5Sat').style.background = `linear-gradient(to right, ${g0}, ${g1})`;

      const ban = document.getElementById('m5Banner');
      ban.style.background = hex; ban.style.color = inkFor(hex);
      document.getElementById('m5Kicker').textContent = `${hex} · ${colorName(hex)}`;
      document.getElementById('m5Title').textContent = s === 0 ? 'Neutral Grayscale' : s < 35 ? 'Muted & Restrained' : s > 75 ? 'High Chroma Vivid' : 'Balanced Saturation';
    };

    syncSat();
    document.getElementById('m5Sat')?.addEventListener('input', e => { state.satPct = Number(e.target.value); syncSat(); });
    host.querySelectorAll('[data-m5-jump]').forEach(b => b.addEventListener('click', () => {
      state.satPct = Number(b.dataset.m5Jump);
      document.getElementById('m5Sat').value = state.satPct;
      syncSat();
    }));
  }

  // 06 Lightness
  function renderLightness(host) {
    const topic = LEARNING_TOPICS[5];
    const left = `
      <div class="learn-inline-controls"><label>Hue <input type="color" id="m6HueCol" value="${rgbToHex(hslToRgb({ h: state.lightHue, s: 78, l: 50 }))}"></label></div>
      <div class="learn-ch-row">
        <div class="learn-ch-head"><label for="m6Light">Lightness</label><output id="m6LightOut"></output></div>
        <input type="range" class="color-slider-track" id="m6Light" min="0" max="100" value="${state.lightPct}">
      </div>
      <div class="learn-hue-banner" id="m6Banner">
        <strong id="m6Hex"></strong>
        <span id="m6OkL"></span>
      </div>
    `;
    const center = `
      <span class="micro-label">BLACK (0%) → PURE HUE (50%) → WHITE (100%)</span>
      <div class="learn-temp-strip" id="m6Strip"></div>
      <p class="learn-caption">Compare 50% HSL yellow (#F2E000) vs 50% HSL blue (#1B3DE6)—equal HSL lightness does not look equally bright to human eyes.</p>
    `;
    host.innerHTML = wrapTopic(topic, left, center);

    const syncLight = () => {
      const l = state.lightPct;
      const hex = rgbToHex(hslToRgb({ h: state.lightHue, s: 78, l }));
      const mid = rgbToHex(hslToRgb({ h: state.lightHue, s: 78, l: 50 }));
      document.getElementById('m6Light').style.background = `linear-gradient(to right, #000000, ${mid}, #FFFFFF)`;
      document.getElementById('m6LightOut').textContent = `${l}%`;
      const ban = document.getElementById('m6Banner');
      ban.style.background = hex; ban.style.color = inkFor(hex);
      document.getElementById('m6Hex').textContent = hex;
      document.getElementById('m6OkL').textContent = `OKLCH L: ${Math.round(rgbToOklch(hexToRgb(hex)).L * 100)}%`;

      const strip = document.getElementById('m6Strip');
      strip.innerHTML = [5, 20, 35, 50, 65, 80, 95].map(v => {
        const c = rgbToHex(hslToRgb({ h: state.lightHue, s: 78, l: v }));
        return `<button type="button" style="background:${c};color:${inkFor(c)}" data-m6-jump="${v}">${v}%</button>`;
      }).join('');
      strip.querySelectorAll('[data-m6-jump]').forEach(b => b.addEventListener('click', () => {
        state.lightPct = Number(b.dataset.m6Jump);
        document.getElementById('m6Light').value = state.lightPct;
        syncLight();
      }));
    };

    syncLight();
    document.getElementById('m6Light')?.addEventListener('input', e => { state.lightPct = Number(e.target.value); syncLight(); });
    document.getElementById('m6HueCol')?.addEventListener('input', e => { state.lightHue = Math.round(rgbToHsl(hexToRgb(e.target.value)).h); syncLight(); });
  }

  // 07 Scales
  function renderScales(host) {
    const topic = LEARNING_TOPICS[6];
    const left = `
      <div class="learn-inline-controls"><label>Base <input type="color" id="m7Base" value="${state.scaleBase}"></label></div>
      <div class="learn-ch-row"><div class="learn-ch-head"><label for="m7Steps">Steps</label><output id="m7StepsOut"></output></div><input type="range" id="m7Steps" min="5" max="13" value="${state.scaleSteps}"></div>
      <div class="learn-ch-row"><div class="learn-ch-head"><label for="m7Hue">Hue shift</label><output id="m7HueOut"></output></div><input type="range" id="m7Hue" min="-35" max="35" value="${state.scaleHueShift}"></div>
      <button type="button" class="small-button" id="m7CopyCss">${iconSlot('copy', 'sm')}<span>Copy CSS Scale</span></button>
    `;
    const center = `
      <div class="learn-sys-scale" id="m7Strip"></div>
      <p class="learn-caption" id="m7Cap"></p>
    `;
    host.innerHTML = wrapTopic(topic, left, center);

    const syncScales = () => {
      const { scale } = generateColorScale({ baseHex: state.scaleBase, steps: state.scaleSteps, hueShift: state.scaleHueShift });
      document.getElementById('m7StepsOut').textContent = state.scaleSteps;
      document.getElementById('m7HueOut').textContent = `${state.scaleHueShift}°`;
      const strip = document.getElementById('m7Strip');
      strip.style.gridTemplateColumns = `repeat(${scale.length},minmax(0,1fr))`;
      strip.innerHTML = scale.map(s => `<div class="learn-sys-step" style="background:${s.hex};color:${inkFor(s.hex)}"><strong>${s.step * 100}</strong><span>${s.hex}</span></div>`).join('');
      document.getElementById('m7Cap').textContent = `The base colour (${state.scaleBase}) is preserved at its natural lightness step while endpoints taper chroma smoothly.`;
    };

    syncScales();
    document.getElementById('m7Base')?.addEventListener('input', e => { state.scaleBase = e.target.value.toUpperCase(); syncScales(); });
    document.getElementById('m7Steps')?.addEventListener('input', e => { state.scaleSteps = Number(e.target.value); syncScales(); });
    document.getElementById('m7Hue')?.addEventListener('input', e => { state.scaleHueShift = Number(e.target.value); syncScales(); });
    document.getElementById('m7CopyCss')?.addEventListener('click', () => {
      const { scale } = generateColorScale({ baseHex: state.scaleBase, steps: state.scaleSteps, hueShift: state.scaleHueShift });
      copy(exportScaleCode('css', scale, 'scale'));
    });
  }

  // 08 Contrast
  function renderContrast(host) {
    const topic = LEARNING_TOPICS[7];
    const left = `
      <div class="learn-inline-controls">
        <label>Foreground <input type="color" id="m8Fg" value="${state.fg}"></label>
        <label>Background <input type="color" id="m8Bg" value="${state.bg}"></label>
        <button type="button" class="small-button" id="m8Swap">${iconSlot('swap', 'sm')}<span>Swap</span></button>
      </div>
      <div class="learn-wcag-pills" id="m8Pills"></div>
      <button type="button" class="small-button" id="m8Fix"></button>
    `;
    const center = `
      <div class="learn-contrast-preview" id="m8Preview">
        <span class="micro-label" id="m8RatioLabel" style="color:inherit"></span>
        <h3>Heading Readability</h3>
        <p>Body text tested against WCAG 2.x luminance contrast thresholds.</p>
      </div>
    `;
    host.innerHTML = wrapTopic(topic, left, center);

    const syncContrast = () => {
      const ratio = Number(contrastRatio(state.fg, state.bg).toFixed(2));
      const fix = suggestAccessibleFg(state.bg, state.fg);
      const fixRatio = Number(contrastRatio(fix, state.bg).toFixed(2));
      document.getElementById('m8Pills').innerHTML = `
        <span class="learn-badge ${ratio >= 4.5 ? 'pass' : 'fail'}">Normal AA (4.5:1): ${ratio >= 4.5 ? 'PASS' : 'FAIL'}</span>
        <span class="learn-badge ${ratio >= 3 ? 'pass' : 'fail'}">Large AA (3:1): ${ratio >= 3 ? 'PASS' : 'FAIL'}</span>
        <span class="learn-badge ${ratio >= 7 ? 'pass' : 'fail'}">AAA (7:1): ${ratio >= 7 ? 'PASS' : 'FAIL'}</span>
      `;
      const fixBtn = document.getElementById('m8Fix');
      fixBtn.textContent = `Apply Suggested AA Fix (${fix} · ${fixRatio}:1)`;
      fixBtn.dataset.fixHex = fix;

      const prev = document.getElementById('m8Preview');
      prev.style.background = state.bg; prev.style.color = state.fg;
      document.getElementById('m8RatioLabel').textContent = `CONTRAST RATIO · ${ratio}:1`;
    };

    syncContrast();
    document.getElementById('m8Fg')?.addEventListener('input', e => { state.fg = e.target.value.toUpperCase(); syncContrast(); });
    document.getElementById('m8Bg')?.addEventListener('input', e => { state.bg = e.target.value.toUpperCase(); syncContrast(); });
    document.getElementById('m8Swap')?.addEventListener('click', () => {
      [state.fg, state.bg] = [state.bg, state.fg];
      document.getElementById('m8Fg').value = state.fg;
      document.getElementById('m8Bg').value = state.bg;
      syncContrast();
    });
    document.getElementById('m8Fix')?.addEventListener('click', e => {
      state.fg = e.currentTarget.dataset.fixHex;
      document.getElementById('m8Fg').value = state.fg;
      syncContrast();
    });
  }

  // 09 Simulator
  function renderSimulator(host) {
    const topic = LEARNING_TOPICS[8];
    const left = `
      <div class="field-row">
        <label for="m9Type">Condition</label>
        <select id="m9Type">
          <option value="protanopia"${state.simType === 'protanopia' ? ' selected' : ''}>Protanopia</option>
          <option value="deuteranopia"${state.simType === 'deuteranopia' ? ' selected' : ''}>Deuteranopia</option>
          <option value="tritanopia"${state.simType === 'tritanopia' ? ' selected' : ''}>Tritanopia</option>
          <option value="achromatopsia"${state.simType === 'achromatopsia' ? ' selected' : ''}>Achromatopsia</option>
        </select>
      </div>
      <div class="learn-ch-row"><div class="learn-ch-head"><label for="m9Sev">Severity</label><output id="m9SevOut"></output></div><input type="range" id="m9Sev" min="0" max="100" value="${state.simSeverity}"></div>
      <p class="learn-caption">Machado et al. (2009) linearized sRGB simulation.</p>
    `;
    const center = `
      <span class="micro-label">ORIGINAL PALETTE</span>
      <div class="learn-temp-strip">${state.simPalette.map(c => `<button type="button" style="background:${c};color:${inkFor(c)}">${c}</button>`).join('')}</div>
      <span class="micro-label" id="m9SimLabel"></span>
      <div class="learn-temp-strip" id="m9SimStrip"></div>
    `;
    host.innerHTML = wrapTopic(topic, left, center);

    const syncSim = () => {
      const sev = state.simSeverity / 100;
      const simPal = state.simPalette.map(c => simulateVision(c, state.simType, sev));
      document.getElementById('m9SevOut').textContent = `${state.simSeverity}%`;
      document.getElementById('m9SimLabel').textContent = `SIMULATED (${state.simType.toUpperCase()} · ${state.simSeverity}%)`;
      document.getElementById('m9SimStrip').innerHTML = simPal.map(c => `<button type="button" style="background:${c};color:${inkFor(c)}">${c}</button>`).join('');
    };

    syncSim();
    document.getElementById('m9Type')?.addEventListener('change', e => { state.simType = e.target.value; syncSim(); });
    document.getElementById('m9Sev')?.addEventListener('input', e => { state.simSeverity = Number(e.target.value); syncSim(); });
  }

  // 10 Gamut
  function renderGamut(host) {
    const topic = LEARNING_TOPICS[9];
    const left = `
      <div class="learn-sliders">
        <div class="learn-ch-row"><div class="learn-ch-head"><label for="m10L">OKLCH L</label><output id="m10LOut"></output></div><input type="range" class="color-slider-track" id="m10L" min="15" max="92" value="${state.gamutL}"></div>
        <div class="learn-ch-row"><div class="learn-ch-head"><label for="m10C">Target Chroma C</label><output id="m10COut"></output></div><input type="range" class="color-slider-track" id="m10C" min="0" max="0.37" step="0.01" value="${state.gamutC}"></div>
        <div class="learn-ch-row"><div class="learn-ch-head"><label for="m10H">Hue H</label><output id="m10HOut"></output></div><input type="range" class="color-slider-track hue-spectrum-track" id="m10H" min="0" max="359" value="${state.gamutH}"></div>
      </div>
    `;
    const center = `
      <div class="learn-hue-banner" id="m10Banner">
        <span class="micro-label" id="m10Kicker" style="color:inherit"></span>
        <h3 id="m10Hex"></h3>
        <p id="m10Info"></p>
      </div>
    `;
    host.innerHTML = wrapTopic(topic, left, center);

    const syncGamut = () => {
      const mapped = gamutMapOklch(state.gamutL / 100, state.gamutC, state.gamutH);
      document.getElementById('m10LOut').textContent = `${state.gamutL}%`;
      document.getElementById('m10COut').textContent = state.gamutC.toFixed(2);
      document.getElementById('m10HOut').textContent = `${state.gamutH}°`;
      document.getElementById('m10L').style.background = `linear-gradient(to right, #000000, ${mapped.hex}, #FFFFFF)`;
      document.getElementById('m10C').style.background = `linear-gradient(to right, ${gamutMapOklch(state.gamutL / 100, 0, state.gamutH).hex}, ${gamutMapOklch(state.gamutL / 100, 0.35, state.gamutH).hex})`;

      const ban = document.getElementById('m10Banner');
      ban.style.background = mapped.hex; ban.style.color = inkFor(mapped.hex);
      document.getElementById('m10Kicker').textContent = mapped.clipped ? 'OUT OF sRGB GAMUT · MAPPED' : 'INSIDE sRGB GAMUT';
      document.getElementById('m10Hex').textContent = mapped.hex;
      document.getElementById('m10Info').textContent = `Requested C: ${state.gamutC.toFixed(3)} → sRGB Max C: ${mapped.C.toFixed(3)} (L & H preserved)`;
    };

    syncGamut();
    document.getElementById('m10L')?.addEventListener('input', e => { state.gamutL = Number(e.target.value); syncGamut(); });
    document.getElementById('m10C')?.addEventListener('input', e => { state.gamutC = Number(e.target.value); syncGamut(); });
    document.getElementById('m10H')?.addEventListener('input', e => { state.gamutH = Number(e.target.value); syncGamut(); });
  }

  // 11 Bit Depth
  function renderBitDepth(host) {
    const topic = LEARNING_TOPICS[10];
    const left = `
      <div class="field-row">
        <label for="m11Bits">Channel Bit Depth</label>
        <select id="m11Bits">
          <option value="8"${state.bitDepth === 8 ? ' selected' : ''}>8-bit / ch (24-bit RGB · 256 steps)</option>
          <option value="4"${state.bitDepth === 4 ? ' selected' : ''}>4-bit / ch (12-bit · 16 steps)</option>
          <option value="2"${state.bitDepth === 2 ? ' selected' : ''}>2-bit / ch (6-bit · 4 steps)</option>
          <option value="1"${state.bitDepth === 1 ? ' selected' : ''}>1-bit / ch (3-bit · 2 steps)</option>
        </select>
      </div>
      <div class="learn-inline-controls">
        <label>Start <input type="color" id="m11A" value="${state.bitA}"></label>
        <label>End <input type="color" id="m11B" value="${state.bitB}"></label>
        <label><input type="checkbox" id="m11Dither"${state.bitDither ? ' checked' : ''}> Ordered dithering</label>
      </div>
    `;
    const center = `
      <canvas id="m11Canvas" width="480" height="160" class="bitdepth-canvas"></canvas>
      <p class="learn-caption" id="m11Cap"></p>
    `;
    host.innerHTML = wrapTopic(topic, left, center);

    const syncBits = () => {
      const bpc = state.bitDepth;
      const levels = Math.pow(2, bpc) - 1;
      const canvas = document.getElementById('m11Canvas');
      if (canvas) {
        const ctx = canvas.getContext('2d');
        const w = canvas.width, h = canvas.height;
        const a = hexToRgb(state.bitA), b = hexToRgb(state.bitB);
        const img = ctx.createImageData(w, h);
        const bayer = [[0, 2], [3, 1]];
        const q = (v, x, y) => {
          const dither = state.bitDither ? ((bayer[y % 2][x % 2] - 1.5) / 4) * (255 / levels) : 0;
          const step = 255 / levels;
          return clamp(Math.round((v + dither) / step) * step, 0, 255);
        };
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const t = x / (w - 1);
            const i = (y * w + x) * 4;
            img.data[i] = q(a.r + (b.r - a.r) * t, x, y);
            img.data[i + 1] = q(a.g + (b.g - a.g) * t, x, y);
            img.data[i + 2] = q(a.b + (b.b - a.b) * t, x, y);
            img.data[i + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
      }
      document.getElementById('m11Cap').textContent = `${levels + 1} discrete brightness steps per channel (${Math.pow(levels + 1, 3).toLocaleString()} total colors). Lower bit depth reveals quantization banding.`;
    };

    syncBits();
    document.getElementById('m11Bits')?.addEventListener('change', e => { state.bitDepth = Number(e.target.value); syncBits(); });
    document.getElementById('m11A')?.addEventListener('input', e => { state.bitA = e.target.value.toUpperCase(); syncBits(); });
    document.getElementById('m11B')?.addEventListener('input', e => { state.bitB = e.target.value.toUpperCase(); syncBits(); });
    document.getElementById('m11Dither')?.addEventListener('change', e => { state.bitDither = e.target.checked; syncBits(); });
  }

  function render() {
    renderNav();
    const host = document.getElementById('learnWorkspace');
    if (!host) return;
    const map = {
      rgb: renderRgb,
      cmyk: renderCmyk,
      'hsl-hsv': renderHslHsv,
      hue: renderHue,
      saturation: renderSaturation,
      lightness: renderLightness,
      scales: renderScales,
      contrast: renderContrast,
      simulator: renderSimulator,
      gamut: renderGamut,
      bitdepth: renderBitDepth
    };
    (map[state.activeTopic] || renderRgb)(host);
    hydrateIcons(root);
  }

  randomizeBaseColors();
  return { render, randomizeBaseColors };
}
