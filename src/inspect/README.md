# src/inspect

Reading facts: element data, stylesheet lookups, "Copy for AI" text. Part of the [source map](../README.md).

## Owns

| File | What it holds |
|---|---|
| `atrest.js` | The `:hover`/`:active` rules that paint a background, read once per collect. |
| `cssvars.js` | Stylesheet lookups: which custom property and which selectors set a value. |
| `format.js` | Value formatting: color normalisation and the "Copy for AI" text block. |
| `formatchanges.js` | Change list formatting, continuing `format.js`. |
| `inspect.js` | Turns one DOM element into the plain facts object the panel renders. |
| `matchstyle.js` | "Match the last pick": props that differ between picked elements. |
| `ruleindex.js` | Matched rules looked up by key (right-most id/class/tag) instead of `matches()` on all. |
| `selcache.js` | Stylesheet-derived data cached until the sheets change. |
| `sources.js` | Which same-origin script files mention the element's id and classes. |

## May import

The code is one IIFE, so "import" means "references globals defined in". Observed today, not enforced: `app`, `edit`, `overlay`, `panel` (observed, not enforced).

Only top-level `const` initialisation order is binding (see `ORDER` in [`build.js`](../../build.js)).

## Entry points

Top-level names other folders use:

- `uiiCollect`
- `uiiFormatForAI`
- `uiiFormatChanges`
- `uiiEditCount`
- `uiiAllRules`

Tests: [`test/inspect/`](../../test/inspect/README.md)
