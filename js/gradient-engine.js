import { clamp, normalizeHex, hexToRgb } from './color.js';
import { escapeHtml } from './export.js';

export function stopCssColor(stop) {
  const hex = normalizeHex(stop.hex) || '#3157D5';
  const a = clamp((stop.alpha ?? 100) / 100, 0, 1);
  if (a >= 0.999) return hex;
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(2))})`;
}

export function sortedStops(stops) {
  return [...(stops || [])].sort((a, b) => a.pos - b.pos);
}

export function buildCssGradient(state) {
  const stops = sortedStops(state.stops);
  const maxPos = state.repeating || String(state.type || '').startsWith('repeating-') ? 25 : 100;
  const list = stops.map((s, idx) => {
    const rawPos = clamp(s.pos, 0, 100);
    const pos = maxPos < 100 ? Number(((rawPos / 100) * maxPos).toFixed(1)) : rawPos;
    return `${stopCssColor(s)} ${pos}%`;
  }).join(', ');
  const t = state.type || 'linear';
  if (t === 'linear' || t === 'duotone' || t === 'multitone' || t === 'repeating-linear') {
    const fn = t === 'repeating-linear' ? 'repeating-linear-gradient' : 'linear-gradient';
    return `${fn}(${Math.round(state.angle ?? 135)}deg, ${list})`;
  }
  if (t === 'radial' || t === 'repeating-radial') {
    const fn = t === 'repeating-radial' ? 'repeating-radial-gradient' : 'radial-gradient';
    const shape = state.radialShape || 'ellipse';
    const size = state.radialSize || 'farthest-corner';
    const cx = clamp(state.centerX ?? 50, 0, 100);
    const cy = clamp(state.centerY ?? 50, 0, 100);
    return `${fn}(${shape} ${size} at ${cx}% ${cy}%, ${list})`;
  }
  if (t === 'conic' || t === 'repeating-conic') {
    const fn = t === 'repeating-conic' ? 'repeating-conic-gradient' : 'conic-gradient';
    const cx = clamp(state.centerX ?? 50, 0, 100);
    const cy = clamp(state.centerY ?? 50, 0, 100);
    return `${fn}(from ${Math.round(state.angle ?? 0)}deg at ${cx}% ${cy}%, ${list})`;
  }
  // Layered radial approximation fallback for warp / mesh
  const pts = state.points?.length ? state.points : state.stops.map((s, i, a) => ({
    x: i / Math.max(1, a.length - 1),
    y: 0.5,
    hex: s.hex,
    alpha: s.alpha ?? 100,
    radius: 0.6
  }));
  const layers = pts.map(p => {
    const c = stopCssColor({ hex: p.hex, alpha: p.alpha ?? 100 });
    const r = Math.round(clamp((p.radius ?? 0.55) * 100, 25, 95));
    return `radial-gradient(circle at ${Math.round(p.x * 100)}% ${Math.round(p.y * 100)}%, ${c} 0%, transparent ${r}%)`;
  });
  return `${layers.join(', ')}, ${state.bgColor || '#171717'}`;
}

export function buildGradientSvg(state) {
  const w = Math.max(100, Number(state.canvasWidth) || 1200);
  const h = Math.max(100, Number(state.canvasHeight) || 800);
  const rx = Math.max(0, Number(state.cornerRadius) || 0);
  const stops = sortedStops(state.stops);
  const stopEls = stops.map(s =>
    `    <stop offset="${clamp(s.pos, 0, 100)}%" stop-color="${normalizeHex(s.hex) || '#3157D5'}" stop-opacity="${clamp((s.alpha ?? 100) / 100, 0, 1)}"/>`
  ).join('\n');

  let defs = '';
  let fillBody = '';

  if (state.type === 'linear') {
    const rad = ((state.angle ?? 135) - 90) * Math.PI / 180;
    const x1 = 50 - Math.cos(rad) * 50;
    const y1 = 50 - Math.sin(rad) * 50;
    const x2 = 50 + Math.cos(rad) * 50;
    const y2 = 50 + Math.sin(rad) * 50;
    defs = `  <linearGradient id="lumiGrad" x1="${x1.toFixed(1)}%" y1="${y1.toFixed(1)}%" x2="${x2.toFixed(1)}%" y2="${y2.toFixed(1)}%">\n${stopEls}\n  </linearGradient>`;
    fillBody = `  <rect width="${w}" height="${h}" rx="${rx}" fill="url(#lumiGrad)"/>`;
  } else if (state.type === 'radial') {
    const cx = clamp(state.centerX ?? 50, 0, 100);
    const cy = clamp(state.centerY ?? 50, 0, 100);
    defs = `  <radialGradient id="lumiGrad" cx="${cx}%" cy="${cy}%" r="70%">\n${stopEls}\n  </radialGradient>`;
    fillBody = `  <rect width="${w}" height="${h}" rx="${rx}" fill="url(#lumiGrad)"/>`;
  } else {
    const pts = state.points?.length ? state.points : stops.map((s, i, a) => ({
      x: (i + 0.5) / Math.max(1, a.length), y: 0.5, hex: s.hex, alpha: s.alpha ?? 100, radius: 0.65
    }));
    defs = pts.map((p, idx) => `  <radialGradient id="pt${idx}" cx="${Math.round(p.x * 100)}%" cy="${Math.round(p.y * 100)}%" r="${Math.round((p.radius ?? 0.6) * 100)}%">
    <stop offset="0%" stop-color="${normalizeHex(p.hex) || '#3157D5'}" stop-opacity="${clamp((p.alpha ?? 100) / 100, 0, 1)}"/>
    <stop offset="100%" stop-color="${normalizeHex(p.hex) || '#3157D5'}" stop-opacity="0"/>
  </radialGradient>`).join('\n');
    const bgRect = state.transparent ? '' : `  <rect width="${w}" height="${h}" rx="${rx}" fill="${escapeHtml(state.bgColor || '#171717')}"/>\n`;
    const ptRects = pts.map((_, idx) => `  <rect width="${w}" height="${h}" rx="${rx}" fill="url(#pt${idx})"/>`).join('\n');
    fillBody = `${bgRect}${ptRects}`;
  }

  const noiseOpacity = clamp((state.noiseIntensity ?? 0) / 100, 0, 0.45);
  const noiseDef = noiseOpacity > 0
    ? `\n  <filter id="lumiNoise"><feTurbulence type="fractalNoise" baseFrequency="${(0.4 + (state.noiseScale ?? 50) / 100).toFixed(2)}" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`
    : '';
  const noiseRect = noiseOpacity > 0
    ? `\n  <rect width="${w}" height="${h}" rx="${rx}" filter="url(#lumiNoise)" opacity="${noiseOpacity.toFixed(2)}" style="mix-blend-mode:overlay"/>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n<defs>\n${defs}${noiseDef}\n</defs>\n${fillBody}${noiseRect}\n</svg>`;
}

// Fast deterministic 2D value noise for warp & grain
function hash2(x, y, seed) {
  let n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise2D(x, y, seed) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function renderGradientToCanvas(canvas, state, { maxDim = null } = {}) {
  const targetW = Math.max(64, Number(state.canvasWidth) || 1200);
  const targetH = Math.max(64, Number(state.canvasHeight) || 800);
  let w = targetW, h = targetH;
  if (maxDim && Math.max(w, h) > maxDim) {
    const ratio = maxDim / Math.max(w, h);
    w = Math.max(64, Math.round(w * ratio));
    h = Math.max(64, Math.round(h * ratio));
  }
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, w, h);

  const rx = Math.min(Math.min(w, h) / 2, Math.max(0, (Number(state.cornerRadius) || 0) * (w / targetW)));
  ctx.save();
  if (rx > 0) {
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, rx);
    ctx.clip();
  }

  if (!state.transparent) {
    ctx.fillStyle = state.bgColor || '#171717';
    ctx.fillRect(0, 0, w, h);
  }

  const stops = sortedStops(state.stops);

  if (state.type === 'linear') {
    const rad = ((state.angle ?? 135) - 90) * Math.PI / 180;
    const len = Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad));
    const cx = w / 2, cy = h / 2;
    const grad = ctx.createLinearGradient(
      cx - Math.cos(rad) * len / 2,
      cy - Math.sin(rad) * len / 2,
      cx + Math.cos(rad) * len / 2,
      cy + Math.sin(rad) * len / 2
    );
    stops.forEach(s => grad.addColorStop(clamp(s.pos / 100, 0, 1), stopCssColor(s)));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else if (state.type === 'radial') {
    const cx = clamp((state.centerX ?? 50) / 100, 0, 1) * w;
    const cy = clamp((state.centerY ?? 50) / 100, 0, 1) * h;
    const dxMax = Math.max(cx, w - cx);
    const dyMax = Math.max(cy, h - cy);
    const dxMin = Math.min(cx, w - cx);
    const dyMin = Math.min(cy, h - cy);
    let r = Math.hypot(dxMax, dyMax);
    if (state.radialSize === 'closest-side') r = Math.min(dxMin, dyMin);
    else if (state.radialSize === 'farthest-side') r = Math.max(dxMax, dyMax);
    else if (state.radialSize === 'closest-corner') r = Math.hypot(dxMin, dyMin);
    r = Math.max(10, r);
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    stops.forEach(s => grad.addColorStop(clamp(s.pos / 100, 0, 1), stopCssColor(s)));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else if (state.type === 'conic') {
    const cx = clamp((state.centerX ?? 50) / 100, 0, 1) * w;
    const cy = clamp((state.centerY ?? 50) / 100, 0, 1) * h;
    const startRad = ((state.angle ?? 0) - 90) * Math.PI / 180;
    const grad = ctx.createConicGradient(startRad, cx, cy);
    stops.forEach(s => grad.addColorStop(clamp(s.pos / 100, 0, 1), stopCssColor(s)));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else {
    // Warp or Mesh procedural pixel shader
    const pts = (state.points?.length ? state.points : stops.map((s, i, a) => ({
      x: (i + 0.5) / Math.max(1, a.length), y: 0.5, hex: s.hex, alpha: s.alpha ?? 100, radius: 0.55, strength: 1
    }))).map(p => {
      const rgb = hexToRgb(normalizeHex(p.hex) || '#3157D5');
      return {
        x: clamp(p.x, 0, 1),
        y: clamp(p.y, 0, 1),
        r: rgb.r, g: rgb.g, b: rgb.b,
        a: clamp((p.alpha ?? 100) / 100, 0, 1),
        radius: Math.max(0.15, p.radius ?? 0.55),
        strength: Math.max(0.2, p.strength ?? 1)
      };
    });

    const isWarp = state.type === 'warp';
    const warpAmt = isWarp ? (state.warpIntensity ?? 45) / 100 * 0.45 : 0;
    const warpFreq = isWarp ? 1.5 + ((state.warpSize ?? 45) / 100) * 4.5 : 1;
    const power = 1.6 + ((100 - (state.smoothness ?? 75)) / 100) * 2.4;
    const seed = Number(state.seed) || 1;

    const img = ctx.getImageData(0, 0, w, h);
    const data = img.data;

    for (let py = 0; py < h; py++) {
      const ny = py / h;
      for (let px = 0; px < w; px++) {
        const nx = px / w;
        let sx = nx, sy = ny;
        if (isWarp && warpAmt > 0) {
          const n1 = smoothNoise2D(nx * warpFreq, ny * warpFreq, seed);
          const n2 = smoothNoise2D(nx * warpFreq + 5.2, ny * warpFreq + 1.3, seed + 17);
          sx += (n1 - 0.5) * warpAmt;
          sy += (n2 - 0.5) * warpAmt;
        }

        let rSum = 0, gSum = 0, bSum = 0, aSum = 0, wTotal = 0;
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          const dx = (sx - p.x) / p.radius;
          const dy = (sy - p.y) / p.radius;
          const dist = Math.sqrt(dx * dx + dy * dy) + 0.0001;
          const weight = p.strength / Math.pow(dist, power);
          rSum += p.r * weight;
          gSum += p.g * weight;
          bSum += p.b * weight;
          aSum += p.a * weight;
          wTotal += weight;
        }

        const idx = (py * w + px) * 4;
        const rOut = rSum / wTotal;
        const gOut = gSum / wTotal;
        const bOut = bSum / wTotal;
        const aOut = aSum / wTotal;

        if (state.transparent) {
          data[idx] = rOut;
          data[idx + 1] = gOut;
          data[idx + 2] = bOut;
          data[idx + 3] = Math.round(clamp(aOut, 0, 1) * 255);
        } else {
          data[idx] = rOut * aOut + data[idx] * (1 - aOut);
          data[idx + 1] = gOut * aOut + data[idx + 1] * (1 - aOut);
          data[idx + 2] = bOut * aOut + data[idx + 2] * (1 - aOut);
          data[idx + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  // Optional Shape Mask
  if (state.shape && state.shape !== 'none') {
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = '#000';
    ctx.beginPath();
    if (state.shape === 'circle') {
      ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.44, 0, Math.PI * 2);
    } else if (state.shape === 'ellipse') {
      ctx.ellipse(w / 2, h / 2, w * 0.46, h * 0.4, 0, 0, Math.PI * 2);
    } else {
      // Organic blob
      const cx = w / 2, cy = h / 2, rad = Math.min(w, h) * 0.42;
      for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.1) {
        const wobble = 1 + 0.14 * Math.sin(a * 3 + (state.seed || 1)) + 0.08 * Math.cos(a * 5);
        const x = cx + Math.cos(a) * rad * wobble;
        const y = cy + Math.sin(a) * rad * wobble;
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  // Film-grain noise overlay
  const grain = clamp((state.noiseIntensity ?? 0) / 100, 0, 0.65);
  if (grain > 0) {
    const img = ctx.getImageData(0, 0, w, h);
    const data = img.data;
    const amp = grain * 55;
    const seed = Number(state.seed) || 1;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      const px = (i >> 2) % w;
      const py = (i >> 2) / w | 0;
      const n = (hash2(px, py, seed) - 0.5) * amp;
      data[i] = clamp(data[i] + n, 0, 255);
      data[i + 1] = clamp(data[i + 1] + n, 0, 255);
      data[i + 2] = clamp(data[i + 2] + n, 0, 255);
    }
    ctx.putImageData(img, 0, 0);
  }

  ctx.restore();
}

export function encodeGradientShareUrl(state) {
  const payload = {
    t: state.type,
    a: state.angle,
    cx: state.centerX,
    cy: state.centerY,
    rs: state.radialShape,
    rz: state.radialSize,
    wi: state.warpIntensity,
    ws: state.warpSize,
    ni: state.noiseIntensity,
    sm: state.smoothness,
    sd: state.seed,
    sh: state.shape,
    cw: state.canvasWidth,
    ch: state.canvasHeight,
    bg: state.bgColor,
    tr: state.transparent ? 1 : 0,
    rx: state.cornerRadius,
    st: state.stops,
    pt: state.points
  };
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  return `${location.origin}${location.pathname}#gradient?g=${encodeURIComponent(encoded)}`;
}

