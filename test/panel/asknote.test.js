const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv } = require('../harness');

describe('ask note', () => {
  it('rides on that element\'s Copy ID line and clears when emptied', () => {
    const env = createEnv();
    const a = env.doc.createElement('div'), b = env.doc.createElement('div');
    a.id = 'a'; b.id = 'b';
    env.doc.body.append(a, b);
    env.UIInspector.select(a);
    const u = env.uii;
    const row = u.uiiNoteField(u.uiiState.info);
    assert.equal(row.id, 'row-ask');
    u.uiiSetNote(a, '  make it\n bigger ', u.uiiState.info);
    assert.equal(u.uiiNoteText(a), ' — ask: make it bigger');
    assert.equal(u.uiiNoteText(b), '');
    assert.ok(u.uiiFormatForAI(u.uiiState.info).endsWith(' — ask: make it bigger]'));
    u.uiiSetNote(a, '   ');
    assert.equal(u.uiiNoteText(a), '');
  });

  it('joins the Changes box beside the CSS edits, one Copy for both', () => {
    const env = createEnv();
    const a = env.doc.createElement('div');
    a.id = 'a';
    env.doc.body.appendChild(a);
    env.UIInspector.select(a);
    const u = env.uii;
    assert.equal(u.uiiFormatChanges(), '(no changes yet)');
    u.uiiSetNote(a, 'increase font size', u.uiiState.info);
    const out = u.uiiFormatChanges();
    assert.match(out, /Per element/);
    assert.match(out, /1\. \[#a[^\]]*— ask: increase font size\]/);
    assert.doesNotMatch(out, /Apply these final CSS values/);
    assert.equal(u.uiiNoteLines().length, 1);
    a.remove();
    assert.equal(u.uiiNoteLines().length, 0);
  });
});
