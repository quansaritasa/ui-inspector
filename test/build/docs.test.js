// BLD-5, BLD-6: every docs page has tests; spec docs carry no history words.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { ROOT, walkDirs } = require('./srcmap.js');

const HISTORY = /\b(formerly|previously|used to|renamed|older|old|legacy|no longer|anymore|moved from|originally|deprecated|obsolete|phase \d+|iteration|changelog|was split|were split)\b/i;

const mdIn = (dir, deep) => (deep ? walkDirs(dir) : [dir]).flatMap((d) => fs.readdirSync(d)
  .filter((f) => f.endsWith('.md') && (deep ? f === 'README.md' : true)).map((f) => path.join(d, f)));

test('BLD-5 every docs/pages page has tests and links them', () => {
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

test('BLD-6 spec docs carry no history words', () => {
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
