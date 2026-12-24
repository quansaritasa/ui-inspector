const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv, makeStyle } = require('../harness');

describe('CSSOM traversal, media queries, and cascade probing', () => {
  it('does not truncate matched rules at 30', () => {
    const rules = Array.from({ length: 35 }, (_, i) => ({
      selectorText: '.many',
      style: makeStyle(`--v${i}: ${i}px;`),
    }));
    const { doc, UIInspector } = createEnv({
      styleSheets: [{ href: 'https://app.example.com/many.css', cssRules: rules }],
    });
    const div = doc.createElement('div');
    div.className = 'many';
    doc.body.appendChild(div);
    UIInspector.init();
    UIInspector.select(div);
    assert.equal(UIInspector.info().rules.length, 35);
  });
});
