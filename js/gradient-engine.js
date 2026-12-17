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

  let maskDef = '';
  let maskAttr = '';
  if (state.shape === 'circle') {
    const r = Math.min(w, h) * 0.44;
    maskDef = `\n  <clipPath id="lumiMask"><circle cx="${w / 2}" cy="${h / 2}" r="${r.toFixed(1)}"/></clipPath>`;
    maskAttr = ' clip-path="url(#lumiMask)"';
  } else if (state.shape === 'ellipse') {
    maskDef = `\n  <clipPath id="lumiMask"><ellipse cx="${w / 2}" cy="${h / 2}" rx="${(w * 0.46).toFixed(1)}" ry="${(h * 0.4).toFixed(1)}"/></clipPath>`;
    maskAttr = ' clip-path="url(#lumiMask)"';
  } else if (state.shape === 'blob') {
    const d = buildBlobSvgPath(w, h, state);
    maskDef = `\n  <clipPath id="lumiMask"><path d="${d}"/></clipPath>`;
    maskAttr = ' clip-path="url(#lumiMask)"';
  }

  const noiseOpacity = clamp((state.noiseIntensity ?? 0) / 100, 0, 0.45);
  const noiseDef = noiseOpacity > 0
    ? `\n  <filter id="lumiNoise"><feTurbulence type="fractalNoise" baseFrequency="${(0.4 + (state.noiseScale ?? 50) / 100).toFixed(2)}" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`
    : '';
  const noiseRect = noiseOpacity > 0
    ? `\n  <rect width="${w}" height="${h}" rx="${rx}" filter="url(#lumiNoise)" opacity="${noiseOpacity.toFixed(2)}" style="mix-blend-mode:overlay"/>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n<defs>\n${defs}${maskDef}${noiseDef}\n</defs>\n<g${maskAttr}>\n${fillBody}${noiseRect}\n</g>\n</svg>`;
}

function getBlobVertices(w, h, state) {
  const cx = w / 2, cy = h / 2;
  const baseR = Math.min(w, h) * 0.41;
  const lobes = Math.round(clamp(Number(state.blobComplexity) || 5, 3, 12));
  const irreg = clamp((Number(state.blobIrregularity) ?? 35) / 100, 0, 1) * 0.34;
  const seed = Number(state.seed) || 7;
  const pts = [];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    const n = (hash2(i * 1.7, seed * 0.9, seed) - 0.5) * 2;
    const r = baseR * (1 + n * irreg + 0.08 * Math.sin(a * 2 + seed));
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

function traceBlobCanvasPath(ctx, w, h, state) {
  const pts = getBlobVertices(w, h, state);
  const smooth = clamp((Number(state.blobSmoothness) ?? 70) / 100, 0.05, 1);
  const n = pts.length;
  ctx.beginPath();
  if (smooth < 0.2) {
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    return;
  }
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  let prev = mid(pts[n - 1], pts[0]);
  ctx.moveTo(prev.x, prev.y);
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const next = pts[(i + 1) % n];
    const m = mid(p, next);
    const cpX = p.x * smooth + ((prev.x + m.x) / 2) * (1 - smooth);
    const cpY = p.y * smooth + ((prev.y + m.y) / 2) * (1 - smooth);
    ctx.quadraticCurveTo(cpX, cpY, m.x, m.y);
    prev = m;
  }
  ctx.closePath();
}

