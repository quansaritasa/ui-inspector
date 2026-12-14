const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createEnv, makeStyle } = require('./harness');

describe('build & packaging parity', () => {
  it('keeps dist, extension, d.ts, and manifest version in sync', () => {
    const root = path.join(__dirname, '..');
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'extension', 'manifest.json'), 'utf8'));
    const dist = fs.readFileSync(path.join(root, 'dist', 'ui-inspector.js'), 'utf8');
    const ext = fs.readFileSync(path.join(root, 'extension', 'ui-inspector.js'), 'utf8');
    assert.equal(dist, ext);
    assert.equal(manifest.version, pkg.version);
    assert.ok(fs.existsSync(path.join(root, 'dist', 'ui-inspector.d.ts')));
  });
});

describe('public API lifecycle safety', () => {
  it('allows enable/toggle/select/formatForAI before init() is called', () => {
    const { doc, UIInspector } = createEnv();
    const btn = doc.createElement('button');
    btn.id = 'save-btn';
    btn.textContent = 'Save';
    doc.body.appendChild(btn);

    assert.equal(UIInspector.isOn(), false);
    assert.doesNotThrow(() => UIInspector.enable());
    assert.equal(UIInspector.isOn(), true);
    assert.doesNotThrow(() => UIInspector.select(btn));
    const line = UIInspector.formatForAI(UIInspector.info());
    assert.match(line, /#save-btn/);
    assert.doesNotThrow(() => UIInspector.disable());
    assert.equal(UIInspector.isOn(), false);
  });

  it('does not crash or flip isOn when document.body is missing', () => {
    const { UIInspector } = createEnv({ noBody: true });
    assert.doesNotThrow(() => UIInspector.enable());
    assert.equal(UIInspector.isOn(), false);
  });

  it('copies the exact element on Alt+click, not on a plain click', async () => {
    const { doc, UIInspector, winListeners } = createEnv();
    const btn = doc.createElement('button');
    const icon = doc.createElement('span');
    icon.id = 'save-icon';
    btn.appendChild(icon);
    doc.body.appendChild(btn);
    const copied = [];
    UIInspector.init({ onCopy: (t) => copied.push(t) });
    UIInspector.enable();
    const click = async (altKey) => {
      const e = { type: 'click', target: icon, altKey, clientX: 10, preventDefault() {}, stopPropagation() {} };
      for (const fn of winListeners.get('click')) fn(e);
      await new Promise((done) => setTimeout(done, 20));
    };

    await click(false);
    assert.deepEqual(copied, []);
    await click(true);
    assert.equal(copied.length, 1);
    assert.match(copied[0], /#save-icon/);
    UIInspector.disable();
  });

  it('resets varsMode on disable so Page variables opens on first press after reopen', () => {
    const { UIInspector, uii } = createEnv();
    UIInspector.init();
    UIInspector.enable();
    uii.uiiToggleVars();
    assert.equal(uii.uiiState.varsMode, true);
    UIInspector.disable();
    assert.equal(uii.uiiState.varsMode, false);
    UIInspector.enable();
    uii.uiiToggleVars();
    assert.equal(uii.uiiState.varsMode, true);
  });

  it('disconnects observers and clears caches on unmount and destroy', () => {
    const { doc, UIInspector, uii, observers } = createEnv();
    const btn = doc.createElement('button');
    doc.body.appendChild(btn);
    UIInspector.init();
    UIInspector.select(btn);
    uii.uiiApplyEdit(btn, 'color', '#ff0000');
    assert.equal(uii.uiiEditCount(), 1);
    UIInspector.disable();
    assert.ok(observers.every((o) => o.disconnected));
    UIInspector.destroy();
    assert.equal(uii.uiiState.sources, null);
    assert.equal(uii.uiiState.edits, null);
    assert.equal(uii.uiiVarEdits.size, 0);
    assert.equal(uii.uiiUndoState.stack.length, 0);
    assert.equal(uii.uiiCpPair.text, undefined);
  });
});

describe('undo & reset regressions', () => {
  it('undoes multiple edits cleanly without TypeError and prunes emptied edits', () => {
    const { doc, UIInspector, uii } = createEnv();
    const btn = doc.createElement('button');
    btn.className = 'cta';
    doc.body.appendChild(btn);
    UIInspector.init();
    UIInspector.select(btn);

    uii.uiiApplyEdit(btn, 'color', '#111111');
    uii.uiiApplyEdit(btn, 'font-size', '20px');
    uii.uiiApplyEdit(btn, 'padding-top', '12px');
    assert.equal(uii.uiiUndoState.stack.length, 3);

    assert.doesNotThrow(() => uii.uiiUndo());
    assert.equal(btn.style.getPropertyValue('padding-top'), '');
    assert.equal(btn.style.getPropertyValue('font-size'), '20px');

    assert.doesNotThrow(() => uii.uiiUndo());
    assert.equal(btn.style.getPropertyValue('font-size'), '');
    assert.equal(btn.style.getPropertyValue('color'), '#111111');

    assert.doesNotThrow(() => uii.uiiUndo());
    assert.equal(btn.style.getPropertyValue('color'), '');
    assert.equal(uii.uiiEditsFor(btn, false), null);
  });

  it('uiiResetEl forgets undo steps for edited child elements (e.kids)', () => {
    const { doc, UIInspector, uii } = createEnv({
      styleSheets: [{
        href: 'https://app.example.com/app.css',
        cssRules: [{ selectorText: '.label', style: makeStyle('font-size: 14px;') }],
      }],
    });
    const btn = doc.createElement('button');
    const span = doc.createElement('span');
    span.className = 'label';
    span.textContent = 'Click me';
    btn.appendChild(span);
    doc.body.appendChild(btn);

    UIInspector.init();
    UIInspector.select(btn);
    uii.uiiSet(UIInspector.info(), 'font-size', '22px');
    assert.equal(span.style.getPropertyValue('font-size'), '22px');
    assert.equal(uii.uiiUndoState.stack.length, 1);

    uii.uiiResetEl(btn);
    assert.equal(span.style.getPropertyValue('font-size'), '');
    assert.equal(uii.uiiUndoState.stack.length, 0);
  });

  it('enables and executes per-field reset when text edit landed on a child', () => {
    const { doc, UIInspector, uii } = createEnv({
      styleSheets: [{
        href: 'https://app.example.com/app.css',
        cssRules: [{ selectorText: '.label', style: makeStyle('color: rgb(10, 20, 30);') }],
      }],
    });
    const btn = doc.createElement('button');
    const span = doc.createElement('span');
    span.className = 'label';
    span.textContent = 'Save';
    btn.appendChild(span);
    doc.body.appendChild(btn);

    UIInspector.init();
    UIInspector.select(btn);
    uii.uiiSet(UIInspector.info(), 'color', '#ff0000');
    uii.uiiSyncResetKeys();
    const rsBtn = uii.uiiState.panel.body.querySelectorAll('.rs').find((b) => b.dataset.prop === 'color');
    assert.ok(rsBtn);
    assert.equal(rsBtn.disabled, false);

    assert.equal(uii.uiiResetValue('color', rsBtn.uiiTarget), true);
    assert.equal(span.style.getPropertyValue('color'), '');
  });
});

describe('null info safety with standing edits', () => {
  it('formats changes and opens vars panel without crashing when info is null', () => {
    const { doc, UIInspector, uii } = createEnv({
      styleSheets: [{
        href: 'https://app.example.com/style.css',
        cssRules: [
          { selectorText: ':root', style: makeStyle('--accent: #2563eb;') },
          { selectorText: '.btn', style: makeStyle('font-size: 14px;') },
        ],
      }],
    });
    const btn = doc.createElement('button');
    btn.className = 'btn';
    doc.body.appendChild(btn);

    UIInspector.init();
    UIInspector.select(btn);
    uii.uiiApplyEdit(btn, 'font-size', '20px');
    UIInspector.disable();
    assert.equal(UIInspector.info(), null);

    UIInspector.enable();
    assert.equal(UIInspector.info(), null);
    assert.doesNotThrow(() => uii.uiiVarsPanel());
    const out = uii.uiiFormatChanges();
    assert.match(out, /font-size: 20px/);
  });
});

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

  it('probes non-length properties (border-top-style, display) and restores styles in finally', () => {
    const r1 = { selectorText: 'button', style: makeStyle('border-top-style: solid; display: inline-block;') };
    const r2 = { selectorText: '.primary', style: makeStyle('border-top-style: dashed; display: flex;') };
    let boom = false;
    const { doc, UIInspector, uii } = createEnv({
      styleSheets: [{ href: 'https://app.example.com/a.css', cssRules: [r1, r2] }],
      onGetComputedStyle() { if (boom) throw new Error('boom'); },
    });
    const btn = doc.createElement('button');
    btn.className = 'primary';
    doc.body.appendChild(btn);

    UIInspector.init();
    UIInspector.select(btn);
    const borderWin = uii.uiiRuleDecl(btn, 'border-top-style');
    assert.ok(borderWin);
    assert.equal(borderWin.selector, '.primary');

    const dispWin = uii.uiiRuleDecl(btn, 'display');
    assert.ok(dispWin);
    assert.equal(dispWin.selector, '.primary');

    // Verify try/finally restores rule cssText when getComputedStyle throws
    const beforeCss = r2.style.cssText;
    boom = true;
    assert.throws(() => uii.uiiWins(btn, 'display', r2.style), /boom/);
    boom = false;
    assert.equal(r2.style.cssText, beforeCss);
  });

  it('does not truncate matched rules at 30', () => {
    const rules = Array.from({ length: 35 }, (_, i) => ({
      selectorText: '.many',
      style: makeStyle(`--v${i}: ${i}px;`),
    }));
    const { doc, UIInspector } = createEnv({
      styleSheets: [{ href: 'https://app.example.com/many.css', cssRules: rules }],
    });
    const div = doc.createElement('div');
    div.className = 'many';
    doc.body.appendChild(div);
    UIInspector.init();
    UIInspector.select(div);
    assert.equal(UIInspector.info().rules.length, 35);
  });
});

