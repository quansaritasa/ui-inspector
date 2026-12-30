/* ================= public API + keyboard =================
   UIInspector.init(opts) binds the shortcut; toggle()/enable()/disable()
   drive it by hand; destroy() removes everything including the shortcut. */

const UII_DEFAULTS = {
  shortcut: ['Mod+Shift+Comma', 'Mod+\\'], // Mod = Cmd on macOS, Ctrl elsewhere; string or array; null = no key binding
  selectors: ['button', 'input', 'select', 'textarea', 'a', 'label', 'summary',
    'section', '[role]', '[id]', '[data-ui]', '[contenteditable]'],
  nameAttr: 'data-ui',        // attribute the app uses to label components
  // Attribute holding a source location the app stamped on the element, e.g.
  // "grid-rows.js:33". It is a location, not a name: it never enters the name
  // chain, and null turns the whole feature off.
  srcAttr: 'data-src',
  ignore: [],                 // selectors never outlined or selectable
  maxOutlines: 400,           // cap on outline boxes per frame
  // Time budget for ONE scan, in ms. This is a hard cap on the whole walk, not
  // only on how much it outlines, because reading a rect is the expensive half:
  // on a list whose rows opt into `content-visibility: auto` every
  // getBoundingClientRect() forces the layout that rule was skipping, so a
  // 56,000-element document measured ~3 ms PER ELEMENT — three minutes with the
  // renderer pinned and no key reaching the page. Anything left unscanned is
  // simply not outlined this frame; a scroll or a mutation reschedules the draw.
  maxScanMs: 120,
  scripts: null,              // (url) => bool: which <script src> to scan for the element; default skips vendor/
  onCopy: null,               // (text) => void; default navigator.clipboard
  onToggle: null,             // (on) => void
  // Open the DOM-tree column as soon as inspect mode turns on. Every row in it
  // carries its own ↺, and a list that needs a key nobody told you about is a
  // list nobody finds. Off by default: it widens the panel by UII_TREE_W.
  tree: false,
};

// Auto copy survives a reload in the page's localStorage. Storage can be
// blocked (private mode, sandboxed frame): then the box just starts unticked.
const UII_AUTO_COPY_KEY = 'ui-inspector.autoCopy';
function uiiAutoCopySaved() {
  try { return localStorage.getItem(UII_AUTO_COPY_KEY) === '1'; } catch (_) { return false; }
}
function uiiAutoCopySave() {
  try { localStorage.setItem(UII_AUTO_COPY_KEY, uiiState.autoCopy ? '1' : '0'); } catch (_) { /* not saved */ }
}

const uiiState = {
  similar: true,  // edits also rewrite the CSS rule (see editrules.js)
  autoCopy: uiiAutoCopySaved(), // every plain click also copies the Copy ID line (see uiiOnClick)
  opts: Object.assign({}, UII_DEFAULTS), selList: UII_DEFAULTS.selectors.join(','), on: false, bound: false,
  host: null, shadow: null, layer: null, hoverBox: null, tip: null,
  badge: null, scratch: null, panel: null, boxes: [], raf: 0, mo: null,
  hovered: null, selected: null, info: null, key: null, sources: null,
  mgBox: null, pdBox: null, spv: null, badgeTimer: 0, ptrToast: null, ptrTimer: 0, hintTimer: 0, badgeHtml: '', peek: false,
  varsMode: false, treeHover: false, downInPanel: false,
  picks: [], pickBoxes: [], pickSeq: 0,  // Shift+click list: [{el, ready}] and its numbered boxes
  mx: 0, my: 0, pos: false,  // last pointer position, tracked while bound (see uiiTrackPointer)
};

// How long the hint at the top stays before it fades. It says what the keys
// do; once it has been read it is a strip across whatever sits under it.
const UII_BADGE_MS = 2000;

function uiiEnable() {
  const S = uiiState;
  if (S.on || !document.body) return;
  S.on = true;
  uiiMount();
  uiiBindEvents();
  uiiVisStart();
  uiiDrawOutlines();
  uiiScriptIndex(); // warm the script scan; never rejects (each fetch catches)
  uiiOpenAtPointer();
  if (S.opts.tree) uiiToggleTree();
  S.badgeTimer = setTimeout(() => { if (S.badge) S.badge.classList.add('off'); }, UII_BADGE_MS);
  if (typeof S.opts.onToggle === 'function') S.opts.onToggle(true);
}

function uiiDisable() {
  const S = uiiState;
  if (!S.on) return;
  S.on = false;
  uiiSelCacheStop();
  clearTimeout(S.badgeTimer);
  clearTimeout(S.ptrTimer);
  clearTimeout(S.hintTimer);
  uiiCloseVarList();
  uiiCloseColorPicker();
  uiiUnbindEvents();
  uiiVisStop();
  if (S.raf) cancelAnimationFrame(S.raf);
  clearTimeout(S.drawTimer); // a redraw waiting out uiiScheduleDraw's gap
  clearTimeout(S.treeTimer); clearTimeout(S.chgTimer); // their targets go with the panel
  S.raf = 0;
  uiiUnmount();
  S.hovered = S.selected = S.info = null;
  S.picks = [];
  S.peek = S.varsMode = S.treeHover = S.downInPanel = S.holding = S.drawLater = false;
  S.ruleLater = null;
  if (typeof S.opts.onToggle === 'function') S.opts.onToggle(false);
}

function uiiToggle() {
  if (uiiState.on) uiiDisable(); else uiiEnable();
}

function uiiInit(opts) {
  const S = uiiState;
  S.opts = Object.assign({}, UII_DEFAULTS, opts || {});
  S.selList = S.opts.selectors.join(',');
  S.key = uiiParseShortcut(S.opts.shortcut);
  if (!S.bound) {
    window.addEventListener('keydown', uiiOnKey, true);
    window.addEventListener('keyup', uiiOnKeyUp, true);
    window.addEventListener('blur', uiiHintsOff);
    window.addEventListener('mousemove', uiiTrackPointer, { capture: true, passive: true });
    S.bound = true;
  }
  return uiiApi;
}

function uiiDestroy() {
  uiiDisable();
  if (uiiState.bound) {
    window.removeEventListener('keydown', uiiOnKey, true);
    window.removeEventListener('keyup', uiiOnKeyUp, true);
    window.removeEventListener('blur', uiiHintsOff);
    window.removeEventListener('mousemove', uiiTrackPointer, true);
  }
  uiiState.bound = false;
  uiiState.sources = null;
  uiiState.all = null;
  uiiSelCacheStop();
  if (uiiState.edits) uiiState.edits.clear();
  uiiState.edits = null;
  uiiVarEdits.clear();
  uiiRuleOrig.clear();
  uiiRuleText.clear();
  delete uiiCpPair.text;
  delete uiiCpPair.background;
  uiiUndoClear();
}

const uiiApi = {
  init: uiiInit,
  enable: uiiEnable,
  disable: uiiDisable,
  toggle: uiiToggle,
  destroy: uiiDestroy,
  select: (el) => { uiiEnable(); uiiSelect(el); },
  info: () => uiiState.info,
  isOn: () => uiiState.on,
  formatForAI: uiiFormatForAI,
  formatDetails: uiiFormatDetails,
  isCovered: (el) => uiiOcclusion()(el, el.getBoundingClientRect()),
  editCount: uiiEditCount,
};
