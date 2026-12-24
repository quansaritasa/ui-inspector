# src/skin

Styles and colour tokens. Part of the [source map](../README.md).

## Owns

| File | What it holds |
|---|---|
| `skin.js` | Dense skin, light and dark: tokens in `UII_SKIN_TOKENS` and overrides. |
| `styles.js` | The shadow-DOM stylesheet (`UII_CSS`). |
| `stylesedit.js` | Shadow-DOM stylesheet part 2 (`UII_CSS2`). |

## May import

The code is one IIFE, so "import" means "references globals defined in". Observed today, not enforced: nothing (no references to other folders).

Only top-level `const` initialisation order is binding (see `ORDER` in [`build.js`](../../build.js)).

## Entry points

Top-level names other folders use:

- `UII_SKIN`
- `UII_PANEL_W`
- `UII_CSS`
- `UII_CSS2`

Tests: [`test/skin/`](../../test/skin/README.md)
