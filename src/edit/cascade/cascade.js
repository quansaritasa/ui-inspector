/* ================= cascade: the winning rule, worked out instead of probed =================
   Probing (editprobe.js) writes sentinels into live rules, and every write
   restyles the whole page; reading a size in that state also lays it out with
   the sentinels, which can move a scrolled chat. Most rules can be ranked
   instead: !important, then @layer order, then specificity, then sheet order.
   Anything this cannot rank with certainty (a selector uiiSpecOf gives up on,
   nested rules, @scope / @container, shadow sheets, anonymous layers, a
   shorthand another rule splits, a winner that says revert) answers
   undefined and the probe decides, as before. */

const uiiShortCache = new Map();
let uiiLayerReg = null; // { all, n, order: Map(full layer name -> rank among its siblings) }

// The longhands a shorthand sets ([] for a longhand), read off a detached
// element, so nothing on the page restyles.
function uiiLonghands(prop) {
  if (!uiiShortCache.has(prop)) {
    const st = document.createElement('div').style;
    st.setProperty(prop, 'inherit');
    uiiShortCache.set(prop, st.length > 1 ? [...Array(st.length).keys()].map((i) => st[i]) : []);
  }
  return uiiShortCache.get(prop);
}

// Every @layer name in the order the page first declares it, ranked among its siblings.
function uiiLayerOrder() {
  const sheets = [...document.styleSheets, ...(document.adoptedStyleSheets || [])];
  const all = uiiState.info ? uiiState.info.all : uiiState.all; // a new rule list means the sheets changed
  if (uiiLayerReg && uiiLayerReg.all === all && uiiLayerReg.n === sheets.length) return uiiLayerReg.order;
  const order = new Map(), kids = new Map();
  const reg = (full) => {
    const parts = full.split('.');
    for (let i = 1; i <= parts.length; i++) {
      const name = parts.slice(0, i).join('.'), up = parts.slice(0, i - 1).join('.');
      if (!order.has(name)) { order.set(name, kids.get(up) || 0); kids.set(up, (kids.get(up) || 0) + 1); }
    }
  };
  const walk = (rules, pre) => {
    for (const r of rules) {
      if (typeof CSSImportRule !== 'undefined' && r instanceof CSSImportRule) {
        let sub = null, inner = pre;
        if (r.layerName) { reg(pre + r.layerName); inner = pre + r.layerName + '.'; }
        try { sub = r.styleSheet && r.styleSheet.cssRules; } catch (e) { sub = null; }
        if (sub) walk(sub, inner);
      } else if (typeof CSSLayerStatementRule !== 'undefined' && r instanceof CSSLayerStatementRule) {
        for (const n of r.nameList) reg(pre + n);
      } else if (typeof CSSLayerBlockRule !== 'undefined' && r instanceof CSSLayerBlockRule) {
        if (!r.name) continue; // anonymous: its rules answer undefined anyway
        reg(pre + r.name);
        walk(r.cssRules, pre + r.name + '.');
      } else if (r.cssRules && !(r.style && r.selectorText)) walk(r.cssRules, pre);
    }
  };
  for (const sh of sheets) {
    let rules = null;
    try { rules = sh.cssRules; } catch (e) { rules = null; }
    if (rules) walk(rules, '');
  }
  uiiLayerReg = { all, n: sheets.length, order };
  return order;
}

