// Build layout guards: ORDER completeness, folder sizes, file lengths, and layer boundaries.
const { test, describe } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { ROOT, SRC, readOrder, srcFiles, stripJs, topDecls, featureOf, walkDirs, refTable } = require('./srcmap.js');

const ALLOWED = {
  app: ['edit', 'inspect', 'overlay', 'panel'],
  edit: ['app', 'inspect', 'overlay', 'panel'],
  inspect: ['app'],
  overlay: ['app', 'edit', 'inspect', 'panel', 'skin', 'bounce'],
  panel: ['app', 'edit', 'inspect', 'overlay', 'skin'],
  skin: [],
  bounce: [],
};

const LINE_EXEMPT = new Set(['test/harness.js']);

describe('BLD ORDER', () => {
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

describe('BLD folder & file hygiene', () => {
  const dirs = [...walkDirs(SRC), ...walkDirs(path.join(ROOT, 'test'))];
  test('no src or test folder holds more than 12 files', () => {
    const big = dirs.map((d) => [d, fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isFile() && e.name !== 'README.md').length])
      .filter(([, n]) => n > 12).map(([d, n]) => `${path.relative(ROOT, d)} (${n} files)`);
    assert.deepStrictEqual(big, [], `folders over 12 files: ${big.join(', ')}`);
  });
  test('every src and test folder has a README.md', () => {
    const bare = dirs.filter((d) => !fs.existsSync(path.join(d, 'README.md'))).map((d) => path.relative(ROOT, d));
    assert.deepStrictEqual(bare, [], `folders without README.md: ${bare.join(', ')}`);
  });
  test('no src or test JS file exceeds 200 lines (except test/harness.js)', () => {
    const over = [];
    for (const d of dirs) {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        if (!e.isFile() || !e.name.endsWith('.js')) continue;
        const rel = path.relative(ROOT, path.join(d, e.name)).split(path.sep).join('/');
        if (LINE_EXEMPT.has(rel)) continue;
        const src = fs.readFileSync(path.join(d, e.name), 'utf8');
        const lines = src ? src.replace(/\n$/, '').split('\n').length : 0;
        if (lines > 200) over.push(`${rel} (${lines} lines)`);
      }
    }
    assert.deepStrictEqual(over, [], `files over 200 lines: ${over.join(', ')}`);
  });
});

describe('BLD layers', () => {
  const table = refTable();
  const edges = (from) => [...(table.get(from) || new Map()).keys()];
  const sources = (to) => [...table.keys()].filter((f) => edges(f).includes(to)).sort();
  test('skin and bounce reference no other feature; inspect references only app', () => {
    for (const leaf of ['skin', 'bounce']) assert.deepStrictEqual(edges(leaf), [], `${leaf} references: ${edges(leaf).join(', ')}`);
    assert.deepStrictEqual(edges('inspect'), ['app'], `inspect references: ${edges('inspect').join(', ')}`);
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
  test('edit/color and edit/vars do not depend on edit/number', () => {
    const sub = refTable((f) => (f.startsWith('edit/') ? (f.split('/').length === 3 ? f.split('/').slice(0, 2).join('/') : 'edit') : f.split('/')[0]));
    for (const from of ['edit/color', 'edit/vars']) {
      const refs = [...((sub.get(from) || new Map()).get('edit/number') || [])];
      assert.deepStrictEqual(refs, [], `${from} references edit/number: ${refs.join(', ')}`);
    }
  });
  test('srcmap strips comments/strings, parses multi-decl, and isolates root files', () => {
    const cleaned = stripJs('// uiiFake\n/* uiiBlock */ const s = "uiiStr"; const t = `pre ${uiiKeep("uiiInnerStr", "}")} post`; else /uiiRe/.test(s); const a = i++ / uiiDiv1() / 2; const b = obj.return / uiiDiv2() / 2;');
    assert.ok(!cleaned.includes('uiiFake') && !cleaned.includes('uiiBlock') && !cleaned.includes('uiiStr') && !cleaned.includes('uiiInnerStr') && !cleaned.includes('uiiRe'));
    assert.ok(cleaned.includes('uiiKeep') && cleaned.includes('uiiDiv1') && cleaned.includes('uiiDiv2'));
    assert.deepStrictEqual(topDecls('const UII_MIN_W = 320, UII_MIN_H = 120;'), ['UII_MIN_W', 'UII_MIN_H']);
    assert.deepStrictEqual(topDecls('const RE = /a, b/, A = /* , fake */ 1, Q = /"/, B = 2;'), ['RE', 'A', 'Q', 'B']);
    assert.deepStrictEqual(topDecls('const { a, b: { c, d: alias = 1 } } = obj, [x, [y, z]] = arr;'), ['a', 'c', 'alias', 'x', 'y', 'z']);
    assert.deepStrictEqual(topDecls('const Bounce = (() => {'), ['Bounce']);
    assert.strictEqual(featureOf('bounce'), 'bounce');
    assert.strictEqual(featureOf('stray'), 'root/stray');
  });
});
