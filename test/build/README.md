# test/build

Tests for `build.js`, layout rules, and docs hygiene. One row per runtime test; Ids are `BLD-<n>`. Run: `node --test test/build/`. See [`test/README.md`](../README.md) and [`docs/tests.md`](../../docs/tests.md).

| Id | Feature | File | Guarantee |
|---|---|---|---|
| BLD-1 | Packaging | `packaging.test.js` | dist, extension copy, d.ts and manifest version stay in sync |
| BLD-2 | ORDER | `layout.test.js` | `ORDER` lists every `src` file once and every entry has a file |
| BLD-3 | Folder size | `layout.test.js` | No `src` or `test` folder holds more than 12 files |
| BLD-4 | READMEs | `layout.test.js` | Every `src` and `test` folder has a `README.md` |
| BLD-5 | File length | `layout.test.js` | No `src` or `test` JS file exceeds 200 lines (except `test/harness.js`) |
| BLD-6 | Leaf layers | `layout.test.js` | `skin` and `bounce` reference no other feature; `inspect` references only `app` |
| BLD-7 | Skin & bounce callers | `layout.test.js` | Only `overlay` and `panel` reference `skin`; only `overlay` references `bounce` |
| BLD-8 | Layer map | `layout.test.js` | Folder references match the pinned `ALLOWED` map |
| BLD-9 | Edit subfolders | `layout.test.js` | `edit/color` and `edit/vars` do not depend on `edit/number` |
| BLD-10 | Source map | `layout.test.js` | `srcmap` strips comments/strings, parses multi-declarator lines, and isolates root files |
| BLD-11 | Docs pages | `docs.test.js` | Every `docs/pages` page has tests and links their README |
| BLD-12 | History words | `docs.test.js` | Spec docs and READMEs carry no history words |
| BLD-13 | Test index | `docs.test.js` | `docs/tests.md` and `test/*/README.md` match each other and the test files |

Helper: `srcmap.js` (not a test) reads `ORDER` and `src/` for the layout guards.
