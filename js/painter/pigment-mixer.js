/* ============================================================
   LUMICHROME — PAINTER'S LAB: PIGMENT MIXER
   Reverse-mixes target colours from editable artist-friendly paint
   inventories with starter presets, custom saved sets, shared image
   pixel sampling, and accurate OKLab ΔE ranking.
   ============================================================ */

import { normalizeHex, colorName } from '../color.js';
import { escapeHtml } from '../export.js';
import { UI_ICONS } from '../assets.js';
import {
  PIGMENT_CATEGORIES,
  STARTER_INVENTORY_PRESETS,
  loadPigmentInventory,
  savePigmentInventory,
  loadPigmentInventoryMeta,
  savePigmentInventoryMeta,
  buildInventoryFromPreset,
  buildInventoryFromCommercialSet,
  buildInventoryFromCombinedSets,
  loadSavedInventorySets,
  saveCustomInventorySet,
  deleteCustomInventorySet
} from './pigment-data.js';
import {
  ART_SUPPLY_CATEGORIES,
  COMMERCIAL_SETS,
  MEDIUM_BEHAVIOUR_NOTES,
  VALUE_SOURCE_META,
  DEFAULT_MIXER_SET_ID
} from './colour-sets-data.js';
import { mixPigments, estimateDeltaE, solvePigmentRecipes } from './pigment-engine.js';

