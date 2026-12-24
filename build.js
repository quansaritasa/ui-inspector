#!/usr/bin/env node
// Concatenate src/*.js (fixed order) into dist/ui-inspector.js — one file an
// app can drop in with a single <script> tag. No transpiling, no minifying.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ORDER = ['styles', 'stylesedit', 'skin', 'bounce', 'format', 'formatchanges', 'matchstyle', 'cssvars', 'ruleindex', 'selcache', 'sources', 'inspect', 'atrest', 'occlusion', 'overlay', 'overlaydraw', 'toplayer', 'toast', 'spacing', 'events', 'editrows', 'editreset', 'editquery', 'editrules', 'edittext', 'editvar', 'editprobe', 'editdecl', 'editnum', 'editstep', 'editnumslot', 'colorpick', 'editcolor', 'editcolorfield', 'editvars', 'editstates', 'editinherit', 'editprops', 'editcascade', 'editfields', 'editalign', 'content', 'undo', 'tree', 'panelhead', 'panel', 'panelrows', 'autoid', 'keys', 'core'];
const SRC = path.join(__dirname, 'src');
const OUT = path.join(__dirname, 'dist', 'ui-inspector.js');
const pkg = require('./package.json');

// Verify no src/*.js file was accidentally left out of ORDER.
const orphan = fs.readdirSync(SRC).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)).filter((n) => !ORDER.includes(n));
if (orphan.length) {
  console.error(`[ui-inspector] error: src files missing from ORDER: ${orphan.join(', ')}`);
  process.exit(1);
}

// bounce.js is also a standalone file: its export tail follows the marker and is not inlined.
const parts = ORDER.map((n) => fs.readFileSync(path.join(SRC, n + '.js'), 'utf8').split('/* ---- standalone export')[0]);

// Guard the shared IIFE namespace against duplicate top-level declarations.
const defs = new Map();
const dupes = [];
ORDER.forEach((name, idx) => {
  parts[idx].split('\n').forEach((line, lno) => {
    const m = /^(?:async\s+)?function\s+(\w+)|^(?:const|let|var)\s+(\w+)\s*=/.exec(line);
    if (!m) return;
    const id = m[1] || m[2];
    const loc = `${name}.js:${lno + 1}`;
    if (defs.has(id)) dupes.push(`${id} (${defs.get(id)} & ${loc})`);
    else defs.set(id, loc);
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
