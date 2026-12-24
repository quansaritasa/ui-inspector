/* ================= dense skin, light + dark =================
   Loaded after the base sheets, so it only overrides: tighter sizes (the
   panel holds more rows at the same height) and a colour palette per scheme.
   Tokens live in UII_SKIN_TOKENS so test/skin.test.js can check the WCAG
   contrast of every ink-on-surface pair it names. */

const UII_SKIN_TOKENS = {
  light: { bg: '#ffffff', ink: '#111827', mute: '#4b5563', head: '#f3f4f6', sec: '#dbeafe', secInk: '#1e40af', secLine: '#93c5fd', secHi: '#eff6ff', secLo: '#c9defb',
    card: '#eef0f3', field: '#ffffff', line: '#9ca3af', hair: '#e5e7eb', tree: '#fafafa', hover: '#e5e7eb',
    accent: '#0f766e', accentBg: '#ecfdf5', warn: '#9a3f08', undo: '#1d4ed8', reset: '#b91c1c', ok: '#15803d', focus: '#2563eb' },
  dark: { bg: '#111827', ink: '#e5e7eb', mute: '#9ca3af', head: '#1f2937', sec: '#1e3a8a', secInk: '#bfdbfe', secLine: '#1d3578', secHi: '#2a4cab', secLo: '#193070',
    card: '#1f2937', field: '#0b1220', line: '#6b7280', hair: '#374151', tree: '#0f172a', hover: '#374151',
    accent: '#5eead4', accentBg: '#134e4a', warn: '#fbbf24', undo: '#93c5fd', reset: '#fca5a5', ok: '#4ade80', focus: '#60a5fa' },
};
// [ink, surface] pairs the panel really draws; the test holds each to 4.5:1.
const UII_SKIN_PAIRS = [['ink', 'bg'], ['mute', 'bg'], ['mute', 'head'], ['mute', 'card'], ['mute', 'tree'], ['mute', 'field'], ['ink', 'field'],
  ['secInk', 'sec'], ['secInk', 'secHi'], ['secInk', 'secLo'], ['secInk', 'head'], ['secInk', 'card'], ['ink', 'head'], ['ink', 'card'], ['ink', 'hover'], ['accent', 'bg'], ['accent', 'card'], ['accent', 'accentBg'],
  ['warn', 'card'], ['warn', 'bg'], ['undo', 'head'], ['reset', 'head'], ['ok', 'head'], ['focus', 'bg']];

function uiiSkinVars(t) {
  return Object.keys(t).map((k) => `--s-${k}: ${t[k]};`).join(' ');
}

