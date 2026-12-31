/* ================= editprobe, batched: a few restyles for every field =================
   Each probe in editprobe.js writes sentinels into live rules and reads the
   computed value back, and every rule write makes the browser restyle the
   whole page. A pin asks for ~25 properties, so a long page (a chat with
   thousands of nodes) paid ~50 full restyles: seconds per click. Here every
   field's candidates get their sentinels at once, in a few passes, and the
   element is read once per pass. Only a clear answer is cached; anything the
   batch cannot settle is left for uiiFindDecl to probe alone, as before. */

// What the panel's cards ask uiiRuleDecl for, in passes. A pass holds
// properties whose sentinels do not move each other's values; the later
// passes hold the ones that would: font-size rescales every em, color feeds
// currentColor, border-top-style turns a hidden border's width on, and the
// `border` shorthand overwrites the longhands in its own rule. A property
// missing here still works, it is just probed alone.
const UII_PRIME_PASSES = [
  ['background-color', 'border-color', 'border-radius', 'border-top-width', 'border-right-width', 'border-bottom-width',
    'border-left-width', 'width', 'height', 'min-width', 'min-height', 'padding-top', 'padding-right', 'padding-bottom',
    'padding-left', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'font-family', 'letter-spacing',
    'line-height', 'font-weight'],
  ['color', 'font-size', 'border-top-style'],
  ['border'],
];

// Fill the selection's decl cache for its element and its main text element.
function uiiPrimeDecls(info) {
  if (!info || info !== uiiState.info || !uiiState.scratch) return; // the cache it fills is the selection's
  uiiBatchProbe([...new Set([info.el, uiiTextEls(info)[0]])].filter(Boolean), UII_PRIME_PASSES);
}

// The uiiFindDecl candidates of one property, or a settled answer. idx gives
// each rule one sentinel per pass, so a rule two elements share writes one value.
function uiiBatchPlan(el, prop, idx) {
  const sets = uiiRulesOf(el).filter((r) => r.style && uiiDeclOrShort(r.style, prop));
  const cands = sets.filter((r) => uiiLastSeg(r.selector) !== '*').reverse();
  if (sets.length === 1 && !sets[0].cond && cands.length) return { done: cands[0] };
  if (!cands.length) return { done: null };
  const won = uiiCascadeWin(el, prop, sets);
  if (won !== undefined) return { done: won };
  if (cands.length > 200) return null;
  const vals = cands.map((r) => uiiProbeVal(prop, idx(r.style)));
  return vals.includes(null) ? null : { cands, vals };
}

// The sentinels as getComputedStyle writes them, read off the hidden scratch
// element while the page is still clean, so only the scratch restyles. A
// border width only shows on a drawn side, so the scratch draws that side.
function uiiBatchWant(job) {
  const s = uiiState.scratch, side = /^border-(\w+)-width$/.exec(job.prop);
  if (side) s.style.setProperty('border-' + side[1] + '-style', 'solid');
  job.want = job.vals.map((v) => { s.style.setProperty(job.prop, v); return getComputedStyle(s).getPropertyValue(job.prop); });
  s.style.removeProperty(job.prop);
  if (side) s.style.removeProperty('border-' + side[1] + '-style');
  return new Set(job.want).size === job.want.length;
}

// The jobs of one pass for every element: settled answers go straight to the cache.
function uiiBatchJobs(els, props, cacheOf, out) {
  const jobs = [];
  for (const prop of props) {
    const ids = new Map(), idx = (st) => { if (!ids.has(st)) ids.set(st, ids.size); return ids.get(st); };
    for (const el of els) {
      const cache = cacheOf(el);
      if (cache.has(prop)) continue;
      const plan = uiiBatchPlan(el, prop, idx);
      if (!plan) continue;
      if ('done' in plan) cache.set(prop, out(plan.done, prop));
      else if (uiiBatchWant(Object.assign(plan, { el, prop }))) jobs.push(plan);
    }
  }
  return jobs;
}

// passes: [[prop]]. One read of the clean elements for every "before", then
// per pass: write its sentinels, read each element, put the rules back.
function uiiBatchProbe(els, passes) {
  const I = uiiState.info;
  if (!I.declCache) I.declCache = new Map();
  const cacheOf = (el) => { let c = I.declCache.get(el); if (!c) I.declCache.set(el, (c = new Map())); return c; };
  const out = (r, prop) => r && { file: r.file.split('/').pop(), selector: r.selector, value: uiiDeclOrShort(r.style, prop), style: r.style };
  const runs = passes.map((props) => uiiBatchJobs(els, props, cacheOf, out)).filter((run) => run.length);
  if (!runs.length) return;
  const jobs = runs.flat(), lifted = [], keep = uiiScrollKeep(els[0]);
  try {
    for (const j of jobs) {
      const iv = j.el.style.getPropertyValue(j.prop);
      if (iv) { lifted.push([j.el, j.prop, iv, j.el.style.getPropertyPriority(j.prop)]); j.el.style.removeProperty(j.prop); }
    }
    const read = uiiStyleReader();
    for (const j of jobs) j.before = read(j.el).getPropertyValue(j.prop);
    for (const run of runs) uiiBatchPass(run);
  } finally {
    for (const [el, prop, v, p] of lifted) el.style.setProperty(prop, v, p);
    keep();
  }
  for (const run of runs) {
    for (const j of run) {
      if (j.got === undefined) continue;
      const i = j.want.indexOf(j.got);
      // Another element's sentinel showing here means the value is inherited from it.
      const theirs = run.some((o) => o !== j && o.prop === j.prop && o.want.includes(j.got));
      if (i >= 0) cacheOf(j.el).set(j.prop, out(j.cands[i], j.prop));
      else if (j.got === j.before || theirs) cacheOf(j.el).set(j.prop, null); // inherited or set elsewhere
    }
  }
}

// One getComputedStyle per element for a read that changes nothing in between.
function uiiStyleReader() {
  const seen = new Map();
  return (el) => { if (!seen.has(el)) seen.set(el, getComputedStyle(el)); return seen.get(el); };
}

function uiiBatchPass(run) {
  const texts = new Map();
  for (const j of run) for (const r of j.cands) if (!texts.has(r.style)) texts.set(r.style, r.style.cssText);
  try {
    for (const j of run) j.cands.forEach((r, i) => r.style.setProperty(j.prop, j.vals[i], uiiDeclPriority(r.style, j.prop)));
    const read = uiiStyleReader();
    for (const j of run) j.got = read(j.el).getPropertyValue(j.prop);
  } finally {
    for (const [style, text] of texts) style.cssText = text;
  }
}
