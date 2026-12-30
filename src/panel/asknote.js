/* ================= Ask row: the note's box in the panel ================= */
// The note itself lives in inspect/asknote.js (the Copy ID line reads it).
function uiiNoteField(info) {
  const row = uiiEl('div', 'row', undefined, 'row-ask');
  row.appendChild(uiiEl('span', 'k', 'Ask'));
  const box = uiiEl('textarea', 'txt', undefined, 'ask-note');
  box.spellcheck = false;
  box.rows = 1;
  box.placeholder = 'Tell the AI what to change here';
  box.title = 'Added to this element\'s Copy ID line as "— ask: …"';
  box.value = (uiiNotes.get(info.el) || {}).note || '';
  box.addEventListener('input', () => { uiiSetNote(info.el, box.value, info); uiiRefreshChanges(); });
  const val = uiiEl('span', 'v');
  val.appendChild(box);
  row.appendChild(val);
  return row;
}
