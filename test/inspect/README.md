# test/inspect

Tests for `src/inspect/`. One row per runtime test; Ids are `INS-<n>`. Run: `node --test test/inspect/`. See [`test/README.md`](../README.md) and [`docs/tests.md`](../../docs/tests.md).

| Id | Feature | File | Guarantee |
|---|---|---|---|
| INS-1 | CSSOM walk | `cssvars.test.js` | Skips inactive `@media` and disabled sheets so `uiiVarRule` targets the active rule |
| INS-2 | CSSOM walk | `cssvars.test.js` | Walks `@import` rules, CSS Nesting and `adoptedStyleSheets` |
| INS-3 | Declaration split | `cssvars.test.js` | Splits declarations without breaking `data:` URIs or comments |
| INS-4 | Format | `format.test.js` | Handles SVG `classList`, anchor quote escaping and modern colors |
| INS-5 | Match style | `matchstyle.test.js` | Does not truncate matched rules at 30 |
| INS-6 | Rule index | `ruleindex.test.js` | Index returns exactly what brute-force `el.matches` finds, in sheet order |
| INS-7 | Select cache | `selcache.test.js` | Reuses the rule list on a second select |
| INS-8 | Select cache | `selcache.test.js` | Rebuilds when a `<style>` is added |
| INS-9 | Select cache | `selcache.test.js` | Cached select is faster than cold on 3k rules and 300 vars |
| INS-10 | Select no-write | `selcache.test.js` | At-rest hovered button bg resolves without writing any `CSSRule.style` |
| INS-11 | At-rest cascade | `selcache.test.js` | Higher specificity beats a later lower one |
| INS-12 | At-rest cascade | `selcache.test.js` | Later rule wins at equal specificity |
| INS-13 | At-rest cascade | `selcache.test.js` | `!important` wins over specificity |
| INS-14 | At-rest cascade | `selcache.test.js` | Reads the color out of a `background` shorthand |
| INS-15 | At-rest cascade | `selcache.test.js` | Ignores hover rules |
| INS-16 | Cache invalidation | `selcache.test.js` | Rebuilds when a media query result flips |
| INS-17 | Cache invalidation | `selcache.test.js` | Drops cached hover decls on a rule edit |
| INS-18 | Cache observers | `selobs.test.js` | Drops the rule list when a `<style>` is touched in head |
| INS-19 | Cache observers | `selobs.test.js` | Leaves the cache alone on a non-sheet head mutation |
| INS-20 | Cache observers | `selobs.test.js` | Marks dirty and clears the color cache on a theme change |
| INS-21 | Select no-write | `selobs.test.js` | Never writes `CSSRule.style` when selecting a hovered button |
| INS-22 | Select no-write | `selobs.test.js` | Asks the UA background for a button with only a hover rule when no rule paints it |
| INS-23 | Sources | `sources.test.js` | Same-origin script scanning by default; does not strip `renderer/` |
