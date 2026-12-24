// Docs guards: page test links, history-word ban, and test-index parity.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { ROOT, walkDirs } = require('./srcmap.js');

const HISTORY = /\b(formerly|previously|used to|renamed|older|old|legacy|no longer|anymore|moved from|originally|deprecated|obsolete|phase \d+|iteration|changelog|was split|were split)\b/i;

const mdIn = (dir, deep) => (deep ? walkDirs(dir) : [dir]).flatMap((d) => fs.readdirSync(d)
  .filter((f) => f.endsWith('.md') && (deep ? f === 'README.md' : true)).map((f) => path.join(d, f)));

test('every docs/pages page has tests and links them', () => {
  const pagesDir = path.join(ROOT, 'docs', 'pages');
  const bad = [];
  for (const f of fs.readdirSync(pagesDir).filter((x) => x.endsWith('.md'))) {
    const name = f.replace(/\.md$/, '');
    const dir = path.join(ROOT, 'test', name);
    const hasTests = fs.existsSync(dir) && fs.readdirSync(dir).some((x) => x.endsWith('.test.js'));
    if (!hasTests) bad.push(`docs/pages/${f}: test/${name}/ has no *.test.js`);
    if (!fs.readFileSync(path.join(pagesDir, f), 'utf8').includes(`../../test/${name}/README.md`)) {
      bad.push(`docs/pages/${f}: no link to ../../test/${name}/README.md`);
    }
  }
  assert.deepStrictEqual(bad, [], bad.join('\n'));
});

test('spec docs carry no history words', () => {
  const files = [
    ...mdIn(path.join(ROOT, 'docs'), false), ...mdIn(path.join(ROOT, 'docs', 'pages'), false),
    ...mdIn(path.join(ROOT, 'src'), true), ...mdIn(path.join(ROOT, 'test'), true), path.join(ROOT, 'README.md'),
  ];
  const hits = [];
  for (const f of files) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      const m = HISTORY.exec(line);
      if (m) hits.push(`${path.relative(ROOT, f)}:${i + 1}: "${m[0]}"`);
    });
  }
  assert.deepStrictEqual(hits, [], `history words:\n${hits.join('\n')}`);
});

test('docs/tests.md and test/*/README.md match each other and the test files', () => {
  const docText = fs.readFileSync(path.join(ROOT, 'docs', 'tests.md'), 'utf8');
  const docRows = [...docText.matchAll(/^\| ([A-Z]+-\d+) \| ([^|]+) \| \[`([^`]+)`\]\(([^)]+)\) \| ([^|]+) \|$/gm)]
    .map((m) => ({ id: m[1], feat: m[2].trim(), file: m[3], href: m[4], desc: m[5].trim() }));
  const testDirs = fs.readdirSync(path.join(ROOT, 'test'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  const diffs = [];
  let matched = 0;
  for (const dir of testDirs) {
    const rmd = fs.readFileSync(path.join(ROOT, 'test', dir, 'README.md'), 'utf8');
    const local = [...rmd.matchAll(/^\| ([A-Z]+-\d+) \| ([^|]+) \| `([^`]+)` \| ([^|]+) \|$/gm)]
      .map((m) => ({ id: m[1], feat: m[2].trim(), file: m[3], desc: m[4].trim() }));
    const inDoc = docRows.filter((r) => r.href.startsWith(`../test/${dir}/`));
    matched += inDoc.length;
    if (local.length !== inDoc.length) diffs.push(`test/${dir}: README has ${local.length} rows, docs/tests.md has ${inDoc.length}`);
    for (let i = 0; i < Math.max(local.length, inDoc.length); i++) {
      const a = local[i], b = inDoc[i];
      if (!a || !b || a.id !== b.id || a.feat !== b.feat || a.file !== b.file || a.desc !== b.desc || b.href !== `../test/${dir}/${b.file}`) {
        diffs.push(`test/${dir} row ${i + 1}: README=${a ? a.id : 'missing'} docs=${b ? `${b.id}(${b.href})` : 'missing'}`);
      }
    }
    const files = fs.readdirSync(path.join(ROOT, 'test', dir)).filter((f) => f.endsWith('.test.js')).sort();
    for (const f of files) if (!local.some((r) => r.file === f)) diffs.push(`test/${dir}/${f} missing from README.md`);
    for (const r of local) if (!files.includes(r.file)) diffs.push(`test/${dir}/${r.file} listed in README.md does not exist`);
  }
  if (matched !== docRows.length) {
    const valid = new Set(testDirs.map((d) => `../test/${d}/`));
    const orphan = docRows.filter((r) => ![...valid].some((p) => r.href.startsWith(p))).map((r) => `${r.id}(${r.href})`);
    diffs.push(`orphan rows in docs/tests.md: ${orphan.join(', ')}`);
  }
  assert.deepStrictEqual(diffs, [], diffs.join('\n'));
});
