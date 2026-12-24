// [{prop, from, to}] for every edited property whose computed value really
// moved — typing a value back to where it started drops it from the log.
function uiiEditChanges(el) {
  const e = uiiEditsFor(el, false);
  if (!e) return [];
  const cs = getComputedStyle(el);
  const out = [];
  for (const [prop, to] of Object.entries(e.props)) {
    if (cs.getPropertyValue(prop).trim() === e.from[prop]) continue;
    out.push({ prop, from: uiiToHex(e.from[prop]), to });
  }
  return out;
}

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

// Current value shown in a field: the edit if there is one, else computed.
// Text properties read the main text, which is what the edit changes;
// a variable factor (calc(var(--x) * k)) or a plain authored value (1.125em)
// wins over the computed px.
function uiiEditValue(info, prop, own) {
  const el = own ? info.el : uiiTargetEl(info, prop);
  const e = uiiEditsFor(el, false);
  if (e && prop in e.props) return e.props[prop];
  // A text edit on a child with no rule of its own lands on the pinned
  // element and reaches the text by inheritance (uiiWriteEl): the field shows
  // the value that was written, not the px it computes to.
  // (not when the text has a rule of its own, even a relative one like 1.25em:
  // the parent's px is not what that rule says)
  const h = !own && el !== info.el && !uiiRuleDecl(el, prop) && uiiEditsFor(info.el, false);
  if (h && prop in h.props) return h.props[prop];
  if (prop === 'background-color') return info.bg.hex;
  if (prop === 'color') return el === info.el ? info.color.hex : uiiToHex(getComputedStyle(el).color);
  // One picker sets all four sides; it shows the first one that draws.
  if (prop === 'border-color') return uiiToHex(getComputedStyle(el).getPropertyValue('border-' + uiiBorderSide(el) + '-color'));
  const fx = uiiFormula(el, prop);
  if (fx) return uiiVarCalc(fx.name, fx.k);
  return uiiAuthored(el, prop) || getComputedStyle(el).getPropertyValue(prop).trim();
}

