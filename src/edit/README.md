# src/edit

Live editing of styles, text, variables and states. Part of the [source map](../README.md).

## Owns

| File | What it holds |
|---|---|
| `content.js` | Live editing of the words on screen (the Text row). |
| `editcards.js` | Shared field chrome, reset key, shorthand table, paired-field sync, and `uiiRenderEditRows`. |
| `editcascade.js` | What the page draws: the winning rule vs losing rules for a property. |
| `editprobe.js` | Rule lookups and probes: the matched rule that really sets a property. |
| `editbatch.js` | The same probe for every panel field at once: one page restyle per pin instead of one per field. |
| `editquery.js` | Read side of edits: per-element lookups, edit counts, and change-list formatting. |
| `editreset.js` | Batch resets of several props on one or more elements. |
| `editrows.js` | Edit state: per-element original style, typed value and computed value before. |
| `editrules.js` | "Apply to similar": rewrite the matching CSS rule in memory. |
| `edittext.js` | Text edits follow to every element that draws the text. |
| `cascade/` | The rule that wins a property, ranked without writing to the sheets: [README](cascade/README.md). |
| `number/` | Number fields and design-tool field cards: [README](number/README.md). |
| `color/` | Color picker and color fields: [README](color/README.md). |
| `vars/` | Variables, declarations, states, own and inherited props: [README](vars/README.md). |
| `undo.js` | Take back the last edit and leave the rest standing. |

## May import

The code is one IIFE, so "import" means "references globals defined in". Pinned by BLD-8: `app`, `inspect`, `overlay`, `panel`.

Only top-level `const` initialisation order is binding (see `ORDER` in [`build.js`](../../build.js)).

## Entry points

Top-level names other folders use:

- `uiiRenderEditRows`
- `uiiEditsFor`
- `uiiEditCount`
- `uiiFormatChanges`
- `uiiResetEdits`
- `uiiColorPickerOpen`
- `uiiToggleVars`

Tests: [`test/edit/`](../../test/edit/README.md)
