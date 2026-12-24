# test/panel

Tests for `src/panel/`. One row per runtime test; Ids are `PNL-<n>`. Run: `node --test test/panel/`. See [`test/README.md`](../README.md) and [`docs/tests.md`](../../docs/tests.md).

| Id | Feature | File | Guarantee |
|---|---|---|---|
| PNL-1 | Tree | `tree.test.js` | Reselect moves `.on` without rebuilding the rows |
