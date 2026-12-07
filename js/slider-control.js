/* ============================================================
   LUMICHROME — Shared Contextual Slider & Editable Numeric Input
   Adds semantic gradient tracks (temperature, saturation,
   exposure, shadow, hue, lightness, opacity) and click-to-edit
   precision numeric controls clamped cleanly to min/max.
   ============================================================ */

import { clamp } from './color.js';
import { escapeHtml } from './export.js';

export const SLIDER_VARIANTS = {
  neutral: 'neutral',
  hue: 'hue',
  saturation: 'saturation',
  temperature: 'temperature',
  exposure: 'exposure',
  shadow: 'shadow',
  lightness: 'lightness',
  opacity: 'opacity'
};

export function inferSliderVariant(labelOrKey = '') {
  const key = String(labelOrKey).toLowerCase();
  if (key.includes('hue') || key.includes('spin')) return 'hue';
  if (key.includes('temp') || key.includes('kelvin') || key.includes('warm')) return 'temperature';
  if (key.includes('sat') || key.includes('chroma')) return 'saturation';
  if (key.includes('shadow')) return 'shadow';
  if (key.includes('expos') || key.includes('bright') || key.includes('highlight')) return 'exposure';
  if (key.includes('light')) return 'lightness';
  if (key.includes('opac') || key.includes('alpha') || key.includes('wet')) return 'opacity';
  return 'neutral';
}

function clampToStep(val, min, max, step = 1) {
  const clamped = clamp(Number(val), min, max);
  if (!Number.isFinite(step) || step <= 0) return clamped;
  const decimals = (String(step).split('.')[1] || '').length;
  const snapped = Math.round((clamped - min) / step) * step + min;
  return clamp(Number(snapped.toFixed(decimals)), min, max);
}

/**
 * Enhances an existing range input + numeric display element with:
 * - Semantic track background styling
 * - Inline editable numeric input (clamped to min/max/step)
 */
export function enhanceSliderControl(rangeEl, displayEl, {
  variant = null,
  unit = '',
  idPrefix = ''
} = {}) {
  if (!rangeEl) return null;
  const resolvedVariant = variant || inferSliderVariant(rangeEl.id || rangeEl.name || '');
  rangeEl.dataset.sliderVariant = resolvedVariant;
  rangeEl.classList.add('lumi-slider-range');

  const min = rangeEl.min !== '' ? Number(rangeEl.min) : 0;
  const max = rangeEl.max !== '' ? Number(rangeEl.max) : 100;
  const step = rangeEl.step && rangeEl.step !== 'any' ? Number(rangeEl.step) : 1;

  if (!displayEl || displayEl.tagName === 'INPUT') {
    const syncDirect = () => {
      const val = clampToStep(displayEl.value || rangeEl.value, min, max, step);
      rangeEl.value = String(val);
      if (displayEl) displayEl.value = String(val);
    };
    return { variant: resolvedVariant, sync: syncDirect };
  }

  if (displayEl.dataset.sliderEnhanced === '1') {
    return { variant: resolvedVariant };
  }
  displayEl.dataset.sliderEnhanced = '1';

  const wrap = document.createElement('span');
  wrap.className = 'lumi-slider-numwrap';

  const numInp = document.createElement('input');
  numInp.type = 'number';
  numInp.className = 'lumi-slider-num';
  numInp.min = String(min);
  numInp.max = String(max);
  numInp.step = String(step);
  numInp.value = String(rangeEl.value);
  if (idPrefix) numInp.id = `${idPrefix}_num`;
  numInp.setAttribute('aria-label', `${rangeEl.getAttribute('aria-label') || 'Slider value'} numeric input`);

  const inferredUnit = unit || displayEl.textContent.replace(/^[-+]?[\d.]+/, '');
  let unitSpan = null;
  if (inferredUnit) {
    unitSpan = document.createElement('span');
    unitSpan.className = 'lumi-slider-unit';
    unitSpan.textContent = inferredUnit;
  }

  displayEl.classList.add('hidden');
  wrap.appendChild(numInp);
  if (unitSpan) wrap.appendChild(unitSpan);
  displayEl.insertAdjacentElement('afterend', wrap);

  const syncNumFromRange = () => {
    numInp.value = String(rangeEl.value);
  };
  rangeEl.addEventListener('input', syncNumFromRange);
  rangeEl.addEventListener('change', syncNumFromRange);

  const commitNum = () => {
    const parsed = parseFloat(numInp.value);
    const safe = Number.isFinite(parsed) ? clampToStep(parsed, min, max, step) : Number(rangeEl.value);
    numInp.value = String(safe);
    rangeEl.value = String(safe);
    rangeEl.dispatchEvent(new Event('input', { bubbles: true }));
    rangeEl.dispatchEvent(new Event('change', { bubbles: true }));
  };

  numInp.addEventListener('change', commitNum);
  numInp.addEventListener('blur', commitNum);
  numInp.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitNum();
      numInp.blur();
    } else if (e.key === 'Escape') {
      syncNumFromRange();
      numInp.blur();
    }
  });

  return {
    rangeEl,
    numInput: numInp,
    variant: resolvedVariant,
    setValue: v => {
      const safe = clampToStep(v, min, max, step);
      rangeEl.value = String(safe);
      numInp.value = String(safe);
    }
  };
}

export function createSliderControl(containerEl, {
  id = `lumi_sl_${Math.random().toString(36).slice(2, 8)}`,
  label = 'Adjustment',
  min = 0,
  max = 100,
  step = 1,
  value = 50,
  unit = '',
  variant = 'neutral',
  onInput = null
} = {}) {
  if (!containerEl) return null;
  const safeInit = clampToStep(value, min, max, step);

  containerEl.innerHTML = `
    <div class="lumi-slider-field">
      <div class="lumi-slider-head">
        <label for="${escapeHtml(id)}">${escapeHtml(label)}</label>
        <span class="lumi-slider-numwrap">
          <input type="number" class="lumi-slider-num" id="${escapeHtml(id)}_num" min="${min}" max="${max}" step="${step}" value="${safeInit}" aria-label="${escapeHtml(label)} numeric value">
          ${unit ? `<span class="lumi-slider-unit">${escapeHtml(unit)}</span>` : ''}
        </span>
      </div>
      <input type="range" class="lumi-slider-range" id="${escapeHtml(id)}" data-slider-variant="${escapeHtml(variant)}" min="${min}" max="${max}" step="${step}" value="${safeInit}">
    </div>
  `;

  const rangeEl = containerEl.querySelector(`#${CSS.escape(id)}`);
  const numEl = containerEl.querySelector(`#${CSS.escape(id + '_num')}`);

  const applyValue = (nextVal, emit = true) => {
    const safe = clampToStep(nextVal, min, max, step);
    rangeEl.value = String(safe);
    numEl.value = String(safe);
    if (emit && onInput) onInput(safe);
    return safe;
  };

  rangeEl.addEventListener('input', () => applyValue(rangeEl.value, true));
  numEl.addEventListener('change', () => applyValue(numEl.value, true));
  numEl.addEventListener('blur', () => applyValue(numEl.value, true));
  numEl.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applyValue(numEl.value, true);
    }
  });

  return {
    rangeEl,
    numEl,
    getValue: () => Number(rangeEl.value),
    setValue: (v, emit = false) => applyValue(v, emit)
  };
}
