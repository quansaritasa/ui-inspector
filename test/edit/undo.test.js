const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv, makeStyle } = require('../harness');

describe('undo & reset regressions', () => {
  it('undoes multiple edits cleanly without TypeError and prunes emptied edits', () => {
    const { doc, UIInspector, uii } = createEnv();
    const btn = doc.createElement('button');
    btn.className = 'cta';
    doc.body.appendChild(btn);
    UIInspector.init();
    UIInspector.select(btn);

    uii.uiiApplyEdit(btn, 'color', '#111111');
    uii.uiiApplyEdit(btn, 'font-size', '20px');
    uii.uiiApplyEdit(btn, 'padding-top', '12px');
    assert.equal(uii.uiiUndoState.stack.length, 3);

    assert.doesNotThrow(() => uii.uiiUndo());
    assert.equal(btn.style.getPropertyValue('padding-top'), '');
    assert.equal(btn.style.getPropertyValue('font-size'), '20px');

    assert.doesNotThrow(() => uii.uiiUndo());
    assert.equal(btn.style.getPropertyValue('font-size'), '');
    assert.equal(btn.style.getPropertyValue('color'), '#111111');

    assert.doesNotThrow(() => uii.uiiUndo());
    assert.equal(btn.style.getPropertyValue('color'), '');
    assert.equal(uii.uiiEditsFor(btn, false), null);
  });

  it('forgets undo steps for edited child elements (e.kids)', () => {
    const { doc, UIInspector, uii } = createEnv({
      styleSheets: [{
        href: 'https://app.example.com/app.css',
        cssRules: [{ selectorText: '.label', style: makeStyle('font-size: 14px;') }],
      }],
    });
    const btn = doc.createElement('button');
    const span = doc.createElement('span');
    span.className = 'label';
    span.textContent = 'Click me';
    btn.appendChild(span);
    doc.body.appendChild(btn);

    UIInspector.init();
    UIInspector.select(btn);
    uii.uiiSet(UIInspector.info(), 'font-size', '22px');
    assert.equal(span.style.getPropertyValue('font-size'), '22px');
    assert.equal(uii.uiiUndoState.stack.length, 1);

    uii.uiiResetEl(btn);
    assert.equal(span.style.getPropertyValue('font-size'), '');
    assert.equal(uii.uiiUndoState.stack.length, 0);
  });

  it('enables and executes per-field reset when text edit landed on a child', () => {
    const { doc, UIInspector, uii } = createEnv({
      styleSheets: [{
        href: 'https://app.example.com/app.css',
        cssRules: [{ selectorText: '.label', style: makeStyle('color: rgb(10, 20, 30);') }],
      }],
    });
    const btn = doc.createElement('button');
    const span = doc.createElement('span');
    span.className = 'label';
    span.textContent = 'Save';
    btn.appendChild(span);
    doc.body.appendChild(btn);

    UIInspector.init();
    UIInspector.select(btn);
    uii.uiiSet(UIInspector.info(), 'color', '#ff0000');
    uii.uiiSyncResetKeys();
    const rsBtn = uii.uiiState.panel.body.querySelectorAll('.rs').find((b) => b.dataset.prop === 'color');
    assert.ok(rsBtn);
    assert.equal(rsBtn.disabled, false);

    assert.equal(uii.uiiResetValue('color', rsBtn.uiiTarget), true);
    assert.equal(span.style.getPropertyValue('color'), '');
  });
});
