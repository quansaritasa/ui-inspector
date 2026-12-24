/* ================= live editing: fields =================
   Design-tool style controls grouped in cards: number boxes (editnum.js), a
   weight dropdown, a text-align toggle, color pickers (editcolor.js). All of
   them go through uiiSet. */

const UII_WEIGHTS = [[100, 'Thin'], [200, 'Extra Light'], [300, 'Light'], [400, 'Regular'],
  [500, 'Medium'], [600, 'Semibold'], [700, 'Bold'], [800, 'Extra Bold'], [900, 'Black']];

function uiiTextField(info, label, prop) {
  const box = uiiEl('input', 'tf');
  box.spellcheck = false;
  box.value = uiiEditValue(info, prop);
  box.addEventListener('change', () => uiiSet(info, prop, box.value.trim()));
  uiiEnterKeeps(box);
  return uiiFld(label, box, prop, uiiTargetEl(info, prop)).f;
}

// Border = three parts and the line they add up to. Width and style write the
// sides that draw (all four when none or all do); color is its own field. The
// Border box is the whole value, to copy or to type over: it rebuilds the card.
const UII_BORDER_STYLES = ['none', 'solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'inset', 'outset', 'hidden'];
function uiiBorderCard(info) {
  const el = uiiTargetEl(info, 'border');
  const sides = uiiBorderSides(el);
  const part = sides.length && sides.length < 4 ? sides : ['top', 'right', 'bottom', 'left'];
  const props = (k) => part.map((s) => 'border-' + s + '-' + k);
  const side = 'border-' + uiiBorderSide(el);
  const sel = uiiVarPicker(UII_BORDER_STYLES, el, 'line');
  sel.classList.add('pl');
  sel.value = getComputedStyle(el).getPropertyValue(side + '-style');
  const selWrap = uiiEl('span', 'nf');
  selWrap.appendChild(sel);
  sel.addEventListener('change', () => { for (const p of props('style')) uiiSet(info, p, sel.value); });
  const box = uiiEl('input', 'tf');
  box.spellcheck = false;
  const sync = () => {
    box.value = uiiBorderText(el);
    box.title = sides.length && sides.length < 4 ? 'Only the ' + sides.join(', ') + ' side draws; this reads that one.' : '';
  };
  sync();
  box.addEventListener('change', () => {
    const typed = box.value.trim(); // before the resets below refresh this box
    // The shorthand speaks for every side: longhand edits made before it are void.
    const allSides = ['top', 'right', 'bottom', 'left'];
    const longhands = ['border-color'].concat(...allSides.map((x) => ['width', 'style', 'color'].map((k) => 'border-' + x + '-' + k)));
    if (uiiResetPropsBatch([el], longhands, true)) uiiSyncRules();
    uiiSet(uiiState.info, 'border', typed);
    const old = uiiState.panel.borderCard;
    uiiCloseColorPicker();
    const fresh = uiiBorderCard(uiiState.info);
    old.replaceWith(fresh);
    fresh.querySelector('.tf').focus();
  });
  uiiEnterKeeps(box);
  const card = uiiCard('Border',
    uiiFld('Border', box, 'border', el).f,
    uiiPair(uiiNumField(info, 'Border width', props('width')).f, uiiFld('Border style', selWrap, props('style'), el).f),
    uiiPair(uiiNumField(info, 'Radius', 'border-radius').f, uiiColorField(info, 'Color', 'border-color')));
  uiiState.panel.borderCard = card;
  uiiState.panel.borderSync = sync;
  return card;
}

function uiiWeightField(info) {
  const sel = uiiEl('select');
  for (const [n, name] of UII_WEIGHTS) sel.appendChild(new Option(name, String(n)));
  const sync = (v) => { sel.value = String(Math.round(parseFloat(v) / 100) * 100); };
  const fld = uiiNumField(info, 'Weight', 'font-weight', { units: null, step: 100, onSet: sync });
  const nf = fld.f.querySelector('.nf');
  nf.insertBefore(sel, nf.querySelector('.st'));
  sync(uiiEditValue(info, 'font-weight'));
  sel.addEventListener('change', () => { uiiSet(info, 'font-weight', sel.value); fld.set(sel.value); });
  return fld.f;
}
