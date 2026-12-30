const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv, makeStyle } = require('../harness');

// One page of rules where two rules fight over several fields, one sets a field alone, and none sets the rest.
function setup() {
  const r1 = { selectorText: 'button', style: makeStyle('padding-top: 4px; margin-top: 2px; font-weight: 400; width: 10px;') };
  const r2 = { selectorText: '.primary', style: makeStyle('padding-top: 6px; margin-top: 3px; font-weight: 600;') };
  let reads = 0;
  const env = createEnv({ styleSheets: [{ href: 'https://app.example.com/a.css', cssRules: [r1, r2] }], onGetComputedStyle() { reads++; } });
  const btn = env.doc.createElement('button');
  btn.className = 'primary';
  btn.textContent = 'Go';
  env.doc.body.appendChild(btn);
  env.UIInspector.init();
  env.UIInspector.select(btn);
  return { ...env, btn, r1, r2, reads: () => reads, reset: () => { reads = 0; } };
}

const PROPS = ['padding-top', 'margin-top', 'font-weight', 'width', 'height'];

describe('batched rule probes (editbatch.js)', () => {
  it('finds the same winning rule for every field as probing each field alone', () => {
    const { uii, btn } = setup();
    const alone = Object.fromEntries(PROPS.map((p) => [p, uii.uiiFindDecl(btn, p)]));
    uii.uiiState.info.declCache = new Map();
    uii.uiiBatchProbe([btn], [PROPS]);
    const cache = uii.uiiState.info.declCache.get(btn);
    for (const p of PROPS) {
      assert.ok(cache.has(p), p + ' settled by the batch');
      assert.equal(cache.get(p) && cache.get(p).selector, alone[p] && alone[p].selector, p);
    }
    assert.equal(cache.get('padding-top').selector, '.primary');
    assert.equal(cache.get('width').selector, 'button');
    assert.equal(cache.get('height'), null);
  });

  it('settles every contested field in a couple of element reads and puts the rules back', () => {
    const { uii, btn, r1, r2, reads, reset } = setup();
    const before = [r1.style.cssText, r2.style.cssText];
    uii.uiiState.info.declCache = new Map();
    reset();
    uii.uiiBatchProbe([btn], [PROPS]);
    const elReads = reads(); // the scratch reads are counted too; the element is read twice
    assert.ok(elReads <= 2 + 3 * 2, 'reads: ' + elReads);
    assert.deepEqual([r1.style.cssText, r2.style.cssText], before);
  });

  it('keeps an inline value on the element through the probe', () => {
    const { uii, btn } = setup();
    btn.style.setProperty('margin-top', '9px');
    uii.uiiState.info.declCache = new Map();
    uii.uiiBatchProbe([btn], [PROPS]);
    assert.equal(btn.style.getPropertyValue('margin-top'), '9px');
  });
  it('probes a parent and its text child in one pass without mixing their answers', () => {
    const r1 = { selectorText: '.wrap', style: makeStyle('color: rgb(9, 9, 9); font-size: 12px;') };
    const r2 = { selectorText: '.wrap.alt', style: makeStyle('color: rgb(8, 8, 8); font-size: 13px;') };
    const r3 = { selectorText: 'b', style: makeStyle('font-size: 14px;') };
    const r4 = { selectorText: '.big', style: makeStyle('font-size: 15px;') };
    const { doc, UIInspector, uii } = createEnv({ styleSheets: [{ href: 'https://app.example.com/a.css', cssRules: [r1, r2, r3, r4] }] });
    const box = doc.createElement('div');
    box.className = 'wrap alt';
    const kid = doc.createElement('b');
    kid.className = 'big';
    kid.textContent = 'hi';
    box.appendChild(kid);
    doc.body.appendChild(box);
    UIInspector.init();
    UIInspector.select(box);
    const props = ['color', 'font-size'];
    const alone = (el) => props.map((p) => { const d = uii.uiiFindDecl(el, p); return d && d.selector; });
    const want = [alone(box), alone(kid)];
    uii.uiiState.info.declCache = new Map();
    uii.uiiBatchProbe([box, kid], [props]);
    const got = [box, kid].map((el) => props.map((p) => { const d = uii.uiiState.info.declCache.get(el).get(p); return d && d.selector; }));
    assert.deepEqual(got, want);
    assert.deepEqual(got, [['.wrap.alt', '.wrap.alt'], [null, '.big']]);
  });
});
