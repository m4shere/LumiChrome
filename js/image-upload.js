/* ============================================================
   LUMICHROME — Shared Image Validation, Decoding & Drag-Drop
   Safely supports JPG/JPEG, PNG (with alpha), WebP, GIF (frozen
   first frame), and untrusted SVG rasterization (no DOM SVG injection).
   ============================================================ */

import { escapeHtml } from './export.js';
import { UI_ICONS } from './assets.js';

export const IMAGE_ACCEPT_ATTR =
  'image/png,image/jpeg,image/webp,image/gif,image/svg+xml,.png,.jpg,.jpeg,.webp,.gif,.svg';

export const SUPPORTED_IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'];
export const SUPPORTED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml'
]);

const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_SVG_BYTES = 2 * 1024 * 1024;
const MAX_RASTER_DIM = 1600;

function fileExt(name = '') {
  const m = String(name).toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

export function detectImageKind(file) {
  const mime = String(file?.type || '').toLowerCase().trim();
  const ext = fileExt(file?.name);
  if (mime === 'image/svg+xml' || ext === 'svg') return 'svg';
  if (mime === 'image/gif' || ext === 'gif') return 'gif';
  if (mime === 'image/webp' || ext === 'webp') return 'webp';
  if (mime === 'image/png' || ext === 'png') return 'png';
  if (mime === 'image/jpeg' || mime === 'image/jpg' || ext === 'jpg' || ext === 'jpeg') return 'jpeg';
  return null;
}

export function validateImageFile(file) {
  if (!file || typeof file.size !== 'number') {
    return { ok: false, error: 'Please select an image file.' };
  }
  if (file.size === 0) {
    return { ok: false, error: 'The selected file is empty.' };
  }
  const kind = detectImageKind(file);
  if (!kind) {
    return {
      ok: false,
      error: `Unsupported file "${file.name || 'file'}". Please use PNG, JPG, WebP, GIF or SVG.`
    };
  }
  if (kind === 'svg' && file.size > MAX_SVG_BYTES) {
    return { ok: false, error: 'SVG file exceeds the 2 MB safety limit.' };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, error: 'Image file exceeds the 25 MB size limit.' };
  }
  return { ok: true, kind };
}

export function validateSafeSvgText(svgText) {
  const raw = String(svgText || '').trim();
  if (!raw || !/<svg[\s>]/i.test(raw)) {
    return { ok: false, error: 'Invalid SVG file: missing <svg> root element.' };
  }
  const unsafePatterns = [
    /<script[\s>]/i,
    /<foreignObject[\s>]/i,
    /\bon[a-z]+\s*=/i,
    /javascript\s*:/i,
    /vbscript\s*:/i,
    /data\s*:\s*text\/html/i
  ];
  for (const re of unsafePatterns) {
    if (re.test(raw)) {
      return { ok: false, error: 'Rejected unsafe SVG containing active scripts or event handlers.' };
    }
  }
  return { ok: true, svgText: raw };
}

function loadImgFromObjectUrl(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width || 0;
      const h = img.naturalHeight || img.height || 0;
      if (w <= 0 || h <= 0) {
        URL.revokeObjectURL(url);
        reject(new Error('Decoded image has zero dimensions.'));
        return;
      }
      resolve({ img, url, w, h });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Browser could not decode this image file. Please verify the file is intact.'));
    };
    img.src = url;
  });
}

function rasterizeToPngImage(sourceImg, w, h) {
  return new Promise((resolve, reject) => {
    const scale = Math.min(1, MAX_RASTER_DIM / Math.max(1, w, h));
    const rw = Math.max(1, Math.round(w * scale));
    const rh = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = rw;
    canvas.height = rh;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, rw, rh);
    try {
      ctx.drawImage(sourceImg, 0, 0, rw, rh);
    } catch {
      reject(new Error('Could not rasterize image bitmap cleanly.'));
      return;
    }
    const pngDataUrl = canvas.toDataURL('image/png');
    const out = new Image();
    out.onload = () => resolve({ img: out, src: pngDataUrl, w: rw, h: rh });
    out.onerror = () => reject(new Error('Failed to encode rasterized image frame.'));
    out.src = pngDataUrl;
  });
}

/**
 * Decodes JPG, PNG, WebP, GIF (frozen frame 1), or sanitized SVG safely
 * into an HTMLImageElement ready for canvas sampling & preview rendering.
 */
