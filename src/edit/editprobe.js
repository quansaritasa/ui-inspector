/* ================= editvar, continued: rule lookups and probes ================= */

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
  const won = uiiCascadeWin(el, prop, sets); // ranked without touching the sheets when it can be
  if (won !== undefined) return won && out(won);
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
  const keep = uiiScrollKeep(el);
  try {
    if (iv) el.style.removeProperty(prop);
    before = getComputedStyle(el).getPropertyValue(prop);
    cands.forEach((r, i) => r.style.setProperty(prop, vals[i], uiiDeclPriority(r.style, prop)));
    got = getComputedStyle(el).getPropertyValue(prop);
  } finally {
    cands.forEach((r, i) => { r.style.cssText = texts[i]; });
    if (iv) el.style.setProperty(prop, iv, ip);
    keep();
  }
  const i = want.indexOf(got);
  return i >= 0 ? cands[i] : got === before ? false : null;
}

// Would `prop` in this rule decide the element's value? Set a sentinel, see
// if the computed value moves, put everything back (the element's own inline
// value is lifted meanwhile, or it would always win).
function uiiWins(el, prop, style) {
  const iv = el.style.getPropertyValue(prop), ip = el.style.getPropertyPriority(prop);
  const text = style.cssText, keep = uiiScrollKeep(el);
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
    keep();
  }
}

// A sentinel width or padding lays the page out at that size when a value is
// read: a long chat reflows shorter and its scroller clamps scrollTop, which
// stays put once the rules are back. Note every scrolled ancestor before the
// sentinels go in; the returned function puts them back after.
function uiiScrollKeep(el) {
  const saved = [], se = document.scrollingElement;
  for (let n = el && el.parentElement; n; n = n.parentElement) if (n.scrollTop || n.scrollLeft) saved.push([n, n.scrollTop, n.scrollLeft]);
  if (se && (se.scrollTop || se.scrollLeft) && !saved.some((s) => s[0] === se)) saved.push([se, se.scrollTop, se.scrollLeft]);
  return () => { for (const [n, t, l] of saved) if (n.scrollTop !== t || n.scrollLeft !== l) { n.scrollTop = t; n.scrollLeft = l; } };
}
