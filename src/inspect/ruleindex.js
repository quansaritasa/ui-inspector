/* ================= matched rules, looked up by key =================
   uiiMatchedRules runs for the pinned element and each ancestor, and asking
   el.matches() of every selector on the page was the whole cost of a click.
   Browsers skip most rules by their right-most #id / .class / tag; so does
   this. A key only narrows the candidates: a selector it cannot read (escapes,
   quotes, no id/class/tag) goes under '*' and is always tried, so no match is
   lost. Each rule's parts and keys are kept across clicks (rule objects live
   as long as the sheet), so a click only buckets, it does not re-parse. */

const uiiPartsOf = new WeakMap(); // rule -> { text, parts: [selector], keys: [key] }
const uiiIndexOf = new WeakMap(); // all -> { buckets: Map(key -> [entry index]), parts }

// The key of one selector: #id, else .class, else tag, of its right-most compound.
function uiiSelKey(s) {
  if (/[\\"'|]/.test(s)) return '*';
  let depth = 0, top = '';
  for (const c of s) {
    if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (!depth) { if (/[\s>+~]/.test(c)) top = ''; else top += c; }
  }
  const id = /#([^\s.#:]+)/.exec(top);
  if (id) return '#' + id[1].toLowerCase();
  const cls = /\.([^\s.#:]+)/.exec(top);
  if (cls) return '.' + cls[1].toLowerCase();
  const tag = /^[^\s.#:*]+/.exec(top);
  return tag ? tag[0].toLowerCase() : '*';
}

function uiiRuleParts(e) {
  const text = e.selectorText || e.rule.selectorText;
  let p = uiiPartsOf.get(e.rule);
  if (!p || p.text !== text) {
    const parts = uiiSplitSelectors(text).map((s) => s.trim()).filter(Boolean);
    p = { text, parts, keys: [...new Set(parts.map(uiiSelKey))] };
    uiiPartsOf.set(e.rule, p);
  }
  return p;
}

function uiiRuleIndex(all) {
  let ix = uiiIndexOf.get(all);
  if (ix) return ix;
  ix = { buckets: new Map(), parts: [] };
  all.forEach((e, i) => {
    const p = uiiRuleParts(e);
    ix.parts.push(p.parts);
    for (const k of p.keys) {
      const l = ix.buckets.get(k);
      if (l) l.push(i); else ix.buckets.set(k, [i]);
    }
  });
  uiiIndexOf.set(all, ix);
  return ix;
}

// Rules whose selector matches el, in sheet order. Selector lists are split so
// the reported selector is the one that actually matched.
// Kept across clicks: the same ancestors (body, #app, panels) come up on every
// pick, and matching them again was most of a click. An entry holds while `all`
// (the flattened sheet list) is the same object and uiiRulesEpoch has not moved;
// the overlay's MutationObserver moves the epoch on any DOM or class/style change.
let uiiRulesEpoch = 0;
const uiiMatchedMemo = new WeakMap(); // el -> { all, epoch, out }

function uiiMatchedRules(el, all) {
  const m = uiiMatchedMemo.get(el);
  if (m && m.all === all && m.epoch === uiiRulesEpoch) return m.out;
  const out = uiiMatchedRulesFresh(el, all);
  uiiMatchedMemo.set(el, { all, epoch: uiiRulesEpoch, out });
  return out;
}

function uiiMatchedRulesFresh(el, all) {
  const ix = uiiRuleIndex(all);
  const want = new Set();
  const add = (k) => { const l = ix.buckets.get(k); if (l) for (const i of l) want.add(i); };
  add('*');
  add(el.localName.toLowerCase());
  if (el.id) add('#' + el.id.toLowerCase());
  for (const c of el.classList) add('.' + c.toLowerCase());
  const out = [];
  for (const i of [...want].sort((a, b) => a - b)) {
    const { rule, file, cond } = all[i];
    for (const s of ix.parts[i]) {
      let hit = false;
      try { hit = el.matches(s); } catch (e) { hit = false; }
      if (hit) { out.push({ file, selector: s, props: rule.style.length, style: rule.style, cond }); break; }
    }
  }
  return out;
}
