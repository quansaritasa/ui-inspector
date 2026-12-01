/* ================= live editing: state =================
   Each field writes straight to the pinned element's inline style, so a tweak
   shows on screen at once. Edits are remembered per element: the original
   style attribute (for Reset), the value typed, and the computed value before
   the first edit (for the "from → to" change log an AI can act on). */

function uiiEditsFor(el, create) {
  const S = uiiState;
  if (!S.edits) S.edits = new Map();
  let e = S.edits.get(el);
  if (!e && create) {
    e = { orig: el.getAttribute('style'), props: {}, from: {}, rule: {} };
    S.edits.set(el, e);
  }
  return e || null;
}

function uiiApplyEdit(el, prop, value) {
  const e = uiiEditsFor(el, true);
  uiiUndoAdd({ k: 'prop', el, prop, had: prop in e.props, to: e.props[prop],
    inline: el.style.getPropertyValue(prop), pri: el.style.getPropertyPriority(prop) });
  if (!(prop in e.from)) e.from[prop] = getComputedStyle(el).getPropertyValue(prop).trim();
  e.props[prop] = value;
  el.style.setProperty(prop, value);
  if (uiiState.similar) {
    // While a value is held or dragged the rule waits for the release:
    // rewriting it restyles the whole page (~100 ms a step on 60,000
    // elements), and the inline edit already shows on the pinned element.
    const S = uiiState;
    if (!S.holding) e.rule[prop] = uiiRuleApply(el, prop, value);
    else {
      if (!S.ruleLater) S.ruleLater = new Map();
      S.ruleLater.set(el, (S.ruleLater.get(el) || new Set()).add(prop));
    }
  }
  if (uiiState.panel) {
    uiiState.panel.reset.disabled = false;
    // Building the log matches CSS rules; once a drag settles is enough.
    clearTimeout(uiiState.chgTimer);
    uiiState.chgTimer = setTimeout(uiiRefreshChanges, 150);
  }
  uiiScheduleDraw();
}

// While a value is dragged or held, outline redraws wait (each re-measures
// every control on the page) and run once when it ends.
// `live` keeps the undo step but lets rules and outlines follow every change.
function uiiHold(on, live) {
  const S = uiiState;
  S.holding = on && !live;
  if (on) uiiUndoBegin(); else uiiUndoEnd();
  // The rules uiiApplyEdit held back, each written once with its last value.
  if (!on && S.ruleLater) {
    for (const [el, props] of S.ruleLater) {
      const e = uiiEditsFor(el, false);
      if (!e || !S.similar) continue; // reset, or the box unticked, meanwhile
      for (const p of props) if (p in e.props) e.rule[p] = uiiRuleApply(el, p, e.props[p]);
    }
    S.ruleLater = null;
  }
  if (!on && S.drawLater) { S.drawLater = false; uiiScheduleDraw(); }
}

function uiiResetOne(el) {
  const e = uiiEditsFor(el, false);
  if (!e) return;
  if (e.orig === null) el.removeAttribute('style'); else el.setAttribute('style', e.orig);
  uiiRestoreText(e);
  uiiState.edits.delete(el);
}

// One element, and only that element: the ↺ in front of a tree row. The
// header's ↺ is the wider one — it also puts back every variable edit, which
// belongs to no element. Rules this element rewrote (Apply to similar) go back
// through uiiSyncRules, which replays the edits still standing.
function uiiResetEl(el) {
  const e = uiiEditsFor(el, false);
  if (!e) return false;
  for (const k of e.kids || []) { uiiResetOne(k); uiiUndoForget(k); }
  uiiResetOne(el);
  // Steps that would put this element (or its edited text children) back describe a world that is gone.
  uiiUndoForget(el);
  uiiSyncRules();
  uiiRefreshChanges();
  const P = uiiState.panel;
  if (P) {
    // The header's ↺ goes dim only when NOTHING is left — variables included.
    P.reset.disabled = !((uiiState.edits ? uiiState.edits.size : 0) + uiiVarEdits.size);
    if (uiiState.info && uiiState.info.el === el) uiiSelect(el);
    else uiiRenderTree();
  }
  uiiScheduleDraw();
  return true;
}

// What the page itself had for one property, before the inspector wrote it.
function uiiRestoreProp(el, e, prop) {
  const probe = document.createElement('div');
  if (e.orig) probe.setAttribute('style', e.orig);
  const had = probe.style.getPropertyValue(prop);
  const sh = UII_COLOR_SHORTHAND[prop];
  const hadSh = !had && sh && probe.style.getPropertyValue(sh);
  if (had) el.style.setProperty(prop, had, probe.style.getPropertyPriority(prop));
  else if (hadSh) el.style.setProperty(sh, hadSh, probe.style.getPropertyPriority(sh));
  else el.style.removeProperty(prop);
  // Nothing left inline: drop the empty attribute the property removal leaves,
  // or the element reads as styled when it is not.
  if (!el.style.length) el.removeAttribute('style');
}

