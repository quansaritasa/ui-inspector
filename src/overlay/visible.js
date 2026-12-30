/* ================= overlay: the on-screen candidates, tracked by the browser =================
   uiiControls used to ask every matching element for its rect on every draw,
   then throw away the off-screen ones: a 5,000-row table cost 5,000 layout
   reads per scroll for the ~30 rows anyone could see. IntersectionObserver
   already knows which targets overlap the viewport, so it keeps a Set of them
   and the scan walks only that. Until its first report lands (it is async),
   or where it does not exist, uiiVisList answers null and the caller does the
   full scan, so nothing is ever missing, only slower. */

const uiiVis = { io: null, set: new Set(), ready: false };

// The attributes that can turn an element into a candidate; the class, style
// and hidden changes already reach the main observer, so these are added.
const UII_VIS_ATTRS = ['id', 'role', 'data-ui', 'contenteditable'];

function uiiVisObserve(root) {
  const V = uiiVis;
  if (!V.io || root.nodeType !== 1) return;
  try {
    if (root.matches(uiiState.selList)) V.io.observe(root);
    for (const el of root.querySelectorAll(uiiState.selList)) V.io.observe(el);
  } catch (err) { /* bad selector: the full scan reports nothing either */ }
}

function uiiVisStart() {
  const V = uiiVis;
  if (V.io || typeof IntersectionObserver === 'undefined' || !document.body) return;
  V.io = new IntersectionObserver((list) => {
    for (const e of list) { if (e.isIntersecting) V.set.add(e.target); else V.set.delete(e.target); }
    V.ready = true;
    uiiScheduleDraw();
  });
  uiiVisObserve(document.body);
}

// Mutation records from the main observer: new subtrees and re-attributed
// nodes join the watch. Removed nodes report themselves as gone.
function uiiVisFeed(records) {
  if (!uiiVis.io) return;
  for (const m of records) {
    if (m.type === 'childList') for (const n of m.addedNodes || []) uiiVisObserve(n);
    else if (m.type === 'attributes' && uiiVis.io && m.target.nodeType === 1) {
      try { if (m.target.matches(uiiState.selList)) uiiVis.io.observe(m.target); } catch (err) { /* bad selector */ }
    }
  }
}

// Candidates in document order, or null to say "scan everything".
function uiiVisList() {
  const V = uiiVis;
  if (!V.io || !V.ready) return null;
  const out = [...V.set].filter((el) => el.isConnected);
  if (out.length > uiiState.opts.maxOutlines) {
    out.sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1)); // 4 = b follows a
  }
  return out;
}

function uiiVisStop() {
  const V = uiiVis;
  if (V.io) V.io.disconnect();
  V.io = null; V.ready = false; V.set.clear();
}
