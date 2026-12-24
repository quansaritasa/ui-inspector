const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv } = require('../harness');

describe('public API lifecycle safety', () => {
  it('allows enable/toggle/select/formatForAI before init() is called', () => {
    const { doc, UIInspector } = createEnv();
    const btn = doc.createElement('button');
    btn.id = 'save-btn';
    btn.textContent = 'Save';
    doc.body.appendChild(btn);

    assert.equal(UIInspector.isOn(), false);
    assert.doesNotThrow(() => UIInspector.enable());
    assert.equal(UIInspector.isOn(), true);
    assert.doesNotThrow(() => UIInspector.select(btn));
    const line = UIInspector.formatForAI(UIInspector.info());
    assert.match(line, /#save-btn/);
    assert.doesNotThrow(() => UIInspector.disable());
    assert.equal(UIInspector.isOn(), false);
  });

  it('does not crash or flip isOn when document.body is missing', () => {
    const { UIInspector } = createEnv({ noBody: true });
    assert.doesNotThrow(() => UIInspector.enable());
    assert.equal(UIInspector.isOn(), false);
  });

  it('copies the exact element on Alt+click, not on a plain click', async () => {
    const { doc, UIInspector, winListeners } = createEnv();
    const btn = doc.createElement('button');
    const icon = doc.createElement('span');
    icon.id = 'save-icon';
    btn.appendChild(icon);
    doc.body.appendChild(btn);
    const copied = [];
    UIInspector.init({ onCopy: (t) => copied.push(t) });
    UIInspector.enable();
    const click = async (altKey) => {
      const e = { type: 'click', target: icon, altKey, clientX: 10, preventDefault() {}, stopPropagation() {} };
      for (const fn of winListeners.get('click')) fn(e);
      await new Promise((done) => setTimeout(done, 20));
    };

    await click(false);
    assert.deepEqual(copied, []);
    await click(true);
    assert.equal(copied.length, 1);
    assert.match(copied[0], /#save-icon/);
    UIInspector.disable();
  });

  it('resets varsMode on disable so Page variables opens on first press after reopen', () => {
    const { UIInspector, uii } = createEnv();
    UIInspector.init();
    UIInspector.enable();
    uii.uiiToggleVars();
    assert.equal(uii.uiiState.varsMode, true);
    UIInspector.disable();
    assert.equal(uii.uiiState.varsMode, false);
    UIInspector.enable();
    uii.uiiToggleVars();
    assert.equal(uii.uiiState.varsMode, true);
  });

  it('disconnects observers and clears caches on unmount and destroy', () => {
    const { doc, UIInspector, uii, observers } = createEnv();
    const btn = doc.createElement('button');
    doc.body.appendChild(btn);
    UIInspector.init();
    UIInspector.select(btn);
    uii.uiiApplyEdit(btn, 'color', '#ff0000');
    assert.equal(uii.uiiEditCount(), 1);
    UIInspector.disable();
    assert.ok(observers.every((o) => o.disconnected));
    UIInspector.destroy();
    assert.equal(uii.uiiState.sources, null);
    assert.equal(uii.uiiState.edits, null);
    assert.equal(uii.uiiVarEdits.size, 0);
    assert.equal(uii.uiiUndoState.stack.length, 0);
    assert.equal(uii.uiiCpPair.text, undefined);
  });
});
