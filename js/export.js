import { normalizeHex, hexToRgb, rgbToHsl, colorName, colorFormats } from './color.js';

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

export function safeFileName(name) {
  return String(name || 'lumichrome-palette')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'lumichrome-palette';
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function palettePrompt(colors, name = 'Untitled palette') {
  const rows = colors.map((c, i) => {
    const f = colorFormats(c);
    return `${i + 1}. ${f.HEX} — ${colorName(c)}; ${f.RGB}; ${f.HSL}; ${f.OKLCH}`;
  }).join('\n');
  return `Create a coherent visual design using this color palette: ${name}.\n\nCOLOR SPECIMENS\n${rows}\n\nTreat the first colors as the primary visual anchors unless a different role is more appropriate. Assign practical roles such as primary, secondary, accent, surface, background and text. Preserve the supplied color values exactly. Check text/background contrast before using combinations for small text. Do not invent additional brand colors. Explain any proposed tint, shade or opacity variants separately from the original palette.`;
}

export function generateCodeSnippet(codeType, colors, colorFormat = 'HEX', name = 'lumichrome-palette') {
  const clean = (colors || []).map(c => normalizeHex(typeof c === 'string' ? c : c.hex)).filter(Boolean);
  if (!clean.length) return '';
  const vals = clean.map(c => colorFormats(c)[colorFormat] || c);

  if (codeType === 'css') {
    return ':root {\n' + vals.map((v, i) => `  --lumi-color-${i + 1}: ${v};`).join('\n') + '\n}';
  }
  if (codeType === 'tailwind4') {
    return '@theme {\n' + vals.map((v, i) => `  --color-lumi-${i + 1}: ${v};`).join('\n') + '\n}';
  }
  if (codeType === 'tailwind3') {
    return `// LUMICHROME: ${name}\nexport default {\n  theme: {\n    extend: {\n      colors: {\n${vals.map((v, i) => `        'lumi-${i + 1}': '${v}',`).join('\n')}\n      }\n    }\n  }\n};`;
  }
  if (codeType === 'scss') {
    return `// LUMICHROME: ${name}\n` + vals.map((v, i) => `$lumi-color-${i + 1}: ${v};`).join('\n');
  }
  if (codeType === 'tokens') {
    const tokens = Object.fromEntries(vals.map((v, i) => [`color-${i + 1}`, { $value: v, $type: 'color', $description: colorName(clean[i]) }]));
    return JSON.stringify({ lumichrome: tokens }, null, 2);
  }
  return JSON.stringify({
    name,
    format: colorFormat,
    colors: vals.map((v, i) => ({ index: i + 1, name: colorName(clean[i]), value: v }))
  }, null, 2);
}

export function buildExportAsset(format, colors, name = 'lumichrome-palette') {
  const clean = (colors || []).map(c => normalizeHex(typeof c === 'string' ? c : c.hex)).filter(Boolean);
  if (!clean.length) return null;

  const file = safeFileName(name);
  const date = new Date().toISOString();
  const json = {
    name,
    colors: clean.map((hex, index) => ({ index: index + 1, name: colorName(hex), ...colorFormats(hex) })),
    created: date,
    source: 'LUMICHROME'
  };
  const textRows = clean.map((c, i) => {
    const f = colorFormats(c);
    return `${String(i + 1).padStart(2, '0')}  ${c}  ${colorName(c)}  |  ${f.RGB}  |  ${f.HSL}  |  ${f.OKLCH}`;
  }).join('\n');

  const makeText = (content, mime, ext) => ({
    kind: 'text',
    text: content,
    filename: `${file}${ext}`,
    getBlob: async () => new Blob([content], { type: mime })
  });

  if (format === 'json') return makeText(JSON.stringify(json, null, 2), 'application/json', '.json');
  if (format === 'tokens') {
    const tokens = Object.fromEntries(clean.map((c, i) => [`color-${i + 1}`, { $value: c, $type: 'color', $description: colorName(c) }]));
    return makeText(JSON.stringify({ lumichrome: tokens }, null, 2), 'application/json', '.tokens.json');
  }
  if (format === 'css') {
    const css = ':root {\n' + clean.map((c, i) => {
      const f = colorFormats(c);
      return `  --lumi-color-${i + 1}: ${f.HEX};\n  --lumi-color-${i + 1}-rgb: ${f.RGB};\n  --lumi-color-${i + 1}-hsl: ${f.HSL};\n  --lumi-color-${i + 1}-oklch: ${f.OKLCH};`;
    }).join('\n') + '\n}\n';
    return makeText(css, 'text/css', '.css');
  }
  if (format === 'scss') {
    const scss = `// LUMICHROME / ${name}\n` + clean.map((c, i) => `$lumi-color-${i + 1}: ${c}; // ${colorName(c)}`).join('\n') + '\n';
    return makeText(scss, 'text/x-scss', '.scss');
  }
  if (format === 'tailwind') {
    const config = `// LUMICHROME palette: ${name}\nexport default {\n  theme: {\n    extend: {\n      colors: {\n${clean.map((c, i) => `        'lumi-${i + 1}': '${c}',`).join('\n')}\n      }\n    }\n  }\n};\n`;
    return makeText(config, 'text/javascript', '.tailwind.js');
  }
  if (format === 'html') {
    const html = `<!-- LUMICHROME / ${escapeHtml(name)} -->\n<div class="lumi-palette">\n${clean.map(c => {
      const f = colorFormats(c);
      return `  <article class="lumi-swatch" style="background:${c};color:${rgbToHsl(hexToRgb(c)).l < 56 ? '#fff' : '#171717'}"><strong>${c}</strong><span>${colorName(c)}</span><small>${f.RGB}</small><small>${f.HSL}</small><small>${f.OKLCH}</small></article>`;
    }).join('\n')}\n</div>\n<style>.lumi-palette{display:grid;grid-template-columns:repeat(${clean.length},minmax(100px,1fr));font:14px/1.4 system-ui}.lumi-swatch{min-height:190px;padding:16px;display:flex;flex-direction:column;justify-content:end;gap:4px}.lumi-swatch strong,.lumi-swatch small{font-family:monospace}.lumi-swatch small{font-size:10px}</style>`;
    return makeText(html, 'text/html', '.html');
  }
  if (format === 'txt') return makeText(`LUMICHROME / ${name}\n${textRows}\n`, 'text/plain', '.txt');
  if (format === 'prompt') return makeText(palettePrompt(clean, name), 'text/plain', '-ai-prompt.txt');
  if (format === 'svg') {
    const w = 1400, h = 520, sw = w / clean.length;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#F5F3ED"/>${clean.map((c, i) => `<rect x="${i * sw}" y="0" width="${sw + 1}" height="${h}" fill="${c}"/><text x="${i * sw + 22}" y="${h - 62}" font-family="Arial,sans-serif" font-size="26" font-weight="700" fill="${rgbToHsl(hexToRgb(c)).l < 56 ? '#FFFFFF' : '#171717'}">${c}</text><text x="${i * sw + 22}" y="${h - 30}" font-family="Arial,sans-serif" font-size="15" fill="${rgbToHsl(hexToRgb(c)).l < 56 ? '#FFFFFF' : '#171717'}">${escapeHtml(colorName(c))}</text>`).join('')}</svg>`;
    return {
      kind: 'svg',
      text: svg,
      filename: `${file}.svg`,
      getBlob: async () => new Blob([svg], { type: 'image/svg+xml' })
    };
  }
  if (['png', 'jpg', 'jpeg', 'webp'].includes(format)) {
    const mime = format === 'jpg' || format === 'jpeg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
    const ext = '.' + (format === 'jpeg' ? 'jpg' : format);
    return {
      kind: 'image',
      filename: `${file}${ext}`,
      getBlob: () => new Promise(resolve => {
        const canvas = document.createElement('canvas');
        canvas.width = 1800; canvas.height = 720;
        const ctx = canvas.getContext('2d'), sw = canvas.width / clean.length;
        clean.forEach((c, i) => {
          ctx.fillStyle = c; ctx.fillRect(i * sw, 0, Math.ceil(sw) + 1, canvas.height);
          const dark = rgbToHsl(hexToRgb(c)).l < 56;
          ctx.fillStyle = dark ? '#fff' : '#171717';
          ctx.font = '600 30px Arial'; ctx.fillText(c, i * sw + 26, canvas.height - 62);
          ctx.font = '20px Arial'; ctx.fillText(colorName(c), i * sw + 26, canvas.height - 28);
        });
        canvas.toBlob(blob => resolve(blob), mime, 0.94);
      })
    };
  }
  return null;
}

export async function exportPalette(format, colors, name = 'lumichrome-palette', notify = () => {}) {
  const asset = buildExportAsset(format, colors, name);
  if (!asset) return notify('No colors to export.');
  const blob = await asset.getBlob();
  if (!blob) return notify('This image format is not supported by your browser.');
  downloadBlob(blob, asset.filename);
}
