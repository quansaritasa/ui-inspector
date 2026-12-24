# Structure

Map of the repo. Source folders each have a README with `Owns`, `May import` and `Entry points`.

## Top level

| Path | What it is |
|---|---|
| `src/` | Source, split by feature. See below. |
| `test/` | Tests mirroring `src/`. See [tests](tests.md). |
| `build.js` | Joins `src/` into `dist/ui-inspector.js` (the `ORDER` list). |
| `dist/` | Build output: `ui-inspector.js` and `ui-inspector.d.ts`. Never edit by hand. |
| `extension/` | Chrome extension. `ui-inspector.js` is copied from `dist/` by the build; the manifest version is derived from `package.json`. |
| `demo/` | Demo page, served by `npm run demo`. Loads the built file. |
| `vendor/` | Third-party color picker, inlined into the build. Not edited. |
| `tasks/` | Task notes. |
| `docs/` | These pages. |

## Feature folders

| Folder | Role |
|---|---|
| [`src/app/`](../src/app/README.md) | The public API, the keyboard shortcut and the id pass. The entry the page talks to. |
| [`src/edit/`](../src/edit/README.md) | Live editing: number, color and text fields, variables, states, undo, apply-to-similar. The biggest folder. |
| [`src/inspect/`](../src/inspect/README.md) | Reading: element facts, stylesheet walks, rule index and cache, "Copy for AI" text. |
| [`src/overlay/`](../src/overlay/README.md) | What is drawn over the page: the `data-uii` host, outlines, spacing bands, pointer events, top layer, toast. |
| [`src/panel/`](../src/panel/README.md) | The details panel: header, DOM tree, rows. See [the panel page](pages/panel.md). |
| [`src/skin/`](../src/skin/README.md) | Shadow-DOM CSS and light/dark colour tokens. |

`src/bounce.js` is standalone; `src/ui-inspector.d.ts` is the typed API. See [`src/README.md`](../src/README.md).

## Who references whom

There are no imports: the build joins everything into one scope, so "references" means a folder uses a global defined in another. Observed today, not enforced.

| Folder | References |
|---|---|
| `app` | panel, edit, inspect, overlay |
| `edit` | app, panel, overlay, inspect |
| `inspect` | app, edit, overlay, panel |
| `overlay` | app, inspect, panel, edit, skin, `bounce` |
| `panel` | app, edit, inspect, overlay, skin |
| `skin` | none |
| `bounce` | none |

The graph is cyclic on purpose. Only load-time order is binding.

## Build order

`ORDER` in [`build.js`](../build.js) lists every file once. The build fails if a file is missing from it, if an entry has no file, or if two files declare the same top-level name.

Why order matters: a top-level `const` runs when the file loads, so a `const` that reads another at load needs its provider earlier in `ORDER` (skin first, `app/core` last). Function calls resolve when called, so cross-folder cycles between functions are fine.

## Rules

- Code files stay at or under 200 lines. Split into a "continued" file (as `editnum.js` / `editstep.js`) and add it to `ORDER`.
- Edit `src/`, never `dist/` or `extension/ui-inspector.js`.
