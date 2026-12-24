# test

Tests mirror `src/`: `test/<feature>/<name>.test.js` covers `src/<feature>/`. `test/build/` covers `build.js` packaging. Full page: [docs/tests.md](../docs/tests.md).

## Folders

| Folder | Prefix | Table |
|---|---|---|
| `app/` | APP | [README](app/README.md) |
| `build/` | BLD | [README](build/README.md) |
| `edit/` | EDT | [README](edit/README.md) |
| `inspect/` | INS | [README](inspect/README.md) |
| `overlay/` | OVL | [README](overlay/README.md) |
| `panel/` | PNL | [README](panel/README.md) |
| `skin/` | SKN | [README](skin/README.md) |

## Support files

| File | What it does |
|---|---|
| `harness.js` | Zero-dependency DOM and CSSOM stub for Node. Tests load `dist/ui-inspector.js` against it, so run `node build.js` first (`npm test` does). |
| `run.js` | Walks `test/` recursively, runs every `*.test.js` through `node --test`, prints one summary line. `node test/run.js --list` prints the files and runs nothing. |