describe('parsing, colors, SVG, pairing & script filtering', () => {
  it('splits CSS declarations without breaking data: URIs or comments', () => {
    const { uii } = createEnv();
    const parts = uii.uiiSplitDecls('/* c; */ background-image: url("data:image/svg+xml;utf8,<svg/>"); color: red;');
    assert.equal(parts.filter((s) => s.trim()).length, 2);
    assert.match(parts[0], /data:image\/svg\+xml;utf8/);
  });

  it('matches Tailwind escaped classes and rejects :not() false positives in uiiOwnRules', () => {
    const { doc, UIInspector, uii } = createEnv({
      styleSheets: [{
        href: 'https://app.example.com/tw.css',
        cssRules: [
          { selectorText: 'button:not(.btn-primary)', style: makeStyle('color: gray;') },
          { selectorText: '.w-\\[100px\\]', style: makeStyle('width: 100px;') },
        ],
      }],
    });
    const btn = doc.createElement('button');
    btn.className = 'btn w-[100px]';
    doc.body.appendChild(btn);
    UIInspector.init();
    UIInspector.select(btn);

    const own = uii.uiiOwnRules(btn);
    assert.deepEqual([...own.map((r) => r.selector)], ['.w-\\[100px\\]']);
  });

  it('rule index returns exactly what brute-force el.matches finds, in sheet order', () => {
    const sels = ['button', '.btn', '#save', 'div > .btn:hover', ':is(.btn)', '[data-k]', '*', '.a, .btn',
      'button.btn:not(.off)', '.w-\\[100px\\]', 'section .nope', 'BUTTON.Btn'];
    const { doc, UIInspector, uii } = createEnv({
      styleSheets: [{ href: 'https://app.example.com/a.css', cssRules: sels.map((x) => ({ selectorText: x, style: makeStyle('color: red;') })) }],
    });
    const btn = doc.createElement('button');
    btn.id = 'save';
    btn.className = 'btn w-[100px]';
    btn.setAttribute('data-k', '1');
    doc.body.appendChild(btn);
    UIInspector.init();
    const all = uii.uiiAllRules();
    const want = [];
    for (const { rule } of all) {
      for (const p of rule.selectorText.split(',').map((x) => x.trim())) {
        let hit = false;
        try { hit = btn.matches(p); } catch (_) {}
        if (hit) { want.push(p); break; }
      }
    }
    assert.ok(want.length > 4);
    assert.deepEqual([...uii.uiiMatchedRules(btn, all).map((r) => r.selector)], want);
  });

  it('handles SVG classList, anchor quote escaping, and modern colors', () => {
    const { doc, uii } = createEnv();
    const wrap = doc.createElement('div');
    wrap.setAttribute('data-ui', 'my "quoted" region');
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('icon', 'icon-sm');
    wrap.appendChild(svg);
    doc.body.appendChild(wrap);

    assert.deepEqual([...uii.uiiClasses(svg)], ['icon', 'icon-sm']);
    const anc = uii.uiiAnchor(svg);
    assert.equal(anc.seg, '[data-ui="my \\"quoted\\" region"]');

    assert.equal(uii.uiiToHex('oklch(0.6 0.15 250)'), '#6478dc');
    assert.equal(uii.uiiIsTransparent('oklch(0 0 0 / 0)'), true);
    assert.equal(uii.uiiIsTransparent('rgba(0, 0, 0, 0.0)'), true);
  });

  it('does not overwrite main uiiCpPair slot when rendering compact color row', () => {
    const { doc, UIInspector, uii } = createEnv();
    const p = doc.createElement('div');
    p.style.backgroundColor = 'rgb(255, 255, 255)';
    const child = doc.createElement('span');
    child.textContent = 'hi';
    p.appendChild(child);
    doc.body.appendChild(p);
    UIInspector.init();
    UIInspector.select(child);

    const info = UIInspector.info();
    const mainField = uii.uiiColorField(info, 'Background', 'background-color', true, false);
    const mainSwatch = uii.uiiCpPair.background.swatch;
    uii.uiiColorField(info, 'Background', 'background-color', false, true);
    assert.equal(uii.uiiCpPair.background.swatch, mainSwatch);
    assert.ok(mainField);
  });

  it('enforces same-origin script scanning by default and does not strip renderer/', () => {
    const { uii } = createEnv({ baseURI: 'https://app.example.com/index.html' });
    assert.equal(uii.uiiScriptWanted('https://app.example.com/src/app.js'), true);
    assert.equal(uii.uiiScriptWanted('https://cdn.thirdparty.com/analytics.js'), false);
    assert.equal(uii.uiiScriptWanted('https://app.example.com/vendor/lib.js'), false);
    assert.deepEqual([...uii.uiiCssFiles({ rules: [{ file: 'renderer/style.css', selector: '.a' }] })], ['renderer/style.css']);
  });
});
