/* ================= Ask note: one line for the AI, kept with the pick ================= */
// Typed under Identity, appended to that element's Copy ID line as "— ask: …",
// so a pick list reads "[a — ask: make it bigger], [b — ask: same color]".
// The same notes feed the Changes box (uiiNoteLines), so one Copy carries every
// edit and every ask. A Map, not a WeakMap: the box walks it. Entries for
// elements that left the page are dropped on the walk.
const uiiNotes = new Map(); // el -> { note, info }

function uiiNoteText(el) {
  const n = uiiNotes.get(el);
  return n ? ' — ask: ' + n.note : '';
}

function uiiSetNote(el, text, info) {
  const t = String(text).replace(/\s+/g, ' ').trim();
  if (t) uiiNotes.set(el, { note: t, info: info || (uiiNotes.get(el) || {}).info }); else uiiNotes.delete(el);
}

// One numbered line per element that has a note, in the order they were typed.
function uiiNoteLines() {
  const L = [];
  for (const [el, n] of uiiNotes) {
    if (!el.isConnected) { uiiNotes.delete(el); continue; }
    if (n.info) L.push((L.length + 1) + '. ' + uiiFormatForAI(n.info, true));
  }
  return L;
}
