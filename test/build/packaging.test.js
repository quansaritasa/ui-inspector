const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {  } = require('../harness');

describe('build & packaging parity', () => {
  it('keeps dist, extension, d.ts, and manifest version in sync', () => {
    const root = path.join(__dirname, '..', '..');
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'extension', 'manifest.json'), 'utf8'));
    const dist = fs.readFileSync(path.join(root, 'dist', 'ui-inspector.js'), 'utf8');
    const ext = fs.readFileSync(path.join(root, 'extension', 'ui-inspector.js'), 'utf8');
    assert.equal(dist, ext);
    assert.equal(manifest.version, pkg.version);
    assert.ok(fs.existsSync(path.join(root, 'dist', 'ui-inspector.d.ts')));
  });
});
