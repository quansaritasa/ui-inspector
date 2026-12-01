/* ================= live editing: variable-driven values =================
   A rule like `font-size: calc(var(--ui-font-size-grid) * 0.917)` sizes by a
   factor of a variable. Showing or logging the computed px would get an AI to
   hard-code it and cut the link to the variable, so such values are edited
   and reported as the factor: calc(var(--ui-font-size-grid) * 0.754). */

const uiiRound3 = (n) => Math.round(n * 1000) / 1000;

function uiiVarCalc(name, k) {
  return 'calc(var(' + name + ') * ' + uiiRound3(k) + ')';
}

// "var(--x)" / "calc(var(--x) * k)" / "calc(k * var(--x))" -> {name, k}.
function uiiParseVarFactor(v) {
  const s = String(v || '').trim();
  let m = /^var\((--[\w-]+)\)$/.exec(s);
  if (m) return { name: m[1], k: 1 };
  m = /^calc\(\s*var\((--[\w-]+)\)\s*\*\s*(-?\d*\.?\d+)\s*\)$/.exec(s);
  if (m) return { name: m[1], k: parseFloat(m[2]) };
  m = /^calc\(\s*(-?\d*\.?\d+)\s*\*\s*var\((--[\w-]+)\)\s*\)$/.exec(s);
  return m ? { name: m[2], k: parseFloat(m[1]) } : null;
}

