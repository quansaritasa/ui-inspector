# test/build

Tests for `src/../build.js/`. One row per runtime test; Ids are `BLD-<n>`. Run: `node --test test/build/`. See [`test/README.md`](../README.md) and [`docs/tests.md`](../../docs/tests.md).

| Id | Feature | File | Guarantee |
|---|---|---|---|
| BLD-1 | Packaging | `packaging.test.js` | dist, extension copy, d.ts and manifest version stay in sync |
