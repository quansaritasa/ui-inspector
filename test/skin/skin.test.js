// Dense skin: every ink/surface pair the panel draws must hold WCAG AA (4.5:1) in light and dark.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'skin', 'skin.js'), 'utf8');
const { UII_SKIN_TOKENS: T, UII_SKIN_PAIRS: P, UII_SKIN: CSS } = vm.runInNewContext(src + ';({UII_SKIN_TOKENS,UII_SKIN_PAIRS,UII_SKIN})');

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

for (const mode of ['light', 'dark']) {
  test(`meets contrast in ${mode} mode`, () => {
    const bad = P.map(([fg, bg]) => [fg, bg, ratio(T[mode][fg], T[mode][bg])]).filter((r) => r[2] < 4.5);
    assert.strictEqual(bad.length, 0, JSON.stringify(bad));
  });
}
test('defines both schemes and every token the skin css uses', () => {
  assert.match(CSS, /prefers-color-scheme: dark/);
  const used = new Set([...CSS.matchAll(/var\(--s-(\w+)\)/g)].map((m) => m[1]));
  for (const k of used) assert.ok(k in T.light && k in T.dark, k);
});