// The variable a value is built on: "var(--bg)" -> "--bg". Anywhere in the
// value, not only at the front, so a shorthand ("1px solid var(--line)") and
// a fallback chain ("var(--btn-bg, var(--panel-2))") both answer with the
// variable the page is actually reading.
function uiiVarName(v) {
  const m = /var\(\s*(--[\w-]+)/.exec(String(v || ''));
  return m ? m[1] : '';
}

// The factor form of `value` on `el`, only when it really produces `px`
// (the variable resolves to px there and k × var = px). Guards against a
// rule that a more specific one overrides — sheet order is not the cascade.
function uiiVarFactor(el, value, px) {
  const f = uiiParseVarFactor(value);
  if (!f) return null;
  const varPx = parseFloat(getComputedStyle(el).getPropertyValue(f.name));
  if (isNaN(varPx) || !varPx || Math.abs(f.k * varPx - px) > 0.05) return null;
  return { name: f.name, k: f.k, varPx };
}

// Values no real stylesheet uses, so a computed change proves the rule wins.
const UII_PROBE = { color: 'rgb(1, 2, 3)', 'background-color': 'rgb(1, 2, 3)', 'font-family': 'uii-probe',
  'font-weight': '137', 'text-align': 'justify', border: '7px dotted rgb(1, 2, 3)',
  opacity: '0.1234', 'z-index': '98765', 'box-shadow': '1px 1px 1px rgb(1, 2, 3)', 'text-shadow': '1px 1px 1px rgb(1, 2, 3)' };
// Distinct keyword pairs for common non-length properties: whichever differs from `before`.
const UII_PROBE_PAIR = {
  display: ['inline', 'block'], position: ['relative', 'absolute'], visibility: ['hidden', 'visible'],
  overflow: ['scroll', 'hidden'], 'overflow-x': ['scroll', 'hidden'], 'overflow-y': ['scroll', 'hidden'],
  cursor: ['crosshair', 'wait'], 'text-align': ['right', 'center'], 'white-space': ['pre', 'nowrap'],
  'text-transform': ['uppercase', 'lowercase'], 'font-style': ['italic', 'normal'],
  'box-sizing': ['content-box', 'border-box'], 'pointer-events': ['none', 'auto'],
  'flex-direction': ['column', 'row'], 'justify-content': ['flex-end', 'center'],
  'align-items': ['flex-end', 'center'], 'text-decoration-line': ['underline', 'line-through'],
};
const UII_BORDER_STYLE_PROBES = ['dotted', 'dashed', 'double', 'groove', 'ridge', 'inset', 'outset', 'solid'];

function uiiDeclPriority(style, prop) {
  const p = style.getPropertyPriority(prop);
  if (p) return p;
  const sh = UII_COLOR_SHORTHAND[prop];
  if (sh) {
    const sp = style.getPropertyPriority(sh);
    if (sp) return sp;
    if (new RegExp('(?:^|;)\\s*' + sh + '\\s*:[^;]*!important', 'i').test(style.cssText)) return 'important';
  }
  return '';
}

function uiiPickProbe(prop, before) {
  if (/(?:^|-)style$/.test(prop) && /^(?:border|outline)/.test(prop)) {
    return UII_BORDER_STYLE_PROBES.find((v) => v !== before) || 'dotted';
  }
  const pair = UII_PROBE_PAIR[prop];
  if (pair) return pair[0] === before ? pair[1] : pair[0];
  if (prop in UII_PROBE) return UII_PROBE[prop];
  if (/color$/.test(prop)) return 'rgb(1, 2, 3)';
  if (typeof CSS !== 'undefined' && CSS.supports) {
    if (CSS.supports(prop, '1234.5px')) return '1234.5px';
    if (CSS.supports(prop, 'rgb(1, 2, 3)')) return 'rgb(1, 2, 3)';
    return null;
  }
  return '1234.5px';
}

// {file, selector, value, style} of the matched rule that really sets `prop`
// on `el`, or null when none does (the value is inherited). Sheet order is
// not the cascade (specificity, !important), so each candidate, last first,
// is probed: set a sentinel, see if the element's computed value moves,
// put the rule back. The element's own inline value is lifted meanwhile.
// Cached per selection.
function uiiRuleDecl(el, prop) {
  const I = uiiState.info;
  if (!I) return uiiFindDecl(el, prop);
  if (!I.declCache) I.declCache = new Map();
  let m = I.declCache.get(el);
  if (!m) I.declCache.set(el, (m = new Map()));
  if (!m.has(prop)) m.set(prop, uiiFindDecl(el, prop));
  return m.get(prop);
}

// The part of a selector that names the element itself: "td" out of
// "#grid tbody > td". `*` here means the rule styles everything.
function uiiLastSeg(selector) {
  return selector.split(/[\s>+~]+/).pop();
}

function uiiFindDecl(el, prop) {
  const rules = uiiRulesOf(el);
  const sets = rules.filter((r) => r.style && uiiDeclOrShort(r.style, prop));
  // One matched rule sets it unconditionally (and no `*` rule sets it either):
  // nothing can override it, so it wins without probing the whole page.
  const sure = sets.length === 1 && !sets[0].cond && uiiLastSeg(sets[0].selector) !== '*';
  // Candidates, last in sheet order first. A universal rule — the
  // `* { margin: 0 }` reset — is never an answer: uiiFindEditRule() refuses
  // to edit one, so finding it is work thrown away.
  const cands = sets.filter((r) => uiiLastSeg(r.selector) !== '*').reverse();
  const out = (r) => ({ file: r.file.split('/').pop(), selector: r.selector, value: uiiDeclOrShort(r.style, prop), style: r.style });
  if (sure) return out(cands[0]);
  const w = cands.length > 1 ? uiiProbeAll(el, prop, cands) : null;
  if (w) return out(w);
  if (w === false) return null;
  const r = cands.find((c) => uiiWins(el, prop, c.style));
  return r ? out(r) : null;
}

// Sentinel number i for `prop`, distinct per i; null where a property has too
// few values to tell rules apart (falls back to uiiWins).
function uiiProbeVal(prop, i) {
  if (prop in UII_PROBE_PAIR) return null;
  if (/(?:^|-)style$/.test(prop) && /^(?:border|outline)/.test(prop)) return UII_BORDER_STYLE_PROBES[i] || null;
  if (prop === 'font-weight') return String(137 + i);
  if (prop === 'font-family') return 'uii-probe-' + i;
  if (prop === 'opacity') return (0.123 + i * 0.001).toFixed(4);
  if (prop === 'z-index') return String(98765 + i);
  if (prop === 'box-shadow' || prop === 'text-shadow') return i + 'px 1px 1px rgb(1, 2, 3)';
  if (prop === 'border') return '7px dotted rgb(1, 2, ' + (3 + i) + ')';
  if (/color$/.test(prop)) return 'rgb(1, 2, ' + (3 + i) + ')';
  if (typeof CSS !== 'undefined' && CSS.supports && !CSS.supports(prop, '1234.5px')) return null;
  return (1234.5 + i) + 'px';
}

// uiiWins for every candidate in one go: each gets its own sentinel, the
// element is read once, and the sentinel that shows names the winner — one
// page restyle instead of one per rule (~110 ms each on 60,000 elements).
function uiiProbeAll(el, prop, cands) {
  const s = uiiState.scratch;
  if (!s || cands.length > 200) return null;
  const vals = cands.map((r, i) => uiiProbeVal(prop, i));
  if (vals.includes(null)) return null;
  // Each sentinel as getComputedStyle writes it, from the hidden scratch
  // element (the uiiNormColor trick): only that one element restyles.
  const want = vals.map((v) => { s.style.setProperty(prop, v); return getComputedStyle(s).getPropertyValue(prop); });
  s.style.removeProperty(prop);
  if (new Set(want).size !== want.length) return null;
  const iv = el.style.getPropertyValue(prop), ip = el.style.getPropertyPriority(prop);
  const texts = cands.map((r) => r.style.cssText);
  let before, got;
  try {
    if (iv) el.style.removeProperty(prop);
    before = getComputedStyle(el).getPropertyValue(prop);
    cands.forEach((r, i) => r.style.setProperty(prop, vals[i], uiiDeclPriority(r.style, prop)));
    got = getComputedStyle(el).getPropertyValue(prop);
  } finally {
    cands.forEach((r, i) => { r.style.cssText = texts[i]; });
    if (iv) el.style.setProperty(prop, iv, ip);
  }
  const i = want.indexOf(got);
  return i >= 0 ? cands[i] : got === before ? false : null;
}

// Would `prop` in this rule decide the element's value? Set a sentinel, see
// if the computed value moves, put everything back (the element's own inline
// value is lifted meanwhile, or it would always win).
function uiiWins(el, prop, style) {
  const iv = el.style.getPropertyValue(prop), ip = el.style.getPropertyPriority(prop);
  const text = style.cssText;
  try {
    if (iv) el.style.removeProperty(prop);
    const before = getComputedStyle(el).getPropertyValue(prop);
    const probe = uiiPickProbe(prop, before);
    if (probe !== null) {
      style.setProperty(prop, probe, uiiDeclPriority(style, prop));
    } else {
      // Arbitrary non-length keyword property: temporarily removing it proves it wins.
      style.removeProperty(prop);
      if (UII_COLOR_SHORTHAND[prop]) style.removeProperty(UII_COLOR_SHORTHAND[prop]);
    }
    return getComputedStyle(el).getPropertyValue(prop) !== before;
  } finally {
    style.cssText = text;
    if (iv) el.style.setProperty(prop, iv, ip);
  }
}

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
