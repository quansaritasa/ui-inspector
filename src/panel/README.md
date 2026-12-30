# src/panel

The details panel: header, tree, rows. Part of the [source map](../README.md).

## Owns

| File | What it holds |
|---|---|
| `panel.js` | The details panel: built once per mount, re-rendered on every selection. |
| `panelhead.js` | The header: title line and the grouped row of keys. |
| `asknote.js` | The Ask row's box (the note itself lives in `inspect/asknote.js`). |
| `panelrows.js` | Copy buttons, Changes box, Match-last control, and body rows, continuing `panel.js`. |
| `tree.js` | The DOM tree column left of the panel. |

## May import

The code is one IIFE, so "import" means "references globals defined in". Pinned by BLD-8: `app`, `edit`, `inspect`, `overlay`, `skin`.

Only top-level `const` initialisation order is binding (see `ORDER` in [`build.js`](../../build.js)).

## Entry points

Top-level names other folders use:

- `uiiEl`
- `uiiBuildPanel`
- `uiiRenderPanel`
- `uiiRenderTree`
- `uiiCopy`
- `uiiChangesBox`
- `uiiCopyChanges`
- `uiiCopyMatch`

Tests: [`test/panel/`](../../test/panel/README.md)
