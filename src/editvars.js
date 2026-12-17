/* ================= the page's variables =================
   The palette without an element. Every custom property the sheets declare,
   the value it resolves to, and a box to try another one — for the question
   "what happens to the page if this token moves", which has no one element to
   click. Edits go through uiiVarApply, the same path the color fields use,
   so they show at once, land in the Changes box and come back with Reset. */

// [{name, value, hex}] — colors first, a swatch says more than a name; each
// group by name. A var only an inactive theme block sets (`.dark { --bg }`
// under the light theme) resolves to nothing here and is left out: there is
// no value to show and editing it would change nothing on screen.
function uiiPageVars(all) {
  const cs = getComputedStyle(document.documentElement);
  const out = [];
  for (const name of uiiCachedVarNames(all)) {
    const value = cs.getPropertyValue(name).trim();
    if (!value) continue;
    out.push({ name, value, hex: uiiRowHex(value) });
  }
  return out.sort((a, b) => (a.hex ? 0 : 1) - (b.hex ? 0 : 1) || a.name.localeCompare(b.name));
}

// The hex of a value that is a color, '' when it is not one.
function uiiRowHex(value) {
  const rgb = value && value.length <= 120 ? uiiNormColor(value) : null; // giant gradients / data URIs: never a color
  return rgb ? uiiToHex(rgb) : '';
}

// One row of a value list: the name, a picker when the value is a color, and
// a box that writes through `set`. Edited rows carry .on, the mark the color
// list uses for the value in force. Shared by the palette and by the pinned
// element's own declarations (editprops.js).
function uiiValueRow(name, value, set, resetName) {
  const row = uiiEl('div', 'vr');
  row.dataset.name = name.toLowerCase();
  const wrap = uiiEl('span', 'nf');
  const box = uiiEl('input');
  box.spellcheck = false;
  box.value = value;
  const write = (val) => {
    box.value = val;
    set(val);
    row.classList.add('on');
  };
  const hex = uiiRowHex(value);
  if (hex) {
    // The picker takes #rrggbb[aa]; "transparent" shows hollow. Anything else falls back to black.
    wrap.appendChild(uiiColorSwatch(hex === 'transparent' || /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(hex) ? hex : '#000000', write));
  }
  box.addEventListener('change', () => write(box.value.trim()));
  if (hex) uiiLiveColor(box, write);
  uiiEnterKeeps(box);
  wrap.appendChild(box);
  row.append(uiiEl('span', 'n', name), wrap);
  // A row that writes exactly one property or variable gets a key for it; a
  // composite label (a state rule's "selector · prop") names no single value,
  // so it passes null and goes without.
  if (resetName) row.insertBefore(uiiResetKey(resetName), row.firstChild);
  return { row, box };
}

function uiiVarRow(v) {
  const r = uiiValueRow(v.name, v.value, (val) => uiiVarApply(v.name, val, document.documentElement), v.name);
  // An edit made here or from a color field, before this list was built.
  const e = uiiVarEdits.get(v.name);
  if (e) { r.box.value = e.to; r.row.classList.add('on'); }
  return r.row;
}

// A filter box over a list of rows, each named by data-name. A row marked
// data-keep (the "add a property" row) stays whatever is typed.
function uiiFindBox(find, list) {
  find.placeholder = 'Filter';
  find.spellcheck = false;
  // Inside a <summary> every click toggles the section: not this one.
  find.addEventListener('click', (e) => e.stopPropagation());
  find.addEventListener('keydown', (e) => e.stopPropagation());
  find.addEventListener('input', () => {
    const q = find.value.trim().toLowerCase();
    for (const r of list.children) {
      if (!r.dataset.keep) r.hidden = !!q && !(r.dataset.name || '').includes(q);
    }
  });
}

// The list, with a filter in its header: an app's palette runs to hundreds of
// names, and the one being tried is usually known by part of it.
function uiiRenderVars(body) {
  const vars = uiiPageVars(uiiState.all);
  const head = uiiEl('div', 'sec', 'Variables ', 'section-vars');
  const find = uiiEl('input', 'find', undefined, 'filter-vars');
  const copy = uiiEl('button', 'mini', '📋 Copy', 'copy-vars');
  copy.title = 'Copy every variable as a :root block, edits included';
  // Read at click time, so edits made since the list was built are in it.
  copy.addEventListener('click', (e) => {
    e.stopPropagation();
    const lines = uiiPageVars(uiiState.all).map((v) => `  ${v.name}: ${v.value};`);
    uiiCopy(`:root {\n${lines.join('\n')}\n}`, copy);
  });
  const imp = uiiEl('button', 'mini', '📥 Import', 'import-vars');
  imp.title = 'Apply --name: value pairs from the clipboard (one undo step)';
  imp.addEventListener('click', (e) => { e.stopPropagation(); uiiImportVars(); });
  head.append(find, copy, imp);
  const list = uiiEl('div', 'vrs', undefined, 'vars-list');
  for (const v of vars) list.appendChild(uiiVarRow(v));
  if (!vars.length) list.appendChild(uiiEl('div', 'vnone', 'No custom properties in the stylesheets this page lets us read.'));
  uiiFindBox(find, list);
  body.append(head, list);
  return vars.length;
}

/* States: the colors a rule only paints while a state holds — :hover,
   :focus, :disabled… The list above shows values in force now; these wait
   for a pointer or a key, so they are listed rule by rule, grouped by state.
   Editing one rewrites that rule, through the same records as a variable. */
