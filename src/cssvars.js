/* ================= stylesheet lookups =================
   Two things the computed style cannot tell you: which --custom-property a
   color came from, and which selectors put it there. Both are recovered by
   walking document.styleSheets — cross-origin sheets throw on .cssRules and
   are skipped. Runs only on click, so a few hundred rules is fine. */

// A sheet's name as an AI should read it: the file, not where the page is
// served from. Every same-origin sheet is the app's own, and
// "localhost:8765/style.css" spends thirteen characters saying where the
// reader already is — "style.css" is the string to grep. A cross-origin sheet
// keeps its host and drops everything else: "photoswipe.css" alone would not
// say which CDN served it, and the folders in front of it say nothing.
function uiiSheetName(href) {
  const url = String(href).split('?')[0];
  try {
    const u = new URL(url, document.baseURI);
    const segs = u.pathname.split('/').filter(Boolean);
    if (u.origin !== new URL(document.baseURI).origin) {
      return (u.host ? u.host + '/' : '') + (segs.pop() || u.pathname);
    }
    // Two segments on a same-origin sheet, not one: /renderer/style.css is
    // still the app's own file, and the folder is part of finding it.
    return segs.slice(-2).join('/') || url;
  } catch (e) {
    return url; // an unparsable href is named by what it says
  }
}

// Split a CSS declaration block on `;` outside quotes and parentheses,
// stripping comments so `url("data:image/svg+xml;utf8,...")` stays intact.
function uiiSplitDecls(text) {
  const s = String(text || '').replace(/\/\*[\s\S]*?\*\//g, '');
  const out = [];
  let depth = 0, start = 0, quote = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth = Math.max(0, depth - 1);
    else if (c === ';' && depth === 0) { out.push(s.slice(start, i)); start = i + 1; }
  }
  out.push(s.slice(start));
  return out;
}

// Resolve a CSS Nesting child selector against its parent selector list.
function uiiNestSelector(parentSel, childSel) {
  if (!parentSel) return childSel;
  const wrap = uiiSplitSelectors(parentSel).length > 1 ? ':is(' + parentSel + ')' : parentSel;
  return uiiSplitSelectors(childSel).map((p) => {
    const s = p.trim();
    if (!s) return '';
    return s.includes('&') ? s.replace(/&/g, wrap) : wrap + ' ' + s;
  }).filter(Boolean).join(', ');
}

// Every active CSSStyleRule in every readable sheet, flattened through @media /
// @supports / @layer / @import and CSS Nesting. Disabled sheets and inactive
// @media / @supports blocks are skipped so variable and cascade lookups match
// what the page actually paints right now.
function uiiAllRules() {
  const out = [];
  const matchMediaFn = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? (q) => window.matchMedia(q).matches : () => true;
  const walk = (rules, file, cond, parentSel) => {
    for (const r of rules) {
      if (r.styleSheet) {
        if (r.media && r.media.mediaText && r.media.mediaText !== 'all' && !matchMediaFn(r.media.mediaText)) continue;
        let sub;
        try { sub = r.styleSheet.cssRules; } catch (e) { continue; }
        if (sub) walk(sub, r.styleSheet.href ? uiiSheetName(r.styleSheet.href) : file, cond || !!(r.media && r.media.mediaText), '');
        continue;
      }
      if (r.style && r.selectorText) {
        const sel = uiiNestSelector(parentSel, r.selectorText);
        out.push({ rule: r, file, cond, selectorText: sel });
        if (r.cssRules && r.cssRules.length) walk(r.cssRules, file, cond, sel);
      } else if (r.cssRules) {
        if (r.media && r.media.mediaText && r.media.mediaText !== 'all' && !matchMediaFn(r.media.mediaText)) continue;
        if (typeof CSSSupportsRule !== 'undefined' && r instanceof CSSSupportsRule
          && typeof CSS !== 'undefined' && CSS.supports && !CSS.supports(r.conditionText)) continue;
        walk(r.cssRules, file, true, parentSel);
      }
    }
  };
  const walkSheet = (sh, file) => {
    if (sh.disabled) return;
    if (sh.media && sh.media.mediaText && sh.media.mediaText !== 'all' && !matchMediaFn(sh.media.mediaText)) return;
    let rules;
    try { rules = sh.cssRules; } catch (e) { return; }
    if (!rules) return;
    walk(rules, file, !!(sh.media && sh.media.mediaText && sh.media.mediaText !== 'all'), '');
  };
  const sheets = document.styleSheets;
  for (let i = 0; i < sheets.length; i++) {
    const sh = sheets[i];
    const node = sh.ownerNode;
    const file = sh.href ? uiiSheetName(sh.href)
      : node && node.id ? '<style id="' + node.id + '"> (injected)' : '<style>#' + i;
    walkSheet(sh, file);
  }
  const adopted = document.adoptedStyleSheets || [];
  for (let i = 0; i < adopted.length; i++) walkSheet(adopted[i], '<style>#adopted-' + i);
  return out;
}

