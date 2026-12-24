# Porting
2. Update its path in `ORDER` in [`build.js`](../build.js); keep it in a folder with room (at most 12 files).
Carry the inspector somewhere else, or move code inside it.

## What to carry

| File | Why |
|---|---|
| `dist/ui-inspector.js` | The whole inspector, one file. The vendored color picker is already inlined. |
| `dist/ui-inspector.d.ts` | Types, if you use TypeScript. |

Build them with `node build.js` (or `npm test`, which builds first).

## Ways to use it

| Way | How |
|---|---|
| `<script>` tag | Load `dist/ui-inspector.js`; it sets `window.UIInspector`. Call `UIInspector.init()`. |
| CommonJS | `const UIInspector = require('./dist/ui-inspector.js')`. It needs a DOM at call time. |
| Chrome extension | `extension/` is loadable as is. `build.js` copies the build to `extension/ui-inspector.js` and writes the `package.json` version into `extension/manifest.json`. |
| `bounce.js` alone | Copy `src/bounce.js`. No dependencies; `window.Bounce` or `require`. |

## What breaks

- No ES modules: the build is one IIFE, so `import`/`export` in `src/` will not work.
- One shared scope: every top-level name is global to the build. Pick unique names (the build fails on duplicates).
- Load order: a top-level `const` needs its provider earlier in `ORDER`.

## Move a feature between folders

1. Move or add the file under `src/<feature>/`.
2. Update its path in `ORDER` in [`build.js`](../build.js).
3. Move or add the test under the mirrored `test/<feature>/` with the next Id for that prefix (see [tests](tests.md)).
4. Add the row in the folder's `test/<feature>/README.md` and in `docs/tests.md`.
5. Add the file to the `## Owns` table of its `src/<feature>/README.md`, and remove it from the README that listed it.
6. Run `npm test`.
