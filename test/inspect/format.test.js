const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv } = require('../harness');

describe('parsing, colors, SVG, pairing & script filtering', () => {
  it('handles SVG classList, anchor quote escaping, and modern colors', () => {
    const { doc, uii } = createEnv();
    const wrap = doc.createElement('div');
    wrap.setAttribute('data-ui', 'my "quoted" region');
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('icon', 'icon-sm');
    wrap.appendChild(svg);
    doc.body.appendChild(wrap);

    assert.deepEqual([...uii.uiiClasses(svg)], ['icon', 'icon-sm']);
    const anc = uii.uiiAnchor(svg);
    assert.equal(anc.seg, '[data-ui="my \\"quoted\\" region"]');

    assert.equal(uii.uiiToHex('oklch(0.6 0.15 250)'), '#6478dc');
    assert.equal(uii.uiiIsTransparent('oklch(0 0 0 / 0)'), true);
    assert.equal(uii.uiiIsTransparent('rgba(0, 0, 0, 0.0)'), true);
  });

});
