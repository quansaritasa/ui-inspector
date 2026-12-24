/* ================= format, continued: change list formatting ================= */

// Every edit made since the page loaded, on any element, as Map(head ->
// [decl]) — the final value per rule, no history. A detached element counts
// while its rule rewrite stands (Apply to similar): the re-rendered element
// still shows it. Otherwise the edit left the screen with the element.
function uiiChangeLines() {
  const byRule = new Map();
  // Two elements sharing one rule write the same property twice. A rule holds
  // one value per property — the last one written, which is what the page
  // shows — so the later edit replaces the earlier instead of adding a second,
  // contradicting line ("font-size: 1.5em; font-size: 2.25em").
  const put = (head, decl) => {
    if (!byRule.has(head)) byRule.set(head, new Map());
    byRule.get(head).set(decl.slice(0, decl.indexOf(':')), decl);
  };
  // Variable edits first: they move the whole page, not one element.
  for (const [head, decl] of uiiVarLines()) put(head, decl);
  const edits = uiiState.edits || new Map();
  for (const [el, e] of edits) {
    let lines = e.last;
    if (el.isConnected) {
      lines = e.last = uiiEditChanges(el).map((c) => uiiChangeDecl(el, c));
    } else if (!uiiState.similar || !lines) {
      edits.delete(el);
      continue;
    }
    for (const { head, decl } of lines) put(head, decl);
  }
  return new Map([...byRule].map(([head, decls]) => [head, [...decls.values()]]));
}

// How many edits stand — zero means the Changes box has nothing to copy.
// Counted without naming rules, so it works after inspect mode closed (no
// pinned info to cache rule lookups on); two elements sharing a rule
// therefore count twice where the box collapses them to one line.
function uiiEditCount() {
  let n = uiiVarEdits.size;
  for (const [el, e] of uiiState.edits || []) {
    n += el.isConnected ? uiiEditChanges(el).length : uiiState.similar && e.last ? e.last.length : 0;
  }
  return n;
}

// The Changes box, from uiiChangeLines.
//   style.css .grid-task-title { font-size: calc(var(--g) * 1.1) /* 14.3px */; }
//   #grid > … > td.grid-index (grid-helpers.js:132) /* no rule yet */ { background-color: #fe0; }
function uiiFormatChanges() {
  const L = ['Apply these CSS changes (final values) by editing each rule in place.'
    + ' A declaration with no marker replaces the value already in the rule;'
    + ' /* add */ = add the line; /* new rule */ = create the rule.'
    + ' Keep var()/calc() as written.'];
  for (const [head, decls] of uiiChangeLines()) L.push(head + ' { ' + decls.join('; ') + '; }');
  if (L.length === 1) return '(no changes yet)';
  if (!uiiState.similar) L.push('Only these elements: add a more specific selector, leave the shared rules.');
  return L.join('\n');
}

// What the Changes box's Copy button copies, for the A shortcut. The
// textarea is the source when the panel has one: it is editable, and the
// button copies what is in it, not what was last generated.
function uiiCopyChanges() {
  const P = uiiState.panel;
  if (!uiiEditCount()) { uiiFlash('No changes yet'); return; }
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

// Multi-line block with the computed look, for when the AI must match or
// change colors and type rather than just locate the element.
function uiiFormatDetails(info) {
  const L = [];
  L.push('UI component: ' + info.name);
  L.push('Selector: ' + info.path);
  if (info.src) L.push('Source: ' + info.src);
  L.push('Element: <' + info.tag + (info.id ? ' id="' + info.id + '"' : '')
    + (info.classes.length ? ' class="' + info.classes.join(' ') + '"' : '') + '>');
  if (info.text) L.push('Text: "' + info.text + '"');
  L.push('Size: ' + info.width + '×' + info.height + 'px');
  L.push('Background: ' + uiiColorLine(info.bg));
  for (const state of ['hover', 'active']) if (info.bgStates[state]) L.push('Background (' + state + '): ' + uiiColorLine(info.bgStates[state]));
  L.push('Text color: ' + uiiColorLine(info.color));
  L.push('Font: ' + info.fontFamily + ' ' + info.fontSize + ' / ' + info.lineHeight + ' weight ' + info.fontWeight);
  L.push('Padding: ' + info.padding + ' | Margin: ' + info.margin);
  L.push('Border: ' + info.border + ' | Radius: ' + info.borderRadius);
  const edits = uiiEditsText(info.el);
  if (edits) L.push('Live edits to apply: ' + edits);
  if (info.rules.length) {
    L.push('Matched CSS rules:');
    for (const r of info.rules.slice(-30)) L.push('  ' + r.file + ' → ' + r.selector);
  }
  return L.join('\n');
}
