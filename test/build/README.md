# test/build

Tests for `src/../build.js/`. One row per runtime test; Ids are `BLD-<n>`. Run: `node --test test/build/`. See [`test/README.md`](../README.md) and [`docs/tests.md`](../../docs/tests.md).

| Id | Feature | File | Guarantee |
|---|---|---|---|
| BLD-1 | Packaging | `packaging.test.js` | dist, extension copy, d.ts and manifest version stay in sync |
| BLD-2 | ORDER | `layout.test.js` | `ORDER` lists every `src` file once and every entry has a file |
| BLD-3 | Folder size | `layout.test.js` | No `src` or `test` folder holds more than 12 files; every `src` folder has a README |
| BLD-4 | Layers | `layout.test.js` | `skin` and `bounce` are leaves; folder-to-folder references match the pinned map |
| BLD-5 | Docs pages | `docs.test.js` | Every `docs/pages` page has tests and links their README |
| BLD-6 | History words | `docs.test.js` | Spec docs and READMEs carry no history words |

Helper: `srcmap.js` (not a test) reads `ORDER` and `src/` for the layout guards.
