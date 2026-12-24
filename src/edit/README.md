# src/edit

Live editing of styles, text, variables and states. Part of the [source map](../README.md).

## Owns

| File | What it holds |
|---|---|
| `colorpick.js` | Color swatch and the one shared popover color picker (vendored picker). |
| `content.js` | Live editing of the words on screen (the Text row). |
| `editalign.js` | Align field and cards, continuing `editfields.js`. |
| `editcascade.js` | What the page draws: the winning rule vs losing rules for a property. |
| `editcolor.js` | Color fields: set on the element or driven by a variable. |
| `editcolorfield.js` | The Color card: Text and Background plus the drawn-color follow rows. |
| `editdecl.js` | Edit rules and declaration changes, continuing `editvar.js`. |
| `editfields.js` | Design-tool style fields grouped in cards, all through `uiiSet`. |
| `editinherit.js` | Inherited declarations that really reach the pinned element. |
| `editnum.js` | Number fields: unit dropdown, steppers, arrow keys, scrubbing label. |
| `editnumslot.js` | Own value vs what the text shows for text properties. |
| `editprobe.js` | Rule lookups and probes: the matched rule that really sets a property. |
| `editprops.js` | The pinned element's own declarations and the variables they read. |
| `editquery.js` | Read side of edits: edit text and lookups per element. |
| `editreset.js` | Batch resets of several props on one or more elements. |
| `editrows.js` | Edit state: per-element original style, typed value and computed value before. |
| `editrules.js` | "Apply to similar": rewrite the matching CSS rule in memory. |
| `editstates.js` | State declarations panel (`:hover`, `:focus`, `:disabled`...). |
| `editstep.js` | Ancestor line, stepper and scrub, continuing `editnum.js`. |
| `edittext.js` | Text edits follow to every element that draws the text. |
| `editvar.js` | Variable-driven values (`calc(var(--x) * f)`) edited by factor. |
| `editvars.js` | Page variables: every custom property the sheets declare. |
| `undo.js` | Take back the last edit and leave the rest standing. |

## May import

The code is one IIFE, so "import" means "references globals defined in". Observed today, not enforced: `app`, `inspect`, `overlay`, `panel` (observed, not enforced).

Only top-level `const` initialisation order is binding (see `ORDER` in [`build.js`](../../build.js)).

## Entry points

Top-level names other folders use:

- `uiiRenderEditRows`
- `uiiEditsFor`
- `uiiResetEdits`
- `uiiColorPickerOpen`
- `uiiToggleVars`

Tests: [`test/edit/`](../../test/edit/README.md)
