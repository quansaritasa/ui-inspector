# Contracts

Promises that must not break silently. "Guard" is the test Id from [tests](tests.md), or "unguarded".

## Public API

Typed contract: [`src/ui-inspector.d.ts`](../src/ui-inspector.d.ts). Runtime object: `uiiApi` in [`src/app/core.js`](../src/app/core.js). Prose: `## API` in the [README](../README.md).

| Method | Guard |
|---|---|
| `init` | APP-1 |
| `enable` | APP-1 |
| `disable` | APP-4 |
| `toggle` | APP-1 |
| `destroy` | APP-5 |
| `select` | APP-1 |
| `info` | unguarded |
| `isOn` | APP-2 |
| `formatForAI` | APP-1 |
| `formatDetails` | unguarded |
| `isCovered` | OVL-3 |
| `editCount` | APP-5 |

## Host element

| Promise | Guard |
|---|---|
| One light-DOM `<div data-uii>` hosts a shadow root with everything drawn | OVL-1 |
| The host and everything inside it is never selectable or outlined, so the inspector does not inspect itself; page code can match `[data-uii]` to exclude it | OVL-2 |
| `ignore` option selectors are skipped the same way | OVL-2 |
| Popover host follows an open modal `<dialog>` into the top layer and returns on close | OVL-4 |

## Bounce (standalone)

| Promise | Guard |
|---|---|
| `Bounce.attach` and `Bounce.play` work with no inspector present | unguarded |
| Everything from the `/* ---- standalone export` marker down is dropped by the build; above it is plain browser code with no dependencies | unguarded |
| `require('bounce.js')` returns `Bounce`; in a browser it sets `window.Bounce` | unguarded |

## Build

| Promise | Guard |
|---|---|
| Every `src/**/*.js` is in `ORDER` once and every `ORDER` entry has a file | BLD-2 (and build exits 1) |
| Duplicate top-level names fail the build | build exits 1 |
| `dist/ui-inspector.js`, `dist/ui-inspector.d.ts`, `extension/ui-inspector.js` and the manifest version stay in sync with `package.json` | BLD-1 |

## Environment assumptions the tests stub

| Assumption | Guard |
|---|---|
| `window.getComputedStyle` returns resolved values for an element | whole suite via `test/harness.js` |
| `document.styleSheets` exposes `cssRules`, `@media`, `@import`, nesting and `adoptedStyleSheets` | INS-1, INS-2 |
| Selecting never writes to `CSSRule.style` | INS-10, INS-21 |
