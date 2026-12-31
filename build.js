#!/usr/bin/env node
// Concatenate src/**/*.js (fixed order) into dist/ui-inspector.js — one file an
// app can drop in with a single <script> tag. No transpiling, no minifying.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ORDER = ['skin/styles', 'skin/stylesedit', 'skin/skin', 'bounce', 'inspect/asknote', 'inspect/format', 'inspect/matchstyle', 'inspect/cssvars', 'inspect/ruleindex', 'inspect/selcache', 'inspect/sources', 'inspect/inspect', 'inspect/atrest', 'overlay/occlusion', 'overlay/overlay', 'overlay/overlaydraw', 'overlay/visible', 'overlay/toplayer', 'overlay/toast', 'overlay/spacing', 'overlay/events', 'edit/editrows', 'edit/editreset', 'edit/editquery', 'edit/editrules', 'edit/edittext', 'edit/vars/editvar', 'edit/cascade/specificity', 'edit/cascade/cascade', 'edit/editprobe', 'edit/editbatch', 'edit/vars/editdecl', 'edit/number/editnum', 'edit/number/editstep', 'edit/number/editnumslot', 'edit/color/colorpick', 'edit/color/editcolor', 'edit/color/editcolorfield', 'edit/vars/editvars', 'edit/vars/editstates', 'edit/vars/editinherit', 'edit/vars/editprops', 'edit/editcascade', 'edit/editcards', 'edit/number/editfields', 'edit/number/editalign', 'edit/content', 'edit/undo', 'panel/tree', 'panel/panelhead', 'panel/panel', 'panel/asknote', 'panel/panelrows', 'app/autoid', 'app/keys', 'app/core'];
const SRC = path.join(__dirname, 'src');
const OUT = path.join(__dirname, 'dist', 'ui-inspector.js');
const pkg = require('./package.json');

// Verify every src/**/*.js file is in ORDER once and every ORDER entry has a file.
const walk = (dir, rel = '') => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name), `${rel}${e.name}/`) : e.name.endsWith('.js') ? [rel + e.name.slice(0, -3)] : []));
const dupOrder = ORDER.filter((n, i) => ORDER.indexOf(n) !== i);
const orphan = walk(SRC).filter((n) => !ORDER.includes(n));
const missing = ORDER.filter((n) => !fs.existsSync(path.join(SRC, n + '.js')));
if (dupOrder.length || orphan.length || missing.length) {
  if (dupOrder.length) console.error(`[ui-inspector] error: duplicate ORDER entries: ${dupOrder.join(', ')}`);
  if (orphan.length) console.error(`[ui-inspector] error: src files missing from ORDER: ${orphan.join(', ')}`);
  if (missing.length) console.error(`[ui-inspector] error: ORDER entries without a file: ${missing.join(', ')}`);
  process.exit(1);
}

// bounce.js is also a standalone file: its export tail follows the marker and is not inlined.
const parts = ORDER.map((n) => fs.readFileSync(path.join(SRC, n + '.js'), 'utf8').split('/* ---- standalone export')[0]);

// Single-pass stripper preserving newlines so line numbers stay exact for duplicate reports.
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

// Recursively extract bound names from a stripped destructuring pattern `{ a, b: { c } }` / `[x, [y]]`.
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

// Extract all top-level declared names on a line (expects stripped code, handles multi-decl & nested destructuring).
function topDecls(line) {
  const fn = /^(?:async\s+)?function\s+(\w+)/.exec(line);
  if (fn) return [fn[1]];
  const vmDecl = /^(?:const|let|var)\s+(.+)/.exec(line);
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

// Guard the shared IIFE namespace against duplicate top-level declarations.
const defs = new Map();
const dupes = [];
ORDER.forEach((name, idx) => {
  stripJs(parts[idx]).split('\n').forEach((line, lno) => {
    for (const id of topDecls(line)) {
      const loc = `${name}.js:${lno + 1}`;
      if (defs.has(id)) dupes.push(`${id} (${defs.get(id)} & ${loc})`);
      else defs.set(id, loc);
    }
  });
});
if (dupes.length) {
  console.error(`[ui-inspector] error: duplicate top-level declarations:\n  ${dupes.join('\n  ')}`);
  process.exit(1);
}

// The vendored color picker (vendor/): its own scope, so none of its names meet ours.
const vjs = fs.readFileSync(path.join(__dirname, 'vendor', 'color-picker.js'), 'utf8');
const vcss = fs.readFileSync(path.join(__dirname, 'vendor', 'color-picker.css'), 'utf8').trim();
const vendor = `const UiiColorPicker = (() => {\n${vjs}\nreturn ColorPicker;\n})();\nconst UII_CP_CSS = ${JSON.stringify('\n' + vcss + '\n')};\n`;
const body = vendor + parts.join('\n');
const out = `/*! ui-inspector v${pkg.version} — ${pkg.description}
 * ${pkg.homepage || ''}  (${pkg.license})
 * Built from src/ by build.js — edit the sources, not this file. */
(function (global) {
'use strict';

${body}
global.UIInspector = uiiApi;
if (typeof module !== 'undefined' && module.exports) module.exports = uiiApi;
})(typeof window !== 'undefined' ? window : globalThis);
`;
new vm.Script(out, { filename: 'dist/ui-inspector.js' }); // fail before overwriting dist on syntax error
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, out);
const dts = path.join(SRC, 'ui-inspector.d.ts');
if (fs.existsSync(dts)) fs.copyFileSync(dts, path.join(path.dirname(OUT), 'ui-inspector.d.ts'));
fs.copyFileSync(OUT, path.join(__dirname, 'extension', 'ui-inspector.js')); // the extension can only load files inside its own folder
console.log(`[ui-inspector] built ${path.relative(process.cwd(), OUT)} (${out.split('\n').length} lines)`);

// Chrome shows the manifest's version on chrome://extensions, so it is not a
// second place to bump by hand: derive it here. Only the number is rewritten.
const MANIFEST = path.join(__dirname, 'extension', 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
if (manifest.version !== pkg.version) {
  manifest.version = pkg.version;
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`[ui-inspector] extension manifest → v${pkg.version}`);
}
