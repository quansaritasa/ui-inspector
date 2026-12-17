const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv, makeStyle } = require('./harness');

const sheet = (n, vars) => ({
  href: 'https://app.example.com/app.css',
  cssRules: [
    { selectorText: ':root', style: makeStyle(Array.from({ length: vars }, (_, i) => `--c${i}: #${(i % 4096).toString(16).padStart(3, '0')};`).join(' ')) },
    ...Array.from({ length: n }, (_, i) => ({ selectorText: `.c${i}`, style: makeStyle(`color: red; margin: ${i}px;`) })),
  ],
});

function page(env) {
  const btn = env.doc.createElement('button');
  btn.className = 'c5';
  env.doc.body.appendChild(btn);
  return btn;
}

describe('select cache observers', () => {
  const start = () => {
    const env = createEnv({ styleSheets: [sheet(5, 3)] });
    const btn = page(env);
    env.UIInspector.select(btn);
    return { env, btn, C: env.uii.uiiSelCache };
  };
  it('a <style> touched in head drops the rule list', () => {
    const { env, btn, C } = start();
    const first = env.uii.uiiState.info.all;
    C.mo.cb([{ addedNodes: [{ localName: 'style' }], removedNodes: [], target: env.doc.head }]);
    assert.equal(C.dirty, true);
    env.UIInspector.select(btn);
    assert.notEqual(env.uii.uiiState.info.all, first);
    assert.equal(C.dirty, false);
  });
  it('a non-sheet head mutation leaves the cache alone', () => {
    const { env, C } = start();
    C.mo.cb([{ addedNodes: [{ localName: 'meta' }], removedNodes: [], target: { localName: 'meta' } }]);
    assert.equal(C.dirty, false);
  });
  it('a theme change marks dirty and clears the color cache', () => {
    const { C } = start();
    C.norm.set('x', '#000000');
    C.moTheme.cb([]);
    assert.equal(C.dirty, true);
    assert.equal(C.norm.size, 0);
  });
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

describe('select writes no stylesheet', () => {
  it('UIInspector.select on a hovered button never writes CSSRule.style', () => {
    // uiiProbeAll still writes (and restores) a candidate rule once per field;
    // only the at-rest path must not.
    const bad = [];
    const guard = (css) => new Proxy(makeStyle(css), { set(t, p, v) {
      if (/uiiAtRest|uiiRestOf|uiiRestColor|uiiUaBg/.test(new Error().stack)) bad.push(p);
      t[p] = v; return true;
    } });
    const rules = [
      { selectorText: '.btn', style: guard('background-color: #112233;') },
      { selectorText: '.btn:hover', style: guard('background-color: #445566;') },
    ];
    const env = createEnv({ styleSheets: [{ href: 'https://app.example.com/a.css', cssRules: rules }] });
    const btn = env.doc.createElement('button');
    btn.className = 'btn';
    env.doc.body.appendChild(btn);
    const m = btn.matches.bind(btn);
    btn.matches = (s) => (s.includes(':hover') ? m(s.replace(/:hover/g, '') || '*') : m(s));
    env.UIInspector.select(btn);
    assert.deepEqual(bad, []);
  });
  it('a button with only a hover rule asks the UA background when no rule paints it', () => {
    const env = createEnv({ styleSheets: [{ href: 'https://app.example.com/a.css', cssRules: [{ selectorText: '.x:hover', style: makeStyle('background-color: #eeeeee;') }] }] });
    const btn = env.doc.createElement('button');
    btn.className = 'x';
    env.doc.body.appendChild(btn);
    env.UIInspector.init();
    assert.equal(env.uii.uiiRestOf(btn), 'rgba(0, 0, 0, 0)');
  });
});
