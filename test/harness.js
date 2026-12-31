// Minimal zero-dependency DOM + CSSOM harness for testing ui-inspector in Node.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function parseDecls(cssText) {
  const map = new Map();
  let depth = 0, start = 0, quote = '';
  const s = String(cssText || '');
  const push = (chunk) => {
    const idx = chunk.indexOf(':');
    if (idx < 0) return;
    const k = chunk.slice(0, idx).trim();
    const raw = chunk.slice(idx + 1).trim();
    if (!k || !raw) return;
    const imp = /\s*!important\s*$/i.test(raw);
    const v = raw.replace(/\s*!important\s*$/i, '').trim();
    map.set(k, { v, p: imp ? 'important' : '' });
  };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth = Math.max(0, depth - 1);
    else if (c === ';' && depth === 0) { push(s.slice(start, i)); start = i + 1; }
  }
  push(s.slice(start));
  return map;
}

function makeStyle(initialText = '') {
  let map = parseDecls(initialText);
  const st = {
    get length() { return map.size; },
    get cssText() {
      return [...map.entries()].map(([k, { v, p }]) => `${k}: ${v}${p ? ' !important' : ''};`).join(' ');
    },
    set cssText(val) { map = parseDecls(val); syncIndexed(); },
    getPropertyValue(k) { return map.has(k) ? map.get(k).v : ''; },
    getPropertyPriority(k) { return map.has(k) ? map.get(k).p : ''; },
    setProperty(k, v, p = '') {
      if (v === '' || v == null) { map.delete(k); }
      else {
        // Simulate browser rejecting invalid px on keyword properties
        if (/^(display|visibility|cursor|position|overflow|border-(?:top|right|bottom|left)-style)$/.test(k) && /px$/.test(String(v))) return;
        map.set(k, { v: String(v), p: p || '' });
      }
      syncIndexed();
    },
    removeProperty(k) { const old = this.getPropertyValue(k); map.delete(k); syncIndexed(); return old; },
  };
  function syncIndexed() {
    for (const k of Object.keys(st)) if (/^\d+$/.test(k)) delete st[k];
    let i = 0;
    for (const k of map.keys()) st[i++] = k;
  }
  syncIndexed();
  return new Proxy(st, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (typeof prop === 'string') {
        const kebab = prop.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
        return target.getPropertyValue(kebab);
      }
      return undefined;
    },
    set(target, prop, val) {
      if (prop === 'cssText') { target.cssText = val; return true; }
      if (typeof prop === 'string' && !(prop in target)) {
        const kebab = prop.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
        target.setProperty(kebab, val);
        return true;
      }
      target[prop] = val;
      return true;
    },
  });
}

function matchSingleSelector(el, sel) {
  sel = sel.trim();
  if (!sel) return false;
  if (sel === '*') return true;
  if (sel === ':root') return el.tagName === 'HTML';
  // Support simple compound selectors and descendant/child combinators
  const parts = sel.split(/\s*>\s*|\s+/).filter(Boolean);
  if (parts.length > 1) {
    if (!matchSimple(el, parts[parts.length - 1])) return false;
    let cur = el.parentElement;
    for (let i = parts.length - 2; i >= 0; i--) {
      while (cur && !matchSimple(cur, parts[i])) cur = cur.parentElement;
      if (!cur) return false;
      cur = cur.parentElement;
    }
    return true;
  }
  return matchSimple(el, parts[0]);
}

function matchSimple(el, s) {
  if (s === '*') return true;
  if (s === ':root') return el.tagName === 'HTML';
  if (s.includes(':hover') || s.includes(':active')) return false;
  const notM = /:not\(([^)]+)\)/.exec(s);
  if (notM) {
    if (matchSimple(el, notM[1])) return false;
    s = s.replace(/:not\([^)]+\)/g, '');
  }
  const attrM = /(?<!\\)\[([^\]=]+)(?:="([^"]*)")?\]/g;
  let m;
  while ((m = attrM.exec(s))) {
    const val = el.getAttribute(m[1]);
    if (val === null) return false;
    if (m[2] !== undefined && val !== m[2]) return false;
  }
  const stripped = s.replace(/(?<!\\)\[[^\]]+\]/g, '');
  const tagM = /^[a-z][\w-]*/i.exec(stripped);
  if (tagM && el.tagName.toLowerCase() !== tagM[0].toLowerCase()) return false;
  for (const idM of stripped.matchAll(/#((?:\\.|[\w-])+)/g)) {
    const want = idM[1].replace(/\\(.)/g, '$1');
    if (el.id !== want) return false;
  }
  for (const clsM of stripped.matchAll(/\.((?:\\.|[\w-])+)/g)) {
    const want = clsM[1].replace(/\\(.)/g, '$1');
    if (!el.classList.contains(want)) return false;
  }
  return true;
}