export async function decodeImageFile(file) {
  const check = validateImageFile(file);
  if (!check.ok) throw new Error(check.error);

  const kind = check.kind;
  let sourceBlob = file;

  if (kind === 'svg') {
    const text = await file.text();
    const safeCheck = validateSafeSvgText(text);
    if (!safeCheck.ok) throw new Error(safeCheck.error);
    sourceBlob = new Blob([safeCheck.svgText], { type: 'image/svg+xml;charset=utf-8' });
  }

  const decoded = await loadImgFromObjectUrl(sourceBlob);
  try {
    if (kind === 'gif' || kind === 'svg') {
      const raster = await rasterizeToPngImage(decoded.img, decoded.w, decoded.h);
      URL.revokeObjectURL(decoded.url);
      return {
        img: raster.img,
        src: raster.src,
        width: raster.w,
        height: raster.h,
        kind,
        name: file.name || `image.${kind}`,
        note: kind === 'gif'
          ? 'GIF decoded using its first frame.'
          : 'SVG safely rasterized without injecting markup.'
      };
    }

    return {
      img: decoded.img,
      src: decoded.url,
      width: decoded.w,
      height: decoded.h,
      kind,
      name: file.name || `image.${kind}`,
      note: null,
      revoke: () => URL.revokeObjectURL(decoded.url)
    };
  } catch (err) {
    URL.revokeObjectURL(decoded.url);
    throw err;
  }
}

export function bindImageDropzone({
  zoneEl,
  inputEl,
  onImage = null,
  onError = null,
  dragClass = 'is-dragover',
  acceptPastes = false
} = {}) {
  if (!zoneEl && !inputEl) return () => {};
  const cleanups = [];
  let dragDepth = 0;

  async function processFile(file) {
    if (!file) return;
    try {
      const result = await decodeImageFile(file);
      if (onImage) onImage(result, file);
    } catch (err) {
      const message = err?.message || 'Unable to load image file.';
      if (onError) onError(message, err);
    }
  }

  if (inputEl) {
    inputEl.setAttribute('accept', IMAGE_ACCEPT_ATTR);
    const onChange = () => {
      const f = inputEl.files?.[0];
      if (f) processFile(f);
    };
    inputEl.addEventListener('change', onChange);
    cleanups.push(() => inputEl.removeEventListener('change', onChange));
  }

  if (zoneEl) {
    const stop = e => {
      e.preventDefault();
      e.stopPropagation();
    };
    const onEnter = e => {
      stop(e);
      dragDepth += 1;
      zoneEl.classList.add(dragClass);
    };
    const onOver = e => {
      stop(e);
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      zoneEl.classList.add(dragClass);
    };
    const onLeave = e => {
      stop(e);
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) zoneEl.classList.remove(dragClass);
    };
    const onDrop = e => {
      stop(e);
      dragDepth = 0;
      zoneEl.classList.remove(dragClass);
      const file = e.dataTransfer?.files?.[0];
      if (!file) {
        if (onError) onError('Please drop a PNG, JPG, WebP, GIF or SVG image file.');
        return;
      }
      processFile(file);
    };

    zoneEl.addEventListener('dragenter', onEnter);
    zoneEl.addEventListener('dragover', onOver);
    zoneEl.addEventListener('dragleave', onLeave);
    zoneEl.addEventListener('drop', onDrop);
    cleanups.push(() => {
      zoneEl.removeEventListener('dragenter', onEnter);
      zoneEl.removeEventListener('dragover', onOver);
      zoneEl.removeEventListener('dragleave', onLeave);
      zoneEl.removeEventListener('drop', onDrop);
    });
  }

  if (acceptPastes) {
    const onPaste = e => {
      const item = [...(e.clipboardData?.items || [])].find(it => it.type.startsWith('image/'));
      const f = item?.getAsFile?.();
      if (f) processFile(f);
    };
    window.addEventListener('paste', onPaste);
    cleanups.push(() => window.removeEventListener('paste', onPaste));
  }

  return () => cleanups.forEach(fn => fn());
}

