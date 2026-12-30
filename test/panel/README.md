# test/panel

Tests for `src/panel/`. One row per runtime test; Ids are `PNL-<n>`. Run: `node --test test/panel/`. See [`test/README.md`](../README.md) and [`docs/tests.md`](../../docs/tests.md).

| Id | Feature | File | Guarantee |
|---|---|---|---|
| PNL-1 | Tree | `tree.test.js` | Reselect moves `.on` without rebuilding the rows |
| PNL-2 | Ask note | `asknote.test.js` | The note joins that element's Copy ID line as `— ask: …` and drops out when emptied |
| PNL-3 | Ask note | `asknote.test.js` | Notes are listed in the Changes box next to the CSS edits, and notes of removed elements drop out |
