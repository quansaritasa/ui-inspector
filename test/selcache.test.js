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

describe('select stylesheet cache', () => {
  it('reuses the rule list on a second select', () => {
    const env = createEnv({ styleSheets: [sheet(20, 5)] });
    const btn = page(env);
    env.UIInspector.select(btn);
    const first = env.uii.uiiState.info.all;
    env.UIInspector.select(btn);
    assert.equal(env.uii.uiiState.info.all, first);
    assert.ok(first.length >= 20);
  });

  it('rebuilds when a <style> is added', () => {
    const env = createEnv({ styleSheets: [sheet(20, 5)] });
    const btn = page(env);
    env.UIInspector.select(btn);
    const first = env.uii.uiiState.info.all;
    env.doc.styleSheets.push({ ownerNode: {}, cssRules: [{ selectorText: '.c5', style: makeStyle('--extra: #123456;') }] });
    env.UIInspector.select(btn);
    const next = env.uii.uiiState.info.all;
    assert.notEqual(next, first);
    assert.equal(next.length, first.length + 1);
  });

  it('bench: cached select on 3k rules / 300 vars is faster than a cold one', () => {
    const env = createEnv({ styleSheets: [sheet(3000, 300)] });
    const btn = page(env);
    const t0 = process.hrtime.bigint();
    env.UIInspector.select(btn);
    const cold = Number(process.hrtime.bigint() - t0);
    const warm = [];
    for (let i = 0; i < 5; i++) {
      const t = process.hrtime.bigint();
      env.UIInspector.select(btn);
      warm.push(Number(process.hrtime.bigint() - t));
    }
    const best = Math.min(...warm);
    console.log(`select cold ${(cold / 1e6).toFixed(1)}ms, cached ${(best / 1e6).toFixed(1)}ms`);
    assert.ok(best < cold, 'cached select should be faster than the first');
  });
});
