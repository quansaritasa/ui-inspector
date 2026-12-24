'use strict';
// Recursive test runner: collects every *.test.js under test/ and runs them
// through `node --test`, then prints a one-line summary.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

function collect(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) collect(p, out);
    else if (e.name.endsWith('.test.js')) out.push(p);
  }
  return out;
}

const root = __dirname;
const files = collect(root, []).sort();

if (process.argv.includes('--list')) {
  files.forEach(f => console.log(f));
  process.exit(0);
}
if (!files.length) {
  console.error('[test] no test files found');
  process.exit(1);
}

const r = spawnSync(process.execPath, ['--test', ...files], { encoding: 'utf8' });
process.stdout.write(r.stdout || '');
process.stderr.write(r.stderr || '');
const n = k => {
  const m = (r.stdout || '').match(new RegExp('^[#ℹ] ' + k + ' (\\d+)', 'm'));
  return m ? m[1] : '0';
};
console.log(`[test] files=${files.length} tests=${n('tests')} suites=${n('suites')} pass=${n('pass')} fail=${n('fail')}`);
process.exit(r.status === null ? 1 : r.status);
