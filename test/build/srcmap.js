// Helpers for layout guards. Reads build.js as text: requiring it would build.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, 'src');

function readOrder() {
  const m = /^const ORDER = (\[.*\]);$/m.exec(fs.readFileSync(path.join(ROOT, 'build.js'), 'utf8'));
  if (!m) throw new Error('build.js: const ORDER = [...] line not found');
  return JSON.parse(m[1].replace(/'/g, '"'));
}

function walkDirs(root) {
  const out = [root];
  for (const e of fs.readdirSync(root, { withFileTypes: true })) {
    if (e.isDirectory() && e.name !== 'node_modules') out.push(...walkDirs(path.join(root, e.name)));
  }
  return out;
}

function srcFiles() {
  const out = [];
  for (const dir of walkDirs(SRC)) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isFile() && e.name.endsWith('.js')) {
        out.push(path.relative(SRC, path.join(dir, e.name)).replace(/\.js$/, '').split(path.sep).join('/'));
      }
    }
  }
  return out.sort();
}

function sourceOf(name) {
  return fs.readFileSync(path.join(SRC, name + '.js'), 'utf8').split('/* ---- standalone export')[0];
}

// name -> file that declares it at top level (same regex as build.js).
function topLevelNames() {
  const names = new Map();
  for (const file of srcFiles()) {
    for (const line of sourceOf(file).split('\n')) {
      const m = /^(?:async\s+)?function\s+(\w+)|^(?:const|let|var)\s+(\w+)\s*=/.exec(line);
      if (m) names.set(m[1] || m[2], file);
    }
  }
  return names;
}

function featureOf(name) {
  return name.includes('/') ? name.split('/')[0] : 'bounce';
}

// feature -> Map(other feature -> sorted names it references).
function refTable() {
  const owner = topLevelNames();
  const table = new Map();
  for (const file of srcFiles()) {
    const from = featureOf(file);
    if (!table.has(from)) table.set(from, new Map());
    const ids = new Set(sourceOf(file).match(/[A-Za-z_$][\w$]*/g) || []);
    for (const id of ids) {
      if (!owner.has(id)) continue;
      const to = featureOf(owner.get(id));
      if (to === from) continue;
      const row = table.get(from);
      if (!row.has(to)) row.set(to, new Set());
      row.get(to).add(id);
    }
  }
  return table;
}

module.exports = { ROOT, SRC, readOrder, srcFiles, topLevelNames, featureOf, walkDirs, refTable };
