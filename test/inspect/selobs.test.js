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
  it('drops the rule list when a <style> is touched in head', () => {
    const { env, btn, C } = start();
    const first = env.uii.uiiState.info.all;
    C.mo.cb([{ addedNodes: [{ localName: 'style' }], removedNodes: [], target: env.doc.head }]);
    assert.equal(C.dirty, true);
    env.UIInspector.select(btn);
    assert.notEqual(env.uii.uiiState.info.all, first);
    assert.equal(C.dirty, false);
  });
  it('leaves the cache alone on a non-sheet head mutation', () => {
    const { env, C } = start();
    C.mo.cb([{ addedNodes: [{ localName: 'meta' }], removedNodes: [], target: { localName: 'meta' } }]);
    assert.equal(C.dirty, false);
  });
  it('marks dirty and clears the color cache on a theme change', () => {
    const { C } = start();
    C.norm.set('x', '#000000');
    C.moTheme.cb([]);
    assert.equal(C.dirty, true);
    assert.equal(C.norm.size, 0);
  });
});

describe('select writes no stylesheet', () => {
  it('never writes CSSRule.style when selecting a hovered button', () => {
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
  it('asks the UA background for a button with only a hover rule when no rule paints it', () => {
    const env = createEnv({ styleSheets: [{ href: 'https://app.example.com/a.css', cssRules: [{ selectorText: '.x:hover', style: makeStyle('background-color: #eeeeee;') }] }] });
    const btn = env.doc.createElement('button');
    btn.className = 'x';
    env.doc.body.appendChild(btn);
    env.UIInspector.init();
    assert.equal(env.uii.uiiRestOf(btn), 'rgba(0, 0, 0, 0)');
  });
});
