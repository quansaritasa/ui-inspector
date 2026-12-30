# Decisions

One line each, newest on top: date, decision, reason, rule that settled it.
Rules are the "Deciding alone" order from dcoder's `north-star.md` (ui-inspector has no north star of its own): 1 in the docs, 2 a reference app shows it, 3 a sibling repo does it, 4 smaller, reversible, testable, 5 safer.

- 2026-12-30 — Slow pin on long pages: the panel's rule probes run batched (`edit/editbatch.js`), every field's sentinels written at once, instead of one probe per field. Reason: each probe restyled the whole page; a pin in a 120-reply chat (18.6k nodes) took 3.6 s, now 0.35 s. Drawing the panel first and probing after paint was the other option and was dropped: it only moves the freeze. Rule 4 (removes the cost, testable against the per-field probe).
- 2026-12-30 — The batch covers a fixed list of the cards' properties; anything else is probed alone as before. Reason: priming every declared property adds sentinels that can move each other. Rule 5 (safer).
- 2026-12-30 — Three passes: layout and type longhands, then color / font-size / border-top-style, then the `border` shorthand. Reason: font-size moves every em, color feeds currentColor, a border style turns a width on, and the shorthand overwrites longhands in its rule. Rule 5.
- 2026-12-30 — Only a clear answer (a sentinel of its own, or no change) is cached; any other read is left to the per-field probe. Reason: a wrong rule would send an edit to the wrong place. Rule 5.
- 2026-12-30 — The element and its main text element share passes, one sentinel per rule; another element's sentinel showing on the child means the value is inherited. Reason: one restyle per pass, not per element. Rule 4.
- 2026-12-30 — Slow draw on big tables/lists/trees: an IntersectionObserver keeps the on-screen candidates and `uiiControls` scans only those (`overlay/visible.js`). Reason: the scan read the rect of every match, off-screen ones included. Rule 4 (smaller than subtree culling, which misses absolutely positioned children; testable with a mock observer).
- 2026-12-30 — Full scan stays as the fallback until the observer's first report and where it does not exist. Reason: the report is async, so an empty set would outline nothing. Rule 5 (safer).
- 2026-12-30 — Added `id`, `role`, `data-ui`, `contenteditable` to the main MutationObserver's attribute filter. Reason: those turn an element into a candidate the observer must start watching. Rule 5.
- 2026-12-30 — Tree-panel windowing left out. Reason: not shown slow; the tree already caps at 300 kids per node. Rule 4.
- 2026-12-30 — The queue is the existing All changes box: CSS edits plus a numbered `Per element` list, one Copy for AI button. Reason: no second box or button, redo left out. Rule 4 (smallest); borrowed from Lavish's queue.
- 2026-12-30 — Notes live in a `Map` of `{note, info}` (not a `WeakMap`), pruned when the element leaves the page. Reason: the box must walk every note. Rule 4.
- 2026-12-30 — Ask note is stored per element in a `WeakMap`, appended to the Copy ID line as `— ask: …`. Reason: reuses the existing Copy ID and pick-list paste with no new buttons or queue. Rule 4 (smallest, reversible, testable); borrowed from Lavish's anchored notes.
- 2026-12-30 — Note state sits in `inspect/`, only the box sits in `panel/`. Reason: BLD-8 lets `inspect` reference `app` only, and the Copy ID line (in `inspect`) must read the note. Rule 1 (the layer guard).
- 2026-12-30 — Queue panel, per-note cards, jump-to-card and a send-to-AI server are not built yet. Reason: each is larger and the note covers the common case first. Rule 4.
- 2026-12-30 — dcoder's `north-star.md` was used for its decision rules only; its hard decisions (Go, Wails, dkit) do not apply here. Reason: the file belongs to another repo. Rule 1.
