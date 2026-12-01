/* ============================================================
   LUMICHROME — Color Learning Lab (11 Interactive Topics)
   ============================================================ */

export const LEARNING_TOPICS = [
  {
    id: 'rgb',
    num: '01',
    title: 'RGB Color System',
    subtitle: 'Screens build color by combining red, green, and blue light.',
    points: [
      'RGB is an additive color system.',
      'Screens create colors using light.',
      'Maximum RGB values (255, 255, 255) produce white.',
      'Zero RGB values (0, 0, 0) produce black.'
    ]
  },
  {
    id: 'cmyk',
    num: '02',
    title: 'CMYK Color System',
    subtitle: 'Printing uses ink on paper, flipping from emitted light to absorbed light.',
    points: [
      'CMYK is used for physical printing.',
      'CMYK works by absorbing light with ink.',
      'White is usually the paper itself (0% ink).',
      'Black (K) is added because CMY alone cannot create deep neutral black.'
    ]
  },
  {
    id: 'hsl-hsv',
    num: '03',
    title: 'HSL vs HSV',
    subtitle: 'Both describe color with hue and saturation, but their brightness models behave differently.',
    points: [
      'HSL uses Lightness (0% black, 50% pure, 100% white).',
      'HSV uses Value / Brightness (0% black, 100% full intensity).',
      'Identical numeric inputs behave differently in both systems.',
      'Designers pick HSL for CSS/tints and HSV for color pickers.'
    ]
  },
  {
    id: 'hue',
    num: '04',
    title: 'Hue',
    subtitle: 'Hue is the color family: red, yellow, green, blue, and everything between.',
    points: [
      'Hue changes the actual color identity around 0°–360°.',
      'Moving from red to blue means hue angle is changing.',
      'Hue alone does not control brightness.',
      'Hue alone does not control color intensity.'
    ]
  },
  {
    id: 'saturation',
    num: '05',
    title: 'Saturation',
    subtitle: 'Saturation controls how colorful, vivid, or muted a color feels.',
    points: [
      'High saturation creates rich, vivid colors.',
      'Low saturation removes chromatic intensity.',
      'Zero saturation becomes neutral grayscale.',
      'Saturation does not change the underlying hue family.'
    ]
  },
  {
    id: 'lightness',
    num: '06',
    title: 'Lightness',
    subtitle: 'Lightness controls how dark or bright a color appears from black to white.',
    points: [
      '0% Lightness always collapses to pure black.',
      '100% Lightness always washes out to pure white.',
      '50% HSL lightness is pure hue—yet yellow looks brighter than blue.',
      'OKLCH L aligns lightness closely with human vision.'
    ]
  },
  {
    id: 'scales',
    num: '07',
    title: 'Scales',
    subtitle: 'Perceptual 50–900 color ramps preserve hue identity across light and dark UI surfaces.',
    points: [
      'Scales turn one brand color into a full UI system.',
      'OKLCH keeps tonal steps evenly spaced to the eye.',
      'Chroma tapers near white and black to avoid neon clipping.',
      'Semantic tokens map scale steps to backgrounds, borders, and text.'
    ]
  },
  {
    id: 'contrast',
    num: '08',
    title: 'Contrast',
    subtitle: 'Readability depends on relative luminance difference, not hue difference.',
    points: [
      'WCAG AA requires 4.5:1 for normal text.',
      'WCAG AA requires 3.0:1 for large text and UI controls.',
      'WCAG AAA targets 7.0:1 for enhanced readability.',
      'Two saturated colors can clash while failing contrast.'
    ]
  },
  {
    id: 'simulator',
    num: '09',
    title: 'Simulator',
    subtitle: 'Color vision deficiency alters cone sensitivity—making luminance contrast essential.',
    points: [
      'Protanopia reduces sensitivity to red (L-cone) wavelengths.',
      'Deuteranopia reduces sensitivity to green (M-cone) wavelengths.',
      'Tritanopia affects blue-yellow (S-cone) discrimination.',
      'Never rely on color alone to communicate status or errors.'
    ]
  },
  {
    id: 'gamut',
    num: '10',
    title: 'Gamut',
    subtitle: 'A color gamut is the range of colors a display or printer can physically reproduce.',
    points: [
      'sRGB is the standard web gamut; Display P3 is ~25% larger.',
      'High-chroma OKLCH colors can fall outside sRGB.',
      'Gamut mapping reduces chroma while preserving lightness and hue.',
      'Print CMYK has a smaller gamut than emitted RGB light.'
    ]
  },
  {
    id: 'bitdepth',
    num: '11',
    title: 'Bit Depth',
    subtitle: 'Bit depth determines how many discrete steps exist per color channel.',
    points: [
      '8-bit per channel (24-bit RGB) gives 256 steps per channel (16.7M colors).',
      'Lower bit depth reduces steps, causing visible gradient banding.',
      '10-bit or 16-bit workflows eliminate subtle sky and shadow banding.',
      'Dithering trades fine noise for smoother perceived transitions.'
    ]
  }
];