function buildBlobSvgPath(w, h, state) {
  const pts = getBlobVertices(w, h, state);
  const smooth = clamp((Number(state.blobSmoothness) ?? 70) / 100, 0.05, 1);
  const n = pts.length;
  if (smooth < 0.2) {
    return pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') + ' Z';
  }
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const start = mid(pts[n - 1], pts[0]);
  let d = `M${start.x.toFixed(1)},${start.y.toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const next = pts[(i + 1) % n];
    const m = mid(p, next);
    d += ` Q${p.x.toFixed(1)},${p.y.toFixed(1)} ${m.x.toFixed(1)},${m.y.toFixed(1)}`;
  }
  return d + ' Z';
}

function fbmNoise2D(x, y, seed) {
  let val = 0, amp = 0.5, freq = 1;
  for (let o = 0; o < 3; o++) {
    val += amp * smoothNoise2D(x * freq, y * freq, seed + o * 13);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

function worley2D(x, y, seed) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let d1 = 9, d2 = 9;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx, cy = iy + dy;
      const px = cx + hash2(cx, cy, seed);
      const py = cy + hash2(cx + 19.3, cy + 7.1, seed + 5);
      const d = Math.hypot(px - x, py - y);
      if (d < d1) { d2 = d1; d1 = d; }
      else if (d < d2) { d2 = d; }
    }
  }
  return { f1: clamp(d1, 0, 1.4), f2: clamp(d2, 0, 1.8) };
}

function computeWarpOffset(shape, nx, ny, freq, amt, seed) {
  if (amt <= 0 || shape === 'flat') return [0, 0];
  const x = nx * freq, y = ny * freq;
  switch (shape) {
    case 'circular': {
      const dx = nx - 0.5, dy = ny - 0.5;
      const r = Math.hypot(dx, dy) + 1e-4;
      const sw = Math.sin(r * freq * 3.1 + seed) * amt * 0.45;
      return [(-dy / r) * sw + (dx / r) * sw * 0.35, (dx / r) * sw + (dy / r) * sw * 0.35];
    }
    case 'oval': {
      const dx = (nx - 0.5) * 1.45, dy = (ny - 0.5) * 0.85;
      const r = Math.hypot(dx, dy) + 1e-4;
      const sw = Math.cos(r * freq * 2.8 + seed) * amt * 0.45;
      return [(dx / r) * sw, (dy / r) * sw];
    }
    case 'value': {
      const a = hash2(Math.floor(x * 1.4), Math.floor(y * 1.4), seed) - 0.5;
      const b = hash2(Math.floor(x * 1.4) + 7, Math.floor(y * 1.4) + 3, seed + 9) - 0.5;
      return [a * amt * 0.7, b * amt * 0.7];
    }
    case 'worley': {
      const w = worley2D(x * 0.95, y * 0.95, seed);
      return [(w.f1 - 0.45) * amt * 0.9, (w.f2 - w.f1 - 0.25) * amt * 0.9];
    }
    case 'voronoi': {
      const w = worley2D(x * 1.15, y * 1.15, seed + 11);
      const cell = Math.floor(w.f1 * 6) / 6 - 0.3;
      return [cell * amt * 0.85, (w.f2 - 0.6) * amt * 0.85];
    }
    case 'fbm': {
      const n1 = fbmNoise2D(x, y, seed) - 0.5;
      const n2 = fbmNoise2D(x + 4.3, y + 1.9, seed + 23) - 0.5;
      return [n1 * amt * 1.15, n2 * amt * 1.15];
    }
    case 'domain': {
      const wx = fbmNoise2D(x, y, seed) - 0.5;
      const wy = fbmNoise2D(x + 3.1, y + 7.4, seed + 19) - 0.5;
      const n1 = fbmNoise2D(x + wx * 2.2, y + wy * 2.2, seed + 41) - 0.5;
      const n2 = fbmNoise2D(x + wy * 2.2, y + wx * 2.2, seed + 59) - 0.5;
      return [n1 * amt * 1.25, n2 * amt * 1.25];
    }
    case 'waves': {
      const w1 = Math.sin(y * Math.PI * 1.4 + Math.cos(x * 1.2 + seed)) * amt * 0.42;
      const w2 = Math.cos(x * Math.PI * 1.2 + seed * 0.5) * amt * 0.34;
      return [w1, w2];
    }
    case 'smooth': {
      const n1 = smoothNoise2D(x * 0.65, y * 0.65, seed) - 0.5;
      const n2 = smoothNoise2D(x * 0.65 + 4.1, y * 0.65 + 2.7, seed + 13) - 0.5;
      return [n1 * amt * 0.9, n2 * amt * 0.9];
    }
    case 'rows':
      return [Math.sin(ny * freq * 3.8 + seed) * amt * 0.5, 0];
    case 'columns':
      return [0, Math.sin(nx * freq * 3.8 + seed) * amt * 0.5];
    case 'gravity': {
      const dx = nx - 0.5, dy = ny - 0.5;
      const pull = Math.exp(-(dx * dx + dy * dy) * 3.5) * amt * 0.65;
      return [-dx * pull, -dy * pull + amt * 0.14];
    }
    case 'simplex':
    default: {
      const n1 = smoothNoise2D(x + y * 0.366, y - x * 0.366, seed) - 0.5;
      const n2 = smoothNoise2D(x + 5.2 - y * 0.366, y + 1.3 + x * 0.366, seed + 17) - 0.5;
      return [n1 * amt, n2 * amt];
    }
  }
}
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

export function renderGradientToCanvas(canvas, state, { maxDim = null, forJpg = false } = {}) {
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
  if (forJpg) {
    ctx.fillStyle = state.bgColor || '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
  }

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
    const warpShape = state.warpShape || 'simplex';
    const warpAmt = isWarp && warpShape !== 'flat' ? (state.warpIntensity ?? 45) / 100 * 0.48 : 0;
    const warpFreq = isWarp ? 1.5 + ((state.warpSize ?? 45) / 100) * 4.5 : 1;
    const power = 1.6 + ((100 - (state.smoothness ?? 75)) / 100) * 2.4;
    const seed = Number(state.seed) || 1;

    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const tctx = tmp.getContext('2d');
    const img = tctx.createImageData(w, h);
    const data = img.data;

    for (let py = 0; py < h; py++) {
      const ny = py / h;
      for (let px = 0; px < w; px++) {
        const nx = px / w;
        let sx = nx, sy = ny;
        if (isWarp && warpAmt > 0) {
          const [ox, oy] = computeWarpOffset(warpShape, nx, ny, warpFreq, warpAmt, seed);
          sx += ox;
          sy += oy;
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
        data[idx] = rSum / wTotal;
        data[idx + 1] = gSum / wTotal;
        data[idx + 2] = bSum / wTotal;
        data[idx + 3] = Math.round(clamp(aSum / wTotal, 0, 1) * 255);
      }
    }
    tctx.putImageData(img, 0, 0);
    ctx.drawImage(tmp, 0, 0);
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
      traceBlobCanvasPath(ctx, w, h, state);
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
    pr: state.preset || 'simple',
    ws_sh: state.warpShape || 'simplex',
    a: state.angle,
    cx: state.centerX,
    cy: state.centerY,
    rs: state.radialShape,
    rz: state.radialSize,
    wi: state.warpIntensity,
    ws: state.warpSize,
    ni: state.noiseIntensity,
    ns: state.noiseScale ?? 50,
    sm: state.smoothness,
    sd: state.seed,
    sh: state.shape,
    bc: state.blobComplexity ?? 5,
    bs: state.blobSmoothness ?? 70,
    bi: state.blobIrregularity ?? 35,
    cw: state.canvasWidth,
    ch: state.canvasHeight,
    bg: state.bgColor,
    tr: state.transparent ? 1 : 0,
    rx: state.cornerRadius,
    rp: state.repeating ? 1 : 0,
    al: state.aspectLocked ? 1 : 0,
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
      preset: p.pr || 'simple',
      warpShape: p.ws_sh || 'simplex',
      angle: Number.isFinite(p.a) ? p.a : 135,
      centerX: Number.isFinite(p.cx) ? p.cx : 50,
      centerY: Number.isFinite(p.cy) ? p.cy : 50,
      radialShape: p.rs || 'ellipse',
      radialSize: p.rz || 'farthest-corner',
      warpIntensity: Number.isFinite(p.wi) ? p.wi : 42,
      warpSize: Number.isFinite(p.ws) ? p.ws : 48,
      noiseIntensity: Number.isFinite(p.ni) ? p.ni : 0,
      noiseScale: Number.isFinite(p.ns) ? p.ns : 50,
      smoothness: Number.isFinite(p.sm) ? p.sm : 75,
      seed: Number.isFinite(p.sd) ? p.sd : 1,
      shape: p.sh || 'none',
      blobComplexity: Number.isFinite(p.bc) ? p.bc : 5,
      blobSmoothness: Number.isFinite(p.bs) ? p.bs : 70,
      blobIrregularity: Number.isFinite(p.bi) ? p.bi : 35,
      canvasWidth: Number.isFinite(p.cw) ? p.cw : 1200,
      canvasHeight: Number.isFinite(p.ch) ? p.ch : 800,
      bgColor: normalizeHex(p.bg) || '#171717',
      transparent: Boolean(p.tr),
      cornerRadius: Number.isFinite(p.rx) ? p.rx : 16,
      repeating: Boolean(p.rp),
      aspectLocked: p.al !== undefined ? Boolean(p.al) : true,
      stops: Array.isArray(p.st) && p.st.length >= 2 ? p.st : null,
      points: Array.isArray(p.pt) && p.pt.length >= 2 ? p.pt : null
    };
  } catch {
    return null;
  }
}
