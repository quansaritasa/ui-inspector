# Tests

Zero dependencies: Node's built-in runner and a hand-made DOM stub ([`test/harness.js`](../test/harness.js)). Folder detail: [`test/README.md`](../test/README.md).

## Run

| Command | Does |
|---|---|
| `npm test` | Build, then run every test (`node build.js && node test/run.js`) |
| `node test/run.js` | Run every test against the current `dist/` |
| `node test/run.js --list` | List test files only |
| `node --test test/<folder>/` | One folder, e.g. `node --test test/edit/` |

## Ids

`<PREFIX>-<n>`, numbered in table order inside each folder. A runtime test is one `it`/`test` that runs; loop-generated tests (skin contrast) get one row per mode.

| Prefix | Folder |
|---|---|
| APP | `test/app/` |
| BLD | `test/build/` |
| EDT | `test/edit/` |
| INS | `test/inspect/` |
| OVL | `test/overlay/` |
| PNL | `test/panel/` |
| SKN | `test/skin/` |

Two describe titles repeat across files (CSSOM traversal; parsing, colors, SVG). The Feature column names the area, not the title.

## All tests

| Id | Feature | File | Guarantee |
|---|---|---|---|
| APP-1 | Lifecycle | [`lifecycle.test.js`](../test/app/lifecycle.test.js) | `enable`/`toggle`/`select`/`formatForAI` work before `init()` |
| APP-2 | Lifecycle | [`lifecycle.test.js`](../test/app/lifecycle.test.js) | No crash and `isOn` stays off when `document.body` is missing |
| APP-3 | Copy | [`lifecycle.test.js`](../test/app/lifecycle.test.js) | Alt+click copies the exact element; a plain click does not |
| APP-4 | Page variables | [`lifecycle.test.js`](../test/app/lifecycle.test.js) | `varsMode` resets on disable so Page variables opens on first press after reopen |
| APP-5 | Teardown | [`lifecycle.test.js`](../test/app/lifecycle.test.js) | Observers disconnect and caches clear on unmount and destroy |
| BLD-1 | Packaging | [`packaging.test.js`](../test/build/packaging.test.js) | dist, extension copy, d.ts and manifest version stay in sync |
| BLD-2 | ORDER | [`layout.test.js`](../test/build/layout.test.js) | `ORDER` lists every `src` file once and every entry has a file |
| BLD-3 | Folder size | [`layout.test.js`](../test/build/layout.test.js) | No `src` or `test` folder holds more than 12 files |
| BLD-4 | READMEs | [`layout.test.js`](../test/build/layout.test.js) | Every `src` and `test` folder has a `README.md` |
| BLD-5 | File length | [`layout.test.js`](../test/build/layout.test.js) | No `src` or `test` JS file exceeds 200 lines (except `test/harness.js`) |
| BLD-6 | Leaf layers | [`layout.test.js`](../test/build/layout.test.js) | `skin` and `bounce` reference no other feature; `inspect` references only `app` |
| BLD-7 | Skin & bounce callers | [`layout.test.js`](../test/build/layout.test.js) | Only `overlay` and `panel` reference `skin`; only `overlay` references `bounce` |
| BLD-8 | Layer map | [`layout.test.js`](../test/build/layout.test.js) | Folder references match the pinned `ALLOWED` map |
| BLD-9 | Edit subfolders | [`layout.test.js`](../test/build/layout.test.js) | `edit/color` and `edit/vars` do not depend on `edit/number` |
| BLD-10 | Source map | [`layout.test.js`](../test/build/layout.test.js) | `srcmap` strips comments/strings, parses multi-declarator lines, and isolates root files |
| BLD-11 | Docs pages | [`docs.test.js`](../test/build/docs.test.js) | Every `docs/pages` page has tests and links their README |
| BLD-12 | History words | [`docs.test.js`](../test/build/docs.test.js) | Spec docs and READMEs carry no history words |
| BLD-13 | Test index | [`docs.test.js`](../test/build/docs.test.js) | `docs/tests.md` and `test/*/README.md` match each other and the test files |
| EDT-1 | Color field | [`colorfield.test.js`](../test/edit/colorfield.test.js) | Compact color row does not overwrite the main `uiiCpPair` slot |
| EDT-2 | Own rules | [`editdecl.test.js`](../test/edit/editdecl.test.js) | `uiiOwnRules` matches Tailwind escaped classes and rejects `:not()` false positives |
| EDT-3 | Probe | [`probe.test.js`](../test/edit/probe.test.js) | Probes non-length properties (border-top-style, display) and restores styles in `finally` |
| EDT-4 | Standing edits | [`standing-edits.test.js`](../test/edit/standing-edits.test.js) | Formats changes and opens the vars panel without crashing when info is null |
| EDT-5 | Undo | [`undo.test.js`](../test/edit/undo.test.js) | Undoes several edits cleanly without TypeError and prunes emptied edits |
| EDT-6 | Undo | [`undo.test.js`](../test/edit/undo.test.js) | Forgets undo steps for edited child elements (`e.kids`) |
| EDT-7 | Reset | [`undo.test.js`](../test/edit/undo.test.js) | Per-field reset is enabled and works when the text edit landed on a child |
| EDT-8 | Batch probe | [`batchprobe.test.js`](../test/edit/batchprobe.test.js) | Finds the same winning rule for every field as probing each field alone |
| EDT-9 | Batch probe | [`batchprobe.test.js`](../test/edit/batchprobe.test.js) | Settles every contested field in a couple of element reads and puts the rules back |
| EDT-10 | Batch probe | [`batchprobe.test.js`](../test/edit/batchprobe.test.js) | Keeps an inline value on the element through the probe |
| EDT-11 | Batch probe | [`batchprobe.test.js`](../test/edit/batchprobe.test.js) | Probes a parent and its text child in one pass without mixing their answers |
| EDT-12 | Cascade | [`cascade.test.js`](../test/edit/cascade.test.js) | Scores selector specificity with `:is()` / `:not()` / `:where()` and gives up on escapes, nesting and `:host` |
| EDT-13 | Cascade | [`cascade.test.js`](../test/edit/cascade.test.js) | Picks the winning rule by specificity, sheet order and `!important` without writing to the sheets |
| EDT-14 | Cascade | [`cascade.test.js`](../test/edit/cascade.test.js) | Ranks unlayered rules over `@layer` ones and turns that around for `!important` |
| EDT-15 | Cascade | [`cascade.test.js`](../test/edit/cascade.test.js) | Names nothing when a universal rule wins and leaves `revert` to the probe |
| EDT-16 | Cascade | [`cascade.test.js`](../test/edit/cascade.test.js) | Puts a scrolled ancestor back where it was after a probe moved it |
| INS-1 | CSSOM walk | [`cssvars.test.js`](../test/inspect/cssvars.test.js) | Skips inactive `@media` and disabled sheets so `uiiVarRule` targets the active rule |
| INS-2 | CSSOM walk | [`cssvars.test.js`](../test/inspect/cssvars.test.js) | Walks `@import` rules, CSS Nesting and `adoptedStyleSheets` |
| INS-3 | Declaration split | [`cssvars.test.js`](../test/inspect/cssvars.test.js) | Splits declarations without breaking `data:` URIs or comments |
| INS-4 | Format | [`format.test.js`](../test/inspect/format.test.js) | Handles SVG `classList`, anchor quote escaping and modern colors |
| INS-5 | Match style | [`matchstyle.test.js`](../test/inspect/matchstyle.test.js) | Does not truncate matched rules at 30 |
| INS-6 | Rule index | [`ruleindex.test.js`](../test/inspect/ruleindex.test.js) | Index returns exactly what brute-force `el.matches` finds, in sheet order |
| INS-7 | Select cache | [`selcache.test.js`](../test/inspect/selcache.test.js) | Reuses the rule list on a second select |
| INS-8 | Select cache | [`selcache.test.js`](../test/inspect/selcache.test.js) | Rebuilds when a `<style>` is added |
| INS-9 | Select cache | [`selcache.test.js`](../test/inspect/selcache.test.js) | Cached select is faster than cold on 3k rules and 300 vars |
| INS-10 | Select no-write | [`selcache.test.js`](../test/inspect/selcache.test.js) | At-rest hovered button bg resolves without writing any `CSSRule.style` |
| INS-11 | At-rest cascade | [`selcache.test.js`](../test/inspect/selcache.test.js) | Higher specificity beats a later lower one |
| INS-12 | At-rest cascade | [`selcache.test.js`](../test/inspect/selcache.test.js) | Later rule wins at equal specificity |
| INS-13 | At-rest cascade | [`selcache.test.js`](../test/inspect/selcache.test.js) | `!important` wins over specificity |
| INS-14 | At-rest cascade | [`selcache.test.js`](../test/inspect/selcache.test.js) | Reads the color out of a `background` shorthand |
| INS-15 | At-rest cascade | [`selcache.test.js`](../test/inspect/selcache.test.js) | Ignores hover rules |
| INS-16 | Cache invalidation | [`selcache.test.js`](../test/inspect/selcache.test.js) | Rebuilds when a media query result flips |
| INS-17 | Cache invalidation | [`selcache.test.js`](../test/inspect/selcache.test.js) | Drops cached hover decls on a rule edit |
| INS-18 | Cache observers | [`selobs.test.js`](../test/inspect/selobs.test.js) | Drops the rule list when a `<style>` is touched in head |
| INS-19 | Cache observers | [`selobs.test.js`](../test/inspect/selobs.test.js) | Leaves the cache alone on a non-sheet head mutation |
| INS-20 | Cache observers | [`selobs.test.js`](../test/inspect/selobs.test.js) | Marks dirty and clears the color cache on a theme change |
| INS-21 | Select no-write | [`selobs.test.js`](../test/inspect/selobs.test.js) | Never writes `CSSRule.style` when selecting a hovered button |
| INS-22 | Select no-write | [`selobs.test.js`](../test/inspect/selobs.test.js) | Asks the UA background for a button with only a hover rule when no rule paints it |
| INS-23 | Sources | [`sources.test.js`](../test/inspect/sources.test.js) | Same-origin script scanning by default; does not strip `renderer/` |
| OVL-1 | Host | [`overlay.test.js`](../test/overlay/overlay.test.js) | Mounts one light-DOM `<div data-uii>` shadow host on enable and removes it on disable |
| OVL-2 | Ignore | [`overlay.test.js`](../test/overlay/overlay.test.js) | Never selects the host and skips elements matching `ignore` selectors |
| OVL-3 | Occlusion | [`overlay.test.js`](../test/overlay/overlay.test.js) | `isCovered` detects controls behind a fixed layer without flagging the layer itself |
| OVL-4 | Top layer | [`overlay.test.js`](../test/overlay/overlay.test.js) | Moves the popover host into an open modal `<dialog>` and returns it on close |
| OVL-5 | Visible set | [`visible.test.js`](../test/overlay/visible.test.js) | Scans everything until the IntersectionObserver reports, then only intersecting elements (off-screen ones are never measured) |
| OVL-6 | Visible set | [`visible.test.js`](../test/overlay/visible.test.js) | An element leaving the viewport drops out, and nodes added later join the watch |
| PNL-1 | Tree | [`tree.test.js`](../test/panel/tree.test.js) | Reselect moves `.on` without rebuilding the rows |
| PNL-2 | Ask note | [`asknote.test.js`](../test/panel/asknote.test.js) | The note joins that element's Copy ID line as `— ask: …` and drops out when emptied |
| PNL-3 | Ask note | [`asknote.test.js`](../test/panel/asknote.test.js) | Notes are listed in the Changes box next to the CSS edits, and notes of removed elements drop out |
| SKN-1 | Contrast | [`skin.test.js`](../test/skin/skin.test.js) | Light mode tokens meet WCAG contrast |
| SKN-2 | Contrast | [`skin.test.js`](../test/skin/skin.test.js) | Dark mode tokens meet WCAG contrast |
| SKN-3 | Tokens | [`skin.test.js`](../test/skin/skin.test.js) | Both schemes define every token the skin CSS uses |

## Add a test

1. Put the file under `test/<feature>/`, mirroring where the code lives in `src/<feature>/`. Name it `<name>.test.js`.
2. Take the next Id for that folder's prefix.
3. Add the row in `test/<feature>/README.md` and in the table above. Both must match.
4. Run `node --test test/<feature>/`, then `npm test`.
