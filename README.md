# LUMICHROME

**The Art & Science of Color** — an expressive, modular color workstation for designers and artists.

## Run locally

This is a static HTML/CSS/JavaScript project. Open it through a local server (recommended for ES modules and browser APIs):

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

You can also use the VS Code Live Server extension.

## Project structure

```text
lumichrome/
├── index.html
├── styles.css
├── assets/
│   └── lumichrome-mark.svg
└── js/
    ├── app.js
    └── color.js
```

## Current capabilities

- Responsive landing page and color-tool directory
- Palette generator with Golden Angle, hue harmonies, shades and monochromatic methods
- Palette locking, color editing, drag reordering and inserting colors between swatches
- HEX, RGB, HSL and OKLCH click-to-copy controls
- Interactive SVG color wheel with draggable hue handles and keyboard adjustment
- Color picker and image palette extraction
- Contrast checker and color converter
- Curated palette index with vibrant, neutral, botanical, color-family and inclusive skin-tone reference palettes
- Specimen Cabinet with local saving
- Export: PNG, JPG, WebP, SVG, CSS variables, HTML swatches, JSON, text, Tailwind config and AI-ready prompt
- Custom logo upload for the current browser

## Custom logo

Use the pencil button beside the logo to upload PNG, JPG, WebP or SVG (up to 2 MB). The uploaded logo is stored in this browser's local storage. It does not automatically replace the published asset for every visitor.

To publish a logo for all visitors, replace `assets/lumichrome-mark.svg` with your final brand asset (or update the logo path in `index.html` and the footer).

## Storage

Palettes and the custom logo are stored locally in the browser. Clearing site data will clear those local items. Cloud sync and user accounts are not included.

## Extending the project safely

Keep the application modular. Before adding a feature:

1. Inspect the existing HTML, CSS and JavaScript modules.
2. Identify the smallest set of files that need changes.
3. Add new functionality in a focused module where possible.
4. Reuse the existing color conversion and export utilities.
5. Preserve existing routes, IDs, saved data and working interactions.
6. Run `node --check js/app.js` and `node --check js/color.js` after JavaScript edits.
7. Test the feature and confirm existing tools still work.

Do not replace the whole application to add a single feature. Keep a Git commit or backup before major changes.

## Notes

- Golden Angle generation is an experimental hue-distribution method; it does not guarantee a perceptually harmonious palette.
- Skin-tone references are illustrative color samples, not prescriptive categories or appearance standards.
- Some image formats (especially WebP export) depend on browser canvas support.