export function decodeGradientShareUrl(hash) {
  const qIdx = String(hash || '').indexOf('?');
  if (qIdx === -1) return null;
  const params = new URLSearchParams(hash.slice(qIdx + 1));
  const raw = params.get('g');
  if (!raw) return null;
  try {
    const p = JSON.parse(decodeURIComponent(escape(atob(decodeURIComponent(raw)))));
    return {
      type: ['linear', 'radial', 'conic', 'warp', 'mesh'].includes(p.t) ? p.t : 'warp',
      angle: Number.isFinite(p.a) ? p.a : 135,
      centerX: Number.isFinite(p.cx) ? p.cx : 50,
      centerY: Number.isFinite(p.cy) ? p.cy : 50,
      radialShape: p.rs || 'ellipse',
      radialSize: p.rz || 'farthest-corner',
      warpIntensity: Number.isFinite(p.wi) ? p.wi : 42,
      warpSize: Number.isFinite(p.ws) ? p.ws : 48,
      noiseIntensity: Number.isFinite(p.ni) ? p.ni : 12,
      smoothness: Number.isFinite(p.sm) ? p.sm : 75,
      seed: Number.isFinite(p.sd) ? p.sd : 1,
      shape: p.sh || 'none',
      canvasWidth: Number.isFinite(p.cw) ? p.cw : 1200,
      canvasHeight: Number.isFinite(p.ch) ? p.ch : 800,
      bgColor: normalizeHex(p.bg) || '#171717',
      transparent: Boolean(p.tr),
      cornerRadius: Number.isFinite(p.rx) ? p.rx : 16,
      stops: Array.isArray(p.st) && p.st.length >= 2 ? p.st : null,
      points: Array.isArray(p.pt) && p.pt.length >= 2 ? p.pt : null
    };
  } catch {
    return null;
  }
}
