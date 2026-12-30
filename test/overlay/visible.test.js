const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv } = require('../harness');

// A stand-in IntersectionObserver the test drives by hand.
function mockIO(win) {
  const all = [];
  win.IntersectionObserver = class {
    constructor(cb) { this.cb = cb; this.targets = new Set(); this.off = false; all.push(this); }
    observe(el) { this.targets.add(el); }
    disconnect() { this.off = true; }
  };
  return all;
}

function page(env, n) {
  const btns = [];
  for (let i = 0; i < n; i++) {
    const b = env.doc.createElement('button');
    b._rect = { left: 10, top: 10 + i * 40, width: 80, height: 30, right: 90, bottom: 40 + i * 40 };
    env.doc.body.append(b);
    btns.push(b);
  }
  return btns;
}

const shown = (env) => env.uii.uiiState.boxes.filter((b) => b.style.display !== 'none').length;

describe('visible-set scan', () => {
  it('OVL-5 scans everything until the observer reports, then only the intersecting elements', () => {
    const env = createEnv();
    const ios = mockIO(env.win);
    const btns = page(env, 5);
    env.UIInspector.init();
    env.UIInspector.enable();
    assert.equal(shown(env), 5); // no report yet: full scan, nothing missing
    const io = ios[0];
    assert.equal(io.targets.size, 5);
    btns.forEach((b) => { b.rectReads = 0; });
    io.cb([{ target: btns[1], isIntersecting: true }, { target: btns[2], isIntersecting: true }]);
    return new Promise((r) => setTimeout(r, 20)).then(() => {
      assert.equal(shown(env), 2);
      assert.equal(btns[0].rectReads, 0); // never asked for its rect
      assert.equal(btns[4].rectReads, 0);
      env.UIInspector.disable();
      assert.equal(io.off, true);
    });
  });

  it('OVL-6 leaving the viewport drops an element, and later additions join the watch', () => {
    const env = createEnv();
    const ios = mockIO(env.win);
    const btns = page(env, 2);
    env.UIInspector.init();
    env.UIInspector.enable();
    const io = ios[0];
    io.cb(btns.map((b) => ({ target: b, isIntersecting: true })));
    io.cb([{ target: btns[0], isIntersecting: false }]);
    return new Promise((r) => setTimeout(r, 20)).then(() => {
      assert.equal(shown(env), 1);
      const add = env.doc.createElement('button');
      env.doc.body.append(add);
      env.uii.uiiState.mo.cb([{ type: 'childList', addedNodes: [add] }]);
      assert.ok(io.targets.has(add));
      env.UIInspector.disable();
    });
  });
});
