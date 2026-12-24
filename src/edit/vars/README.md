# src/edit/vars

Variables, declarations and states. Part of the [edit folder](../README.md).

## Owns

| File | What it holds |
|---|---|
| `editdecl.js` | Edit rules and declaration changes, continuing `editvar.js`. |
| `editinherit.js` | Inherited declarations that really reach the pinned element. |
| `editprops.js` | The pinned element's own declarations and the variables they read. |
| `editstates.js` | State declarations panel (`:hover`, `:focus`, `:disabled`...). |
| `editvar.js` | Variable-driven values (`calc(var(--x) * f)`) edited by factor. |
| `editvars.js` | Page variables: every custom property the sheets declare. |

## May import

The code is one IIFE, so "import" means "references globals defined in". Pinned by BLD-8 and BLD-9: the same folders as [`src/edit`](../README.md), and never `edit/number`.

Only top-level `const` initialisation order is binding (see `ORDER` in [`build.js`](../../../build.js)).

## Entry points

Top-level names other folders use: see the [edit folder](../README.md).

Tests: [`test/edit/`](../../../test/edit/README.md)
