// BLD-2..BLD-4: ORDER lists every src file once, folders stay small, layers stay pinned.
const { test, describe } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { ROOT, SRC, readOrder, srcFiles, walkDirs, refTable } = require('./srcmap.js');

const ALLOWED = {
  app: ['edit', 'inspect', 'overlay', 'panel'],
  edit: ['app', 'inspect', 'overlay', 'panel'],
  inspect: ['app', 'edit', 'overlay', 'panel'],
  overlay: ['app', 'edit', 'inspect', 'panel', 'skin', 'bounce'],
  panel: ['app', 'edit', 'inspect', 'overlay', 'skin'],
  skin: [],
  bounce: [],
};

describe('BLD-2 ORDER', () => {
  test('lists every src file once and every entry has a file', () => {
    const order = readOrder();
    const dupes = order.filter((n, i) => order.indexOf(n) !== i);
    assert.deepStrictEqual(dupes, [], `duplicate ORDER entries: ${dupes.join(', ')}`);
    const files = srcFiles();
    const orphan = files.filter((n) => !order.includes(n));
    const missing = order.filter((n) => !fs.existsSync(path.join(SRC, n + '.js')));
    assert.deepStrictEqual(orphan, [], `src files missing from ORDER: ${orphan.join(', ')}`);
    assert.deepStrictEqual(missing, [], `ORDER entries without a file: ${missing.join(', ')}`);
  });
});

describe('BLD-3 folder size', () => {
  const dirs = [...walkDirs(SRC), ...walkDirs(path.join(ROOT, 'test'))];
  test('no src or test folder holds more than 12 files', () => {
    const big = dirs.map((d) => [d, fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isFile() && e.name !== 'README.md').length])
      .filter(([, n]) => n > 12).map(([d, n]) => `${path.relative(ROOT, d)} (${n} files)`);
    assert.deepStrictEqual(big, [], `folders over 12 files: ${big.join(', ')}`);
  });
  test('every src folder has a README.md', () => {
    const bare = walkDirs(SRC).filter((d) => !fs.existsSync(path.join(d, 'README.md'))).map((d) => path.relative(ROOT, d));
    assert.deepStrictEqual(bare, [], `src folders without README.md: ${bare.join(', ')}`);
  });
});

describe('BLD-4 layers', () => {
  const table = refTable();
  const edges = (from) => [...(table.get(from) || new Map()).keys()];
  const sources = (to) => [...table.keys()].filter((f) => edges(f).includes(to)).sort();
  test('skin and bounce reference no other feature', () => {
    for (const leaf of ['skin', 'bounce']) assert.deepStrictEqual(edges(leaf), [], `${leaf} references: ${edges(leaf).join(', ')}`);
  });
  test('only overlay and panel reference skin; only overlay references bounce', () => {
    assert.deepStrictEqual(sources('skin'), ['overlay', 'panel'], `skin referenced by: ${sources('skin').join(', ')}`);
    assert.deepStrictEqual(sources('bounce'), ['overlay'], `bounce referenced by: ${sources('bounce').join(', ')}`);
  });
  test('folder references match the pinned ALLOWED map', () => {
    for (const from of Object.keys(ALLOWED)) {
      assert.deepStrictEqual(edges(from).sort(), [...ALLOWED[from]].sort(), `${from} references ${edges(from).sort().join(', ')}; pinned: ${ALLOWED[from].join(', ')}`);
    }
    const extra = [...table.keys()].filter((f) => !(f in ALLOWED));
    assert.deepStrictEqual(extra, [], `unpinned feature folders: ${extra.join(', ')}`);
  });
});
