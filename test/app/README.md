# test/app

Tests for `src/app/`. One row per runtime test; Ids are `APP-<n>`. Run: `node --test test/app/`. See [`test/README.md`](../README.md) and [`docs/tests.md`](../../docs/tests.md).

| Id | Feature | File | Guarantee |
|---|---|---|---|
| APP-1 | Lifecycle | `lifecycle.test.js` | `enable`/`toggle`/`select`/`formatForAI` work before `init()` |
| APP-2 | Lifecycle | `lifecycle.test.js` | No crash and `isOn` stays off when `document.body` is missing |
| APP-3 | Copy | `lifecycle.test.js` | Alt+click copies the exact element; a plain click does not |
| APP-4 | Page variables | `lifecycle.test.js` | `varsMode` resets on disable so Page variables opens on first press after reopen |
| APP-5 | Teardown | `lifecycle.test.js` | Observers disconnect and caches clear on unmount and destroy |
