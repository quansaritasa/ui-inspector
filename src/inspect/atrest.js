// The :hover / :active rules that paint a background, read once per collect.
function uiiHoverBgDecls(all) {
  const out = [];
  for (const { rule, selectorText } of all) {
    const sel = selectorText || rule.selectorText;
    if (!/:(hover|active)/.test(sel)) continue;
    const m = /(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/.exec(rule.style.cssText);
    if (m) out.push({ rule, selectorText: sel, value: m[1].replace(/\s*!important\s*$/, '').trim() });
  }
  return out;
}

// Those among them that apply to el. A member's `:hover`/`:active` taken out is
// what el matches while the pointer is elsewhere; `state` is which one it
// waits for (`:active` wins when both are named) and `now` whether the pointer
// makes it apply this moment. A member with `:not(:hover)` is a resting rule.
// Each decl's selector parts with :hover/:active taken out, worked out once
// (rules live as long as the sheet) instead of per element per click.
const uiiHoverPartsOf = new WeakMap();
function uiiHoverParts(d) {
  const text = d.selectorText || d.rule.selectorText;
  let c = uiiHoverPartsOf.get(d);
  if (c && c.text === text) return c.parts;
  const parts = [];
  for (const part of uiiSplitSelectors(text)) {
    const s = part.trim();
    if (!/:(hover|active)/.test(s) || /:not\(:(hover|active)/.test(s)) continue;
    parts.push({ sel: s, rest: s.replace(/:(hover|active)/g, '') || '*', state: s.includes(':active') ? 'active' : 'hover' });
  }
  uiiHoverPartsOf.set(d, { text, parts });
  return parts;
}

function uiiHoverBgRules(el, decls) {
  const out = [];
  for (const d of decls) {
    for (const p of uiiHoverParts(d)) {
      let hit = false, now = false;
      try { hit = el.matches(p.rest); now = el.matches(p.sel); } catch (e) { continue; }
      if (hit) { out.push({ ...d, now, state: p.state }); break; }
    }
  }
  return out;
}

// The ancestors whose live :hover background is read as their resting one while
// uiiAtRest runs; uiiEffectiveBg consults it. No stylesheet is written.
const uiiRestBg = new Map();

// Specificity of one selector as a comparable number (ids, then classes /
// attributes / pseudo-classes, then tags).
function uiiSpec(s) {
  const t = s.replace(/\[[^\]]*\]|::?[\w-]+(\([^)]*\))?/g, ' :');
  const n = (re) => (t.match(re) || []).length;
  const pseudo = n(/ :/g);
  return n(/#[\w-]+/g) * 10000 + (n(/\.[\w-]+/g) + pseudo) * 100 + n(/(?:^|[\s>+~])[a-zA-Z][\w-]*/g);
}

// A declared background as an rgb color: a bare color, or the first color
// token of the shorthand; var(--x) resolves through n's custom properties.
function uiiRestColor(n, style) {
  let v = style.getPropertyValue('background-color');
  if (!v) {
    const m = /(?:^|;)\s*background\s*:\s*([^;]+)/.exec(style.cssText);
    v = m ? m[1].replace(/\s*!important\s*$/, '') : '';
  }
  const toks = v.match(/(?:[^\s(]|\([^)]*\))+/g) || [];
  for (let t of toks) {
    const ref = /^var\((--[\w-]+)/.exec(t);
    if (ref) t = getComputedStyle(n).getPropertyValue(ref[1]).trim();
    const c = t && uiiNormColor(t);
    if (c) return c;
  }
  return 'rgba(0, 0, 0, 0)';
}

// What n paints while the pointer is elsewhere: its winning matched rule that
// is not a :hover / :active one (important, then specificity, then order).
function uiiRestOf(n) {
  const all = uiiRules();
  let best = null, rank = null;
  uiiMatchedRules(n, all).forEach((m, i) => {
    if (/:(hover|active)/.test(m.selector) && !/:not\(:(hover|active)/.test(m.selector)) return;
    if (!m.style.getPropertyValue('background-color') && !/(?:^|;)\s*background\s*:/.test(m.style.cssText)) return;
    const imp = /background(-color)?\s*:[^;]*!important/.test(m.style.cssText) ? 1 : 0;
    const r = [imp, uiiSpec(m.selector), i];
    if (!rank || r[0] > rank[0] || (r[0] === rank[0] && (r[1] > rank[1] || (r[1] === rank[1] && r[2] > rank[2])))) { best = m; rank = r; }
  });
  return best ? uiiRestColor(n, best.style) : uiiUaBg(n);
}

// No readable rule paints n at rest, so what is left is the UA stylesheet
// (a <button>'s ButtonFace): read it off a fresh element of the same tag in
// the shadow root, where no page rule reaches. A color from a cross-origin
// sheet we cannot read stays invisible to us; that limit is accepted.
function uiiUaBg(n) {
  const host = uiiState.shadow;
  if (!host || !n.localName) return 'rgba(0, 0, 0, 0)';
  const t = document.createElement(n.localName);
  host.appendChild(t);
  try { return getComputedStyle(t).backgroundColor || 'rgba(0, 0, 0, 0)'; } finally { t.remove(); }
}

// Run fn with the pointer's :hover background rules read as not applying, so
// the cascade reads as it does with the pointer elsewhere: while it is over
// el, the element that paints the background (el or an ancestor) wins with its
// :hover color. The resting color is resolved from the matched rules; the
// sheets are never written (that forced a page-wide style recalc, twice).
function uiiAtRest(el, decls, fn) {
  const live = [];
  for (let n = el; n; n = n.parentElement) {
    if (n.style && (n.style.backgroundColor || n.style.background)) continue; // inline beats :hover
    if (uiiHoverBgRules(n, decls).some((h) => h.now)) live.push(n);
  }
  if (!live.length) return fn();
  const prev = new Map(uiiRestBg);
  try {
    live.forEach((n) => uiiRestBg.set(n, uiiRestOf(n)));
    return fn();
  } finally {
    uiiRestBg.clear();
    prev.forEach((v, k) => uiiRestBg.set(k, v));
  }
}
