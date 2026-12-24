# src

Source of the inspector. `node build.js` concatenates it into one file, `dist/ui-inspector.js`. Docs: [structure](../docs/structure.md), [contracts](../docs/contracts.md), [porting](../docs/porting.md).

## Folders

| Folder | Holds |
|---|---|
| [`app/`](app/README.md) | Public API, keyboard, ids |
| [`edit/`](edit/README.md) | Live editing |
| [`inspect/`](inspect/README.md) | Element facts, stylesheet lookups, "Copy for AI" |
| [`overlay/`](overlay/README.md) | Host, outlines, spacing, events, top layer |
| [`panel/`](panel/README.md) | The details panel and DOM tree |
| [`skin/`](skin/README.md) | CSS and colour tokens |

## Root files

| File | What it is |
|---|---|
| `bounce.js` | Standalone press-and-spring effect. No dependencies, nothing inspector-specific. Also inlined into the build; everything after the `/* ---- standalone export` marker is dropped there. |
| `ui-inspector.d.ts` | The typed public API. Copied to `dist/` by the build. |

## One namespace

There are no modules. `build.js` joins every file into one IIFE, so every top-level `function`, `const`, `let` and `var` is a shared name. A duplicate name fails the build.

`ORDER` in [`build.js`](../build.js) is the one list of files and their join order. A file missing from `ORDER`, or an `ORDER` entry without a file, fails the build. Order only matters for top-level `const` initialisation: a `const` that reads another `const` at load needs its provider earlier in `ORDER`. Function calls resolve at run time, so cycles between folders are fine.
