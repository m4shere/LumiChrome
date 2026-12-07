/* ============================================================
   LUMICHROME — Shared HEX & Multi-Colour Palette Input Parser
   Supports 3, 4, 6 & 8-digit HEX (with alpha preservation),
   optional or repeated leading '#' (e.g. ##ff0089 -> #FF0089),
   space/comma/newline separation, and explicit invalid reporting.
   ============================================================ */

import { parseHexColor, colorName } from './color.js';
import { escapeHtml } from './export.js';
import { UI_ICONS } from './assets.js';

export function parsePaletteInput(input, {
  dedupe = true,
  preserveAlpha = true,
  maxColors = 32
} = {}) {
  const tokens = Array.isArray(input)
    ? input.map(x => String(x || '').trim()).filter(Boolean)
    : String(input || '')
        .split(/[\s,;]+/)
        .map(t => t.trim())
        .filter(Boolean);

  const entries = [];
  const invalid = [];
  const seen = new Set();

  for (const raw of tokens) {
    const parsed = parseHexColor(raw);
    if (!parsed) {
      invalid.push(raw);
      continue;
    }

    const canonicalHex = preserveAlpha && parsed.hasAlpha
      ? (parsed.alpha255 < 255 ? parsed.hex8 : parsed.hex8)
      : parsed.hex6;

    const dedupeKey = preserveAlpha ? parsed.hex8 : parsed.hex6;
    if (dedupe && seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    entries.push({
      raw,
      hex: parsed.hasAlpha && parsed.alpha255 < 255 ? parsed.hex8 : parsed.hex6,
      hex6: parsed.hex6,
      hex8: parsed.hex8,
      css: parsed.css,
      alpha: parsed.a,
      alpha255: parsed.alpha255,
      hasAlpha: parsed.hasAlpha,
      r: parsed.r,
      g: parsed.g,
      b: parsed.b,
      name: colorName(parsed.hex6),
      canonicalHex
    });

    if (entries.length >= maxColors) break;
  }

  return {
    entries,
    colors: entries.map(e => (preserveAlpha && e.hasAlpha && e.alpha255 < 255 ? e.hex8 : e.hex6)),
    opaqueColors: entries.map(e => e.hex6),
    invalid,
    hasInvalid: invalid.length > 0,
    totalTokens: tokens.length
  };
}

export function mountPaletteInputWidget(containerEl, {
  placeholder = 'Paste HEX colours (#ff0089 ##0ab0c6 #15d77a80)...',
  addLabel = 'Add',
  showImportButton = true,
  importLabel = 'Import',
  preserveAlpha = true,
  onAddColors = null,
  onImportClick = null,
  onError = null
} = {}) {
  if (!containerEl) return null;
  const uid = `lpi_${Math.random().toString(36).slice(2, 8)}`;

  containerEl.innerHTML = `
    <div class="lumi-palette-input">
      <div class="lumi-palette-input-row">
        <input type="color" id="${uid}_color" value="#25C7C9" aria-label="Pick colour">
        <input type="text" class="painter-input lumi-palette-text" id="${uid}_text" placeholder="${escapeHtml(placeholder)}" aria-label="Paste one or more HEX colours">
        <button type="button" class="small-button" id="${uid}_addBtn">
          <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.plus}</span>
          <span>${escapeHtml(addLabel)}</span>
        </button>
        ${showImportButton ? `
          <button type="button" class="small-button" id="${uid}_impBtn">
            <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.import}</span>
            <span>${escapeHtml(importLabel)}</span>
          </button>
        ` : ''}
      </div>
      <div class="lumi-palette-feedback hidden" id="${uid}_feedback" role="status" aria-live="polite"></div>
    </div>
  `;

  const colorInp = containerEl.querySelector(`#${uid}_color`);
  const textInp = containerEl.querySelector(`#${uid}_text`);
  const addBtn = containerEl.querySelector(`#${uid}_addBtn`);
  const impBtn = containerEl.querySelector(`#${uid}_impBtn`);
  const feedbackEl = containerEl.querySelector(`#${uid}_feedback`);

  function showFeedback(msg, isError = false) {
    if (!feedbackEl) return;
    if (!msg) {
      feedbackEl.textContent = '';
      feedbackEl.classList.add('hidden');
      feedbackEl.classList.remove('is-error');
      return;
    }
    feedbackEl.textContent = msg;
    feedbackEl.classList.remove('hidden');
    feedbackEl.classList.toggle('is-error', isError);
  }

  function submitCurrent() {
    const raw = textInp.value.trim();
    if (!raw) {
      const picked = parsePaletteInput(colorInp.value, { preserveAlpha });
      showFeedback('');
      if (picked.entries.length && onAddColors) onAddColors(picked.entries, picked);
      return picked;
    }
    const result = parsePaletteInput(raw, { preserveAlpha });
    if (result.invalid.length > 0) {
      const sampleBad = result.invalid.slice(0, 3).join(', ');
      const suffix = result.invalid.length > 3 ? ` (+${result.invalid.length - 3} more)` : '';
      const msg = result.entries.length
        ? `Added ${result.entries.length} colour${result.entries.length === 1 ? '' : 's'}. Ignored invalid HEX: ${sampleBad}${suffix}`
        : `Invalid HEX value${result.invalid.length === 1 ? '' : 's'}: ${sampleBad}${suffix}`;
      showFeedback(msg, !result.entries.length);
      if (onError) onError(msg, result.invalid);
    } else {
      showFeedback('');
    }
    if (result.entries.length && onAddColors) {
      onAddColors(result.entries, result);
      textInp.value = '';
    }
    return result;
  }

  addBtn?.addEventListener('click', submitCurrent);
  textInp?.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submitCurrent();
    }
  });
  colorInp?.addEventListener('change', () => {
    textInp.value = colorInp.value.toUpperCase();
  });
  impBtn?.addEventListener('click', () => {
    if (onImportClick) onImportClick();
  });

  return {
    submitCurrent,
    getParsed: () => parsePaletteInput(textInp.value || colorInp.value, { preserveAlpha }),
    clear: () => {
      textInp.value = '';
      showFeedback('');
    },
    setFeedback: showFeedback
  };
}