// The rule's layer as ranks from the outside in, ending in Infinity (its own
// unlayered part), or null when its place in the cascade is out of reach.
function uiiLayerPath(style) {
  const rule = style && style.parentRule;
  if (!rule) return null;
  const names = [];
  for (let p = rule.parentRule; p; p = p.parentRule) {
    if (typeof CSSLayerBlockRule !== 'undefined' && p instanceof CSSLayerBlockRule) { if (!p.name) return null; names.unshift(p.name); }
    else if (!((typeof CSSMediaRule !== 'undefined' && p instanceof CSSMediaRule) || (typeof CSSSupportsRule !== 'undefined' && p instanceof CSSSupportsRule))) return null;
  }
  let sh = rule.parentStyleSheet;
  for (; sh && sh.ownerRule; sh = sh.ownerRule.parentStyleSheet) {
    const ln = sh.ownerRule.layerName; // @import … layer(x): the whole sheet sits in x
    if (ln === '') return null;
    if (ln) names.unshift(ln);
  }
  if (!sh) return null;
  const node = sh.ownerNode;
  if (node ? node.getRootNode() !== document : !(document.adoptedStyleSheets || []).includes(sh)) return null;
  if (!names.length) return [Infinity];
  const order = uiiLayerOrder(), path = [];
  let full = '';
  for (const part of names.join('.').split('.')) {
    full = full ? full + '.' + part : part;
    if (!order.has(full)) return null;
    path.push(order.get(full));
  }
  path.push(Infinity);
  return path;
}

function uiiPathCmp(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = i < a.length ? a[i] : -1, y = i < b.length ? b[i] : -1;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}

// The declaration in style that sets longhand l: l itself, or a shorthand
// over it (found by name too, since `border: var(--x)` leaves the longhands
// reading empty). '' when the rule does not touch l.
const uiiDeclNames = new WeakMap();
function uiiCovering(style, l) {
  if (style.getPropertyValue(l)) return l;
  const text = style.cssText;
  let c = uiiDeclNames.get(style);
  if (!c || c.text !== text) uiiDeclNames.set(style, (c = { text, names: [...text.matchAll(/(?:^|;)\s*([\w-]+)\s*:/g)].map((m) => m[1].toLowerCase()) }));
  return c.names.find((n) => !n.startsWith('--') && uiiLonghands(n).includes(l)) || '';
}

// The rule that wins longhand l among el's rules, null when nothing it can
// name does (a universal rule, or every rule reverted away), undefined when
// the order is out of reach.
function uiiWinnerOf(el, l) {
  const keys = [];
  for (const r of uiiRulesOf(el)) {
    const name = r.style && uiiCovering(r.style, l);
    if (!name) continue;
    const spec = uiiSpecOf(r.selector), path = spec < 0 ? null : uiiLayerPath(r.style);
    if (!path) return undefined;
    const imp = (uiiDeclPriority(r.style, l) || r.style.getPropertyPriority(name)) === 'important';
    keys.push({ r, name, imp, path, spec, i: keys.length });
  }
  for (let left = keys; left.length;) {
    const bk = left.reduce((b, k) => (uiiOutranks(k, b) ? k : b));
    const v = bk.r.style.getPropertyValue(bk.name).trim().toLowerCase();
    if (v === 'revert-layer' && !bk.imp) { left = left.filter((k) => uiiPathCmp(k.path, bk.path)); continue; } // the layers under it decide
    if (v === 'revert' || v === 'revert-layer') return undefined; // back to the browser's own styles: probe
    return uiiLastSeg(bk.r.selector) === '*' ? null : bk.r;
  }
  return null;
}

// What the probe would answer, worked out: sets are the matched rules of el
// that declare prop, in sheet order. The winning one; for a shorthand whose
// longhands are won by different rules, the last in sheet order that wins any
// of them. null when none of sets wins, undefined when the probe must decide.
function uiiCascadeWin(el, prop, sets) {
  if (!sets.length) return undefined;
  const longs = uiiLonghands(prop), won = new Set();
  for (const l of longs.length ? longs : [prop]) {
    const w = uiiWinnerOf(el, l);
    if (w === undefined) return undefined;
    if (w) won.add(w.style); // by style: unpinned, uiiRulesOf builds fresh entries per call
  }
  for (let i = sets.length - 1; i >= 0; i--) if (won.has(sets[i].style) && uiiLastSeg(sets[i].selector) !== '*') return sets[i];
  return null;
}

function uiiOutranks(k, o) {
  if (k.imp !== o.imp) return k.imp;
  const c = uiiPathCmp(k.path, o.path);
  if (c) return k.imp ? c < 0 : c > 0; // !important turns the layer order around
  if (k.spec !== o.spec) return k.spec > o.spec;
  return k.i > o.i;
}
