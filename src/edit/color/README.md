# src/edit/color

Color picking and color fields. Part of the [edit folder](../README.md).

## Owns

| File | What it holds |
|---|---|
| `colorpick.js` | Color swatch and the one shared popover color picker (vendored picker). |
| `editcolor.js` | Color fields: set on the element or driven by a variable. |
| `editcolorfield.js` | The Color card: Text and Background plus the drawn-color follow rows. |

## May import

The code is one IIFE, so "import" means "references globals defined in". Pinned by BLD-8 and BLD-9: the same folders as [`src/edit`](../README.md), and never `edit/number`.

Only top-level `const` initialisation order is binding (see `ORDER` in [`build.js`](../../../build.js)).

## Entry points

Top-level names other folders use: see the [edit folder](../README.md).

Tests: [`test/edit/`](../../../test/edit/README.md)
