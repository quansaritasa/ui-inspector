/* ================= match the last pick =================
   Shift+click several elements, then copy a prompt: make the earlier ones
   look like the last. Only the props that differ are listed. */

const UII_MATCH_PROPS = [
  'color', 'background-color', 'background-image', 'font-family', 'font-size', 'font-weight',
  'font-style', 'line-height', 'letter-spacing', 'text-align', 'text-transform', 'text-decoration-line',
  'padding', 'border-width', 'border-style', 'border-color', 'border-radius', 'box-shadow', 'opacity',
];

// "[a], [b] and [c]" — the pick list as one phrase.
const uiiJoinList = (ids) => (ids.length < 2 ? ids[0] : ids.slice(0, -1).join(', ') + ' and ' + ids[ids.length - 1]);

const uiiMatchRead = (el) => {
  const cs = getComputedStyle(el);
  return UII_MATCH_PROPS.map((p) => cs.getPropertyValue(p).replace(/rgba?\([^)]*\)/g, uiiToHex));
};

// infos: the pick list, the last one the style source.
function uiiMatchPrompt(infos) {
  const src = infos[infos.length - 1], targets = infos.slice(0, -1);
  const want = uiiMatchRead(src.el);
  const diffs = targets.map((t) => {
    const have = uiiMatchRead(t.el);
    return UII_MATCH_PROPS.filter((_, i) => have[i] !== want[i]);
  });
  const head = 'Make ' + uiiJoinList(targets.map(uiiFormatForAI)) + ' match the styling of ' + uiiFormatForAI(src) + '.';
  const used = UII_MATCH_PROPS.filter((p) => diffs.some((d) => d.includes(p)));
  if (!used.length) return head + '\nThey already match on every visual property checked.';
  const decls = used.map((p) => '  ' + p + ': ' + want[UII_MATCH_PROPS.indexOf(p)] + ';');
  const per = targets.map((t, i) => '  ' + (t.name || t.tag) + ' → ' + (diffs[i].join(', ') || 'already matches'));
  return head + '\nApply to each target:\n' + decls.join('\n') + '\nCurrently differs:\n' + per.join('\n');
}
