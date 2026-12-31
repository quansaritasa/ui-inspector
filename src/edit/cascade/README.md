# src/edit/cascade

Which matched rule wins a property, worked out from the cascade instead of probed. Part of the [edit folder](../README.md).

## Owns

| File | What it holds |
|---|---|
| `cascade.js` | `uiiCascadeWin`: ranks rules by !important, `@layer` order, specificity and sheet order; `undefined` hands the case to the probe. |
| `specificity.js` | `uiiSpecOf`: specificity of one complex selector, `:is()` / `:not()` / `:has()` / `:where()` included. |

## May import

The code is one IIFE, so "import" means "references globals defined in". Pinned by BLD-8: the same folders as [`src/edit`](../README.md).

Only top-level `const` initialisation order is binding (see `ORDER` in [`build.js`](../../../build.js)).

## Entry points

`uiiCascadeWin`, called by `uiiFindDecl` (`editprobe.js`) and `uiiBatchPlan` (`editbatch.js`) before they write any sentinel.

Tests: [`test/edit/`](../../../test/edit/README.md)
