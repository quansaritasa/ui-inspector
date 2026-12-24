const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv, makeStyle } = require('../harness');

const sheet = (n, vars) => ({
  href: 'https://app.example.com/app.css',
  cssRules: [
    { selectorText: ':root', style: makeStyle(Array.from({ length: vars }, (_, i) => `--c${i}: #${(i % 4096).toString(16).padStart(3, '0')};`).join(' ')) },
    ...Array.from({ length: n }, (_, i) => ({ selectorText: `.c${i}`, style: makeStyle(`color: red; margin: ${i}px;`) })),
  ],
});

describe('tree reselect', () => {
  it('moves .on without rebuilding the rows', () => {
    const env = createEnv({ styleSheets: [sheet(5, 3)] });
    const a = env.doc.createElement('div'), b = env.doc.createElement('div');
    env.doc.body.append(a, b);
    env.UIInspector.select(a);
    const u = env.uii, P = u.uiiState.panel;
    P.tree.hidden = false;
    u.uiiRenderTree();
    u.uiiTreeReveal(a);
    const rows = [...P.tree.children];
    assert.ok(rows.length >= 2);
    u.uiiTreeReveal(b);
    assert.deepEqual([...P.tree.children], rows);
  });
});
