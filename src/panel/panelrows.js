/* ================= panel, continued: copy buttons and rows ================= */

// btn: the Copy button pressed, if any. It shows the result in its own
// place for 2s, then its label comes back. label: the success message, when
// the copied text is worth echoing.
function uiiCopy(text, btn, label) {
  const S = uiiState;
  // Both places: the panel's own line, and the badge for when C was pressed
  // with the panel closed.
  const say = (msg) => {
    uiiPointerSay(msg);
    if (btn) { uiiButtonSay(btn, msg); return; }
    uiiFlash(msg);
    if (S.panel) S.panel.ok.textContent = msg;
  };
  const done = () => {
    say(label || '✅ copied');
    setTimeout(() => { if (S.panel) S.panel.ok.textContent = ''; }, 1200);
  };
  if (typeof S.opts.onCopy === 'function') { S.opts.onCopy(text); done(); return; }
  if (!navigator.clipboard) { say('⚠ clipboard blocked'); return; } // plain http: no clipboard API
  navigator.clipboard.writeText(text).then(done, () => say('⚠ clipboard blocked'));
}

function uiiButtonSay(btn, msg) {
  if (!btn.dataset.label) {
    btn.dataset.label = btn.textContent;
    btn.style.minWidth = btn.offsetWidth + 'px'; // no jump when the text is shorter
  }
  btn.textContent = msg;
  clearTimeout(btn.uiiTimer);
  btn.uiiTimer = setTimeout(() => {
    btn.textContent = btn.dataset.label;
    delete btn.dataset.label;
    btn.style.minWidth = '';
  }, 2000);
}

// A section-bar checkbox bound to the uiiState flag key; then runs after it flips.
function uiiCheck(key, text, title, then) {
  const lab = uiiEl('label', 'sim');
  const box = uiiEl('input', '', undefined, uiiSlug(text));
  box.type = 'checkbox';
  box.checked = uiiState[key];
  lab.title = title;
  lab.append(box, document.createTextNode(text));
  box.addEventListener('change', () => { uiiState[key] = box.checked; if (then) then(); });
  return lab;
}

// A small copy key; `get` is read at click time, so an edited value copies as shown.
function uiiCopyKey(get, ui, what) {
  const btn = uiiEl('button', 'cpy', '⧉', ui);
  btn.title = 'Copy ' + what;
  btn.addEventListener('click', () => uiiCopy(get(), btn, '✅'));
  return btn;
}

// The id row: the id, then the copy key at the right edge of the row.
function uiiIdRow(id) {
  const row = uiiRow('ID', id);
  row.lastChild.classList.add('hasbtn');
  row.lastChild.appendChild(uiiCopyKey(() => id, 'copy-element-id', 'the id'));
  return row;
}

function uiiRow(k, v, swatchHex) {
  const row = uiiEl('div', 'row', undefined, 'row-' + uiiSlug(k));
  row.appendChild(uiiEl('span', 'k', k));
  const val = uiiEl('span', 'v');
  if (swatchHex && swatchHex !== 'transparent') {
    const sw = uiiEl('span', 'sw');
    const i = uiiEl('i');
    i.style.background = swatchHex;
    sw.appendChild(i);
    val.appendChild(sw);
  }
  val.appendChild(document.createTextNode(v));
  row.appendChild(val);
  return row;
}

function uiiRenderPanel(info) {
  const P = uiiState.panel;
  if (!P) return;
  uiiState.varsMode = false; // a selection is an element view, whatever was open
  P.name.textContent = info.name;
  P.tag.textContent = '<' + info.tag + '>';
  const b = P.body;
  b.textContent = '';
  const idHead = uiiEl('div', 'sec', 'Identity ', 'section-identity');
  const copyAI = uiiEl('button', 'mini', '📋 Copy ID', 'copy-id');
  copyAI.title = 'One line: name, selector, element, stylesheet rules (the whole pick list when several)';
  copyAI.addEventListener('click', () => (uiiState.picks.length > 1 ? uiiCopyPicks(copyAI) : uiiCopy(uiiFormatForAI(info), copyAI)));
  idHead.append(uiiCheck('autoCopy', ' Auto copy', 'Copy the ID line on every click, no Cmd/Ctrl needed', uiiAutoCopySave), copyAI, ...uiiMatchBtn());
  b.appendChild(idHead);
  b.appendChild(uiiRow('Selector', info.path));
  if (info.id) b.appendChild(uiiIdRow(info.id));
  if (info.classes.length) b.appendChild(uiiRow('class', info.classes.join(' ')));
  const textRow = uiiTextContentField(info);
  if (textRow) b.appendChild(textRow);
  b.appendChild(uiiNoteField(info));
  b.appendChild(uiiRow('Size', info.width + ' × ' + info.height + 'px · ' + info.display + ' · font ' + info.fontSize));

  // Where-to-edit and the matched-rule list live in the Copy buttons; the
  // Changes box names the one rule each edit touches.
  const stHead = uiiEl('div', 'sec', 'Style — type, ↑↓ or drag a label ', 'section-style');
  stHead.appendChild(uiiCheck('similar', ' Apply to similar',
    'Also edit the CSS rule itself, so every element it styles changes too',
    () => { uiiSyncRules(); uiiRefreshChanges(); }));
  b.appendChild(stHead);
  uiiRenderEditRows(b, info);

  uiiChangesBox(b);
  P.vars.classList.remove('on');
  uiiTreeReveal(info.el); // however the element was picked, the tree follows
  P.reset.disabled = !uiiEditsFor(info.el, false) && !uiiVarEdits.size;
  P.root.classList.add('on');
}

// What the Changes box's Copy button copies, for the A shortcut. The
// textarea is the source when the panel has one: it is editable, and the
// button copies what is in it, not what was last generated.
function uiiCopyChanges() {
  const P = uiiState.panel;
  if (!uiiEditCount() && !uiiNoteLines().length) { uiiFlash('No changes yet'); return; }
  uiiCopy(P && P.changes ? P.changes.value : uiiFormatChanges());
}

// The Changes box at the foot of the panel, in both of its modes. Rebuilt
// with the rest of the body, so typing in it lasts until the next edit or
// selection refills it.
function uiiChangesBox(body) {
  const head = uiiEl('div', 'sec', 'All changes ', 'section-changes');
  const copy = uiiEl('button', 'mini', '📋 Copy for AI', 'copy-for-ai');
  head.appendChild(copy);
  const changes = uiiEl('textarea', 'chg', undefined, 'changes');
  changes.spellcheck = false;
  changes.rows = 7;
  copy.addEventListener('click', () => uiiCopy(changes.value, copy));
  body.append(head, changes);
  uiiState.panel.changes = changes;
  uiiRefreshChanges();
}

// btn: shows the "Copied" feedback; the M shortcut passes none.
function uiiCopyMatch(btn) {
  const S = uiiState;
  if (S.picks.length < 2) { uiiFlash('Shift+click 2+ elements — the last one is the style'); return; }
  Promise.all(S.picks.map((p) => p.ready)).then((infos) => uiiCopy(uiiMatchPrompt(infos), btn));
}

// Spread into the Identity header; nothing until two elements are picked.
function uiiMatchBtn() {
  if (uiiState.picks.length < 2) return [];
  const b = uiiEl('button', 'mini', '🎯 Match last', 'match-last');
  b.title = 'Prompt: make the earlier picks match the last pick\'s styling (props that differ)';
  b.addEventListener('click', () => uiiCopyMatch(b));
  return [b];
}
