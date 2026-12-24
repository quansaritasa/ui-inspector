# src/app

Public API, keyboard and ids: the entry the page talks to. Part of the [source map](../README.md).

## Owns

| File | What it holds |
|---|---|
| `autoid.js` | Gives every panel element an id (nearest named ancestor + tag) so "copy ID" can aim at any of them. |
| `core.js` | Public `UIInspector` API (`init`, `toggle`, `enable`, `disable`, `destroy`) and the shared state. |
| `keys.js` | The shortcut that opens/closes inspect mode and every key that acts while it is on. |

## May import

The code is one IIFE, so "import" means "references globals defined in". Observed today, not enforced: `edit`, `inspect`, `overlay`, `panel` (observed, not enforced).

Only top-level `const` initialisation order is binding (see `ORDER` in [`build.js`](../../build.js)).

## Entry points

Top-level names other folders use:

- `uiiState`
- `uiiEnable`
- `uiiAutoId`
- `uiiInEditable`
- `uiiAutoCopySave`

Tests: [`test/app/`](../../test/app/README.md)
