# src/edit/number

Number fields and the design-tool field cards. Part of the [edit folder](../README.md).

## Owns

| File | What it holds |
|---|---|
| `editalign.js` | Align field and cards, continuing `editfields.js`. |
| `editfields.js` | Design-tool style fields grouped in cards, all through `uiiSet`. |
| `editnum.js` | Number fields: unit dropdown, steppers, arrow keys, scrubbing label. |
| `editnumslot.js` | Own value vs what the text shows for text properties. |
| `editstep.js` | Ancestor line, stepper and scrub, continuing `editnum.js`. |

## May import

The code is one IIFE, so "import" means "references globals defined in". Pinned by BLD-4: the same folders as [`src/edit`](../README.md).

Only top-level `const` initialisation order is binding (see `ORDER` in [`build.js`](../../../build.js)).

## Entry points

Top-level names other folders use: see the [edit folder](../README.md).

Tests: [`test/edit/`](../../../test/edit/README.md)
