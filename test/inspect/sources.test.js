const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv } = require('../harness');

describe('parsing, colors, SVG, pairing & script filtering', () => {
  it('enforces same-origin script scanning by default and does not strip renderer/', () => {
    const { uii } = createEnv({ baseURI: 'https://app.example.com/index.html' });
    assert.equal(uii.uiiScriptWanted('https://app.example.com/src/app.js'), true);
    assert.equal(uii.uiiScriptWanted('https://cdn.thirdparty.com/analytics.js'), false);
    assert.equal(uii.uiiScriptWanted('https://app.example.com/vendor/lib.js'), false);
    assert.deepEqual([...uii.uiiCssFiles({ rules: [{ file: 'renderer/style.css', selector: '.a' }] })], ['renderer/style.css']);
  });
});
