const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv, makeStyle } = require('../harness');

describe('parsing, colors, SVG, pairing & script filtering', () => {
  it('matches Tailwind escaped classes and rejects :not() false positives in uiiOwnRules', () => {
    const { doc, UIInspector, uii } = createEnv({
      styleSheets: [{
        href: 'https://app.example.com/tw.css',
        cssRules: [
          { selectorText: 'button:not(.btn-primary)', style: makeStyle('color: gray;') },
          { selectorText: '.w-\\[100px\\]', style: makeStyle('width: 100px;') },
        ],
      }],
    });
    const btn = doc.createElement('button');
    btn.className = 'btn w-[100px]';
    doc.body.appendChild(btn);
    UIInspector.init();
    UIInspector.select(btn);

    const own = uii.uiiOwnRules(btn);
    assert.deepEqual([...own.map((r) => r.selector)], ['.w-\\[100px\\]']);
  });

});
