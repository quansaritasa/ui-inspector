/* ================= live editing: cards and shared field chrome =================
   Shared field wrapper, reset key, shorthand table, paired-field sync, and the
   top-level card layout entry point (uiiRenderEditRows) used by the panel. */

// Shorthands a longhand can hide in, so "padding-top" finds `padding: 1px 8px`.
const UII_SHORTHAND = { 'background-color': ['background'], 'font-size': ['font'], 'line-height': ['font'],
  'font-weight': ['font'], 'font-family': ['font'] };
for (const side of ['top', 'right', 'bottom', 'left']) {
  UII_SHORTHAND['padding-' + side] = ['padding'];
  UII_SHORTHAND['margin-' + side] = ['margin'];
  for (const k of ['width', 'style']) UII_SHORTHAND['border-' + side + '-' + k] = ['border-' + side, 'border', 'border-' + k];
}

// Refresh callbacks of the fields that show one value from two angles.
function uiiSyncReset() { if (uiiState.panel) uiiState.panel.synced = []; }
function uiiSyncAdd(fn) { const P = uiiState.panel; if (P && P.synced) P.synced.push(fn); }
function uiiSyncOthers(self) {
  const P = uiiState.panel;
  if (P && P.synced) for (const r of P.synced) if (r !== self) r();
}

// Labelled field: <div.fld><span.lab>Size</span>{control}</div>. The label
// also names the pair for scripts: the field is "field-size", the control
// inside it "size" (see uiiEl — each name is written as id and data-ui).
// `el` (optional) is the element the field speaks for: its source line goes
// under the control.
function uiiFld(label, control, props, el) {
  const name = uiiSlug(label);
  const f = uiiEl('div', 'fld', undefined, 'field-' + name);
  const lab = uiiEl('span', 'lab', label);
  if (!control.id) { control.setAttribute('data-ui', name); control.id = name; }
  if (props) {
    // The label and its ↺ share a line: the key leads the label, and the label
    // keeps its own box because that is what scrubs and what a px note
    // rewrites (uiiNumField). One line either way, so nothing shifts when a
    // value is edited and the key lights up.
    const lw = uiiEl('div', 'lw');
    lw.append(uiiResetKey([].concat(props).join(','), el), lab);
    f.append(lw, control);
  } else f.append(lab, control);
  const fm = el && props && uiiDeclared(el, [].concat(props)[0]);
  // Unless the control already spells it out (the border and font-family boxes).
  if (fm && fm.code.slice(fm.code.indexOf(': ') + 2) !== control.value) {
    const line = f.appendChild(uiiEl('div', 'fml', fm.code));
    line.title = fm.src;
  }
  // Rules that set it too but lose: what to look at when an edit seems to do nothing.
  if (fm) for (const d of fm.lost) f.appendChild(uiiEl('div', 'fml lost', d.code + ' · ' + d.src)).title = 'Overridden';
  if (fm && fm.lost.length) uiiMarkOverridden(f);
  return { f, lab };
}

// The ↺ that leads a control: put back the one value that control writes.
// Dim until that value is actually changed — an always-live key reads as an
// action worth taking on every untouched row.
function uiiResetKey(name, targetEl) {
  const b = uiiEl('button', 'rs', '↺');
  b.type = 'button';
  b.dataset.prop = name;
  b.uiiTarget = targetEl || null;
  b.setAttribute('data-ui', 'reset-' + uiiSlug(name));
  b.title = 'Reset ' + name + ' — put back what the page had';
  b.disabled = true;
  // A press here must not also start the label's scrub drag or reach the tree.
  b.addEventListener('mousedown', (e) => e.stopPropagation());
  b.addEventListener('click', (e) => { e.stopPropagation(); uiiResetValue(name, targetEl); });
  return b;
}

// Enter commits and the box keeps focus. Browsers fire `change` on Enter in a
// text box on their own (as long as keydown is not cancelled); the keyup then
// selects the text so the next typing replaces it.
function uiiEnterKeeps(box) {
  box.addEventListener('keyup', (e) => { if (e.key === 'Enter') box.select(); });
}

function uiiCard(title, ...rows) {
  const c = uiiEl('div', 'card', undefined, 'card-' + uiiSlug(title));
  c.appendChild(uiiEl('div', 'ct', title));
  for (const r of rows) if (r) c.appendChild(r);
  return c;
}

// One grid row of fields: two (g2) or four (g4) columns.
function uiiPair(...fields) {
  const g = uiiEl('div', 'g' + fields.length);
  g.append(...fields);
  return g;
}

function uiiRenderEditRows(body, info) {
  uiiCloseVarList(); // its fields are about to be replaced
  uiiCloseColorPicker();
  uiiPrimeDecls(info); // one restyle settles every field's rule, not one per field
  const num = (label, props) => uiiNumSlot(info, label, props);
  body.append(
    uiiColorCard(info),
    uiiBorderCard(info),
    uiiCard('Size',
      uiiPair(num('Width', 'width'), num('Height', 'height')),
      uiiPair(num('Min width', 'min-width'), num('Min height', 'min-height'))),
    uiiCard('Spacing',
      uiiPair(num('Padding top ↑', 'padding-top'), num('Padding right →', 'padding-right'),
        num('Padding bottom ↓', 'padding-bottom'), num('Padding left ←', 'padding-left')),
      uiiPair(num('Margin top ↑', 'margin-top'), num('Margin right →', 'margin-right'),
        num('Margin bottom ↓', 'margin-bottom'), num('Margin left ←', 'margin-left'))),
    uiiCard('Typography',
      uiiTextField(info, 'Font', 'font-family'),
      uiiPair(num('Size', 'font-size'), num('Space', 'letter-spacing')),
      uiiPair(num('Line height', 'line-height'), uiiWeightField(info)),
      uiiAlignField(info)));
  uiiPropsSection(body, info); // everything the cards above do not cover
}
