const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv, makeStyle } = require('../harness');

describe('CSSOM traversal, media queries, and cascade probing', () => {
  it('probes non-length properties (border-top-style, display) and restores styles in finally', () => {
    const r1 = { selectorText: 'button', style: makeStyle('border-top-style: solid; display: inline-block;') };
    const r2 = { selectorText: '.primary', style: makeStyle('border-top-style: dashed; display: flex;') };
    let boom = false;
    const { doc, UIInspector, uii } = createEnv({
      styleSheets: [{ href: 'https://app.example.com/a.css', cssRules: [r1, r2] }],
      onGetComputedStyle() { if (boom) throw new Error('boom'); },
    });
    const btn = doc.createElement('button');
    btn.className = 'primary';
    doc.body.appendChild(btn);

    UIInspector.init();
    UIInspector.select(btn);
    const borderWin = uii.uiiRuleDecl(btn, 'border-top-style');
    assert.ok(borderWin);
    assert.equal(borderWin.selector, '.primary');

    const dispWin = uii.uiiRuleDecl(btn, 'display');
    assert.ok(dispWin);
    assert.equal(dispWin.selector, '.primary');

    // Verify try/finally restores rule cssText when getComputedStyle throws
    const beforeCss = r2.style.cssText;
    boom = true;
    assert.throws(() => uii.uiiWins(btn, 'display', r2.style), /boom/);
    boom = false;
    assert.equal(r2.style.cssText, beforeCss);
  });

});