export function mountSharedImageDropzone(containerEl, {
  title = 'Upload or drop an image',
  subtitle = 'Supports PNG, JPG, WebP, GIF and safe SVG',
  buttonLabel = 'Choose an image',
  onImage = null,
  onError = null
} = {}) {
  if (!containerEl) return null;
  const uid = `limg_${Math.random().toString(36).slice(2, 8)}`;
  containerEl.innerHTML = `
    <div class="lumi-dropzone-wrap">
      <label class="lumi-dropzone" id="${uid}_zone" for="${uid}_input">
        <input type="file" id="${uid}_input" accept="${IMAGE_ACCEPT_ATTR}" hidden>
        <span class="lumi-dropzone-icon" aria-hidden="true">${UI_ICONS.upload}</span>
        <span class="button button-dark">${escapeHtml(buttonLabel)}</span>
        <strong class="lumi-dropzone-title">${escapeHtml(title)}</strong>
        <span class="lumi-dropzone-sub">${escapeHtml(subtitle)}</span>
      </label>
      <div class="lumi-dropzone-error hidden" id="${uid}_err" role="alert"></div>
    </div>
  `;

  const zoneEl = containerEl.querySelector(`#${uid}_zone`);
  const inputEl = containerEl.querySelector(`#${uid}_input`);
  const errEl = containerEl.querySelector(`#${uid}_err`);

  function showError(msg) {
    if (!errEl) return;
    errEl.textContent = msg || '';
    errEl.classList.toggle('hidden', !msg);
  }

  const unbind = bindImageDropzone({
    zoneEl,
    inputEl,
    onImage: (res, file) => {
      showError('');
      if (onImage) onImage(res, file);
    },
    onError: msg => {
      showError(msg);
      if (onError) onError(msg);
    }
  });

  return {
    zoneEl,
    inputEl,
    clearError: () => showError(''),
    showError,
    destroy: unbind
  };
}

/**
 * Map a pointer event (clientX, clientY) on a displayed <img> or <canvas>
 * to exact intrinsic source-image pixel coordinates (0..srcW-1, 0..srcH-1),
 * accounting for CSS border, padding, scaling, aspect ratio, and object-fit.
 */
export function mapPointerToSourcePixel(clientX, clientY, displayEl, srcW, srcH) {
  if (!displayEl || !srcW || !srcH) return null;
  const rect = displayEl.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const cs = getComputedStyle(displayEl);
  const padL = parseFloat(cs.paddingLeft) || 0;
  const padR = parseFloat(cs.paddingRight) || 0;
  const padT = parseFloat(cs.paddingTop) || 0;
  const padB = parseFloat(cs.paddingBottom) || 0;
  const brdL = parseFloat(cs.borderLeftWidth) || 0;
  const brdR = parseFloat(cs.borderRightWidth) || 0;
  const brdT = parseFloat(cs.borderTopWidth) || 0;
  const brdB = parseFloat(cs.borderBottomWidth) || 0;

  const boxLeft = rect.left + brdL + padL;
  const boxTop = rect.top + brdT + padT;
  const boxW = Math.max(1, rect.width - brdL - brdR - padL - padR);
  const boxH = Math.max(1, rect.height - brdT - brdB - padT - padB);

  const fit = cs.objectFit || 'fill';
  let dispW = boxW, dispH = boxH, offX = 0, offY = 0;
  if (fit === 'contain' || fit === 'scale-down') {
    const ratio = fit === 'scale-down'
      ? Math.min(1, boxW / srcW, boxH / srcH)
      : Math.min(boxW / srcW, boxH / srcH);
    dispW = srcW * ratio;
    dispH = srcH * ratio;
    offX = (boxW - dispW) / 2;
    offY = (boxH - dispH) / 2;
  } else if (fit === 'cover') {
    const ratio = Math.max(boxW / srcW, boxH / srcH);
    dispW = srcW * ratio;
    dispH = srcH * ratio;
    offX = (boxW - dispW) / 2;
    offY = (boxH - dispH) / 2;
  } else if (fit === 'none') {
    dispW = srcW;
    dispH = srcH;
    offX = (boxW - dispW) / 2;
    offY = (boxH - dispH) / 2;
  }

  const relX = clientX - (boxLeft + offX);
  const relY = clientY - (boxTop + offY);
  const nx = Math.min(1 - 1e-7, Math.max(0, relX / Math.max(1, dispW)));
  const ny = Math.min(1 - 1e-7, Math.max(0, relY / Math.max(1, dispH)));
  const x = Math.min(srcW - 1, Math.max(0, Math.floor(nx * srcW)));
  const y = Math.min(srcH - 1, Math.max(0, Math.floor(ny * srcH)));
  return { x, y, nx, ny, inside: relX >= 0 && relY >= 0 && relX <= dispW && relY <= dispH };
}
