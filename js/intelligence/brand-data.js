/* ============================================================
   LUMICHROME — Lazy Brand Archive Facade & Similarity Bridge
   Keeps homepage startup lightweight by dynamically importing
   brand-archive-data.js only when Color Intelligence or the
   Brand Color Archive is entered.
   ============================================================ */

let archiveModule = null;
let loadPromise = null;
const pendingCustomEntries = [];

export function isBrandArchiveLoaded() {
  return Boolean(archiveModule);
}

export async function loadBrandArchiveData() {
  if (archiveModule) return archiveModule;
  if (!loadPromise) {
    loadPromise = import('./brand-archive-data.js').then(mod => {
      archiveModule = mod;
      if (pendingCustomEntries.length && Array.isArray(mod.BRAND_ARCHIVE)) {
        for (const e of pendingCustomEntries) {
          if (e?.brand && Array.isArray(e.colors)) {
            mod.BRAND_ARCHIVE.push(e);
          }
        }
        pendingCustomEntries.length = 0;
      }
      return mod;
    });
  }
  return loadPromise;
}

export function registerBrandColors(entries = []) {
  for (const e of entries) {
    if (e?.brand && Array.isArray(e.colors) && e.colors.length) {
      if (archiveModule && Array.isArray(archiveModule.BRAND_ARCHIVE)) {
        archiveModule.BRAND_ARCHIVE.push(e);
      } else {
        pendingCustomEntries.push(e);
      }
    }
  }
}

export function findSimilarBrands(targetHex, optionsOrLimit = 6) {
  if (!archiveModule) return [];
  const opts = typeof optionsOrLimit === 'number'
    ? { limit: optionsOrLimit }
    : (optionsOrLimit || {});
  return archiveModule.matchBrandArchive(targetHex, opts);
}

export async function findSimilarBrandsAsync(targetHex, options = {}) {
  const mod = await loadBrandArchiveData();
  return mod.matchBrandArchive(targetHex, options);
}
