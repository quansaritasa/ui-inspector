/* ================= live editing: inherited text size =================
   The ↑ line under a number field. */

// An inherited text size: the ancestor whose rule sizes it by a variable factor
// gets its own line under the field, editable. The box above stays what this
// element draws (px, em…, written on the element itself); a factor typed here
// lands on the ancestor; the box keeps its value and the title shows the px. Anything that is not a variable
// factor is refused, since a px value could not go back into the css.
// The line shows only while that formula sizes the element: once the box
// writes a value on the element itself, the ancestor no longer affects it.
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
  // The title spells out the px on screen while the formula is what sizes it.
  const sync = () => {
    const e = uiiEditsFor(uiiWriteEl(info, prop), false);
    line.hidden = !!(e && prop in e.props);
    c.anc = !line.hidden;
  };
  const px = c.pxNote, set = fld.set;
  c.pxNote = () => { sync(); px(); };
  fld.set = (v) => { set(v); c.pxNote(); };
  c.pxNote();
  inp.addEventListener('change', () => {
    const v = inp.value.trim();
    if (!uiiParseVarFactor(v)) { inp.value = now(); return; }
    uiiSetOwn(ow, prop, v);
    c.pxNote(); // the box keeps what it says; only the title follows the screen
  });
  uiiEnterKeeps(inp);
}
