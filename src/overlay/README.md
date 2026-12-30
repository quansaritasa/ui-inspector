# src/overlay

What is drawn over the page: host, outlines, spacing, top layer, events. Part of the [source map](../README.md).

## Owns

| File | What it holds |
|---|---|
| `events.js` | Pointer events captured on window, hover and pinning. |
| `occlusion.js` | Is a fixed layer painting over the element? Asked once per scan. |
| `overlay.js` | The `data-uii` host, its shadow root, outlines and the hover box. |
| `overlaydraw.js` | Controls, outlines and picks, continuing `overlay.js`. |
| `visible.js` | On-screen candidates kept by an IntersectionObserver, so a draw scans what is visible, not every match; full scan until it reports or without it. |
| `spacing.js` | Padding (green) and margin (orange) bands for the pinned element. |
| `toast.js` | `uiiFlash`: a short message in the badge. |
| `toplayer.js` | Keeps the host above a modal `<dialog>` in the top layer. |

## May import

The code is one IIFE, so "import" means "references globals defined in". Pinned by BLD-8: `app`, `edit`, `inspect`, `panel`, `skin`, `bounce`.

Only top-level `const` initialisation order is binding (see `ORDER` in [`build.js`](../../build.js)).

## Entry points

Top-level names other folders use:

- `uiiSelect`
- `uiiMount`
- `uiiUnmount`
- `uiiBindEvents`
- `uiiOcclusion`

Tests: [`test/overlay/`](../../test/overlay/README.md)
