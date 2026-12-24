const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv } = require('../harness');

describe('overlay host, ignore, occlusion, and top layer', () => {
  it('mounts one light-DOM <div data-uii> shadow host on enable and removes it on disable', () => {
    const { doc, UIInspector, uii } = createEnv();
    UIInspector.init();
    UIInspector.enable();
    const hosts = doc.documentElement.children.filter((el) => el.getAttribute('data-uii') !== null);
    assert.equal(hosts.length, 1);
    assert.equal(hosts[0], uii.uiiState.host);
    assert.ok(hosts[0].shadowRoot);
    assert.ok(uii.uiiState.panel && uii.uiiState.panel.root);
    UIInspector.disable();
    assert.equal(uii.uiiState.host, null);
    assert.equal(doc.documentElement.children.filter((el) => el.getAttribute('data-uii') !== null).length, 0);
  });

  it('never selects the host and skips elements matching ignore selectors', () => {
    const { doc, UIInspector, uii, winListeners } = createEnv();
    const keep = doc.createElement('button');
    keep.id = 'keep-btn';
    keep._rect = { left: 10, top: 20, width: 80, height: 30, right: 90, bottom: 50 };
    const skip = doc.createElement('button');
    skip.id = 'skip-btn';
    skip.className = 'no-inspect';
    skip._rect = { left: 200, top: 200, width: 80, height: 30, right: 280, bottom: 230 };
    doc.body.append(keep, skip);
    UIInspector.init({ ignore: ['.no-inspect'] });
    UIInspector.enable();
    // Clicking the host passes through untouched and does not pin the host.
    for (const fn of winListeners.get('click')) {
      fn({ type: 'click', target: uii.uiiState.host, clientX: 10, preventDefault() {}, stopPropagation() {} });
    }
    assert.equal(UIInspector.info(), null);
    // Outlines include only keep-btn (left: 10px, top: 20px), never skip-btn or the host.
    const visible = uii.uiiState.boxes.filter((b) => b.style.display !== 'none');
    assert.equal(visible.length, 1);
    assert.equal(visible[0].style.left, '10px');
    assert.equal(visible[0].style.top, '20px');
    UIInspector.disable();
  });

  it('detects controls covered by a fixed layer via isCovered without flagging the layer itself', () => {
    const { doc, UIInspector } = createEnv();
    const behind = doc.createElement('button');
    behind._rect = { left: 100, top: 100, width: 80, height: 30, right: 180, bottom: 130 };
    const backdrop = doc.createElement('div');
    backdrop.style.position = 'fixed';
    backdrop._rect = { left: 0, top: 0, width: 1280, height: 800, right: 1280, bottom: 800 };
    const inside = doc.createElement('button');
    inside._rect = { left: 200, top: 200, width: 80, height: 30, right: 280, bottom: 230 };
    backdrop.appendChild(inside);
    doc.body.append(behind, backdrop);

    UIInspector.init();
    assert.equal(UIInspector.isCovered(behind), false);
    doc.elementFromPoint = () => backdrop;
    assert.equal(UIInspector.isCovered(behind), true);
    assert.equal(UIInspector.isCovered(inside), false);
  });

  it('moves the popover host into an open modal dialog and returns it on close', () => {
    const { doc, UIInspector, uii } = createEnv();
    const dialog = doc.createElement('dialog');
    doc.body.appendChild(dialog);
    let modalOpen = false;
    const origQsa = doc.querySelectorAll.bind(doc);
    doc.querySelectorAll = (sel) => (sel === 'dialog:modal' ? (modalOpen ? [dialog] : []) : origQsa(sel));

    UIInspector.init();
    UIInspector.enable();
    const host = uii.uiiState.host;
    let shown = 0;
    host.showPopover = () => { shown += 1; };

    modalOpen = true;
    uii.uiiState.topMo.cb([]);
    assert.equal(host.parentNode, dialog);
    assert.equal(shown, 1);

    modalOpen = false;
    uii.uiiState.topMo.cb([]);
    assert.equal(host.parentNode, doc.documentElement);
    assert.equal(shown, 2);
    UIInspector.disable();
  });
});
