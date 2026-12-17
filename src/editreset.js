/* ================= editrows, continued: batch resets ================= */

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
