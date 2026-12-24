const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv, makeStyle } = require('../harness');

describe('CSSOM traversal, media queries, and cascade probing', () => {
  it('skips inactive @media and disabled sheets so uiiVarRule targets the active rule', () => {
    const lightRule = { selectorText: ':root', style: makeStyle('--accent: #0000ff;') };
    const darkRule = { selectorText: ':root', style: makeStyle('--accent: #00ffff;') };
    const disabledRule = { selectorText: ':root', style: makeStyle('--accent: #ff0000;') };
    const { doc, uii } = createEnv({
      mediaMatches: (q) => !q.includes('dark') && !q.includes('print'),
      styleSheets: [
        {
          href: 'https://app.example.com/theme.css',
          cssRules: [
            lightRule,
            { media: { mediaText: '(prefers-color-scheme: dark)' }, cssRules: [darkRule] },
          ],
        },
        {
          href: 'https://app.example.com/disabled.css',
          disabled: true,
          cssRules: [disabledRule],
        },
      ],
    });
    const all = uii.uiiAllRules();
    const hit = uii.uiiVarRule('--accent', doc.documentElement, all);
    assert.ok(hit);
    assert.equal(hit.style, lightRule.style);
  });

  it('walks @import rules, CSS Nesting, and adoptedStyleSheets', () => {
    const importedRule = { selectorText: '.imp', style: makeStyle('color: #123456;') };
    const nestedChild = { selectorText: '& .child', style: makeStyle('color: #654321;') };
    const parentRule = { selectorText: '.parent', style: makeStyle('padding: 4px;'), cssRules: [nestedChild] };
    const adoptedRule = { selectorText: '.adopted', style: makeStyle('opacity: 0.5;') };

    const { uii } = createEnv({
      styleSheets: [{
        href: 'https://app.example.com/main.css',
        cssRules: [
          { styleSheet: { href: 'https://app.example.com/imported.css', cssRules: [importedRule] } },
          parentRule,
        ],
      }],
      adoptedStyleSheets: [{ cssRules: [adoptedRule] }],
    });
    const all = uii.uiiAllRules();
    assert.ok(all.some((e) => e.rule === importedRule && e.file === 'imported.css'));
    const nest = all.find((e) => e.rule === nestedChild);
    assert.ok(nest);
    assert.equal(nest.selectorText, '.parent .child');
    assert.ok(all.some((e) => e.rule === adoptedRule));
  });

});

describe('parsing, colors, SVG, pairing & script filtering', () => {
  it('splits CSS declarations without breaking data: URIs or comments', () => {
    const { uii } = createEnv();
    const parts = uii.uiiSplitDecls('/* c; */ background-image: url("data:image/svg+xml;utf8,<svg/>"); color: red;');
    assert.equal(parts.filter((s) => s.trim()).length, 2);
    assert.match(parts[0], /data:image\/svg\+xml;utf8/);
  });

});