class MockNode {
  constructor(nodeType, tagName = '') {
    this.nodeType = nodeType;
    this.tagName = tagName.toUpperCase();
    this.localName = tagName.toLowerCase();
    this.parentNode = null;
    this.childNodes = [];
    this._listeners = new Map();
  }
  get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
  get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
  get firstChild() { return this.childNodes[0] || null; }
  get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
  get firstElementChild() { return this.children[0] || null; }
  get childElementCount() { return this.children.length; }
  get isConnected() {
    let n = this;
    while (n) { if (n._isRoot) return true; n = n.parentNode || n.host; }
    return false;
  }
  appendChild(c) {
    if (c.parentNode) c.parentNode.removeChild(c);
    c.parentNode = this;
    this.childNodes.push(c);
    return c;
  }
  insertBefore(c, ref) {
    if (c.parentNode) c.parentNode.removeChild(c);
    c.parentNode = this;
    const i = ref ? this.childNodes.indexOf(ref) : -1;
    if (i < 0) this.childNodes.push(c); else this.childNodes.splice(i, 0, c);
    return c;
  }
  removeChild(c) {
    const i = this.childNodes.indexOf(c);
    if (i >= 0) { this.childNodes.splice(i, 1); c.parentNode = null; }
    return c;
  }
  append(...items) {
    for (const it of items) {
      this.appendChild(typeof it === 'string' ? new MockText(it) : it);
    }
  }
  prepend(...items) {
    const first = this.firstChild;
    for (const it of items) this.insertBefore(typeof it === 'string' ? new MockText(it) : it, first);
  }
  replaceChildren(...items) { this.childNodes.forEach((c) => { c.parentNode = null; }); this.childNodes = []; this.append(...items); }
  replaceWith(other) {
    if (!this.parentNode) return;
    const p = this.parentNode;
    p.insertBefore(other, this);
    p.removeChild(this);
  }
  before(other) { if (this.parentNode) this.parentNode.insertBefore(other, this); }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  contains(other) {
    let n = other;
    while (n) { if (n === this) return true; n = n.parentNode; }
    return false;
  }
  addEventListener(t, fn) {
    if (!this._listeners.has(t)) this._listeners.set(t, new Set());
    this._listeners.get(t).add(fn);
  }
  removeEventListener(t, fn) { if (this._listeners.has(t)) this._listeners.get(t).delete(fn); }
  dispatchEvent(ev) {
    ev.target = ev.target || this;
    for (const fn of this._listeners.get(ev.type) || []) fn(ev);
    return true;
  }
}

class MockText extends MockNode {
  constructor(data) { super(3); this.data = String(data); }
  get textContent() { return this.data; }
  set textContent(v) { this.data = String(v); }
  get length() { return this.data.length; }
}

