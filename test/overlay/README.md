# test/overlay

Tests for `src/overlay/`. One row per runtime test; Ids are `OVL-<n>`. Run: `node --test test/overlay/`. See [`test/README.md`](../README.md) and [`docs/tests.md`](../../docs/tests.md).

| Id | Feature | File | Guarantee |
|---|---|---|---|
| OVL-1 | Host | `overlay.test.js` | Mounts one light-DOM `<div data-uii>` shadow host on enable and removes it on disable |
| OVL-2 | Ignore | `overlay.test.js` | Never selects the host and skips elements matching `ignore` selectors |
| OVL-3 | Occlusion | `overlay.test.js` | `isCovered` detects controls behind a fixed layer without flagging the layer itself |
| OVL-4 | Top layer | `overlay.test.js` | Moves the popover host into an open modal `<dialog>` and returns it on close |
| OVL-5 | Visible set | `visible.test.js` | Scans everything until the IntersectionObserver reports, then only intersecting elements (off-screen ones are never measured) |
| OVL-6 | Visible set | `visible.test.js` | An element leaving the viewport drops out, and nodes added later join the watch |
