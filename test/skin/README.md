# test/skin

Tests for `src/skin/`. One row per runtime test; Ids are `SKN-<n>`. Run: `node --test test/skin/`. See [`test/README.md`](../README.md) and [`docs/tests.md`](../../docs/tests.md).

| Id | Feature | File | Guarantee |
|---|---|---|---|
| SKN-1 | Contrast | `skin.test.js` | Light mode tokens meet WCAG contrast |
| SKN-2 | Contrast | `skin.test.js` | Dark mode tokens meet WCAG contrast |
| SKN-3 | Tokens | `skin.test.js` | Both schemes define every token the skin CSS uses |