// Reset one property on one element without re-syncing rules or re-rendering.
function uiiResetPropOne(el, prop) {
  const e = uiiEditsFor(el, false);
  if (!e || !(prop in e.props)) return false;
  uiiRestoreProp(el, e, prop);
  delete e.props[prop]; delete e.from[prop]; delete e.rule[prop];
  const kids = e.kids ? [...e.kids].filter((k) => k !== el && uiiEditsFor(k, false)) : [];
  if (!Object.keys(e.props).length && !e.text && !kids.length) uiiState.edits.delete(el);
  uiiUndoForget(el, prop);
  return true;
}

// Reset multiple properties on one or more elements in a single rule/UI pass.
function uiiResetPropsBatch(els, props, silent) {
  const list = [].concat(els).filter(Boolean);
  let changed = false;
  for (const el of list) {
    for (const p of props) if (uiiResetPropOne(el, p)) changed = true;
  }
  if (!changed || silent) return changed;
  uiiSyncRules();
  uiiRefreshChanges();
  if (uiiState.info) uiiSelect(uiiState.info.el);
  uiiScheduleDraw();
  return true;
}

// ONE value of ONE element: the ↺ in front of a field or a Declared row. The
// tree's ↺ takes the whole element, the header's every element plus the
// variables — this is the smaller undo, for the number that was just wrong.
function uiiResetProp(el, prop) {
  return uiiResetPropsBatch([el], [prop], false);
}

// The same for a variable, which belongs to no element: it is declared in a
// rule of its own, and every element reading it follows.
function uiiResetVarOne(name) {
  const v = uiiVarEdits.get(name);
  if (!v) return false;
  if (v.from) v.style.setProperty(v.prop, v.from, v.pri); else v.style.removeProperty(v.prop);
  uiiVarEdits.delete(name);
  uiiUndoForgetVar(name);
  uiiRefreshChanges();
  const P = uiiState.panel;
  if (P) P.reset.disabled = !((uiiState.edits ? uiiState.edits.size : 0) + uiiVarEdits.size);
  if (uiiState.varsMode) uiiVarsPanel();
  else if (uiiState.info) uiiSelect(uiiState.info.el);
  uiiScheduleDraw();
  return true;
}

// Elements a field's ↺ key may have written to: the pinned element, any text
// child uiiSetInner reached (e.kids), and an explicit field target (e.g. painter).
function uiiResetTargets(targetEl) {
  const out = new Set();
  const root = uiiState.info && uiiState.info.el;
  if (root) {
    out.add(root);
    const he = uiiEditsFor(root, false);
    if (he && he.kids) for (const k of he.kids) out.add(k);
  }
  if (targetEl) out.add(targetEl);
  return [...out];
}

// One entry point for both: a Declared row's name is either a property or a
// custom property, and the key in front of it does not care which.
function uiiResetValue(name, targetEl) {
  const n = String(name || '');
  if (n.startsWith('--')) return uiiResetVarOne(n);
  if (!uiiState.info && !targetEl) return false;
  // A field that writes several properties (the border sides) lists them all.
  return uiiResetPropsBatch(uiiResetTargets(targetEl), n.split(','), false);
}

// A key is live only while its own value is changed, so a panel of keys reads
// as a map of what was actually touched.
function uiiSyncResetKeys() {
  const S = uiiState, P = S.panel;
  if (!P || !P.body || !S.info) return;
  for (const b of P.body.querySelectorAll('.rs')) {
    const n = b.dataset.prop;
    if (!n) continue;
    if (n.startsWith('--')) { b.disabled = !uiiVarEdits.has(n); continue; }
    const props = n.split(',');
    const targets = uiiResetTargets(b.uiiTarget);
    b.disabled = !targets.some((el) => {
      const e = uiiEditsFor(el, false);
      return e && props.some((p) => p in e.props);
    });
  }
}

// The pinned element plus every text child an edit reached (see uiiSet), and
// every variable edited from the color fields. A var edit belongs to no
// element, so this button is the only place that can take it back.
// `el` is null in the palette, which has no element: the variables are then
// all there is to put back.
function uiiResetEdits(el) {
  const e = el && uiiEditsFor(el, false);
  if (!e && !uiiVarEdits.size) return;
  uiiVarReset();
  if (e) {
    for (const k of e.kids || []) uiiResetOne(k);
    uiiResetOne(el);
  }
  uiiUndoClear();
  uiiSyncRules();
  if (el) uiiSelect(el); else uiiVarsPanel();
}

// Refill the Changes box from the pinned element's edits, and from the
// variable edits, which belong to no element: the palette has a box of its
// own and nothing need be pinned to fill it.
function uiiRefreshChanges() {
  const P = uiiState.panel;
  if (P && P.changes && (uiiState.info || uiiState.varsMode)) P.changes.value = uiiFormatChanges();
  if (P && P.borderSync && uiiState.info) P.borderSync();
  uiiSyncResetKeys();
}
