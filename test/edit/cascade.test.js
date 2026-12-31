const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv } = require('../harness');

class LayerBlock { constructor(name, parentRule = null) { this.name = name; this.parentRule = parentRule; } }
class LayerStatement { constructor(nameList) { this.nameList = nameList; } }

// One sheet; each rule's style knows its rule, layer and sheet, as in a browser.
function setup(specs, statement) {
  let doc = null;
  const sheet = { href: 'https://app.example.com/a.css', ownerRule: null, ownerNode: { getRootNode: () => doc }, cssRules: [] };
  if (statement) sheet.cssRules.push(statement);
  const env = createEnv({ styleSheets: [sheet] });
  doc = env.doc;
  env.win.CSSLayerBlockRule = LayerBlock;
  env.win.CSSLayerStatementRule = LayerStatement;
  const rules = specs.map(([sel, css, layer]) => {
    const r = env.makeRule(sel, css);
    // defineProperty: the harness style turns a plain set into a CSS declaration
    Object.defineProperty(r.style, 'parentRule', { value: { parentRule: layer ? new LayerBlock(layer) : null, parentStyleSheet: sheet } });
    sheet.cssRules.push(r);
    return r;
  });
  const el = doc.createElement('button');
  el.className = 'btn primary';
  doc.body.appendChild(el);
  const win = (prop) => {
    const sets = env.uii.uiiMatchedRules(el, env.uii.uiiAllRules()).filter((m) => m.style.getPropertyValue(prop));
    const w = env.uii.uiiCascadeWin(el, prop, sets);
    return w && w.selector;
  };
  return { env, el, rules, win };
}

describe('Cascade ranking', () => {
  it('scores selectors as the browser does, and gives up where it cannot', () => {
    const { env } = setup([]);
    const s = env.uii.uiiSpecOf;
    assert.equal(s('.a'), 1000);
    assert.equal(s('#x .a li'), 1001001);
    assert.equal(s(':is(.a, #b) li'), 1000001);
    assert.equal(s(':where(#b) .a'), 1000);
    assert.equal(s('.a:not(.b, .c)'), 2000);
    assert.equal(s('a::before'), 2);
    assert.equal(s('li:nth-child(2n of .x)'), 2001);
    assert.equal(s('[data-x="a,b"] .c'), 2000);
    for (const hard of ['.md\\:flex', '& .a', ':host(.a)', 'svg|a']) assert.equal(s(hard), -1, hard);
  });

  it('picks the winner by specificity, then sheet order, then !important', () => {
    assert.equal(setup([['.btn.primary', 'color: red'], ['.btn', 'color: blue']]).win('color'), '.btn.primary');
    assert.equal(setup([['.btn', 'color: red'], ['.primary', 'color: blue']]).win('color'), '.primary');
    assert.equal(setup([['.btn', 'color: red !important'], ['.btn.primary', 'color: blue']]).win('color'), '.btn');
  });

  it('ranks unlayered rules over layered ones, and turns that around for !important', () => {
    const order = new LayerStatement(['base', 'kit']);
    assert.equal(setup([['.btn.primary', 'color: red', 'kit'], ['button', 'color: blue']], order).win('color'), 'button');
    assert.equal(setup([['.btn', 'color: red', 'base'], ['.btn', 'color: blue', 'kit']], order).win('color'), '.btn');
    const imp = setup([['.btn', 'color: red !important', 'base'], ['.btn.primary', 'color: blue !important']], order);
    assert.equal(imp.win('color'), '.btn');
  });

  it('names nothing when a universal rule wins, and leaves revert to the probe', () => {
    assert.equal(setup([['.btn', 'color: red'], ['*', 'color: blue !important']]).win('color'), null);
    const { el, env } = setup([['.btn', 'color: red'], ['.btn.primary', 'color: revert']]);
    const sets = env.uii.uiiMatchedRules(el, env.uii.uiiAllRules()).filter((m) => m.style.getPropertyValue('color'));
    assert.equal(env.uii.uiiCascadeWin(el, 'color', sets), undefined);
  });

  it('puts a scroller back where it was after a probe moved it', () => {
    const { env } = setup([]);
    const box = { scrollTop: 480, scrollLeft: 0, parentElement: null };
    const keep = env.uii.uiiScrollKeep({ parentElement: box });
    box.scrollTop = 120; // the probe's layout clamped it
    keep();
    assert.equal(box.scrollTop, 480);
  });
});
