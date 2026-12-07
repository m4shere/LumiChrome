/* ============================================================
   LUMICHROME — Color Reference & Knowledge Base Articles
   ------------------------------------------------------------
   HOW TO ADD OR EDIT CONTENT EASILY:
   Each article uses a plain `body` template string:
     ## Heading          -> Section heading
     ### Subheading      -> Sub-section heading
     - Bullet item       -> Bulleted list
     > Callout note      -> Highlighted callout box
     ```formula```       -> Code / formula block
     **bold** / `code`   -> Inline bold and monospace code
   ============================================================ */

export const KNOWLEDGE_ARTICLES = [
  {
    id: 'delta-e',
    title: 'Delta-E (ΔE): Measuring Perceptual Color Difference',
    shortTitle: 'Delta-E (ΔE)',
    category: 'COLOR SCIENCE',
    readTime: '6 min read',
    toolRoute: '#science',
    toolLabel: 'Open Delta-E Calculator ↗',
    summary: 'Delta-E (ΔE) measures the perceptual distance between two colors as seen by the human eye. Below 1.0 is virtually invisible; 2.0–10.0 is noticeable at a glance.',
    lead: 'Two HEX codes can differ by the exact same RGB numbers yet look either identical or completely different to a human observer. Delta-E (ΔE) solves this by quantifying visual difference in perceptually uniform color space.',
    body: `
## Why RGB Distance Fails
If you measure straight-line (Euclidean) distance in sRGB between two colors, the math does not match human vision. Human retinas contain L, M, and S cones with overlapping sensitivities—we are extraordinarily sensitive to tiny shifts in **neutrals and greens**, while much more forgiving of equal numerical shifts in **deep blues**.

To fix this, the International Commission on Illumination (CIE) created **CIELAB (L\\*a\\*b\\*)** in 1976, followed by improved difference formulas (**CIE94**, **CIEDE2000**) and modern uniform spaces such as **OKLab**.

## The Three Major ΔE Formulas

### 1. CIE76 (ΔE*₇₆)
CIE76 is the original Euclidean distance in CIELAB space:
\`\`\`ΔE₇₆ = √( (L₂* - L₁*)² + (a₂* - a₁*)² + (b₂* - b₁*)² )\`\`\`
It is fast and intuitive, though it tends to overestimate differences in high-chroma blues, reds, and oranges because CIELAB is not perfectly uniform in saturated regions.

### 2. CIEDE2000 (ΔE*₀₀)
CIEDE2000 is the current **ISO/CIE industry standard** for print production, automotive paint, textiles, and strict brand identity QA. It corrects CIELAB non-uniformities using perceptual weighting functions for Lightness (S_L), Chroma (S_C), Hue (S_H), and an interactive rotation term (R_T) specifically for the blue region.
\`\`\`ΔE₀₀ = √[ (ΔL′/S_L)² + (ΔC′/S_C)² + (ΔH′/S_H)² + R_T(ΔC′/S_C)(ΔH′/S_H) ]\`\`\`

### 3. OKLab ΔE
Created by Björn Ottosson (2020), OKLab models cone responses and opponent color channels more cleanly than CIELAB. Multiplying Euclidean OKLab distance by 100 yields a clean perceptual scale ideal for **UI contrast separation**, **color-blindness checks**, and **palette diversity ranking**.

## Perceptual Threshold Reference
- **< 1.0 (Imperceptible):** Not perceptible by human eyes under normal viewing conditions.
- **1.0 – 2.0 (Close Observation):** Perceptible only when placed side-by-side by a trained observer.
- **2.0 – 10.0 (Perceptible at a Glance):** Clearly distinct shades; typical tolerance ceiling for commercial print and digital brand tokens.
- **11.0 – 49.0 (Similar Family):** Colors appear more similar than opposite (same chromatic neighborhood).
- **50.0 – 100.0 (Opposite / Distinct):** Completely different colors across hue and lightness.

> Practical Tip: When testing a palette for Color Vision Deficiency (CVD), aim for **ΔE ≥ 10** between adjacent data-viz or status swatches after simulation so categories never merge.
`
  },
  {
    id: 'oklch',
    title: 'OKLCH: Perceptual Lightness, Chroma & Hue',
    shortTitle: 'OKLCH',
    category: 'COLOR MODELS',
    readTime: '6 min read',
    toolRoute: '#generator',
    toolLabel: 'Try OKLCH in Palette Generator ↗',
    summary: 'OKLCH represents colors by Perceptual Lightness (L), Chroma (C), and Hue (H). Unlike HSL, changing hue in OKLCH preserves perceived brightness.',
    lead: 'HSL is easy to understand, but it lies about brightness: hsl(60 100% 50%) yellow looks blindingly bright, while hsl(240 100% 50%) blue looks dark. OKLCH aligns the math with how human eyes actually perceive brightness.',
    body: `
## The Problem with HSL
In HSL, "Lightness 50%" is purely an algebraic midpoint between RGB channels—it ignores the fact that green and yellow light stimulate human luminance perception far more strongly than blue light. As a result, rotating Hue in HSL causes wild jumps in contrast and readability.

## The Three Axes of OKLCH
\`\`\`oklch(62.8% 0.214 259.1)\`\`\`
- **L — Perceptual Lightness (0% to 100%):** 0% is pure black, 100% is pure white. Two colors with the same \`L\` value look equally bright across every hue.
- **C — Chroma (0 to ~0.37):** Colorfulness or vividness. \`0\` is a pure neutral grey; vivid sRGB hues typically peak between \`0.18\` and \`0.32\`, while Display P3 can reach even higher.
- **H — Hue Angle (0° to 360°):** Position around the perceptual wheel (pink/red ~20°, orange ~55°, yellow ~100°, green ~145°, cyan ~195°, blue ~260°, violet ~305°).

## Why Design Systems Use OKLCH
- **Predictable WCAG Contrast:** If a \`500\` blue button passes 4.5:1 against white, a \`500\` teal or purple at the same OKLCH Lightness will have nearly identical contrast.
- **Consistent 50–950 Scales:** Stepwise \`L\` progressions feel visually even from tint to shade without sudden dark patches.
- **Wide-Gamut Ready:** OKLCH natively expresses Display P3 and Rec. 2020 colors in CSS Color Level 4.

> Note: Because the sRGB gamut is an irregular slice inside OKLCH, high-chroma values at very light or very dark \`L\` must be gamut-mapped back into sRGB for standard monitors.
`
  },
  {
    id: 'oklab',
    title: 'OKLab & Uniform Color Interpolation',
    shortTitle: 'OKLab',
    category: 'COLOR SCIENCE',
    readTime: '5 min read',
    toolRoute: '#blender',
    toolLabel: 'Compare Mixing in Colour Mixer ↗',
    summary: 'OKLab is a Cartesian perceptual color space (L, a, b) built for smooth gradients and blending without the muddy grey mid-tones of sRGB.',
    lead: 'Have you ever created a linear gradient from pure blue to pure yellow in CSS and noticed an ugly grey-brown band in the middle? That happens because standard sRGB interpolation blends gamma-encoded numbers rather than perceptual light.',
    body: `
## How OKLab Works Under the Hood
Developed by Björn Ottosson in 2020, OKLab converts sRGB to linear light, transforms to approximate **LMS cone responses**, applies a cube-root compression (matching human nonlinear brightness sensitivity), and maps into three orthogonal axes:
- **L:** Perceptual lightness (\`0\` black to \`1\` white)
- **a:** Green (negative) to Red/Magenta (positive)
- **b:** Blue (negative) to Yellow (positive)
\`\`\`oklab(0.65 -0.11 0.09)\`\`\`

## OKLab vs OKLCH vs sRGB Mixing
- **sRGB Mixing:** Fast, legacy default—frequently produces dark, desaturated "dead zones" between complementary colors.
- **OKLab Mixing:** Interpolates in a straight line through perceptual space, keeping lightness smooth and avoiding muddy artifacts.
- **OKLCH Mixing:** Interpolates polar Hue (\`H\`), Chroma (\`C\`), and Lightness (\`L\`), traveling around the color wheel for vibrant rainbow-like transitions.

> Use **OKLab** for clean UI hover/surface blends and **OKLCH** when you want expressive, hue-sweeping editorial gradients.
`
  },
  {
    id: 'wcag',
    title: 'WCAG Contrast, Luminance & Accessible Typography',
    shortTitle: 'WCAG Contrast',
    category: 'ACCESSIBILITY',
    readTime: '5 min read',
    toolRoute: '#contrast',
    toolLabel: 'Open Contrast Checker ↗',
    summary: 'WCAG contrast ratio (1:1 to 21:1) compares relative luminance between foreground and background. Normal text requires 4.5:1 (AA) or 7:1 (AAA).',
    lead: 'Readable typography relies overwhelmingly on luminance contrast—not hue difference. Saturated red text on a saturated green background can look vibrant yet be nearly impossible to read.',
    body: `
## Relative Luminance & Ratio Formula
WCAG 2.x linearizes sRGB channels and weights them according to human photopic sensitivity (green contributes ~71.5%, red ~21.3%, blue ~7.2%):
\`\`\`L = 0.2126·R + 0.7152·G + 0.0722·B\`\`\`
\`\`\`Contrast Ratio = (L_lighter + 0.05) / (L_darker + 0.05)\`\`\`

## Compliance Thresholds
- **AA Normal Text (< 18pt / < 14pt bold):** Minimum **4.5 : 1**
- **AA Large Text (≥ 18pt or ≥ 14pt bold):** Minimum **3.0 : 1**
- **AAA Normal Text:** Enhanced **7.0 : 1**
- **AAA Large Text:** Enhanced **4.5 : 1**
- **UI Components & Icons:** Minimum **3.0 : 1** against adjacent background

> Tip: Pure \`#000000\` on \`#FFFFFF\` (21:1) can feel harsh on OLED screens. Off-black (\`#141518\`) on clean white or soft paper still achieves **18:1+**, well above AAA.
`
  },
  {
    id: 'cvd',
    title: 'Color Vision Deficiency (CVD) & Machado (2009)',
    shortTitle: 'CVD Simulation',
    category: 'ACCESSIBILITY',
    readTime: '5 min read',
    toolRoute: '#science',
    toolLabel: 'Test Palette in CVD Simulator ↗',
    summary: 'Color Vision Deficiency affects ~8% of men and ~0.5% of women. Simulating Protanopia, Deuteranopia, and Tritanopia prevents indistinguishable UI states.',
    lead: 'Around 300 million people worldwide experience Color Vision Deficiency. Designing solely with hue distinctions makes charts, form errors, and status badges unreadable for a large audience.',
    body: `
## The Four Main Categories
- **Protanopia (L-Cone Absent):** Severely reduced red sensitivity. Reds appear dark and can collapse into dark greens or browns.
- **Deuteranopia (M-Cone Absent):** The most common form (~6% of men). Red and green hues compress along a shared yellow–blue axis.
- **Tritanopia (S-Cone Absent):** Rare blue–yellow deficiency. Blues shift toward teal/cyan and yellows shift toward pink/rose.
- **Achromatopsia:** Complete absence of cone color discrimination; vision relies 100% on luminance contrast.

## How Machado (2009) Simulation Works
LumiChrome uses linearized sRGB transformation matrices from **Machado, Oliveira & Fernandes (2009)**, modeling physiological cone spectral shifts rather than naive RGB channel swapping.

> Best Practice: Never rely on color alone for meaning. Pair red/green states with distinct lightness (L), icons, patterns, or text labels.
`
  },
  {
    id: 'golden-angle',
    title: 'Golden Angle (137.508°) & Algorithmic Harmonies',
    shortTitle: 'Golden Angle',
    category: 'COLOR THEORY',
    readTime: '4 min read',
    toolRoute: '#generator',
    toolLabel: 'Generate with Golden Angle ↗',
    summary: 'The Golden Angle (137.508°) divides a circle by the golden ratio so successive hue steps never overlap or cluster, yielding balanced multi-color palettes.',
    lead: 'Geometric harmonies like Triadic (120°) or Square (90°) work well for 3–4 colors, but they quickly repeat if you need 6, 8, or 12 distinct colors. The Golden Angle solves this using nature’s phyllotaxis spiral.',
    body: `
## The Mathematics of 137.508°
Dividing 360° by the golden ratio φ² (where φ ≈ 1.6180339) yields approximately **137.507764°**:
\`\`\`H_i = (H₀ + i × 137.508°) mod 360°\`\`\`
Because 137.508°/360° is irrational, no two steps ever land on the exact same hue, and each new color automatically bisects the largest remaining gap on the color wheel.

## Best Uses
- **Data Visualization:** Categorical bar charts, maps, and tag clouds requiring 6–12 distinguishable hues.
- **Editorial & Generative Art:** Rich non-repetitive palettes anchored to a single base hue.
`
  },
  {
    id: 'hsl-hsv',
    title: 'HSL vs HSV (HSB) vs RGB Color Models',
    shortTitle: 'HSL vs HSV',
    category: 'COLOR MODELS',
    readTime: '5 min read',
    toolRoute: '#learning',
    toolLabel: 'Compare in Learning Lab ↗',
    summary: 'HSL places pure hues at 50% Lightness and white at 100%, while HSV/HSB places pure hues at 100% Value with 100% Saturation.',
    lead: 'Both HSL (Hue, Saturation, Lightness) and HSV/HSB (Hue, Saturation, Value/Brightness) reshape the RGB cube into a cylindrical coordinate system—but their brightness axes behave differently.',
    body: `
## Comparing the Top of the Cylinder
- **HSL:** \`L = 0%\` is black, \`L = 100%\` is white, and \`L = 50%\` is the pure saturated hue. Raising \`L\` above 50% washes any color toward white.
- **HSV / HSB:** \`V = 0%\` is black, while \`V = 100%, S = 100%\` is the pure hue, and \`V = 100%, S = 0%\` is white.

## When to Use Which
- **HSV** is standard for **2D color picker squares** (top-right = pure hue, top-left = white, bottom = black).
- **HSL** is intuitive for quick CSS tint/shade adjustments, though **OKLCH** is superior for perceptually uniform UI systems.
`
  },
  {
    id: 'gamut',
    title: 'Color Gamuts: sRGB, Display P3 & Gamut Mapping',
    shortTitle: 'Gamut Mapping',
    category: 'COLOR SCIENCE',
    readTime: '5 min read',
    toolRoute: '#learning',
    toolLabel: 'Explore Gamuts in Learning Lab ↗',
    summary: 'A color gamut is the range of colors a device can display. Out-of-gamut OKLCH colors are mapped into sRGB by reducing chroma while keeping hue and lightness.',
    lead: 'Modern OLED phones and Studio displays support Display P3—roughly 25% more colorful greens and reds than standard sRGB. Understanding gamuts prevents unexpected color clipping.',
    body: `
## Common Display & Print Gamuts
- **sRGB:** The universal web baseline since 1996. Safe across virtually every monitor and browser.
- **Display P3:** Apple, modern Android, and HDR web displays; extends significantly into vivid reds, oranges, and cyans.
- **Rec. 2020:** Ultra-wide cinema/HDR broadcast target.
- **CMYK (Coated/Uncoated):** Narrower in electric blues and neons than sRGB, requiring print proofing.

## Perceptual Gamut Mapping
Simply clamping RGB channels to \`0..255\` shifts hues noticeably. Instead, LumiChrome binary-searches **OKLCH Chroma (C)** downward until the color fits inside sRGB, preserving perceived Lightness (\`L\`) and Hue (\`H\`).
`
  },
  {
    id: 'color-temperature',
    title: 'Color Temperature, Kelvin & Warm/Cool Perception',
    shortTitle: 'Color Temperature',
    category: 'COLOR THEORY',
    readTime: '4 min read',
    toolRoute: '#intelligence',
    toolLabel: 'Analyze in Color Intelligence ↗',
    summary: 'Color temperature describes both physical light sources in Kelvin (1800K candlelight to 6500K daylight) and perceptual warmth/coolness in art.',
    lead: 'Warm colors (reds, oranges, yellows) optically advance toward the viewer, while cool colors (cyans, blues, violets) recede into space—a principle painters and UI designers alike use to build depth.',
    body: `
## Physical Light (Kelvin) vs Artistic Temperature
- **1800K – 3000K (Warm White):** Candlelight and tungsten bulbs; amber-orange cast.
- **5000K – 6500K (D50 / D65 Daylight):** Neutral reference white used in photography, sRGB (\`D65\`), and print proofing (\`D50\`).
- **8000K+ (Cool Sky):** Overcast shade and blue-hour twilight.

## Relative Temperature in Design
Even a "cool" color like blue can feel warm next to an icy cyan (e.g., ultramarine leans warm-violet compared to glacial teal). Context always shapes perceived warmth.
`
  },
  {
    id: 'additive-subtractive',
    title: 'Additive (RGB) vs Subtractive (CMYK) Color',
    shortTitle: 'RGB vs CMYK',
    category: 'COLOR MODELS',
    readTime: '4 min read',
    toolRoute: '#learning',
    toolLabel: 'Mix RGB & CMYK in Learning Lab ↗',
    summary: 'Screens mix emitted RGB light (adding up to white), while printers mix CMYK inks on paper (absorbing light toward black).',
    lead: 'One of the most common surprises in design is watching a glowing neon blue or bright lime green turn dull when printed. That happens because screens emit light while paper reflects it.',
    body: `
## Additive Light (RGB)
- Starts with **black** (no light).
- Red + Green + Blue at \`255, 255, 255\` produces **pure white**.
- Used by monitors, phones, cameras, and stage lighting.

## Subtractive Ink (CMYK)
- Starts with **white paper** reflecting ambient light.
- Cyan, Magenta, and Yellow inks each *absorb* (subtract) one primary wavelength.
- **Why Black Ink (K) Exists:** Real-world CMY pigments are imperfect and mix into a muddy dark brown rather than crisp black, so **Key (Black)** ink is added for sharp typography and deep shadows.
`
  },
  {
    id: 'color-harmonies',
    title: 'Color Harmonies & The 60-30-10 Balance Rule',
    shortTitle: 'Color Harmonies',
    category: 'COLOR THEORY',
    readTime: '5 min read',
    toolRoute: '#wheel',
    toolLabel: 'Explore Color Wheel ↗',
    summary: 'Harmonies organize hues geometrically—from calm Monochromatic and Analogous sets to high-energy Complementary, Triadic, and Split-Complementary pairs.',
    lead: 'Knowing which hues relate on the color wheel is only half the craft; deciding how much visual area each color occupies is what makes a layout feel balanced.',
    body: `
## Core Harmony Structures
- **Monochromatic:** One hue varied across lightness and saturation—cohesive and calm.
- **Analogous:** Adjacent hues (±25°–35°)—natural, low-tension transitions.
- **Complementary (180°):** Maximum hue opposition; vibrant focal accents.
- **Split Complementary (150° / 210°):** High contrast like complementary, but easier to balance.
- **Triadic (120° / 240°):** Evenly spaced triangle—rich and playful.
- **Tetradic / Square (90° steps):** Four-hue systems requiring clear dominance hierarchy.

## The 60–30–10 Proportion Rule
- **60%** Dominant neutral or primary surface
- **30%** Secondary supporting color
- **10%** High-contrast accent for CTAs and focal highlights
`
  },
  {
    id: 'design-systems',
    title: 'Color Tokens & Design System Architecture',
    shortTitle: 'Design Tokens',
    category: 'DESIGN SYSTEMS',
    readTime: '5 min read',
    toolRoute: '#generator',
    toolLabel: 'Build Scale in Generator ↗',
    summary: 'Professional design systems separate raw primitive color scales (50–950) from semantic tokens (surface, text, border, status) for seamless theming.',
    lead: 'Hardcoding hex values like #3157D5 across hundreds of components makes dark mode and rebranding painful. Tokenized color architecture decouples raw values from UI meaning.',
    body: `
## Three-Tier Token Hierarchy
1. **Primitive Tokens:** Raw named steps such as \`blue-500: #3157D5\` or \`neutral-900: #141518\`.
2. **Semantic Tokens:** Intent-driven aliases like \`--bg-surface\`, \`--text-primary\`, \`--accent-brand\`, \`--status-danger\`.
3. **Component Tokens:** Specific overrides such as \`--btn-primary-bg\`.

## Exporting Standards
LumiChrome exports both CSS custom properties and **W3C Design Tokens Community Group (DTCG)** JSON so palettes drop directly into Figma, Style Dictionary, and Tailwind v4.
`
  },
  {
    id: 'bit-depth',
    title: 'Bit Depth, Quantization & Gradient Banding',
    shortTitle: 'Bit Depth & Banding',
    category: 'COLOR SCIENCE',
    readTime: '4 min read',
    toolRoute: '#learning',
    toolLabel: 'Test Banding in Learning Lab ↗',
    summary: 'Bit depth determines how many discrete steps exist per color channel (256 in 8-bit sRGB). Low bit depth or subtle dark gradients cause visible banding.',
    lead: 'Ever noticed faint stair-step stripes across a dark moody sky or subtle UI backdrop? That artifact is color banding—caused by running out of intermediate integer steps between two colors.',
    body: `
## Channel Resolution
- **4-bit:** 16 levels/channel (4,096 colors) — heavy posterization.
- **8-bit (Standard Web/sRGB):** 256 levels/channel (16.7 million colors).
- **10-bit (HDR Displays):** 1,024 levels/channel (1.07 billion colors) — eliminates most banding.

## How to Prevent Banding in 8-Bit Gradients
Add a subtle **1–4% film grain / noise dithering** (supported in LumiChrome’s Gradient Studio!) to break up sharp quantization boundaries perceptually.
`
  },
  {
    id: 'simultaneous-contrast',
    title: 'Simultaneous Contrast & Optical Color Perception',
    shortTitle: 'Simultaneous Contrast',
    category: 'COLOR PERCEPTION',
    readTime: '4 min read',
    toolRoute: '#pairings',
    toolLabel: 'Test Pairings in Color Pairing ↗',
    summary: 'A single color appears lighter on a dark background and darker on a light background—and shifts hue away from its surrounding color.',
    lead: 'As Josef Albers famously demonstrated in Interaction of Color, we never see a color in isolation. Surrounding colors actively alter our perception of lightness and hue.',
    body: `
## Two Key Perceptual Shifts
- **Lightness Contrast:** A mid-grey square looks noticeably lighter surrounded by charcoal, and darker surrounded by white.
- **Hue Induction:** A neutral grey placed inside vivid blue takes on a subtle warm-yellow tint as the eye’s opponent channels compensate.

## Practical Takeaway for UI
Always evaluate buttons, badges, and text **on their actual light and dark surface backgrounds** rather than judging swatches on a blank white artboard.
`
  },
  {
    id: 'tonal-value',
    title: 'Tonal Value & Relative Luminance in Painting',
    shortTitle: 'Tonal Value & Luminance',
    category: 'PAINTER\'S LAB',
    readTime: '5 min read',
    toolRoute: '#value-checker',
    toolLabel: 'Open Value & Tonal Checker ↗',
    summary: 'Tonal value measures how light or dark a colour actually is. Two different hues can share the exact same luminance and disappear into each other in grayscale.',
    lead: 'Painters often say "value does all the work while colour gets all the credit." True relative luminance differs sharply from HSL Lightness because human eyes are far more sensitive to green wavelengths than deep blue.',
    body: `
## Why HSL Lightness Misleads Painters
In HSL, pure yellow (\`#FFFF00\`) and pure blue (\`#0000FF\`) both report \`L = 50%\`. Yet to the human eye—and in a true tonal study—yellow has a relative luminance of **0.928** (near white), whereas pure blue has a luminance of only **0.072** (near black).

## True Relative Luminance (Rec. 709 / sRGB)
\`\`\`
L = 0.2126 × R_lin + 0.7152 × G_lin + 0.0722 × B_lin
\`\`\`
Before checking tonal separation, always linearize sRGB channels first. Never judge value by HSL Lightness or uncalibrated cinematic B&W filters that silently boost contrast.

## Practical Value Scales
- **5-Step Scale:** Quick massing of highlight, light, midtone, core shadow, and cast shadow.
- **9-Step Denman Ross / Munsell Scale:** Classic studio value ruler for separating foreground, mid-ground, and background planes.
- **11-Step Scale:** Fine tonal control for portrait and glazing transitions.

> **Studio Rule:** If your focal subject and its background have a perceptual lightness difference (\`ΔL*\`) below 8–10 points, they will visually merge regardless of how contrasting their hues look.
`
  },
  {
    id: 'optical-mixing',
    title: 'Optical Colour Mixing: Pointillism, Halftones & Juxtaposition',
    shortTitle: 'Optical Colour Mixing',
    category: 'PAINTER\'S LAB',
    readTime: '5 min read',
    toolRoute: '#optical-mixer',
    toolLabel: 'Open Optical Mixing Studio ↗',
    summary: 'Optical mixing happens in the eye and visual cortex when tiny dots, hatched lines, or halftone screens sit side by side without physically blending.',
    lead: 'Unlike stirring two paints on a palette (subtractive mixing), placing pure colour dots or lines next to each other allows light from each pigment to reflect separately into the eye and fuse at viewing distance.',
    body: `
## Physical Mixing vs. Optical Mixing
- **Physical Mixing:** Each pigment absorbs wavelengths before light leaves the canvas, typically lowering chroma and darkening the mixture.
- **Optical Mixing:** Adjacent dots reflect light independently. From a distance, the eye averages their luminance rather than multiplying their absorption—often preserving greater vibrancy and luminosity.

## Historical & Print Techniques
- **Pointillism (Neo-Impressionism):** Georges Seurat and Paul Signac placed small, unmixed dots of complementary and analogous colours side by side.
- **Crosshatching:** Pen, ink, and engraving artists vary line angle, spacing, and thickness to create tonal gradients and subtle colour vibration.
- **Halftone Printing:** Printmaking and older comic books use angled dot screens (often rotated at distinct angles like 15°, 75°, 0°, 45° to avoid moiré) to simulate continuous tones with limited inks.

> **Historical Note:** Not all vintage comics used full 4-colour CMYK halftone printing—many early comics relied on 2- or 3-colour Ben-Day dot screens, flat spot inks, or limited mechanical separations.
`
  },
  {
    id: 'glazing-washes',
    title: 'Transparent Glazing, Washes & Watercolour Layering',
    shortTitle: 'Glazing & Transparent Washes',
    category: 'PAINTER\'S LAB',
    readTime: '5 min read',
    toolRoute: '#layering-lab',
    toolLabel: 'Open Watercolour Layering Lab ↗',
    summary: 'Glazing applies thin, transparent colour washes over dry layers or white paper so light passes through each film and bounces back with luminous depth.',
    lead: 'In watercolour and oil glazing, layering a transparent blue wash over a dry yellow wash produces a vibrant, luminous green—yet behaves differently from mixing both pigments wet on a palette.',
    body: `
## How Transparent Layering Works
Light enters the top transparent film, is partially absorbed, passes through the lower pigment layer, reflects off the bright paper or ground, and passes back out through both layers.

## Key Differences from Physical Mixing
- **Order Matters:** Yellow over blue can look subtly warmer or cooler than blue over yellow depending on pigment opacity and staining.
- **Paper as Light Source:** In watercolour, there is no white paint—the paper itself provides all highlights and internal luminosity.
- **Opacity & Granulation:** Semi-opaque pigments scatter light on the surface and veil lower layers, whereas transparent staining pigments act like stained glass.

> **Simulation Honesty:** Digital blend modes and CSS opacity approximate visual layering on screen, but real watercolour also involves capillary flow, paper sizing, backruns, and pigment flocculation.
`
  },
  {
    id: 'pigment-properties',
    title: 'Pigment Properties: Colour Index, Transparency, Granulation & Lightfastness',
    shortTitle: 'Pigment Properties & C.I.',
    category: 'PAINTER\'S LAB',
    readTime: '6 min read',
    toolRoute: '#pigment-encyclopedia',
    toolLabel: 'Open Pigment Encyclopedia ↗',
    summary: 'Paint tubes with the same poetic marketing name can contain completely different chemical pigments. The Colour Index (e.g. PB29, PY35) identifies the actual pigment.',
    lead: 'Two tubes both labelled "Cadmium Yellow" or "Rose Madder" from different brands may use entirely different pigments with different opacity, tinting strength, and permanence.',
    body: `
## Reading Colour Index Codes
The **Colour Index (C.I.)** standardizes pigment identity globally:
- **PB29:** Pigment Blue 29 (French Ultramarine)
- **PB15:3:** Pigment Blue 15:3 (Phthalo Blue, Green Shade)
- **PR101:** Pigment Red 101 (Synthetic Red Iron Oxide / Venetian Red)
- **PBr7:** Pigment Brown 7 (Natural Earths: Raw/Burnt Umber, Raw/Burnt Sienna)
- **PW6:** Pigment White 6 (Titanium White)

## Essential Studio Properties
- **Transparency / Opacity:** Transparent pigments work best for glazes; opaque pigments cover underlying layers cleanly.
- **Tinting Strength:** High-tinting pigments (like Phthalo Blue PB15) overpower mixtures even in tiny amounts; low-tinting pigments (like Raw Umber or Cobalt) mix gently.
- **Granulation:** Heavy mineral particles (such as Ultramarine PB29) settle into paper valleys, creating textured washes.
- **Lightfastness (ASTM I / II):** Resistance to fading under UV exposure over decades.
`
  },
  {
    id: 'kubelka-munk',
    title: 'Kubelka–Munk Theory & Why Paints Don’t Mix Like RGB',
    shortTitle: 'Kubelka–Munk Mixing',
    category: 'PAINTER\'S LAB',
    readTime: '5 min read',
    toolRoute: '#pigment-mixer',
    toolLabel: 'Open Pigment Mixer ↗',
    summary: 'Blue + Yellow RGB averages to grey, whereas real paint reflects shared green wavelengths. Kubelka–Munk theory models pigment absorption (K) and scattering (S).',
    lead: 'Digital RGB averaging adds light emissions linearly. Physical pigments absorb and scatter wavelengths nonlinearly—which is why Ultramarine Blue and Cadmium Yellow mix into olive or muted green instead of neutral grey.',
    body: `
## Why Naive RGB Averaging Fails
In sRGB, \`#0000FF\` (Blue) + \`#FFFF00\` (Yellow) averages to \`#808080\` (neutral grey). Real paint doesn't work that way because neither pigment is a narrow mathematical spike: yellow paint reflects both red and green wavelengths, and blue paint often reflects some green alongside blue.

## The Kubelka–Munk (K/S) Model
\`\`\`
K/S = (1 - R)² / (2R)
\`\`\`
Where **K** is the absorption coefficient, **S** is the scattering coefficient, and **R** is spectral reflectance. When pigments are mixed in proportion, their combined \`K_mix / S_mix\` is a weighted sum of each pigment's \`K\` and \`S\`, allowing realistic prediction of hue shifts and chroma loss.

> **Important Caveat:** Accurate Kubelka–Munk prediction requires measured spectral reflectance curves for specific paint formulations. Without brand-specific lab data, digital pigment models provide **educational estimates**, not guaranteed physical recipes.
`
  },
  {
    id: 'colour-constancy',
    title: 'Colour Constancy, Reflected Light & Ambient Illumination',
    shortTitle: 'Light & Colour Constancy',
    category: 'PAINTER\'S LAB',
    readTime: '5 min read',
    toolRoute: '#lighting-lab',
    toolLabel: 'Open Light & Atmosphere Simulator ↗',
    summary: 'Our brains compensate for changing light so a white cup still looks "white" under candlelight or blue sky—even when its actual reflected colour changes dramatically.',
    lead: 'One of the hardest skills in representational painting is seeing the actual colour of light and shadow rather than painting what your brain assumes an object\'s "local colour" is.',
    body: `
## Local Colour vs. Perceived Colour
An apple's **surface reflectance** (local colour) stays constant, but its **perceived colour** depends on:
- **Key Light Colour & Temperature:** Warm golden hour light shifts lit planes toward amber/orange; cool overcast light shifts highlights toward slate/blue.
- **Ambient & Sky Fill:** Shadows are rarely "darker versions of the local colour"—outdoors, shadows receive cool blue ambient light from the sky.
- **Reflected Bounce Light:** Nearby coloured surfaces bounce tinted light into the shadow side of an object.

## Classic Warm/Cool Rule of Thumb
Under **warm sunlight**, highlights lean warm while shadows receive cool sky fill. Under **cool north-window light**, highlights lean cool while shadows often appear relatively warmer.
`
  },
  {
    id: 'tint-shade-tone',
    title: 'Tint, Shade & Tone vs. Brightness & Saturation',
    shortTitle: 'Tint, Shade & Tone',
    category: 'PAINTER\'S LAB',
    readTime: '4 min read',
    toolRoute: '#modifier',
    toolLabel: 'Open Colour Modifier ↗',
    summary: 'In traditional painting, Tint adds white, Shade adds black, and Tone adds neutral grey—distinct from digital exposure, lightness, and HSL saturation.',
    lead: 'Painters modify pigments physically with white, black, or grey, whereas digital sliders adjust mathematical channels. Understanding both helps you translate between studio mixing and digital colour grading.',
    body: `
## Traditional Painter's Definitions
- **Tint (Hue + White):** Raises value and reduces chroma, often shifting perceived hue slightly cooler (for example, adding Titanium White to Cadmium Red creates a cooler pastel pink).
- **Shade (Hue + Black):** Lowers value and reduces chroma toward black.
- **Tone (Hue + Neutral Grey):** Softens and mutes chroma while keeping value balanced—essential for natural atmospheric backgrounds.

## Digital Adjustments
- **Exposure:** Multiplies linear RGB intensity, mimicking camera stops without flattening highlights prematurely.
- **Contrast:** Expands or compresses distance from mid-grey.
- **Temperature:** Shifts colour balance along the warm (amber) ↔ cool (blue) axis.
`
  }
];

export function getKnowledgeArticle(id) {
  return KNOWLEDGE_ARTICLES.find(a => a.id === id) || KNOWLEDGE_ARTICLES[0];
}
