const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv, makeStyle } = require('../harness');

describe('null info safety with standing edits', () => {
  it('formats changes and opens vars panel without crashing when info is null', () => {
    const { doc, UIInspector, uii } = createEnv({
      styleSheets: [{
        href: 'https://app.example.com/style.css',
        cssRules: [
          { selectorText: ':root', style: makeStyle('--accent: #2563eb;') },
          { selectorText: '.btn', style: makeStyle('font-size: 14px;') },
        ],
      }],
    });
    const btn = doc.createElement('button');
    btn.className = 'btn';
    doc.body.appendChild(btn);

    UIInspector.init();
    UIInspector.select(btn);
    uii.uiiApplyEdit(btn, 'font-size', '20px');
    UIInspector.disable();
    assert.equal(UIInspector.info(), null);

    UIInspector.enable();
    assert.equal(UIInspector.info(), null);
    assert.doesNotThrow(() => uii.uiiVarsPanel());
    const out = uii.uiiFormatChanges();
    assert.match(out, /font-size: 20px/);
  });
});
