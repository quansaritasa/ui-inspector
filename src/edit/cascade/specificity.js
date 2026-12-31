/* ================= specificity of one complex selector =================
   (ids, classes / attributes / pseudo-classes, types / pseudo-elements) as one
   comparable number. :is() / :not() / :has() count their most specific
   argument, :where() counts nothing, :nth-child(… of S) adds S. -1 when the
   selector is out of reach (escapes, nesting `&`, namespaces, shadow pseudos):
   the caller then probes instead. */

const UII_SPEC_MAX_ARG = new Set(['is', 'matches', '-webkit-any', '-moz-any', 'not', 'has']);
const UII_SPEC_HARD = new Set(['host', 'host-context', 'slotted', 'global', 'scope', 'part']);
const UII_SPEC_LEGACY_EL = new Set(['before', 'after', 'first-line', 'first-letter']);

function uiiSpecOf(sel) {
  const s = uiiSpecParse(String(sel || ''));
  return s ? s[0] * 1e6 + s[1] * 1e3 + s[2] : -1;
}

// The selector list inside a functional pseudo, split at its own commas.
function uiiSpecArgs(t) {
  const out = [];
  let depth = 0, start = 0, q = '';
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === q) q = ''; continue; }
    if (ch === '"' || ch === "'") q = ch;
    else if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === ',' && !depth) { out.push(t.slice(start, i)); start = i + 1; }
  }
  out.push(t.slice(start));
  return out.map((x) => x.trim()).filter(Boolean);
}

// The most specific of a selector list, or null when any part is out of reach.
function uiiSpecMax(list) {
  let best = [0, 0, 0];
  for (const a of uiiSpecArgs(list)) {
    const s = uiiSpecParse(a);
    if (!s) return null;
    if (s[0] > best[0] || (s[0] === best[0] && (s[1] > best[1] || (s[1] === best[1] && s[2] > best[2])))) best = s;
  }
  return best;
}

// Index just past the bracket that closes the one at i.
function uiiSpecClose(t, i, open, close) {
  let depth = 0, q = '';
  for (; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === q) q = ''; continue; }
    if (ch === '"' || ch === "'") q = ch;
    else if (ch === open) depth++;
    else if (ch === close && --depth === 0) return i + 1;
  }
  return -1;
}

function uiiSpecParse(t) {
  const n = [0, 0, 0], add = (s) => { n[0] += s[0]; n[1] += s[1]; n[2] += s[2]; };
  const ident = (i) => { const m = /^-?[\w-]*/.exec(t.slice(i)); return m ? m[0] : ''; };
  for (let i = 0; i < t.length;) {
    const ch = t[i];
    if (ch === '\\' || ch === '&' || ch === '|') return null;
    if (ch === '[') { const j = uiiSpecClose(t, i, '[', ']'); if (j < 0) return null; n[1]++; i = j; continue; }
    if (ch === '#' || ch === '.') { const id = ident(i + 1); if (!id) return null; n[ch === '#' ? 0 : 1]++; i += 1 + id.length; continue; }
    if (ch === ':') {
      const el = t[i + 1] === ':', at = i + (el ? 2 : 1), name = ident(at).toLowerCase();
      if (!name) return null;
      let j = at + name.length, arg = null;
      if (t[j] === '(') { const k = uiiSpecClose(t, j, '(', ')'); if (k < 0) return null; arg = t.slice(j + 1, k - 1); j = k; }
      i = j;
      if (UII_SPEC_HARD.has(name)) return null;
      if (el || UII_SPEC_LEGACY_EL.has(name)) { n[2]++; continue; }
      if (name === 'where') continue;
      if (UII_SPEC_MAX_ARG.has(name)) { const s = uiiSpecMax(arg || ''); if (!s) return null; add(s); continue; }
      n[1]++;
      if (/^nth-(last-)?child$/.test(name) && arg && /\sof\s/i.test(arg)) {
        const s = uiiSpecMax(arg.slice(arg.search(/\sof\s/i) + 4));
        if (!s) return null;
        add(s);
      }
      continue;
    }
    if (/[a-zA-Z_]/.test(ch) || ch === '-' || ch.charCodeAt(0) > 127) { const id = ident(i) || ch; n[2]++; i += id.length; continue; }
    i++; // *, combinators, whitespace
  }
  return n;
}