class MockElement extends MockNode {
  constructor(tag, doc, isSvg = false) {
    super(1, tag);
    this._doc = doc;
    this._isSvg = isSvg;
    this._attrs = new Map();
    this.dataset = {};
    this.style = makeStyle();
    this.disabled = false;
    this.hidden = false;
    this.value = '';
    this.type = '';
    this.title = '';
    this.checked = false;
    this.options = [];
    this.scrollTop = 0;
    this.offsetWidth = 80;
    this.offsetParent = {};
    this._rect = { left: 10, top: 10, width: 100, height: 30, right: 110, bottom: 40 };
    const self = this;
    this.classList = {
      _set() { return new Set((self._attrs.get('class') || '').trim().split(/\s+/).filter(Boolean)); },
      _save(s) { self._attrs.set('class', [...s].join(' ')); },
      add(...cs) { const s = this._set(); cs.forEach((c) => s.add(c)); this._save(s); },
      remove(...cs) { const s = this._set(); cs.forEach((c) => s.delete(c)); this._save(s); },
      toggle(c, f) { const s = this._set(); const on = f === undefined ? !s.has(c) : !!f; if (on) s.add(c); else s.delete(c); this._save(s); return on; },
      contains(c) { return this._set().has(c); },
      get length() { return this._set().size; },
      [Symbol.iterator]() { return this._set()[Symbol.iterator](); },
    };
  }
  get id() { return this._attrs.get('id') || ''; }
  set id(v) { this._attrs.set('id', String(v)); }
  get className() {
    if (this._isSvg) return { baseVal: this._attrs.get('class') || '' };
    return this._attrs.get('class') || '';
  }
  set className(v) { this._attrs.set('class', String(v)); }
  get textContent() { return this.childNodes.map((c) => c.textContent).join(''); }
  set textContent(v) {
    this.childNodes.forEach((c) => { c.parentNode = null; });
    this.childNodes = [];
    if (v !== '' && v != null) this.appendChild(new MockText(v));
  }
  get innerText() { return this.textContent; }
  get innerHTML() { return this._innerHTML || ''; }
  set innerHTML(v) {
    this._innerHTML = String(v);
    this.childNodes = [];
    if (v.includes('<b>')) {
      this.appendChild(new MockElement('b', this._doc));
      this.appendChild(new MockElement('i', this._doc));
      this.appendChild(new MockElement('span', this._doc));
    } else if (v.includes('sp mg')) {
      const a = new MockElement('div', this._doc); a.className = 'sp mg';
      const b = new MockElement('div', this._doc); b.className = 'sp pd';
      this.append(a, b);
    }
  }
  getAttribute(k) {
    if (k === 'style') return this.style.length ? this.style.cssText : (this._attrs.has('style') ? this._attrs.get('style') : null);
    return this._attrs.has(k) ? this._attrs.get(k) : null;
  }
  setAttribute(k, v) {
    if (k === 'style') { this.style.cssText = String(v); this._attrs.set('style', String(v)); return; }
    this._attrs.set(k, String(v));
  }
  removeAttribute(k) {
    if (k === 'style') this.style.cssText = '';
    this._attrs.delete(k);
  }
  matches(sel) {
    if (!sel || !String(sel).trim()) throw new SyntaxError('Empty selector');
    return String(sel).split(',').some((s) => matchSingleSelector(this, s));
  }
  closest(sel) {
    let n = this;
    while (n && n.nodeType === 1) { if (n.matches(sel)) return n; n = n.parentElement; }
    return null;
  }
  querySelectorAll(sel) {
    if (!sel || !String(sel).trim()) throw new SyntaxError('Empty selector');
    const out = [];
    const walk = (n) => {
      for (const c of n.children) {
        if (c.matches(sel)) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  getElementById(id) { return this.querySelector('#' + id); }
  getBoundingClientRect() { this.rectReads = (this.rectReads || 0) + 1; return { ...this._rect }; }
  compareDocumentPosition(o) { // 4 = o follows this; document order by index path
    const path = (n) => { const p = []; for (; n.parentNode; n = n.parentNode) p.unshift(n.parentNode.childNodes.indexOf(n)); return p; };
    const a = path(this), b = path(o);
    for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] < b[i] ? 4 : 2;
    return a.length < b.length ? 4 : 2;
  }
  attachShadow() {
    const sh = new MockElement('#shadow-root', this._doc);
    sh.host = this;
    sh.adoptedStyleSheets = [];
    this.shadowRoot = sh;
    return sh;
  }
  focus() {}
  blur() {}
  select() {}
  getContext() {
    // Minimal 1x1 canvas context for oklch/color-4 conversion testing
    let fill = '';
    return {
      clearRect() {},
      set fillStyle(v) { fill = String(v); },
      get fillStyle() { return fill; },
      fillRect() {},
      getImageData() {
        if (fill.startsWith('oklch(0.6')) return { data: [100, 120, 220, 255] };
        if (fill.includes('/ 0)')) return { data: [0, 0, 0, 0] };
        return { data: [0, 0, 0, 255] };
      },
    };
  }
}

function createEnv(opts = {}) {
  const winListeners = new Map();
  const sheets = opts.styleSheets || [];
  const adopted = opts.adoptedStyleSheets || [];
  const mediaMatches = opts.mediaMatches || (() => true);
  const fetchImpl = opts.fetch || (async () => ({ ok: false }));

  const doc = {
    baseURI: opts.baseURI || 'https://app.example.com/page/',
    styleSheets: sheets,
    adoptedStyleSheets: adopted,
    scripts: opts.scripts || [],
    createElement(tag) { return new MockElement(tag, doc); },
    createElementNS(_ns, tag) { return new MockElement(tag, doc, true); },
    createTextNode(t) { return new MockText(t); },
    createTreeWalker(root, _what) {
      const nodes = [];
      const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) nodes.push(c); else walk(c); } };
      walk(root);
      let idx = 0;
      return { nextNode: () => nodes[idx++] || null };
    },
    elementFromPoint() { return null; },
    querySelectorAll(sel) { return doc.documentElement.querySelectorAll(sel); },
    querySelector(sel) { return doc.documentElement.querySelector(sel); },
  };
  const html = new MockElement('html', doc);
  html._isRoot = true;
  const body = opts.noBody ? null : new MockElement('body', doc);
  if (body) html.appendChild(body);
  doc.documentElement = html;
  doc.body = body;

  // Compute style by combining active matching rules in sheet order + inline style
  function collectActiveRules(ruleList, out) {
    for (const r of ruleList) {
      if (r.styleSheet) {
        if (!r.media || !r.media.mediaText || mediaMatches(r.media.mediaText)) {
          collectActiveRules(r.styleSheet.cssRules || [], out);
        }
      } else if (r.style && r.selectorText) {
        out.push(r);
        if (r.cssRules && r.cssRules.length) collectActiveRules(r.cssRules, out);
      } else if (r.cssRules) {
        if (!r.media || !r.media.mediaText || mediaMatches(r.media.mediaText)) {
          collectActiveRules(r.cssRules, out);
        }
      }
    }
  }

  function getComputedStyle(el) {
    if (opts.onGetComputedStyle) opts.onGetComputedStyle(el);
    const active = [];
    for (const sh of [...doc.styleSheets, ...doc.adoptedStyleSheets]) {
      if (sh.disabled) continue;
      if (sh.media && sh.media.mediaText && sh.media.mediaText !== 'all' && !mediaMatches(sh.media.mediaText)) continue;
      try { collectActiveRules(sh.cssRules || [], active); } catch (_) {}
    }
    const vals = new Map([
      ['background-color', 'rgba(0, 0, 0, 0)'],
      ['color', 'rgb(17, 24, 39)'],
      ['font-family', 'Inter, sans-serif'],
      ['font-size', '16px'],
      ['font-weight', '400'],
      ['line-height', '24px'],
      ['padding', '0px'],
      ['margin', '0px'],
      ['border-radius', '0px'],
      ['display', 'block'],
      ['visibility', 'visible'],
      ['position', 'static'],
      ['border-top-width', '0px'], ['border-right-width', '0px'], ['border-bottom-width', '0px'], ['border-left-width', '0px'],
      ['border-top-style', 'none'], ['border-right-style', 'none'], ['border-bottom-style', 'none'], ['border-left-style', 'none'],
      ['border-top-color', 'rgb(17, 24, 39)'],
    ]);
    const prio = new Map();
    const applyStyle = (st, isInline) => {
      for (let i = 0; i < st.length; i++) {
        const k = st[i];
        const v = st.getPropertyValue(k);
        const p = st.getPropertyPriority(k);
        const curP = prio.get(k) || 0;
        const rank = isInline ? (p ? 4 : 2) : (p ? 3 : 1);
        if (rank >= curP) { vals.set(k, v); prio.set(k, rank); }
      }
    };
    for (const r of active) {
      let hit = false;
      try { hit = el.matches(r._resolvedSel || r.selectorText); } catch (_) {}
      if (hit) applyStyle(r.style, false);
    }
    if (el.style) applyStyle(el.style, true);
    const api = {
      getPropertyValue(k) { return vals.get(k) || ''; },
    };
    return new Proxy(api, {
      get(target, prop) {
        if (prop in target) return target[prop];
        if (typeof prop === 'string') {
          const kebab = prop.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
          return vals.get(kebab) || '';
        }
        return undefined;
      },
    });
  }

  class MockMutationObserver {
    constructor(cb) { this.cb = cb; this.disconnected = false; observers.push(this); }
    observe() {}
    disconnect() { this.disconnected = true; }
  }
  const observers = [];

  class MockCSSStyleSheet {
    constructor() { this.cssRules = []; }
    replaceSync(text) { this._cssText = text; }
  }

  const win = {
    innerWidth: 1280,
    innerHeight: 800,
    document: doc,
    getComputedStyle,
    matchMedia: (q) => ({ matches: !!mediaMatches(q), media: q }),
    addEventListener(t, fn) {
      if (!winListeners.has(t)) winListeners.set(t, new Set());
      winListeners.get(t).add(fn);
    },
    removeEventListener(t, fn) { if (winListeners.has(t)) winListeners.get(t).delete(fn); },
    requestAnimationFrame: (cb) => setTimeout(cb, 0),
    cancelAnimationFrame: (id) => clearTimeout(id),
    CSSStyleSheet: MockCSSStyleSheet,
    CSSSupportsRule: class MockCSSSupportsRule {},
    NodeFilter: { SHOW_TEXT: 4 },
    Element: { prototype: { animate: null } },
    Event: class MockEvent { constructor(type) { this.type = type; } },
    Option: function Option(text, value) { const o = doc.createElement('option'); o.textContent = text; o.value = value ?? text; return o; },
    MutationObserver: MockMutationObserver,
    CSS: {
      escape: (s) => String(s).replace(/([^\w-])/g, '\\$1'),
      supports: (prop, val) => {
        if (val === undefined) return true;
        if (/^(display|visibility|cursor|position|overflow|border-(?:top|right|bottom|left)-style)$/.test(prop) && /px$/.test(val)) return false;
        return !/^bad/.test(val);
      },
    },
    navigator: { platform: 'MacIntel', clipboard: { writeText: async () => {} } },
    localStorage: { _m: new Map(), getItem(k) { return this._m.get(k) ?? null; }, setItem(k, v) { this._m.set(k, String(v)); } },
    performance: { now: () => Date.now() },
    fetch: fetchImpl,
    AbortSignal,
    URL,
    setTimeout,
    clearTimeout,
    console,
  };
  win.window = win;
  win.globalThis = win;

  const distPath = path.join(__dirname, '..', 'dist', 'ui-inspector.js');
  const distCode = fs.readFileSync(distPath, 'utf8');
  const ctx = vm.createContext(win);
  // Expose internal helpers for white-box regression tests via an instrumented wrapper
  const instrumented = distCode.replace(
    'global.UIInspector = uiiApi;',
    'global.UIInspector = uiiApi; global.__uii = { uiiState, uiiUndoState, uiiUndo, uiiUndoBegin, uiiUndoEnd, uiiApplyEdit, uiiResetEl, uiiResetValue, uiiSyncResetKeys, uiiResetPropsBatch, uiiAllRules, uiiVarRule, uiiVarApply, uiiVarEdits, uiiRuleDecl, uiiFindDecl, uiiBatchProbe, uiiPrimeDecls, uiiEditRule, uiiWins, uiiProbeAll, uiiFormatChanges, uiiSplitDecls, uiiOwnRules, uiiAnchor, uiiClasses, uiiToHex, uiiIsTransparent, uiiScriptWanted, uiiCssFiles, uiiColorField, uiiCpPair, uiiToggleVars, uiiVarsPanel, uiiSet, uiiImportVars, uiiEditCount, uiiEditsFor, uiiMatchedRules, uiiSelKey, uiiRules, uiiCachedHoverDecls, uiiRestOf, uiiSelCacheDirty, uiiSelCache, uiiTreeReveal, uiiRenderTree, uiiAtRest, uiiEffectiveBg, uiiStateBgInfo, uiiFormatForAI, uiiNoteText, uiiSetNote, uiiNoteField, uiiNoteLines, uiiSpecOf, uiiCascadeWin, uiiScrollKeep };'
  );
  vm.runInContext(instrumented, ctx, { filename: 'dist/ui-inspector.js' });

  return {
    win, doc, ctx, observers, winListeners,
    UIInspector: win.UIInspector,
    uii: win.__uii,
    makeRule(selectorText, cssText, extra = {}) {
      return Object.assign({ selectorText, style: makeStyle(cssText) }, extra);
    },
    makeStyle,
  };
}

module.exports = { createEnv, makeStyle };
