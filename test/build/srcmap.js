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

// Single-pass stripper: drops comments, strings, regexes and template prose while preserving newlines and ${...}.
const RE_AFTER = new Set(['', '(', '[', '{', ',', ';', ':', '=', '!', '&', '|', '?', '+', '-', '*', '%', '^', '~', '<', '>']);
const RE_KW = /^(return|case|throw|typeof|void|delete|in|of|instanceof|new|else|do|yield|await)$/;
function stripJs(code) {
  let out = '', i = 0, last = '';
  const n = code.length, tpl = [];
  const scanTpl = () => {
    while (i < n && code[i] !== '`') {
      if (code[i] === '\\') { if (code[i + 1] === '\n') out += '\n'; i += 2; continue; }
      if (code[i] === '$' && code[i + 1] === '{') { i += 2; out += ' '; tpl.push(0); last = '{'; return; }
      if (code[i] === '\n') out += '\n';
      i++;
    }
    if (i < n) i++;
    out += ' '; last = 'S';
  };
  while (i < n) {
    const c = code[i], next = code[i + 1];
    if (c === '/' && next === '/') { while (i < n && code[i] !== '\n') i++; out += ' '; continue; }
    if (c === '/' && next === '*') {
      i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) { if (code[i] === '\n') out += '\n'; i++; }
      i += 2; out += ' '; continue;
    }
    if (c === '"' || c === "'") { i++; while (i < n && code[i] !== c) { if (code[i] === '\\') i++; i++; } i++; out += ' '; last = 'S'; continue; }
    if (c === '`') { i++; scanTpl(); continue; }
    if (tpl.length && c === '{') tpl[tpl.length - 1]++;
    if (tpl.length && c === '}') {
      if (tpl[tpl.length - 1] === 0) { tpl.pop(); i++; out += ' '; scanTpl(); continue; }
      tpl[tpl.length - 1]--;
    }
    if ((c === '+' && next === '+') || (c === '-' && next === '-')) { out += c + next; last = 'U'; i += 2; continue; }
    if (c === '/' && (RE_AFTER.has(last) || RE_KW.test(last))) {
      i++; let cls = false;
      while (i < n && (code[i] !== '/' || cls)) {
        if (code[i] === '\\') { i += 2; continue; }
        if (code[i] === '[') cls = true; else if (code[i] === ']') cls = false;
        if (code[i] === '\n') break;
        i++;
      }
      i++; while (i < n && /[a-z]/i.test(code[i])) i++;
      out += ' '; last = 'R'; continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      let j = i + 1;
      while (j < n && /[\w$]/.test(code[j])) j++;
      const word = code.slice(i, j);
      last = last === '.' ? 'P' : word; out += word; i = j; continue;
    }
    if (!/\s/.test(c)) last = c;
    out += c; i++;
  }
  return out;
}

function splitTop(str) {
  const out = []; let d = 0, st = 0;
  for (let i = 0; i <= str.length; i++) {
    const c = str[i];
    if (c === '{' || c === '[' || c === '(') d++;
    else if (c === '}' || c === ']' || c === ')') d = Math.max(0, d - 1);
    else if (d === 0 && (c === ',' || i === str.length)) { out.push(str.slice(st, i)); st = i + 1; }
  }
  return out;
}

function extractBindings(pat, names) {
  const t = pat.trim();
  if (!t) return;
  if (t[0] === '{' || t[0] === '[') {
    const isObj = t[0] === '{';
    for (const part of splitTop(t.slice(1, -1))) {
      const p = part.trim();
      if (!p) continue;
      if (p.startsWith('...')) { extractBindings(p.slice(3), names); continue; }
      let d = 0, eqIdx = -1, colIdx = -1;
      for (let i = 0; i < p.length; i++) {
        const c = p[i];
        if (c === '{' || c === '[' || c === '(') d++;
        else if (c === '}' || c === ']' || c === ')') d = Math.max(0, d - 1);
        else if (d === 0 && c === ':' && colIdx < 0 && isObj) colIdx = i;
        else if (d === 0 && c === '=' && eqIdx < 0) { eqIdx = i; break; }
      }
      const lhs = (eqIdx >= 0 ? p.slice(0, eqIdx) : p).trim();
      extractBindings(isObj && colIdx >= 0 ? lhs.slice(colIdx + 1) : lhs, names);
    }
    return;
  }
  const m = /^(\w+)/.exec(t);
  if (m) names.push(m[1]);
}

// Same top-level declaration parser as build.js (strips inline comments/literals, handles multi-decl & nested destructuring).
function topDecls(line) {
  const clean = stripJs(line);
  const fn = /^(?:async\s+)?function\s+(\w+)/.exec(clean);
  if (fn) return [fn[1]];
  const vmDecl = /^(?:const|let|var)\s+(.+)/.exec(clean);
  if (!vmDecl) return [];
  const names = [];
  let depth = 0, expect = true;
  const s = vmDecl[1];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (expect) {
      if (/\s/.test(c)) continue;
      if (c === '{' || c === '[') {
        let d = 1, j = i + 1;
        while (j < s.length && d > 0) { if (s[j] === '{' || s[j] === '[') d++; else if (s[j] === '}' || s[j] === ']') d--; j++; }
        extractBindings(s.slice(i, j), names);
        i = j - 1; expect = false; continue;
      }
      const m = /^(\w+)/.exec(s.slice(i));
      if (m) { names.push(m[1]); i += m[1].length - 1; }
      expect = false; continue;
    }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth = Math.max(0, depth - 1);
    else if (depth === 0 && c === ',') expect = true;
    else if (depth === 0 && c === ';') break;
  }
  return names;
}

function topLevelNames() {
  const names = new Map();
  for (const file of srcFiles()) {
    for (const line of stripJs(sourceOf(file)).split('\n')) {
      for (const id of topDecls(line)) names.set(id, file);
    }
  }
  return names;
}

function featureOf(name) {
  if (name.includes('/')) return name.split('/')[0];
  return name === 'bounce' ? 'bounce' : `root/${name}`;
}

function refTable(groupOf = featureOf) {
  const owner = topLevelNames();
  const table = new Map();
  for (const file of srcFiles()) {
    const from = groupOf(file);
    if (!table.has(from)) table.set(from, new Map());
    const ids = new Set(stripJs(sourceOf(file)).match(/[A-Za-z_$][\w$]*/g) || []);
    for (const id of ids) {
      if (!owner.has(id)) continue;
      const to = groupOf(owner.get(id));
      if (to === from) continue;
      const row = table.get(from);
      if (!row.has(to)) row.set(to, new Set());
      row.get(to).add(id);
    }
  }
  return table;
}

module.exports = { ROOT, SRC, readOrder, srcFiles, stripJs, topDecls, topLevelNames, featureOf, walkDirs, refTable };