export function initPigmentMixer(ctx) {
  const mount = document.getElementById('pigmentMixerMount');
  const section = document.getElementById('page-pigment-mixer');
  if (!mount) return {};

  ctx.setupMobileTabs(section);

  const initialMeta = loadPigmentInventoryMeta();
  const state = {
    targetHex: '#5B7F5A',
    mode: 'kubelka-munk',
    maxPigments: 3,
    invCategory: 'All',
    invQuery: '',
    collectionFilterCat: 'All',
    collectionFilterBrand: 'All',
    collectionSearch: '',
    setMode: 'single',
    combineSetIds: new Set(initialMeta.setIds?.length ? initialMeta.setIds : [DEFAULT_MIXER_SET_ID]),
    inspectIdx: -1,
    importedPalette: [],
    invMeta: initialMeta,
    inventory: loadPigmentInventory().map(p => ({ ...p, enabled: p.enabled !== false })),
    savedSets: loadSavedInventorySets(),
    recipes: [],
    activeRecipeIdx: 0,
    workbenchPigments: [],
    workbenchRatios: []
  };

  mount.innerHTML = `
    <div class="painter-mobile-tabs" role="tablist" aria-label="Pigment Mixer views">
      <button type="button" class="painter-mobile-tab active" data-tab="controls" aria-selected="true">Target &amp; Paints</button>
      <button type="button" class="painter-mobile-tab" data-tab="preview" aria-selected="false">Recipes &amp; Mixer</button>
    </div>
    <div class="painter-workspace">
      <aside class="painter-panel">
        <div class="painter-sec">
          <div class="painter-sec-head">
            <span class="eyebrow">01 / TARGET COLOUR</span>
            <button type="button" class="tiny-action" id="pmixImportPalBtn">
              <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.import}</span>
              <span>Import palette</span>
            </button>
          </div>
          <div class="painter-row">
            ${ctx.renderTargetColorControl({ colorId: 'pmixTargetColor', hexId: 'pmixTargetHex', hex: state.targetHex, label: 'Target colour', copyId: 'pmixCopyTarget', eyedropperId: 'pmixEyedropBtn' })}
          </div>
          <div class="painter-extract-strip hidden" id="pmixImportedStrip"></div>
        </div>

        <div class="painter-sec">
          <span class="eyebrow">02 / MIXING MODEL &amp; LIMITS ${ctx.termBtn('kubelka-munk', 'Kubelka–Munk Mixing')}</span>
          <div class="painter-tabs" id="pmixModeTabs">
            <button type="button" class="painter-tab active" data-pmode="kubelka-munk">Pigment-Based (K/S)</button>
            <button type="button" class="painter-tab" data-pmode="quick">Quick Approximation</button>
          </div>
          <div class="painter-field">
            <div class="painter-field-head"><label for="pmixMaxPigs">Max Pigments per Recipe</label></div>
            <div class="pmix-select-wrap">
              <select class="painter-select" id="pmixMaxPigs">
                <option value="2">Up to 2 pigments</option>
                <option value="3" selected>Up to 3 pigments</option>
                <option value="4">Up to 4 pigments</option>
              </select>
              <span class="lumi-icon pmix-select-chevron" aria-hidden="true">${UI_ICONS.chevronDown}</span>
            </div>
          </div>
        </div>

        <div class="painter-sec">
          <div class="painter-sec-head">
            <span class="eyebrow">03 / PAINT SET &amp; INVENTORY</span>
            <a href="#pigment-encyclopedia" class="tiny-action" style="text-decoration:none;"><span>Set Library</span><span class="lumi-icon lumi-icon-xs" aria-hidden="true">${UI_ICONS.external}</span></a>
          </div>

          <div class="painter-tabs" id="pmixSetModeTabs" role="tablist" aria-label="Set selection mode">
            <button type="button" class="painter-tab active" data-set-mode="single" role="tab" aria-selected="true">Single Set</button>
            <button type="button" class="painter-tab" data-set-mode="multi" role="tab" aria-selected="false">Combine Sets</button>
          </div>

          <div class="painter-row" style="gap:6px;">
            <input type="search" class="painter-input" id="pmixSetSearch" placeholder="Search set, brand, medium or code (YR209)..." style="flex:1;min-width:150px;" aria-label="Search paint sets or colour codes">
            <button type="button" class="tiny-action" id="pmixClearFilters" title="Reset all set filters">Clear All</button>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div class="painter-field">
              <div class="painter-field-head"><label for="pmixBrandFilter">Brand</label></div>
              <div class="pmix-select-wrap">
                <select class="painter-select" id="pmixBrandFilter"></select>
                <span class="lumi-icon pmix-select-chevron" aria-hidden="true">${UI_ICONS.chevronDown}</span>
              </div>
            </div>
            <div class="painter-field">
              <div class="painter-field-head"><label for="pmixCatFilter">Medium</label></div>
              <div class="pmix-select-wrap">
                <select class="painter-select" id="pmixCatFilter"></select>
                <span class="lumi-icon pmix-select-chevron" aria-hidden="true">${UI_ICONS.chevronDown}</span>
              </div>
            </div>
          </div>

          <div class="painter-field" id="pmixSingleSetWrap">
            <div class="painter-field-head"><label for="pmixStarterSelect">Active Paint Set</label></div>
            <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;">
              <div class="pmix-select-wrap">
                <select class="painter-select" id="pmixStarterSelect"></select>
                <span class="lumi-icon pmix-select-chevron" aria-hidden="true">${UI_ICONS.chevronDown}</span>
              </div>
              <button type="button" class="tiny-action" id="pmixApplyStarterBtn">
                <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.upload}</span>
                <span>Use Set</span>
              </button>
            </div>
          </div>

          <details class="painter-collapsible hidden" id="pmixCombineBox">
            <summary><span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.plus}</span> SELECT SETS TO COMBINE</summary>
            <div style="display:grid;gap:8px;padding-top:6px;">
              <span class="muted" style="font-size:11.5px;">Select two or more boxes (duplicates auto-merged; multi-medium notice shown if binders differ):</span>
              <div class="pmix-multi-list" id="pmixCombineList"></div>
              <div class="painter-row" style="justify-content:space-between;">
                <span class="muted" style="font-size:11.5px;" id="pmixCombineHint"></span>
                <button type="button" class="small-button" id="pmixApplyCombinedBtn">
                  <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.upload}</span>
                  <span>Combine &amp; Load</span>
                </button>
              </div>
            </div>
          </details>

          <input type="search" class="painter-input" id="pmixInvSearch" placeholder="Filter active colours (name, code, old code)..." style="font-size:12.5px;">

          <div class="pmix-inv-list" id="pmixInvList"></div>
          <div id="pmixInspectBox" class="hidden"></div>

          <details class="painter-collapsible" id="pmixSavedSetsBox">
            <summary><span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.save}</span> SAVE OR LOAD CUSTOM INVENTORY SETS</summary>
            <div style="display:grid;gap:8px;padding-top:6px;">
              <div class="painter-row">
                <input type="text" class="painter-input" id="pmixSetName" placeholder="Inventory name (e.g. Plein Air Tin)" style="flex:1;">
                <button type="button" class="small-button" id="pmixSaveSetBtn">
                  <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.save}</span>
                  <span>Save Set</span>
                </button>
              </div>
              <div id="pmixSavedSetsList" style="display:grid;gap:6px;"></div>
            </div>
          </details>

          <details class="painter-collapsible" id="pmixAddCustomBox">
            <summary><span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.plus}</span> ADD CUSTOM COLOUR TO INVENTORY</summary>
            <div style="display:grid;gap:8px;padding-top:6px;">
              <input type="text" class="painter-input" id="pmixCustomName" placeholder="Paint / marker name (e.g. Cobalt Teal)">
              <div class="painter-row">
                <input type="text" class="painter-input" id="pmixCustomCI" placeholder="Code / C.I. (optional)" style="flex:1;">
                <input type="color" id="pmixCustomColor" value="#25C7C9" aria-label="Custom paint colour">
              </div>
              <input type="text" class="painter-input" id="pmixCustomBrand" placeholder="Brand / Set (optional)">
              <div class="painter-row">
                <div class="pmix-select-wrap" style="flex:1;min-width:120px;">
                  <select class="painter-select" id="pmixCustomTrans">
                    <option>Transparent</option><option>Semi-Transparent</option><option>Semi-Opaque</option><option>Opaque</option>
                  </select>
                  <span class="lumi-icon pmix-select-chevron" aria-hidden="true">${UI_ICONS.chevronDown}</span>
                </div>
                <div class="pmix-select-wrap" style="flex:1;min-width:120px;">
                  <select class="painter-select" id="pmixCustomTint">
                    <option>Low</option><option selected>Medium</option><option>High</option><option>Very High</option>
                  </select>
                  <span class="lumi-icon pmix-select-chevron" aria-hidden="true">${UI_ICONS.chevronDown}</span>
                </div>
              </div>
              <button type="button" class="small-button" id="pmixAddCustomBtn">
                <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.plus}</span>
                <span>Add Custom Colour</span>
              </button>
            </div>
          </details>
        </div>
      </aside>

      <div class="painter-stage">
        <div class="pmix-sticky-results" id="pmixStickyResults">
          <div class="pmix-compare-banner">
            <div class="pmix-half" id="pmixTargetBanner" style="background:${state.targetHex}">
              <span class="mod-card-tag">TARGET COLOUR</span>
              <span class="mod-card-tag" id="pmixTargetLabel">${state.targetHex}</span>
            </div>
            <div class="pmix-half" id="pmixResultBanner" style="background:${state.targetHex}">
              <span class="mod-card-tag" id="pmixModelBadge">ESTIMATED MIX (K/S)</span>
              <span class="mod-card-tag" id="pmixResultLabel">Calculating...</span>
            </div>
          </div>
          <div class="pmix-sticky-meta" id="pmixStickySummary"></div>
        </div>

        <div id="pmixMediumBanner" class="pmix-medium-banner"></div>

        <div class="painter-note">
          <strong>Digital Approximation Notice:</strong> Ranked by perceptual OKLab colour difference (<code>ΔE</code>: &lt;3 close, 3–8 moderate, &gt;15 distinct). Screen RGB simulations of physical paints, pencils and marker inks do not replace physical test strips.
        </div>

        <div class="pmix-workbench">
          <div class="painter-sec-head">
            <span class="eyebrow">INTERACTIVE MIXING WORKBENCH</span>
            <div class="painter-row">
              <button type="button" class="tiny-action" id="pmixResetDefaults" title="Reset mix adjustments to default">
                <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.reset}</span>
                <span>Reset to default</span>
              </button>
              <button type="button" class="tiny-action" id="pmixSaveBtn">
                <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.save}</span>
                <span>Save to Cabinet</span>
              </button>
              <button type="button" class="tiny-action" id="pmixExportBtn">
                <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.import}</span>
                <span>Export</span>
              </button>
            </div>
          </div>
          <div id="pmixSlidersBox" style="display:grid;gap:10px;"></div>
        </div>

        <div>
          <span class="eyebrow" style="display:block;margin-bottom:10px;">RANKED RECIPES FROM YOUR INVENTORY</span>
          <div class="pmix-recipe-list" id="pmixRecipeList"></div>
        </div>

        <div class="painter-img-host" id="pmixImageDock"></div>
      </div>
    </div>
  `;

  function activeInventory() {
    return state.inventory.filter(p => p.enabled !== false);
  }

  function matchingSets({ ignoreBrand = false, ignoreCat = false } = {}) {
    const q = state.collectionSearch.trim().toLowerCase();
    return COMMERCIAL_SETS.filter(s => {
      if (!ignoreBrand && state.collectionFilterBrand !== 'All' && s.brand !== state.collectionFilterBrand) return false;
      if (!ignoreCat && state.collectionFilterCat !== 'All' && s.category !== state.collectionFilterCat) return false;
      if (q) {
        const hay = `${s.setName} ${s.brand} ${s.category} ${s.productRange || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function populateCollectionSelect() {
    const brandSel = mount.querySelector('#pmixBrandFilter');
    const catSel = mount.querySelector('#pmixCatFilter');
    const sel = mount.querySelector('#pmixStarterSelect');
    if (!sel) return;

    if (brandSel) {
      const availBrands = [...new Set(matchingSets({ ignoreBrand: true }).map(s => s.brand))].sort();
      if (state.collectionFilterBrand !== 'All' && !availBrands.includes(state.collectionFilterBrand)) {
        state.collectionFilterBrand = 'All';
      }
      brandSel.innerHTML = `<option value="All">All Brands (${availBrands.length})</option>` +
        availBrands.map(b => `<option value="${escapeHtml(b)}" ${b === state.collectionFilterBrand ? 'selected' : ''}>${escapeHtml(b)}</option>`).join('');
    }

    if (catSel) {
      const availCats = [...new Set(matchingSets({ ignoreCat: true }).map(s => s.category))];
      if (state.collectionFilterCat !== 'All' && state.collectionFilterCat !== 'Traditional Pigments' && !availCats.includes(state.collectionFilterCat)) {
        state.collectionFilterCat = 'All';
      }
      catSel.innerHTML = `<option value="All">All Media</option>` +
        availCats.map(c => `<option value="${escapeHtml(c)}" ${c === state.collectionFilterCat ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('') +
        (state.collectionFilterBrand === 'All' ? `<option value="Traditional Pigments" ${state.collectionFilterCat === 'Traditional Pigments' ? 'selected' : ''}>Traditional Pigments (C.I.)</option>` : '');
    }

    const cat = state.collectionFilterCat;
    const activeVal = state.invMeta.mode === 'traditional-preset'
      ? `preset:${state.invMeta.presetKey || 'essentials'}`
      : (state.invMeta.setIds?.[0] ? `set:${state.invMeta.setIds[0]}` : `set:${DEFAULT_MIXER_SET_ID}`);

    const htmlParts = [];
    if (cat !== 'Traditional Pigments') {
      const sets = matchingSets();
      const byCat = {};
      sets.forEach(s => (byCat[s.category] = byCat[s.category] || []).push(s));
      Object.entries(byCat).forEach(([cName, list]) => {
        htmlParts.push(`
          <optgroup label="${escapeHtml(cName)}">
            ${list.map(s => `<option value="set:${escapeHtml(s.id)}" ${`set:${s.id}` === activeVal ? 'selected' : ''}>${escapeHtml(s.setName)} (${s.setSize})</option>`).join('')}
          </optgroup>
        `);
      });
    }
    if ((cat === 'All' || cat === 'Traditional Pigments') && state.collectionFilterBrand === 'All') {
      htmlParts.push(`
        <optgroup label="Traditional Pigments (C.I. Reference Presets)">
          ${Object.entries(STARTER_INVENTORY_PRESETS).map(([k, v]) => `<option value="preset:${k}" ${`preset:${k}` === activeVal ? 'selected' : ''}>${escapeHtml(v.label)}</option>`).join('')}
        </optgroup>
      `);
    }
    sel.innerHTML = htmlParts.join('') || '<option value="">No sets match filters</option>';
  }

  function renderCombineList() {
    const box = mount.querySelector('#pmixCombineList');
    const hint = mount.querySelector('#pmixCombineHint');
    if (!box) return;
    box.innerHTML = COMMERCIAL_SETS.map(s => `
      <label class="pmix-inv-item" style="cursor:pointer;">
        <input type="checkbox" data-combine-set="${escapeHtml(s.id)}" ${state.combineSetIds.has(s.id) ? 'checked' : ''}>
        <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(s.setName)}</span>
        <span class="painter-val">${s.setSize}</span>
      </label>
    `).join('');
    box.querySelectorAll('[data-combine-set]').forEach(cb => {
      cb.addEventListener('change', () => {
        if (cb.checked) state.combineSetIds.add(cb.dataset.combineSet);
        else state.combineSetIds.delete(cb.dataset.combineSet);
        updateCombineHint();
      });
    });
    updateCombineHint();
    function updateCombineHint() {
      if (hint) hint.textContent = `${state.combineSetIds.size} set${state.combineSetIds.size === 1 ? '' : 's'} checked`;
    }
  }

  function renderMediumBanner() {
    const el = mount.querySelector('#pmixMediumBanner');
    if (!el) return;
    const enabledCount = activeInventory().length;
    const mediaSet = new Set(state.inventory.filter(p => p.enabled !== false && p.medium).map(p => p.medium));
    const mediaList = [...mediaSet];
    const activeMedium = mediaList.length > 1
      ? 'Mixed Collections'
      : (mediaList[0] || state.invMeta.activeMedium || 'Poster Paint');
    const note = MEDIUM_BEHAVIOUR_NOTES[activeMedium] || MEDIUM_BEHAVIOUR_NOTES['Poster Paint'];
    const sources = [...new Set(state.inventory.filter(p => p.enabled !== false && p.valueSource).map(p => p.valueSource))];
    const isMixed = mediaList.length > 1;
    el.classList.toggle('is-mixed', isMixed);
    el.innerHTML = `
      <div class="pmix-medium-top">
        <div class="painter-row">
          <span class="painter-badge is-brand">${escapeHtml(note.label)}</span>
          <span class="painter-badge">${enabledCount} active colours</span>
          ${sources.map(src => {
            const meta = VALUE_SOURCE_META[src] || VALUE_SOURCE_META.estimated;
            return `<span class="val-src-badge is-${escapeHtml(src)}">${escapeHtml(meta.shortLabel)}</span>`;
          }).join('')}
        </div>
        <span class="muted" style="font-size:12px;">Box: <strong>${escapeHtml(state.invMeta.label || 'Custom Inventory')}</strong></span>
      </div>
      <div style="font-size:12.5px;line-height:1.5;">
        <strong>${escapeHtml(note.modelFit)}</strong> <span class="muted">${escapeHtml(note.guidance)}</span>
      </div>
    `;
  }

  function renderInspectBox() {
    const box = mount.querySelector('#pmixInspectBox');
    if (!box) return;
    const item = state.inspectIdx >= 0 ? state.inventory[state.inspectIdx] : null;
    if (!item) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }
    const srcKey = item.valueSource || 'estimated';
    const srcMeta = VALUE_SOURCE_META[srcKey] || VALUE_SOURCE_META.estimated;
    box.classList.remove('hidden');
    box.innerHTML = `
      <div class="pmix-inspect-card">
        <div class="painter-row" style="justify-content:space-between;">
          <div class="painter-row">
            <span class="pmix-inv-dot" style="background:${escapeHtml(item.swatch)}"></span>
            <strong>${escapeHtml(item.name)}</strong>
            <span class="painter-val">${escapeHtml(item.swatch)}</span>
          </div>
          <button type="button" class="mod-icon-btn" id="pmixCloseInspect" title="Close" aria-label="Close pigment inspect">${UI_ICONS.close}</button>
        </div>
        <div class="painter-row">
          <span class="val-src-badge is-${escapeHtml(srcKey)}">${escapeHtml(srcMeta.label)}</span>
          ${item.code ? `<span class="painter-badge">Code: ${escapeHtml(item.code)}</span>` : ''}
          ${item.oldCode ? `<span class="painter-badge">Old: ${escapeHtml(item.oldCode)}</span>` : ''}
          ${item.medium ? `<span class="painter-badge">${escapeHtml(item.medium)}</span>` : ''}
        </div>
        <div class="muted">${escapeHtml(item.brand || 'Reference')} · Transparency: ${escapeHtml(item.transparency || '—')} · Tinting: ${escapeHtml(item.tintingStrength || 'Medium')}</div>
        ${item.notes ? `<div class="muted" style="line-height:1.45;">${escapeHtml(item.notes)}</div>` : ''}
        <div class="painter-row">
          <button type="button" class="tiny-action" id="pmixSetInspectTarget">Set as Target</button>
          ${item.sourceUrl ? `<a href="${escapeHtml(item.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="tiny-action" style="text-decoration:none;"><span>Source</span><span class="lumi-icon lumi-icon-xs" aria-hidden="true">${UI_ICONS.external}</span></a>` : ''}
        </div>
      </div>
    `;
    box.querySelector('#pmixCloseInspect')?.addEventListener('click', () => {
      state.inspectIdx = -1;
      renderInspectBox();
    });
    box.querySelector('#pmixSetInspectTarget')?.addEventListener('click', () => setTargetHex(item.swatch));
  }

  function applyCollectionSelection(val) {
    const customOnly = state.inventory.filter(p => p.custom);
    if (String(val).startsWith('preset:')) {
      const pKey = val.slice(7);
      state.inventory = [...customOnly, ...buildInventoryFromPreset(pKey)];
      state.invMeta = {
        mode: 'traditional-preset',
        presetKey: pKey,
        setIds: [],
        label: STARTER_INVENTORY_PRESETS[pKey]?.label || 'Traditional Pigments',
        activeMedium: 'Traditional Pigments',
        valueSources: ['estimated'],
        hasMixedMedia: false
      };
    } else {
      const setId = String(val).startsWith('set:') ? val.slice(4) : val;
      const built = buildInventoryFromCommercialSet(setId);
      state.inventory = [...customOnly, ...built.inventory];
      state.invMeta = built.meta;
      state.combineSetIds = new Set(built.meta.setIds);
    }
    state.inspectIdx = -1;
    savePigmentInventory(state.inventory);
    savePigmentInventoryMeta(state.invMeta);
    populateCollectionSelect();
    renderCombineList();
    renderInventory();
    solveAndRender();
  }

  function renderSavedSets() {
    const box = mount.querySelector('#pmixSavedSetsList');
    if (!box) return;
    if (!state.savedSets.length) {
      box.innerHTML = '<p class="muted" style="margin:0;font-size:12px;">No saved custom inventories yet.</p>';
      return;
    }
    box.innerHTML = state.savedSets.map(s => `
      <div class="pmix-inv-item">
        <span style="flex:1;font-weight:500;">${escapeHtml(s.name)}</span>
        <button type="button" class="tiny-action" data-load-set="${escapeHtml(s.id)}" title="Load saved inventory">
          <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.import}</span>
          <span>Load</span>
        </button>
        <button type="button" class="mod-icon-btn" data-del-set="${escapeHtml(s.id)}" title="Delete set" aria-label="Delete set">
          <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.trash}</span>
        </button>
      </div>
    `).join('');

    box.querySelectorAll('[data-load-set]').forEach(b => {
      b.addEventListener('click', () => {
        const s = state.savedSets.find(x => x.id === b.dataset.loadSet);
        if (!s) return;
        state.inventory = s.inventory.map(p => ({ ...p }));
        state.invMeta = { mode: 'custom', label: s.name, setIds: [], activeMedium: 'Poster Paint', valueSources: ['estimated'], hasMixedMedia: false };
        savePigmentInventory(state.inventory);
        savePigmentInventoryMeta(state.invMeta);
        renderInventory();
        solveAndRender();
        ctx.toast(`Loaded paint inventory "${s.name}".`);
      });
    });
    box.querySelectorAll('[data-del-set]').forEach(b => {
      b.addEventListener('click', () => {
        state.savedSets = deleteCustomInventorySet(b.dataset.delSet);
        renderSavedSets();
      });
    });
  }

  function renderInventory() {
    const listEl = mount.querySelector('#pmixInvList');
    const q = state.invQuery.trim().toLowerCase();
    const filtered = state.inventory
      .map((p, idx) => ({ p, idx }))
      .filter(({ p }) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.ci && p.ci.toLowerCase().includes(q)) ||
          (p.code && p.code.toLowerCase().includes(q)) ||
          (p.oldCode && p.oldCode.toLowerCase().includes(q))
        );
      });

    listEl.innerHTML = filtered.map(({ p, idx }) => {
      const codeStr = p.oldCode ? `${p.code} (Old ${p.oldCode})` : (p.code || p.ci || 'Custom');
      return `
        <div class="pmix-inv-item" title="${escapeHtml(p.brand ? `${p.brand} · ` : '')}${escapeHtml(p.transparency || '')}">
          <input type="checkbox" data-inv-idx="${idx}" ${p.enabled !== false ? 'checked' : ''} ${p.locked ? 'disabled' : ''} aria-label="Enable ${escapeHtml(p.name)}">
          <span class="pmix-inv-dot" style="background:${escapeHtml(p.swatch)}"></span>
          <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(p.name)}</span>
          <span class="painter-val" style="font-size:10.5px;">${escapeHtml(codeStr)}</span>
          <button type="button" class="mod-icon-btn ${p.locked ? 'is-locked' : ''}" data-inv-lock="${idx}" title="${p.locked ? 'Unlock pigment' : 'Lock pigment enabled'}" aria-label="${p.locked ? 'Unlock' : 'Lock'} ${escapeHtml(p.name)}" aria-pressed="${Boolean(p.locked)}" style="width:24px;height:24px;">
            <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${p.locked ? UI_ICONS.lock : UI_ICONS.unlock}</span>
          </button>
          <button type="button" class="mod-icon-btn" data-pmix-inspect="${idx}" title="Inspect colour details" aria-label="Inspect ${escapeHtml(p.name)}" style="width:24px;height:24px;">
            <span class="lumi-icon lumi-icon-sm" aria-hidden="true">${UI_ICONS.info}</span>
          </button>
        </div>
      `;
    }).join('') || '<p class="muted" style="margin:4px 0;font-size:12px;">No active colours match your filter.</p>';

    listEl.querySelectorAll('[data-inv-idx]').forEach(cb => {
      cb.addEventListener('change', () => {
        const it = state.inventory[Number(cb.dataset.invIdx)];
        if (it.locked) { cb.checked = true; return; }
        it.enabled = cb.checked;
        savePigmentInventory(state.inventory);
        renderMediumBanner();
        solveAndRender();
      });
    });
    listEl.querySelectorAll('[data-inv-lock]').forEach(btn => {
      btn.addEventListener('click', () => {
        const it = state.inventory[Number(btn.dataset.invLock)];
        it.locked = !it.locked;
        if (it.locked) it.enabled = true;
        savePigmentInventory(state.inventory);
        renderInventory();
        solveAndRender();
      });
    });
    listEl.querySelectorAll('[data-pmix-inspect]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.pmixInspect);
        state.inspectIdx = state.inspectIdx === idx ? -1 : idx;
        renderInspectBox();
      });
    });
    renderMediumBanner();
    renderInspectBox();
  }

  function updateWorkbenchBanner() {
    const mixHex = mixPigments(state.workbenchPigments, state.workbenchRatios, state.mode);
    const delta = estimateDeltaE(state.targetHex, mixHex);
    mount.querySelector('#pmixTargetBanner').style.background = state.targetHex;
    mount.querySelector('#pmixTargetLabel').textContent = `${state.targetHex} · ${colorName(state.targetHex)}`;
    mount.querySelector('#pmixResultBanner').style.background = mixHex || '#808080';
    mount.querySelector('#pmixModelBadge').textContent = state.mode === 'quick' ? 'QUICK APPROXIMATION' : 'PIGMENT-BASED ESTIMATE (K/S)';
    mount.querySelector('#pmixResultLabel').textContent = `${mixHex || '#808080'} · ΔE≈${Number.isFinite(delta) ? delta : '—'}`;
    const summaryEl = mount.querySelector('#pmixStickySummary');
    if (summaryEl) {
      const total = state.workbenchRatios.reduce((s, x) => s + x, 0) || 1;
      const formula = state.workbenchPigments.map((p, i) => `${Math.round((state.workbenchRatios[i] / total) * 100)}% ${escapeHtml(p.name)}`).join(' + ');
      summaryEl.innerHTML = `<span class="painter-badge is-brand">Active Mix: ${formula || 'Select recipe'}</span><span class="painter-badge">Box: ${escapeHtml(state.invMeta.label || 'Custom')}</span>`;
    }
  }

  function renderWorkbench() {
    const box = mount.querySelector('#pmixSlidersBox');
    const total = state.workbenchRatios.reduce((s, x) => s + x, 0) || 1;
    box.innerHTML = state.workbenchPigments.map((p, idx) => {
      const pct = Math.round((state.workbenchRatios[idx] / total) * 100);
      return `
        <div class="painter-field">
          <div class="painter-field-head">
            <label style="display:inline-flex;align-items:center;gap:6px;">
              <span class="pmix-inv-dot" style="background:${escapeHtml(p.swatch)}"></span>
              ${escapeHtml(p.name)} <span class="muted">(${escapeHtml(p.ci || 'Custom')}${p.transparency ? ` · ${escapeHtml(p.transparency)}` : ''})</span>
            </label>
            <span class="painter-val" id="pmixWbPct_${idx}">${pct}%</span>
          </div>
          <input type="range" class="painter-range" data-wb-idx="${idx}" min="0" max="100" step="1" value="${state.workbenchRatios[idx]}">
        </div>
      `;
    }).join('');

    box.querySelectorAll('[data-wb-idx]').forEach(inp => {
      inp.addEventListener('input', () => {
        state.workbenchRatios[Number(inp.dataset.wbIdx)] = Number(inp.value);
        const sum = state.workbenchRatios.reduce((s, x) => s + x, 0) || 1;
        state.workbenchRatios.forEach((v, i) => {
          const el = mount.querySelector(`#pmixWbPct_${i}`);
          if (el) el.textContent = `${Math.round((v / sum) * 100)}%`;
        });
        updateWorkbenchBanner();
      });
    });

    updateWorkbenchBanner();
  }

  function loadRecipeIntoWorkbench(idx) {
    const r = state.recipes[idx];
    if (!r) return;
    state.activeRecipeIdx = idx;
    state.workbenchPigments = [...r.pigments];
    state.workbenchRatios = [...r.ratios];
    renderWorkbench();
    mount.querySelectorAll('.pmix-recipe-card').forEach((c, i) => c.classList.toggle('is-active', i === idx));
  }

  function solveAndRender() {
    const pool = activeInventory();
    const listEl = mount.querySelector('#pmixRecipeList');
    if (!pool.length) {
      listEl.innerHTML = '<p class="muted">Enable at least one paint in your inventory to generate recipes.</p>';
      return;
    }
    state.recipes = solvePigmentRecipes(state.targetHex, pool, {
      maxPigments: state.maxPigments,
      mode: state.mode,
      limit: 6
    });

    listEl.innerHTML = state.recipes.map((r, idx) => `
      <button type="button" class="pmix-recipe-card ${idx === 0 ? 'is-active' : ''}" data-rec-idx="${idx}">
        <div class="pmix-recipe-head">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="width:28px;height:28px;border-radius:6px;background:${r.mixHex};border:1px solid var(--line);display:inline-block;"></span>
            <strong>${r.pigments.map((p, i) => `${r.ratios[i]}% ${escapeHtml(p.name)}`).join(' + ')}</strong>
          </div>
          <span class="painter-badge ${r.delta < 5 ? 'is-brand' : ''}">ΔE ${r.delta}</span>
        </div>
        <div class="pmix-ratio-bar">
          ${r.pigments.map((p, i) => `<span style="width:${r.ratios[i]}%;background:${escapeHtml(p.swatch)}"></span>`).join('')}
        </div>
      </button>
    `).join('');

    listEl.querySelectorAll('[data-rec-idx]').forEach(btn => {
      btn.addEventListener('click', () => loadRecipeIntoWorkbench(Number(btn.dataset.recIdx)));
    });

    loadRecipeIntoWorkbench(0);
  }

  function setTargetHex(hex) {
    const clean = normalizeHex(hex);
    if (!clean) return;
    state.targetHex = clean;
    mount.querySelector('#pmixTargetColor').value = clean;
    mount.querySelector('#pmixTargetHex').value = clean;
    solveAndRender();
  }

  function renderImportedStrip() {
    const strip = mount.querySelector('#pmixImportedStrip');
    if (!strip) return;
    if (!state.importedPalette.length) {
      strip.classList.add('hidden');
      return;
    }
    strip.innerHTML = state.importedPalette.map(hex => `
      <button type="button" class="painter-extract-chip" data-pmix-pick="${escapeHtml(hex)}">
        <i style="background:${escapeHtml(hex)}"></i><span>${escapeHtml(hex)}</span>
      </button>
    `).join('');
    strip.classList.remove('hidden');
    strip.querySelectorAll('[data-pmix-pick]').forEach(b => {
      b.addEventListener('click', () => setTargetHex(b.dataset.pmixPick));
    });
  }

  mount.querySelector('#pmixTargetColor')?.addEventListener('input', e => setTargetHex(e.target.value));
  mount.querySelector('#pmixTargetHex')?.addEventListener('input', e => {
    const clean = normalizeHex(e.target.value);
    if (clean) setTargetHex(clean);
  });
  mount.querySelector('#pmixTargetHex')?.addEventListener('change', e => setTargetHex(e.target.value));
  mount.querySelector('#pmixCopyTarget')?.addEventListener('click', () => ctx.copy?.(state.targetHex));
  mount.querySelector('#pmixEyedropBtn')?.addEventListener('click', async () => {
    try {
      const res = await new window.EyeDropper().open();
      setTargetHex(res.sRGBHex);
    } catch { /* cancelled */ }
  });

  mount.querySelector('#pmixImportPalBtn')?.addEventListener('click', () => {
    ctx.openPaletteImportModal((colors, name, mode = 'replace') => {
      const clean = colors.map(c => normalizeHex(c)).filter(Boolean);
      if (mode === 'append') {
        state.importedPalette = [...new Set([...state.importedPalette, ...clean])].slice(0, 12);
      } else {
        state.importedPalette = clean;
      }
      renderImportedStrip();
      if (clean[0] && mode === 'replace') setTargetHex(clean[0]);
      ctx.toast(`Loaded "${name}" colours — click any chip to mix its recipe.`);
    }, { hasExisting: state.importedPalette.length > 0 });
  });

  const imgDock = ctx.mountImageWorkflowPanel?.(mount.querySelector('#pmixImageDock'), {
    title: 'SAMPLE TARGET FROM REFERENCE IMAGE OR EXTRACT PALETTE',
    defaultCount: 5,
    autoExtract: true,
    extractLabel: 'Extract Swatches',
    onSamplePixel: hex => {
      setTargetHex(hex);
      ctx.toast(`Target set to ${hex}.`);
    },
    onExtractPalette: colors => {
      state.importedPalette = colors;
      renderImportedStrip();
      if (colors[0]) setTargetHex(colors[0]);
      ctx.toast(`Extracted ${colors.length} swatches from image — click any chip above to mix.`);
    }
  });

  mount.querySelectorAll('#pmixSetModeTabs [data-set-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.setMode = btn.dataset.setMode;
      mount.querySelectorAll('#pmixSetModeTabs [data-set-mode]').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      mount.querySelector('#pmixSingleSetWrap')?.classList.toggle('hidden', state.setMode !== 'single');
      const comb = mount.querySelector('#pmixCombineBox');
      if (comb) {
        comb.classList.toggle('hidden', state.setMode !== 'multi');
        if (state.setMode === 'multi') comb.open = true;
      }
    });
  });

  mount.querySelector('#pmixBrandFilter')?.addEventListener('change', e => {
    state.collectionFilterBrand = e.target.value;
    populateCollectionSelect();
  });

  mount.querySelector('#pmixCatFilter')?.addEventListener('change', e => {
    state.collectionFilterCat = e.target.value;
    populateCollectionSelect();
  });

  mount.querySelector('#pmixSetSearch')?.addEventListener('input', e => {
    state.collectionSearch = e.target.value;
    state.invQuery = e.target.value;
    populateCollectionSelect();
    renderInventory();
  });

  mount.querySelector('#pmixClearFilters')?.addEventListener('click', () => {
    state.collectionFilterBrand = 'All';
    state.collectionFilterCat = 'All';
    state.collectionSearch = '';
    state.invQuery = '';
    const s1 = mount.querySelector('#pmixSetSearch'); if (s1) s1.value = '';
    const s2 = mount.querySelector('#pmixInvSearch'); if (s2) s2.value = '';
    populateCollectionSelect();
    renderInventory();
  });

  mount.querySelector('#pmixStarterSelect')?.addEventListener('change', e => {
    if (state.setMode === 'single' && e.target.value) {
      applyCollectionSelection(e.target.value);
      ctx.toast(`Loaded "${state.invMeta.label}".`);
    }
  });

  mount.querySelector('#pmixInvSearch')?.addEventListener('input', e => {
    state.invQuery = e.target.value;
    renderInventory();
  });

  mount.querySelector('#pmixResetDefaults')?.addEventListener('click', () => {
    if (state.recipes.length) {
      loadRecipeIntoWorkbench(state.activeRecipeIdx || 0);
      ctx.toast('Reset mix ratios to active recipe default.');
    }
  });

  mount.querySelector('#pmixApplyStarterBtn')?.addEventListener('click', () => {
    const val = mount.querySelector('#pmixStarterSelect').value;
    applyCollectionSelection(val);
    ctx.toast(`Loaded "${state.invMeta.label}".`);
  });

  mount.querySelector('#pmixApplyCombinedBtn')?.addEventListener('click', () => {
    const ids = [...state.combineSetIds];
    if (!ids.length) return ctx.toast('Check at least one commercial colour set to combine.');
    const customOnly = state.inventory.filter(p => p.custom);
    const built = buildInventoryFromCombinedSets(ids);
    state.inventory = [...customOnly, ...built.inventory];
    state.invMeta = built.meta;
    state.inspectIdx = -1;
    savePigmentInventory(state.inventory);
    savePigmentInventoryMeta(state.invMeta);
    populateCollectionSelect();
    renderInventory();
    solveAndRender();
    ctx.toast(`Loaded ${built.meta.label}.`);
  });

  mount.querySelector('#pmixSaveSetBtn')?.addEventListener('click', () => {
    const inp = mount.querySelector('#pmixSetName');
    const name = inp.value.trim();
    if (!name) return ctx.toast('Enter a name for this paint inventory.');
    state.savedSets = saveCustomInventorySet(name, state.inventory);
    inp.value = '';
    renderSavedSets();
    ctx.toast(`Saved custom paint inventory "${name}".`);
  });

  mount.querySelectorAll('#pmixModeTabs .painter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      state.mode = tab.dataset.pmode;
      mount.querySelectorAll('#pmixModeTabs .painter-tab').forEach(b => b.classList.toggle('active', b === tab));
      solveAndRender();
    });
  });

  mount.querySelector('#pmixMaxPigs')?.addEventListener('change', e => {
    state.maxPigments = Number(e.target.value);
    solveAndRender();
  });

  mount.querySelector('#pmixAddCustomBtn')?.addEventListener('click', () => {
    const name = mount.querySelector('#pmixCustomName').value.trim();
    if (!name) return ctx.toast('Enter a paint name.');
    const swatch = normalizeHex(mount.querySelector('#pmixCustomColor').value) || '#25C7C9';
    const ci = mount.querySelector('#pmixCustomCI').value.trim() || 'Custom';
    const brand = mount.querySelector('#pmixCustomBrand').value.trim();
    const transparency = mount.querySelector('#pmixCustomTrans').value;
    const tintingStrength = mount.querySelector('#pmixCustomTint').value;
    state.inventory.unshift({
      id: `custom-${Date.now()}`,
      name,
      ci,
      brand,
      category: 'Primary & Essential',
      swatch,
      transparency,
      tintingStrength,
      enabled: true,
      custom: true
    });
    savePigmentInventory(state.inventory);
    mount.querySelector('#pmixCustomName').value = '';
    mount.querySelector('#pmixCustomCI').value = '';
    mount.querySelector('#pmixCustomBrand').value = '';
    renderInventory();
    solveAndRender();
    ctx.toast(`Added "${name}" to paint inventory.`);
  });

  mount.querySelector('#pmixSaveBtn')?.addEventListener('click', () => {
    const mixHex = mixPigments(state.workbenchPigments, state.workbenchRatios, state.mode);
    ctx.openSave({
      type: 'palette',
      colors: [state.targetHex, mixHex, ...state.workbenchPigments.map(p => p.swatch)],
      method: `pigment-${state.mode}`,
      defaultName: `Pigment Mix (${state.targetHex})`
    });
  });

  mount.querySelector('#pmixExportBtn')?.addEventListener('click', () => {
    const mixHex = mixPigments(state.workbenchPigments, state.workbenchRatios, state.mode);
    ctx.openExportModal([state.targetHex, mixHex, ...state.workbenchPigments.map(p => p.swatch)]);
  });

  populateCollectionSelect();
  renderCombineList();
  renderInventory();
  renderSavedSets();
  solveAndRender();

  return {
    onEnter: hashStr => {
      imgDock?.syncFromShared?.(true);
      const qIdx = String(hashStr || '').indexOf('?');
      if (qIdx !== -1) {
        const params = new URLSearchParams(hashStr.slice(qIdx + 1));
        const setParam = params.get('set');
        const setsParam = params.get('sets');
        const t = normalizeHex(params.get('target') || '');
        if (setsParam) {
          const ids = setsParam.split(',').map(x => x.trim()).filter(Boolean);
          if (ids.length) {
            const customOnly = state.inventory.filter(p => p.custom);
            const built = buildInventoryFromCombinedSets(ids);
            state.inventory = [...customOnly, ...built.inventory];
            state.invMeta = built.meta;
            state.combineSetIds = new Set(built.meta.setIds);
            savePigmentInventory(state.inventory);
            savePigmentInventoryMeta(state.invMeta);
          }
        } else if (setParam) {
          applyCollectionSelection(`set:${setParam}`);
        } else {
          state.invMeta = loadPigmentInventoryMeta();
          state.inventory = loadPigmentInventory().map(p => ({ ...p, enabled: p.enabled !== false }));
        }
        populateCollectionSelect();
        renderCombineList();
        renderInventory();
        if (t) setTargetHex(t);
        else solveAndRender();
      } else {
        state.invMeta = loadPigmentInventoryMeta();
        state.inventory = loadPigmentInventory().map(p => ({ ...p, enabled: p.enabled !== false }));
        populateCollectionSelect();
        renderCombineList();
        renderInventory();
        solveAndRender();
      }
    }
  };
}
