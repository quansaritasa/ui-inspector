/* ================= live editing: variable-driven values =================
   A rule like `font-size: calc(var(--ui-font-size-grid) * 0.917)` sizes by a
   factor of a variable. Showing or logging the computed px would get an AI to
   hard-code it and cut the link to the variable, so such values are edited
   and reported as the factor: calc(var(--ui-font-size-grid) * 0.754). */

const uiiRound3 = (n) => Math.round(n * 1000) / 1000;

function uiiVarCalc(name, k) {
  return 'calc(var(' + name + ') * ' + uiiRound3(k) + ')';
}

// "var(--x)" / "calc(var(--x) * k)" / "calc(k * var(--x))" -> {name, k}.
function uiiParseVarFactor(v) {
  const s = String(v || '').trim();
  let m = /^var\((--[\w-]+)\)$/.exec(s);
  if (m) return { name: m[1], k: 1 };
  m = /^calc\(\s*var\((--[\w-]+)\)\s*\*\s*(-?\d*\.?\d+)\s*\)$/.exec(s);
  if (m) return { name: m[1], k: parseFloat(m[2]) };
  m = /^calc\(\s*(-?\d*\.?\d+)\s*\*\s*var\((--[\w-]+)\)\s*\)$/.exec(s);
  return m ? { name: m[2], k: parseFloat(m[1]) } : null;
}

// The variable a value is built on: "var(--bg)" -> "--bg". Anywhere in the
// value, not only at the front, so a shorthand ("1px solid var(--line)") and
// a fallback chain ("var(--btn-bg, var(--panel-2))") both answer with the
// variable the page is actually reading.
function uiiVarName(v) {
  const m = /var\(\s*(--[\w-]+)/.exec(String(v || ''));
  return m ? m[1] : '';
}

// The factor form of `value` on `el`, only when it really produces `px`
// (the variable resolves to px there and k × var = px). Guards against a
// rule that a more specific one overrides — sheet order is not the cascade.
function uiiVarFactor(el, value, px) {
  const f = uiiParseVarFactor(value);
  if (!f) return null;
  const varPx = parseFloat(getComputedStyle(el).getPropertyValue(f.name));
  if (isNaN(varPx) || !varPx || Math.abs(f.k * varPx - px) > 0.05) return null;
  return { name: f.name, k: f.k, varPx };
}

// Values no real stylesheet uses, so a computed change proves the rule wins.
const UII_PROBE = { color: 'rgb(1, 2, 3)', 'background-color': 'rgb(1, 2, 3)', 'font-family': 'uii-probe',
  'font-weight': '137', 'text-align': 'justify', border: '7px dotted rgb(1, 2, 3)',
  opacity: '0.1234', 'z-index': '98765', 'box-shadow': '1px 1px 1px rgb(1, 2, 3)', 'text-shadow': '1px 1px 1px rgb(1, 2, 3)' };
// Distinct keyword pairs for common non-length properties: whichever differs from `before`.
const UII_PROBE_PAIR = {
  display: ['inline', 'block'], position: ['relative', 'absolute'], visibility: ['hidden', 'visible'],
  overflow: ['scroll', 'hidden'], 'overflow-x': ['scroll', 'hidden'], 'overflow-y': ['scroll', 'hidden'],
  cursor: ['crosshair', 'wait'], 'text-align': ['right', 'center'], 'white-space': ['pre', 'nowrap'],
  'text-transform': ['uppercase', 'lowercase'], 'font-style': ['italic', 'normal'],
  'box-sizing': ['content-box', 'border-box'], 'pointer-events': ['none', 'auto'],
  'flex-direction': ['column', 'row'], 'justify-content': ['flex-end', 'center'],
  'align-items': ['flex-end', 'center'], 'text-decoration-line': ['underline', 'line-through'],
};
const UII_BORDER_STYLE_PROBES = ['dotted', 'dashed', 'double', 'groove', 'ridge', 'inset', 'outset', 'solid'];

function uiiDeclPriority(style, prop) {
  const p = style.getPropertyPriority(prop);
  if (p) return p;
  const sh = UII_COLOR_SHORTHAND[prop];
  if (sh) {
    const sp = style.getPropertyPriority(sh);
    if (sp) return sp;
    if (new RegExp('(?:^|;)\\s*' + sh + '\\s*:[^;]*!important', 'i').test(style.cssText)) return 'important';
  }
  return '';
}

function uiiPickProbe(prop, before) {
  if (/(?:^|-)style$/.test(prop) && /^(?:border|outline)/.test(prop)) {
    return UII_BORDER_STYLE_PROBES.find((v) => v !== before) || 'dotted';
  }
  const pair = UII_PROBE_PAIR[prop];
  if (pair) return pair[0] === before ? pair[1] : pair[0];
  if (prop in UII_PROBE) return UII_PROBE[prop];
  if (/color$/.test(prop)) return 'rgb(1, 2, 3)';
  if (typeof CSS !== 'undefined' && CSS.supports) {
    if (CSS.supports(prop, '1234.5px')) return '1234.5px';
    if (CSS.supports(prop, 'rgb(1, 2, 3)')) return 'rgb(1, 2, 3)';
    return null;
  }
  return '1234.5px';
}