const UII_SKIN = `
:host { ${uiiSkinVars(UII_SKIN_TOKENS.light)} }
@media (prefers-color-scheme: dark) { :host { ${uiiSkinVars(UII_SKIN_TOKENS.dark)} color-scheme: dark; } }
/* surfaces and ink */
.panel, .cvl, .cvl button:hover, .nf, .tf, .seg, .row .txt, .chg, .head button, .vr input.n, .vr .go,
.sec .mini, .sec input.find, .nf button.pick.hollow { color: var(--s-ink); }
.panel { background: var(--s-bg); border-color: var(--s-line); font-size: 11px; line-height: 1.35; }
.head { background: var(--s-head); border-color: var(--s-hair); padding: 3px 6px 3px 8px; gap: 4px; }
.head .tag, .row .k, .fld .fml, .nf .os, .vnone, .vgrp, .tree .tw, .tree .tg, .nf.hv, .tree .more { color: var(--s-mute); }
.head button, .vr .go, .sec .mini { background: var(--s-field); border-color: var(--s-line); }
.head button:hover, .vr .go:hover { background: var(--s-hover); }
.head button:disabled:hover { background: var(--s-field); }
.head button.on { background: var(--s-ink); color: var(--s-bg); border-color: var(--s-ink); }
.head .sep { background: var(--s-line); }
.head .undo { color: var(--s-undo); } .head .reset { color: var(--s-reset); } .head .ok { color: var(--s-ok); }
.tree { background: var(--s-tree); border-color: var(--s-hair); font-size: 10.5px; line-height: 1.4; }
.tree .tr:hover { background: var(--s-hover); }
.tree .tr.on { background: var(--s-ink); color: var(--s-bg); }
.tree .tr.on .tg, .tree .tr.on .tw { color: var(--s-bg); opacity: .8; }
.sec, summary.sec { background: linear-gradient(var(--s-secLo), var(--s-sec) 50%, var(--s-secHi)); color: var(--s-secInk);
  box-shadow: inset 0 1px 0 var(--s-secLine), inset 0 -1px 0 var(--s-secHi), 0 1px 2px rgba(0,0,0,.18); }
.card { background: var(--s-card); border-color: var(--s-line); }
.card .ct { color: var(--s-secInk); }
.nf, .tf, .seg, .row .txt, .chg, .vr input.n, .sec input.find { background: var(--s-field); border-color: var(--s-line); }
.nf input, .tf { color: var(--s-ink); }
.nf:focus-within, .tf:focus, .row .txt:focus, .vr input.n:focus { outline-color: var(--s-focus); }
.nf select.u, .st button, .nf button.cv::after, .cvl .h { color: var(--s-mute); }
.nf select.u:hover, .st button:hover { color: var(--s-ink); }
.st button:hover { background: var(--s-hover); }
.seg button { color: var(--s-mute); } .seg button + button { border-color: var(--s-hair); }
.seg button.on { background: var(--s-ink); color: var(--s-bg); }
.fld .lab { color: var(--s-ink); } .fld .lab.ovr { color: var(--s-warn); }
.fld .rs, .vr .rs { color: var(--s-mute); }
.fld .rs:not(:disabled), .vr .rs:not(:disabled), .nf button.cv, .vr .n, .vr.on, .cvl button.on { color: var(--s-accent); }
.nf button.cv.pl { color: var(--s-ink); }
.vr.on, .cvl button.on, .cvl button.on:hover { background: var(--s-accentBg); box-shadow: inset 2px 0 0 var(--s-accent); }
.vr.add { border-color: var(--s-line); }
.cvl { background: var(--s-bg); border-color: var(--s-line); }
.cvl button { color: var(--s-ink); } .cvl button:hover { background: var(--s-hover); }
.cvl i.ln { border-color: var(--s-ink); } .cvl button.on i.ln { border-color: var(--s-accent); }
.nf select option { background: var(--s-bg); color: var(--s-ink); }
.nf select option:checked { background: var(--s-accentBg); color: var(--s-accent); }
.nf.hv .hvchip, .cvl i { box-shadow: inset 0 0 0 1px var(--s-line); }
/* dense: smaller keys, bars, fields and gaps */
.head .name { font-size: 12px; color: var(--s-secInk); }
.head button { width: 24px; height: 24px; }
.sec, summary.sec { box-sizing: border-box; min-height: 24px; margin: 12px 0 2px; padding: 1px 8px; font-size: 10px; }
.row { gap: 6px; }
.card { margin: 8px; padding: 5px 8px 6px; gap: 5px; border-radius: 6px; }
.g2, .g4 { gap: 5px; }
.fld { gap: 1px; }
.nf, .tf, .seg { height: 22px; border-radius: 4px; }
.nf { gap: 3px; padding: 0 5px; }
.nf input, .tf, .row .txt { font-size: 11px; }
.nf button.pick { width: 16px; height: 16px; }
.fld .lab { font-size: 10px; }
.fld .rs, .vr .rs { width: 14px; height: 14px; }
.vrs { gap: 1px; padding: 2px 8px 4px; }
.vr { gap: 6px; padding: 1px 3px; }
.vr .nf, .vr input.n, .vr .go { height: 20px; }
.vr .go { width: 20px; }
.sec .mini { padding: 2px 8px; font-size: 11px; }
/* The four identity rows (Selector, ID, Text, Size) share one height and gap. */
.row { align-items: center; min-height: 22px; padding: 2px 8px; }
.row .v.hasbtn .txt { flex: 1; min-width: 0; width: auto; }
.row .txt { min-height: 20px; height: 20px; padding: 1px 5px; resize: vertical; }
.row .v.hasbtn { display: flex; align-items: center; gap: 4px; }
.row .cpy { margin-left: auto; flex: none; width: 18px; height: 18px; padding: 0; border: 1px solid var(--s-line);
  border-radius: 4px; background: var(--s-field); color: var(--s-mute); font: 11px/1 inherit; cursor: pointer; }
.row .cpy:hover { background: var(--s-hover); color: var(--s-ink); }
.chg { margin: 8px 8px 1px; padding: 3px 5px; width: calc(100% - 16px); }
.tree .tr { gap: 1px; }
.tree .rs { height: 14px; }
.cvl button { padding: 2px 6px; }
`;
