/* ================= editvar, continued: edit rules and decl changes ================= */

// Where an edit lands, cached per selection.
function uiiEditRule(el, prop) {
  const I = uiiState.info;
  if (!I) return uiiFindEditRule(el, prop);
  if (!I.declCache) I.declCache = new Map();
  let m = I.declCache.get(el);
  if (!m) I.declCache.set(el, (m = new Map()));
  const key = 'edit:' + prop;
  if (!m.has(key)) m.set(key, uiiFindEditRule(el, prop));
  return m.get(key);
}

function uiiFindEditRule(el, prop) {
  const d = uiiRuleDecl(el, prop);
  // No rule found reads as `*`: both mean "nothing worth editing here", so
  // the own-rule search below runs either way.
  const last = d ? uiiLastSeg(d.selector) : '*';
  // add: the line exists only because Apply to similar put it there.
  if (d && !/^(\*|[a-z][\w-]*)$/i.test(last)) return { ...d, add: !d.value };
  const own = uiiOwnRules(el).find((r) => uiiWins(el, prop, r.style));
  if (own) return { file: own.file.split('/').pop(), selector: own.selector, style: own.style, add: !uiiDeclValue(own.style, prop) };
  return d && last !== '*' ? { ...d, add: false } : null;
}

// Does any matched rule write `prop` as a value `test` accepts? Asked before
// uiiRuleDecl, whose probes restyle the whole page (~10 ms each on a 5,000-
// element page, two dozen per panel): when no candidate could give the
// answer, which one wins does not matter.
function uiiAnyDecl(el, prop, test) {
  return uiiRulesOf(el).some((r) => r.style && test(uiiDeclOrShort(r.style, prop)));
}

// The rule's variable factor for `prop` before any edit, or null.
function uiiFormula(el, prop) {
  if (!uiiAnyDecl(el, prop, uiiParseVarFactor)) return null;
  const d = uiiRuleDecl(el, prop);
  return d ? uiiVarFactor(el, d.value, parseFloat(uiiOrig(el, prop))) : null;
}

function uiiSrcNote(el) {
  const a = uiiState.opts.srcAttr;
  const v = a && el.getAttribute(a);
  return v ? ' (' + v + ')' : '';
}

// One edit as {head, decl} for the Changes box: head names the rule to edit
// ("style.css .grid-task-title"), decl is the final value only. A
// variable-driven value is written as the rule with the new factor; a
// non-px value carries its px as a comment for reference.
function uiiChangeDecl(el, c) {
  const d = uiiRuleDecl(el, c.prop);
  const f = d && uiiVarFactor(el, d.value, parseFloat(c.from));
  const cv = getComputedStyle(el).getPropertyValue(c.prop).trim();
  const now = parseFloat(cv);
  const value = f && !isNaN(now) ? uiiVarCalc(f.name, now / f.varPx) : c.to;
  // px for reference only where the value hides a length: a factor, em, %.
  const note = /^-?[\d.]+px$/.test(cv) && /calc\(|var\(|\d(em|rem|%)/.test(value) ? ' /* ' + uiiRound3(now) + 'px */' : '';
  // The rule to edit (see uiiEditRule); `add` = a line the rule lacks today.
  // No such rule: the element's path, so the AI creates one.
  const t = uiiEditRule(el, c.prop);
  return t
    ? { head: t.file + ' ' + t.selector, decl: c.prop + ': ' + value + note + (t.add ? ' /* add */' : '') }
    : { head: uiiNewRuleSel(el) + uiiSrcNote(el) + ' /* new rule */', decl: c.prop + ': ' + value + note };
}

// Matched rules whose last part names this element's id or one of its
// classes — `.grid-task`, not `td`, `*`, or `:not(.other)` — last in sheet order first.
function uiiOwnRules(el) {
  const hasTok = (seg, prefix, raw) => {
    const esc = CSS.escape(raw).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('\\' + prefix + esc + '(?![\\w-]|\\\\)').test(seg);
  };
  const cls = uiiClasses(el);
  return uiiRulesOf(el).filter((r) => {
    const last = uiiLastSeg(r.selector).replace(/:not\([^)]*\)/g, '');
    return (el.id && hasTok(last, '#', el.id)) || cls.some((c) => hasTok(last, '.', c));
  }).reverse();
}
