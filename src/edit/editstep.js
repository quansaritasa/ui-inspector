/* ================= editnum, continued: ancestor line, stepper, scrub ================= */

// An inherited text size: the ancestor whose rule sizes it by a variable factor
// gets its own line under the field, editable. The box above stays what this
// element draws (px, em…, written on the element itself); a factor typed here
// lands on the ancestor; the box keeps its value and the title shows the px. Anything that is not a variable
// factor is refused, since a px value could not go back into the css.
function uiiAncestorLine(fld, c) {
  const { info, props, opt } = c, prop = props[0];
  const ow = c.fx || opt.own ? null : uiiVarOwner(c.target, prop);
  if (!ow) return;
  const fx = uiiFormula(ow, prop), d = uiiRuleDecl(ow, prop);
  if (!fx || !d) return;
  const now = () => { const e = uiiEditsFor(ow, false); return e && prop in e.props ? e.props[prop] : uiiVarCalc(fx.name, fx.k); };
  const line = uiiEl('div', 'fml');
  const inp = uiiEl('input', 'fmi');
  inp.spellcheck = false;
  inp.title = 'Inherited from ' + d.file + ' ' + d.selector + ': an edit changes that rule for everything under it';
  inp.value = now();
  line.append('↑ ' + prop + ': ', inp);
  fld.f.appendChild(line);
  c.anc = true; // the title always spells out the px on screen
  c.pxNote();
  inp.addEventListener('change', () => {
    const v = inp.value.trim();
    if (!uiiParseVarFactor(v)) { inp.value = now(); return; }
    uiiSetOwn(ow, prop, v);
    c.pxNote(); // the box keeps what it says; only the title follows the screen
  });
  uiiEnterKeeps(inp);
}

// ▲▼ pair: click steps once, holding repeats after 400ms.
function uiiStepper(bump) {
  const st = uiiEl('span', 'st');
  for (const [d, ch] of [[1, '▲'], [-1, '▼']]) {
    const b = uiiEl('button', '', ch);
    b.type = 'button';
    b.tabIndex = -1;
    b.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return; // a right-click opens no menu here, and must not step
      e.preventDefault();
      const k = d * (e.shiftKey ? 10 : 1);
      uiiHold(true);
      bump(k);
      let timer = setTimeout(function rep() { bump(k); timer = setTimeout(rep, 60); }, 400);
      // blur too: a mouseup outside the window (alt-tab) never arrives.
      const stop = () => {
        clearTimeout(timer); uiiHold(false);
        window.removeEventListener('mouseup', stop, true);
        window.removeEventListener('blur', stop);
      };
      window.addEventListener('mouseup', stop, true);
      window.addEventListener('blur', stop);
    });
    st.appendChild(b);
  }
  return st;
}

// Drag a label left/right to change the number: one step per 2px, applied at
// most once a frame. Capture listeners on window, like the header drag.
function uiiScrub(handle, read, apply) {
  handle.classList.add('scrub');
  handle.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const sx = e.clientX, start = read();
    let want = 0, done = 0, raf = 0;
    const flush = () => { raf = 0; if (want !== done) { done = want; apply(start, want); } };
    const move = (m) => {
      want = Math.round((m.clientX - sx) / 2) * (m.shiftKey ? 10 : 1);
      if (!raf) raf = requestAnimationFrame(flush);
    };
    const up = () => {
      window.removeEventListener('mousemove', move, true);
      window.removeEventListener('mouseup', up, true);
      window.removeEventListener('blur', up);
      if (raf) cancelAnimationFrame(raf);
      flush();
      uiiHold(false);
    };
    uiiHold(true);
    window.addEventListener('mousemove', move, true);
    window.addEventListener('mouseup', up, true);
    window.addEventListener('blur', up); // a mouseup outside the window never arrives
    e.preventDefault();
  });
}
