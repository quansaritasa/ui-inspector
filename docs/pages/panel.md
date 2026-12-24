# The details panel

The one surface the inspector draws. Pin an element and the panel shows its facts and lets you edit them. All of it lives in one shadow root under the `data-uii` host.

## Layout

| Part | Where | Source |
|---|---|---|
| Header row: title, tag, undo, reset, then 🌳 🎨 👁 💧, then minimise and close | top | [`panelhead.js`](../../src/panel/panelhead.js) |
| Tree column | left | [`tree.js`](../../src/panel/tree.js) |
| Details rows and copy buttons | right | [`panelrows.js`](../../src/panel/panelrows.js) |
| Panel shell: built once per mount, re-rendered on each selection | whole | [`panel.js`](../../src/panel/panel.js) |
| Edit cards: number, color, align, text, declared, states, variables | inside the rows | [`src/edit/`](../../src/edit/README.md), entry `uiiRenderEditRows` in [`editcards.js`](../../src/edit/editcards.js) |

## Who owns what

| Concern | Owner |
|---|---|
| Building the panel and the `uiiEl` named controls | `panel/panel.js` |
| Header keys and drag | `panel/panelhead.js` |
| Tree rows, hover outline, click to pin | `panel/tree.js` |
| Copy rows and result text | `panel/panelrows.js` |
| Field behaviour and edits | `edit/` |
| Selection and pointer events | `overlay/events.js` |

## States

| State | How it is set | Effect |
|---|---|---|
| Minimised | `—` in the header toggles class `min` | Only the header shows; the button becomes `▢` |
| Pinned | Click an element (or a tree row) | Panel shows that element; Shift+click adds picks |
| Tree on/off | 🌳 or `T` calls `uiiToggleTree` | Tree column shows or hides; panel width follows (clamped to the viewport) |
| Page variables | 🎨 | Panel shows the palette without an element (`varsMode`) |

## Shadow root and top layer

- Everything is inside one shadow root on a `<div data-uii>` host, so page CSS cannot restyle the panel and the panel sheet cannot leak out.
- A modal `<dialog>` sits in the top layer above any z-index. [`overlay/toplayer.js`](../../src/overlay/toplayer.js) moves the host into the top layer as a popover while a dialog is open, then returns it.

## Skin tokens

Colours and sizes come from [`src/skin/`](../../src/skin/README.md): base sheets in `styles.js` and `stylesedit.js`, the dense light/dark override and the `UII_SKIN_TOKENS` palette in `skin.js`. The skin test (SKN-1 to SKN-3 in [tests](../tests.md)) checks contrast and token coverage.

Tests: [`test/panel/`](../../test/panel/README.md) (PNL in [tests](../tests.md)).
