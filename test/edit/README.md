# test/edit

Tests for `src/edit/`. One row per runtime test; Ids are `EDT-<n>`. Run: `node --test test/edit/`. See [`test/README.md`](../README.md) and [`docs/tests.md`](../../docs/tests.md).

| Id | Feature | File | Guarantee |
|---|---|---|---|
| EDT-1 | Color field | `colorfield.test.js` | Compact color row does not overwrite the main `uiiCpPair` slot |
| EDT-2 | Own rules | `editdecl.test.js` | `uiiOwnRules` matches Tailwind escaped classes and rejects `:not()` false positives |
| EDT-3 | Probe | `probe.test.js` | Probes non-length properties (border-top-style, display) and restores styles in `finally` |
| EDT-4 | Standing edits | `standing-edits.test.js` | Formats changes and opens the vars panel without crashing when info is null |
| EDT-5 | Undo | `undo.test.js` | Undoes several edits cleanly without TypeError and prunes emptied edits |
| EDT-6 | Undo | `undo.test.js` | Forgets undo steps for edited child elements (`e.kids`) |
| EDT-7 | Reset | `undo.test.js` | Per-field reset is enabled and works when the text edit landed on a child |
| EDT-8 | Batch probe | `batchprobe.test.js` | Finds the same winning rule for every field as probing each field alone |
| EDT-9 | Batch probe | `batchprobe.test.js` | Settles every contested field in a couple of element reads and puts the rules back |
| EDT-10 | Batch probe | `batchprobe.test.js` | Keeps an inline value on the element through the probe |
| EDT-11 | Batch probe | `batchprobe.test.js` | Probes a parent and its text child in one pass without mixing their answers |