// Names of every custom property declared anywhere in the sheets.
function uiiVarNames(all) {
  const names = new Set();
  for (const { rule } of all) {
    const st = rule.style;
    for (let i = 0; i < st.length; i++) if (st[i].startsWith('--')) names.add(st[i]);
  }
  return [...names];
}

// A hidden scratch element inside the shadow root turns "#fff", "navy" or
// "var(--x)" into the same rgb() form getComputedStyle uses everywhere else.
function uiiNormColor(v) {
  const s = uiiState.scratch;
  if (!s) return v;
  s.style.color = '';
  s.style.color = v;
  if (!s.style.color) return null;
  return getComputedStyle(s).color;
}

// [{name, hex}] for every custom property whose value, resolved on this
// element, is a color. Vars set on ancestors or :root all resolve here.
// This is the palette the color fields offer, so it is sorted by name.
function uiiColorVars(el, all) {
  const cs = getComputedStyle(el);
  const out = [];
  for (const name of uiiVarNames(all)) {
    const raw = cs.getPropertyValue(name).trim();
    if (!raw || raw.length > 120) continue; // giant gradients / data URIs: never a color
    const rgb = uiiNormColor(raw);
    if (!rgb) continue;
    out.push({ name, hex: uiiToHex(rgb) });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

// hex -> [--var, ...], from the same list.
function uiiColorVarMap(vars) {
  const map = new Map();
  for (const { name, hex } of vars) {
    if (!map.has(hex)) map.set(hex, []);
    map.get(hex).push(name);
  }
  return map;
}

// A rule's selector list as its top-level members. `:is(a, b)` / `:where(a, b)`
// / `:not(a, b)` carry commas of their own, so a plain split(',') cuts them into
// halves that are not selectors and never match.
function uiiSplitSelectors(text) {
  const out = [];
  let depth = 0, start = 0, quote = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (c === ',' && depth === 0) { out.push(text.slice(start, i)); start = i + 1; }
  }
  out.push(text.slice(start));
  return out;
}

// The rule that gives `name` its value for `el`: the last rule in sheet order
// that declares it and whose selector matches el or an ancestor (`:root` is
// where an app keeps its palette, but a theme block may set it lower down).
// null when no readable sheet declares it — the var came from an inline
// style attribute, and `uiiVarApply` writes it on :root instead.
function uiiVarRule(name, el, all) {
  let hit = null;
  for (const { rule, file, selectorText } of all) {
    if (!rule.style.getPropertyValue(name)) continue;
    for (const sel of uiiSplitSelectors(selectorText || rule.selectorText)) {
      const s = sel.trim();
      let up = null;
      try { up = s && el.closest(s); } catch (e) { up = null; }
      if (up) { hit = { file, selector: s, style: rule.style }; break; }
    }
  }
  return hit;
}

// Rules whose selector matches el, in sheet order. Selector lists are split so
// the reported selector is the one that actually matched.
function uiiMatchedRules(el, all) {
  const out = [];
  for (const { rule, file, cond, selectorText } of all) {
    const parts = uiiSplitSelectors(selectorText || rule.selectorText);
    for (const sel of parts) {
      const s = sel.trim();
      if (!s) continue;
      let hit = false;
      try { hit = el.matches(s); } catch (e) { hit = false; }
      if (hit) { out.push({ file, selector: s, props: rule.style.length, style: rule.style, cond }); break; }
    }
  }
  return out;
}
