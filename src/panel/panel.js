/* ================= details panel =================
   Built once per mount inside the shadow root; re-rendered on every
   selection. Drag by the header; buttons copy text for the clipboard.
   Every control carries a name of its own, written as both id and data-ui,
   so a script driving the panel has something stable to aim at — the classes
   here are styling hooks and change with the layout. The ids are safe: the
   panel lives in a shadow root, so they cannot collide with the host page. */

function uiiEl(tag, cls, text, ui) {
  const d = document.createElement(tag);
  if (cls) d.className = cls;
  if (text !== undefined) d.textContent = text;
  if (ui) { d.setAttribute('data-ui', ui); d.id = ui; }
  return d;
}

// "Padding top ↑" → "padding-top": a data-ui name from a human label.
function uiiSlug(label) {
  return String(label).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function uiiBuildPanel(sh) {
  const p = uiiEl('div', 'panel', undefined, 'inspector-panel');
  const parts = uiiBuildHead(p);
  const body = uiiEl('div', 'body', undefined, 'panel-body');
  // The tree sits beside the body, not in it, so pinning from the tree
  // re-renders the fields and leaves the list where it was.
  const tree = uiiEl('div', 'tree', undefined, 'dom-tree');
  tree.hidden = true;
  const split = uiiEl('div', 'split');
  split.append(tree, body);
  p.append(parts.head, split);
  sh.appendChild(p);
  uiiState.panel = Object.assign({ root: p, body, tree }, parts);
  uiiTreeBind(tree);
  uiiDrag(parts.head, p);
  uiiResize(p);
}

function uiiDrag(handle, box) {
  let sx = 0, sy = 0, ox = 0, oy = 0;
  const move = (e) => {
    const maxL = Math.max(0, window.innerWidth - 60);
    const maxT = Math.max(0, window.innerHeight - 36);
    box.style.left = Math.max(0, Math.min(maxL, ox + e.clientX - sx)) + 'px';
    box.style.top = Math.max(0, Math.min(maxT, oy + e.clientY - sy)) + 'px';
    box.style.right = 'auto';
  };
  // Capture phase: the overlay stops propagation of mouseup outside the panel,
  // and only same-node capture listeners still run after that.
  const up = () => {
    window.removeEventListener('mousemove', move, true);
    window.removeEventListener('mouseup', up, true);
    window.removeEventListener('blur', up);
  };
  if (uiiState.cleanups) uiiState.cleanups.push(up);
  handle.addEventListener('mousedown', (e) => {
    if (e.target.tagName === 'BUTTON') return;
    const r = box.getBoundingClientRect();
    sx = e.clientX; sy = e.clientY; ox = r.left; oy = r.top;
    window.addEventListener('mousemove', move, true);
    window.addEventListener('mouseup', up, true);
    window.addEventListener('blur', up);
    e.preventDefault();
  });
}

// Drag any edge or corner to resize, as in a desktop window: the opposite
// edge stays put, and the panel stays inside the window. Same capture-listener
// pattern as uiiDrag.
const UII_EDGES = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
const UII_MIN_W = 320, UII_MIN_H = 120;

function uiiResize(box) {
  let dir = '', sx = 0, sy = 0, r0 = null;
  const move = (e) => {
    const dx = e.clientX - sx, dy = e.clientY - sy;
    let { left, top, right, bottom } = r0;
    if (dir.includes('w')) left = Math.max(0, Math.min(right - UII_MIN_W, left + dx));
    if (dir.includes('e')) right = Math.min(window.innerWidth, Math.max(left + UII_MIN_W, right + dx));
    if (dir.includes('n')) top = Math.max(0, Math.min(bottom - UII_MIN_H, top + dy));
    if (dir.includes('s')) bottom = Math.min(window.innerHeight, Math.max(top + UII_MIN_H, bottom + dy));
    Object.assign(box.style, { left: left + 'px', top: top + 'px', right: 'auto', width: right - left + 'px' });
    // A height set by hand replaces the fit-to-content one (CSS max-height).
    if (/[ns]/.test(dir)) Object.assign(box.style, { height: bottom - top + 'px', maxHeight: 'none' });
  };
  const up = () => {
    window.removeEventListener('mousemove', move, true);
    window.removeEventListener('mouseup', up, true);
    window.removeEventListener('blur', up);
  };
  if (uiiState.cleanups) uiiState.cleanups.push(up);
  for (const d of UII_EDGES) {
    const g = uiiEl('div', 'grip ' + d, undefined, 'resize-' + d);
    g.addEventListener('mousedown', (e) => {
      dir = d; sx = e.clientX; sy = e.clientY; r0 = box.getBoundingClientRect();
      window.addEventListener('mousemove', move, true);
      window.addEventListener('mouseup', up, true);
      window.addEventListener('blur', up);
      e.preventDefault();
    });
    box.appendChild(g);
  }
}

// Switching views (P, T) swaps what the panel holds, and a fit-to-content
// panel would jump to the new content's height. An open panel keeps the size it has, as if the
// user had resized it by hand (see uiiResize).
function uiiHoldPanelSize(p) {
  if (!p.classList.contains('on') || p.classList.contains('min')) return;
  const r = p.getBoundingClientRect();
  Object.assign(p.style, { width: r.width + 'px', height: r.height + 'px', maxHeight: 'none' });
}
