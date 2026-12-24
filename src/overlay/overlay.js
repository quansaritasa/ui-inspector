/* ================= overlay: the host, the outlines, the hover box ============
   A single light-DOM host <div data-uii> carries a shadow root with every
   visual piece the inspector draws. What happens when the pointer moves over
   them is events.js; the padding and margin bands are spacing.js. */

function uiiAttachStyles(sh, css) {
  // Prefer Constructable Stylesheets to avoid inline <style> blocks under strict CSP.
  if (typeof CSSStyleSheet !== 'undefined' && 'replaceSync' in CSSStyleSheet.prototype && 'adoptedStyleSheets' in sh) {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      sh.adoptedStyleSheets = [sheet];
      return;
    } catch (_) { /* fall back to <style> */ }
  }
  const style = document.createElement('style');
  style.textContent = css;
  sh.appendChild(style);
}

function uiiMount() {
  const S = uiiState;
  if (S.host) return;
  const host = document.createElement('div');
  host.setAttribute('data-uii', '');
  const sh = host.attachShadow({ mode: 'open' });
  uiiAttachStyles(sh, UII_CSS + UII_CSS2 + UII_CP_CSS + UII_CP_TWEAKS + UII_SKIN);
  const mk = (cls) => { const d = document.createElement('div'); d.className = cls; sh.appendChild(d); return d; };
  S.layer = mk('layer');
  S.hoverBox = mk('hover');
  S.tip = mk('tip');
  S.mgBox = mk('sp mg');
  S.pdBox = mk('sp pd');
  S.spv = mk('spv');
  S.badge = mk('badge');
  S.badge.innerHTML = 'Inspect — click to pin, <kbd>Shift</kbd>+click to pick several, <kbd>C</kbd> copies it for an AI, <kbd>A</kbd> copies all changes,'
    + ' <kbd>V</kbd> normal view, <kbd>P</kbd> page variables, <kbd>I</kbd> color picker, <kbd>T</kbd> DOM tree, <kbd>Ctrl/Cmd+Z</kbd> undo, <kbd>Alt</kbd>+click to copy the exact element, <kbd>↑↓←→</kbd> to walk, <kbd>Esc</kbd> to quit';
  S.badgeHtml = S.badge.innerHTML;
  S.ptrToast = mk('ptrtoast off');
  S.scratch = mk('scratch');
  S.scratch.style.display = 'none';
  S.cleanups = [];
  uiiBuildPanel(sh);
  S.cleanups.push(
    Bounce.attach(sh, 'button'), // every key in the panel and its popups
    // A 13px tick box needs a deep dip to be seen, and its label is the bigger target.
    Bounce.attach(sh, 'label.sim', { scale: 0.65, over: 0.3, to: (l) => l.querySelector('input[type=checkbox]') }),
    Bounce.attach(sh, '.nf, .tf, .txt', { scale: 0.97, over: 0.02 }), // the type-in fields
    Bounce.attach(sh, '.tr', { scale: 0.97, over: 0.02 }), // DOM-tree rows: full width, so a shallow dip
    uiiAutoId(sh),
  );
  // A popover, so it can join the top layer; the reset undoes the browser's popover box.
  if (host.showPopover) {
    host.popover = 'manual';
    host.style.cssText = 'all:initial;display:block;position:fixed;inset:0;width:0;height:0;overflow:visible';
  }
  document.documentElement.appendChild(host);
  if (host.showPopover) host.showPopover();
  S.host = host;
  S.shadow = sh;
}

function uiiUnmount() {
  const S = uiiState;
  uiiDestroyColorPicker(); // its mount dies with the host
  if (S.cleanups) {
    for (const fn of S.cleanups) try { fn(); } catch (_) {}
    S.cleanups = null;
  }
  if (S.host) S.host.remove();
  S.host = S.shadow = S.layer = S.hoverBox = S.tip = S.badge = S.scratch = S.panel = null;
  S.mgBox = S.pdBox = S.spv = S.ptrToast = null;
  S.boxes = [];
  S.pickBoxes = [];
}

// The panel sits on the right by default. A pointer within 40% of the screen
// width of the panel's edge moves it to the opposite side so it does not cover
// what was just picked. In the middle band (not within 40% of either edge)
// the panel stays where it is, so a spot the user dragged it to is kept.
function uiiPanelAway(x) {
  const p = uiiState.panel.root;
  const r = p.getBoundingClientRect();
  const w = window.innerWidth;
  const onLeft = r.width ? r.left + r.width / 2 < w / 2 : false;
  const wantLeft = onLeft ? x >= w * 0.4 : x > w * 0.6;
  if (wantLeft === onLeft) return;
  if (wantLeft) { p.style.left = '16px'; p.style.right = 'auto'; }
  else { p.style.left = 'auto'; p.style.right = '16px'; }
}

// The panel opens with inspect mode, already filled: the element under the
// pointer is pinned, so there is no empty panel to look at and no click to
// make first. It is parked per uiiPanelAway, because the pointer is sitting on what is
// about to be inspected and a 500px panel over it would be in the way.
// Without a pointer position (the shortcut pressed on a freshly loaded page)
// nothing is pinned and the panel stays closed until the first click.
function uiiOpenAtPointer() {
  const S = uiiState;
  if (!S.pos) return;
  uiiPanelAway(S.mx);
  const el = uiiSnap(document.elementFromPoint(S.mx, S.my), false);
  if (!el || el === document.body || el === document.documentElement || S.host.contains(el)) return;
  uiiSelect(el);
}

function uiiFromPanel(e) {
  return e.target === uiiState.host;
}

function uiiIgnored(el) {
  const ig = uiiState.opts.ignore;
  if (!ig.length) return false;
  for (const s of ig) { try { if (el.closest(s)) return true; } catch (err) { /* bad selector */ } }
  return false;
}
