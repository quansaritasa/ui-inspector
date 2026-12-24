const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv, makeStyle } = require('../harness');

describe('parsing, colors, SVG, pairing & script filtering', () => {
  it('returns from the rule index exactly what brute-force el.matches finds, in sheet order', () => {
    const sels = ['button', '.btn', '#save', 'div > .btn:hover', ':is(.btn)', '[data-k]', '*', '.a, .btn',
      'button.btn:not(.off)', '.w-\\[100px\\]', 'section .nope', 'BUTTON.Btn'];
    const { doc, UIInspector, uii } = createEnv({
      styleSheets: [{ href: 'https://app.example.com/a.css', cssRules: sels.map((x) => ({ selectorText: x, style: makeStyle('color: red;') })) }],
    });
    const btn = doc.createElement('button');
    btn.id = 'save';
    btn.className = 'btn w-[100px]';
    btn.setAttribute('data-k', '1');
    doc.body.appendChild(btn);
    UIInspector.init();
    const all = uii.uiiAllRules();
    const want = [];
    for (const { rule } of all) {
      for (const p of rule.selectorText.split(',').map((x) => x.trim())) {
        let hit = false;
        try { hit = btn.matches(p); } catch (_) {}
        if (hit) { want.push(p); break; }
      }
    }
    assert.ok(want.length > 4);
    assert.deepEqual([...uii.uiiMatchedRules(btn, all).map((r) => r.selector)], want);
  });

});
