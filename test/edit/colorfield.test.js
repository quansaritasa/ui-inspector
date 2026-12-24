const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv } = require('../harness');

describe('parsing, colors, SVG, pairing & script filtering', () => {
  it('does not overwrite main uiiCpPair slot when rendering compact color row', () => {
    const { doc, UIInspector, uii } = createEnv();
    const p = doc.createElement('div');
    p.style.backgroundColor = 'rgb(255, 255, 255)';
    const child = doc.createElement('span');
    child.textContent = 'hi';
    p.appendChild(child);
    doc.body.appendChild(p);
    UIInspector.init();
    UIInspector.select(child);

    const info = UIInspector.info();
    const mainField = uii.uiiColorField(info, 'Background', 'background-color', true, false);
    const mainSwatch = uii.uiiCpPair.background.swatch;
    uii.uiiColorField(info, 'Background', 'background-color', false, true);
    assert.equal(uii.uiiCpPair.background.swatch, mainSwatch);
    assert.ok(mainField);
  });

});
