/* ================= value formatting =================
   Color normalisation and the "Copy for AI" text block. */

// Convert modern CSS Color 4 strings (oklch, display-p3, hsl, etc.) via a 1×1 canvas.
function uiiCanvasToHex(v) {
  if (typeof document === 'undefined') return v;
  const S = uiiState;
  if (!S.colorCtx) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 1;
    S.colorCtx = cv.getContext && cv.getContext('2d', { willReadFrequently: true });
  }
  const ctx = S.colorCtx;
  if (!ctx) return v;
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = 'rgba(0,0,0,0)';
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  if (a === 0) return 'transparent';
  const h = (n) => n.toString(16).padStart(2, '0');
  return '#' + h(r) + h(g) + h(b) + (a < 255 ? h(a) : '');
}

// "rgb(31, 41, 55)" / "rgba(31,41,55,0.5)" / "oklch(...)" -> "#1f2937" / "#1f293780".
// Anything else (gradients, "transparent") is returned untouched.
function uiiToHex(v) {
  const s = String(v || '').trim();
  // Chrome writes some computed colors as color(srgb 0.94 0.95 0.96 / 0.55): channels 0..1.
  let norm = s;
  const c = /^color\(\s*srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/.exec(s);
  if (c) norm = 'rgba(' + [c[1], c[2], c[3]].map((n) => Math.round(n * 255)).join(',') + (c[4] !== undefined ? ',' + c[4] : '') + ')';
  const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)$/.exec(norm);
  if (!m) {
    if (/^(?:hsla?|hwb|lab|lch|oklab|oklch|color)\(/i.test(s)) return uiiCanvasToHex(s);
    return v;
  }
  const h = (n) => Math.max(0, Math.min(255, Math.round(Number(n)))).toString(16).padStart(2, '0');
  let out = '#' + h(m[1]) + h(m[2]) + h(m[3]);
  if (m[4] !== undefined) {
    let a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    if (a === 0) return 'transparent';
    if (a < 1) out += h(a * 255);
  }
  return out;
}

function uiiIsTransparent(v) {
  return !v || v === 'transparent'
    || /^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^)]*[,/]\s*0(?:\.0+)?%?\s*\)$/i.test(String(v).trim());
}

// "Inter, -apple-system, system-ui" -> "Inter (+2 fallbacks)"
function uiiFirstFont(v) {
  const parts = String(v || '').split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
  if (!parts.length) return '';
  return parts.length > 1 ? parts[0] + ' (+' + (parts.length - 1) + ' fallbacks)' : parts[0];
}

// The side the border speaks for: the first one that draws a visible line.
// A rule like `td { border-bottom: 1px solid var(--x) }` leaves top at
// currentColor, which is not the color anyone sees.
function uiiBorderSides(el) {
  const cs = getComputedStyle(el);
  return ['top', 'right', 'bottom', 'left'].filter((s) =>
    parseFloat(cs.getPropertyValue('border-' + s + '-width')) > 0 && cs.getPropertyValue('border-' + s + '-style') !== 'none');
}
function uiiBorderDrawnSide(el) {
  const cs = getComputedStyle(el), sides = uiiBorderSides(el);
  return sides.find((s) => !uiiIsTransparent(cs.getPropertyValue('border-' + s + '-color'))) || sides[0];
}
function uiiBorderText(el) {
  const cs = getComputedStyle(el), s = 'border-' + uiiBorderSide(el);
  return cs.getPropertyValue(s + '-width') + ' ' + cs.getPropertyValue(s + '-style') + ' ' + uiiToHex(cs.getPropertyValue(s + '-color'));
}
function uiiBorderSide(el) { return uiiBorderDrawnSide(el) || 'top'; }

// "font-size: 14px; color: #fff" or '' when the element is untouched.
function uiiEditsText(el) {
  const e = uiiState.edits && uiiState.edits.get(el);
  if (!e) return '';
  return Object.entries(e.props).map(([k, v]) => k + ': ' + v).join('; ');
}

// Collapse whitespace and cap length for names built from text content.
function uiiShort(s, n) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
}

// One color line: "#ffffff (--surface)" or "#ffffff (inherited from #toolbar)".
function uiiColorLine(c) {
  if (!c) return '';
  let s = c.hex;
  const notes = [];
  if (c.vars && c.vars.length) notes.push(c.vars.join(', '));
  if (c.from) notes.push('inherited from ' + c.from);
  return notes.length ? s + ' (' + notes.join('; ') + ')' : s;
}

// One line for an AI chat: the control's name and where to edit it — the
// stamped source location when the app set one, then the selector, the
// script(s) that mention it, the stylesheet(s) that style it.
//   [#edit-btn (edit.js:12 · edit.js · style.css)]
// An element with no id, name attribute or aria-label gets its visible text in
// front — ("Test icon")[...] — since many cells can share one selector.
function uiiFormatForAI(info, noEdits) {
  // The selector leads: id plus classes. Then the source location, the one part
  // an AI acts on without searching. Brackets make it one paste-ready token.
  const loc = [];
  if (info.src) loc.push(info.src);
  if (info.code && info.code.length) loc.push(info.code.join(', '));
  const css = uiiCssFiles(info);
  if (css.length) loc.push(css.join(', '));
  const edits = noEdits ? '' : uiiEditsText(info.el);
  const attr = uiiState.opts.nameAttr;
  const named = info.id || (attr && info.el.getAttribute(attr)) || info.el.getAttribute('aria-label');
  const words = String(info.el.innerText || info.el.value || '').replace(/"/g, "'").split(/\s+/).filter(Boolean);
  const label = !named && words.length ? '("' + words.slice(0, 10).join(' ') + (words.length > 10 ? '…' : '') + '")' : '';
  return label + '[' + info.path + (loc.length ? ' (' + loc.join(' · ') + ')' : '') +
    (edits ? ' — apply: ' + edits : '') + uiiNoteText(info.el) + ']';
}

// Multi-line block with the computed look, for when the AI must match or
// change colors and type rather than just locate the element.
function uiiFormatDetails(info) {
  const L = [];
  L.push('UI component: ' + info.name);
  L.push('Selector: ' + info.path);
  if (info.src) L.push('Source: ' + info.src);
  L.push('Element: <' + info.tag + (info.id ? ' id="' + info.id + '"' : '')
    + (info.classes.length ? ' class="' + info.classes.join(' ') + '"' : '') + '>');
  if (info.text) L.push('Text: "' + info.text + '"');
  L.push('Size: ' + info.width + '×' + info.height + 'px');
  L.push('Background: ' + uiiColorLine(info.bg));
  for (const state of ['hover', 'active']) if (info.bgStates[state]) L.push('Background (' + state + '): ' + uiiColorLine(info.bgStates[state]));
  L.push('Text color: ' + uiiColorLine(info.color));
  L.push('Font: ' + info.fontFamily + ' ' + info.fontSize + ' / ' + info.lineHeight + ' weight ' + info.fontWeight);
  L.push('Padding: ' + info.padding + ' | Margin: ' + info.margin);
  L.push('Border: ' + info.border + ' | Radius: ' + info.borderRadius);
  const edits = uiiEditsText(info.el);
  if (edits) L.push('Live edits to apply: ' + edits);
  if (info.rules.length) {
    L.push('Matched CSS rules:');
    for (const r of info.rules.slice(-30)) L.push('  ' + r.file + ' → ' + r.selector);
  }
  return L.join('\n');
}
