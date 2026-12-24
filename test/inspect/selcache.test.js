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

  it('selects faster when cached than cold on 3k rules and 300 vars', () => {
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

describe('select leaves the stylesheets alone', () => {
  it('at rest resolves a hovered button bg without writing any CSSRule.style', () => {
    const guard = (css) => {
      const st = makeStyle(css);
      return new Proxy(st, { set(t, p, v) { throw new Error('wrote style.' + String(p)); } });
    };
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
    env.UIInspector.init();
    const u = env.uii;
    const all = u.uiiRules();
    const decls = u.uiiCachedHoverDecls(all);
    const bg = u.uiiAtRest(btn, decls, () => u.uiiEffectiveBg(btn));
    assert.equal(u.uiiToHex(bg.rgb), '#112233');
    const hover = u.uiiStateBgInfo(bg.el, decls, { hex: '#112233' }, new Map());
    assert.equal(hover.hover.hex, '#445566');
  });
});

describe('at rest cascade', () => {
  const rest = (rules, setup) => {
    const env = createEnv({ styleSheets: [{ href: 'https://app.example.com/a.css', cssRules: rules.map(([s, c]) => ({ selectorText: s, style: makeStyle(c) })) }] });
    const btn = env.doc.createElement('button');
    btn.className = 'btn';
    env.doc.body.appendChild(btn);
    if (setup) setup(btn);
    env.UIInspector.init();
    return env.uii.uiiToHex(env.uii.uiiRestOf(btn));
  };
  it('prefers higher specificity over a later lower one', () => {
    assert.equal(rest([['button.btn', 'background-color: #111111;'], ['.btn', 'background-color: #222222;']]), '#111111');
  });
  it('picks the later rule at equal specificity', () => {
    assert.equal(rest([['.btn', 'background-color: #111111;'], ['.btn', 'background-color: #222222;']]), '#222222');
  });
  it('lets !important win over specificity', () => {
    assert.equal(rest([['button.btn', 'background-color: #111111;'], ['.btn', 'background-color: #222222 !important;']]), '#222222');
  });
  it('reads the color out of a background shorthand', () => {
    assert.equal(rest([['.btn', 'background: #333333 url(x.png) no-repeat;']]), '#333333');
  });
  it('ignores hover rules', () => {
    assert.equal(rest([['.btn', 'background-color: #111111;'], ['.btn:hover', 'background-color: #999999;']]), '#111111');
  });
});

describe('select cache invalidation', () => {
  it('rebuilds when a media query result flips', () => {
    let wide = true;
    const env = createEnv({
      mediaMatches: (q) => (q === '(min-width: 1px)' ? wide : true),
      styleSheets: [{ href: 'https://app.example.com/a.css', cssRules: [
        { selectorText: '.a', style: makeStyle('color: red;') },
        { media: { mediaText: '(min-width: 1px)' }, cssRules: [{ selectorText: '.b', style: makeStyle('color: blue;') }] },
      ] }],
    });
    env.UIInspector.init();
    const first = env.uii.uiiRules();
    assert.equal(env.uii.uiiRules(), first);
    wide = false;
    const next = env.uii.uiiRules();
    assert.notEqual(next, first);
    assert.equal(next.length, first.length - 1);
  });

  it('drops the cached hover decls on a rule edit', () => {
    const rules = [{ selectorText: '.btn:hover', style: makeStyle('background-color: #445566;') }];
    const env = createEnv({ styleSheets: [{ href: 'https://app.example.com/a.css', cssRules: rules }] });
    env.UIInspector.init();
    const u = env.uii;
    const all = u.uiiRules();
    assert.equal(u.uiiCachedHoverDecls(all)[0].value, '#445566');
    rules[0].style.setProperty('background-color', '#778899');
    u.uiiSelCacheDirty();
    assert.equal(u.uiiCachedHoverDecls(u.uiiRules())[0].value, '#778899');
  });
});
