// What a click re-derived from the stylesheets every time — the flattened rule
// list, its index, the custom-property names, the :hover decls and the
// color -> rgb normalisations — is kept here until the sheets change. A change
// is: a different sheet list (count / ownerNode identity / adopted sheets / rule
// counts / viewport width, which @media reads) or a <link>/<style> touched in
// <head> (the MutationObserver). Colors resolve differently under another theme,
// so the color cache also drops when html's class / data-theme / color-scheme moves.
const uiiSelCache = { key: '', all: null, names: null, hover: null, norm: new Map(), mo: null, moTheme: null, dirty: false };
const uiiNamesOf = new WeakMap();

function uiiSheetKey() {
  const sheets = document.styleSheets, adopted = document.adoptedStyleSheets || [];
  const ids = new Map();
  const id = (o) => { if (!ids.has(o)) ids.set(o, ids.size); return ids.get(o); };
  const parts = [sheets.length, adopted.length, window.innerWidth];
  for (let i = 0; i < sheets.length; i++) {
    const sh = sheets[i];
    let n = -1;
    try { n = sh.cssRules ? sh.cssRules.length : 0; } catch (e) { /* cross-origin */ }
    parts.push(id(sh.ownerNode || sh), sh.disabled ? 1 : 0, n);
  }
  for (let i = 0; i < adopted.length; i++) {
    let n = -1;
    try { n = adopted[i].cssRules.length; } catch (e) { /* unreadable */ }
    parts.push(id(adopted[i]), n);
  }
  if (typeof window.matchMedia === 'function') {
    for (const q of uiiMediaSeen) parts.push(q, window.matchMedia(q).matches ? 1 : 0);
  }
  return parts.join(',');
}

function uiiSelCacheWatch() {
  const C = uiiSelCache;
  if (C.mo || typeof MutationObserver === 'undefined') return;
  const head = document.head || document.documentElement;
  C.mo = new MutationObserver((list) => {
    for (const m of list) {
      const nodes = [...m.addedNodes || [], ...m.removedNodes || [], m.target];
      if (nodes.some((n) => n && /^(link|style)$/i.test(n.localName || n.tagName || ''))) { C.dirty = true; return; }
    }
  });
  C.mo.observe(head, { childList: true, subtree: true, attributes: true, characterData: true });
  C.moTheme = new MutationObserver(() => { C.dirty = true; C.norm.clear(); });
  C.moTheme.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'color-scheme', 'style'] });
}

// A rule edit changed declared values under the cache: drop what holds them.
function uiiSelCacheDirty() {
  uiiSelCache.hover = null;
  uiiSelCache.names = null;
}

function uiiSelCacheStop() {
  const C = uiiSelCache;
  if (C.mo) C.mo.disconnect();
  if (C.moTheme) C.moTheme.disconnect();
  Object.assign(C, { key: '', all: null, names: null, hover: null, mo: null, moTheme: null, dirty: false });
  C.norm.clear();
}

// Every active rule, from the cache while the sheets are as they were.
function uiiRules() {
  const C = uiiSelCache;
  uiiSelCacheWatch();
  if (C.all && !C.dirty && uiiSheetKey() === C.key) return C.all;
  C.all = uiiAllRules();
  C.key = uiiSheetKey(); // after the walk: it folds in the media queries the walk hit
  C.dirty = false;
  C.hover = null;
  C.names = null;
  C.norm.clear();
  return C.all;
}

function uiiCachedVarNames(all) {
  const C = uiiSelCache;
  if (all === C.all && C.names) return C.names;
  const names = uiiVarNames(all);
  if (all === C.all) C.names = names;
  return names;
}

function uiiCachedHoverDecls(all) {
  const C = uiiSelCache;
  if (all === C.all && C.hover) return C.hover;
  const decls = uiiHoverBgDecls(all);
  if (all === C.all) C.hover = decls;
  return decls;
}
