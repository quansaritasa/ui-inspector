/* ================= overlay, continued: controls, outlines, picks ================= */

// Visible, uncovered candidates inside the viewport, capped so a 5,000-row
// tree does not turn into 5,000 divs. Candidates come from visible.js (only
// what overlaps the viewport) when the browser can say, else every match. The time budget truncates in document
// order, so if it ever trips, a popup late in the markup is what goes
// unoutlined — the box count with a popup open is the check that it does not.
function uiiControls() {
  const S = uiiState;
  const vw = window.innerWidth, vh = window.innerHeight;
  const out = [];
  if (!S.selList) return out;
  let all;
  try { all = uiiVisList() || document.querySelectorAll(S.selList); } catch (err) { return out; }
  const t0 = performance.now();
  const covered = uiiOcclusion();
  for (const el of all) {
    if (out.length >= S.opts.maxOutlines) break;
    if (performance.now() - t0 > S.opts.maxScanMs) break;
    if (el === S.host || S.host.contains(el) || uiiIgnored(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.right < 0 || r.top > vh || r.left > vw) continue;
    if (getComputedStyle(el).visibility === 'hidden') continue;
    if (covered(el, r)) continue;
    out.push({ el, r });
  }
  return out;
}

function uiiPlace(box, r) {
  box.style.left = r.left + 'px';
  box.style.top = r.top + 'px';
  box.style.width = r.width + 'px';
  box.style.height = r.height + 'px';
}

function uiiDrawOutlines() {
  const S = uiiState;
  if (!S.layer) return;
  const items = uiiControls();
  while (S.boxes.length < items.length) {
    const d = document.createElement('div');
    S.layer.appendChild(d);
    S.boxes.push(d);
  }
  S.boxes.forEach((d, i) => {
    const it = items[i];
    if (!it) { d.style.display = 'none'; return; }
    d.style.display = '';
    d.className = 'box ' + uiiKind(it.el);
    uiiPlace(d, it.r);
  });
  uiiDrawSpacing(S.selected);
  uiiDrawPicks();
}

// One numbered box per Shift+click pick, in list order. Boxes are reused;
// spares hide. A picked element that left the page hides its box. Each box
// holds its own margin and padding bands (fixed, so they sit on the page, and
// hide with the box); the pinned pick leaves them off, uiiDrawSpacing has it.
function uiiDrawPicks() {
  const S = uiiState;
  if (!S.shadow) return;
  S.picks.forEach((p, i) => {
    let d = S.pickBoxes[i];
    if (!d) {
      d = document.createElement('div');
      d.className = 'pickbox';
      d.innerHTML = '<div class="sp mg"></div><div class="sp pd"></div>';
      S.shadow.appendChild(d);
      S.pickBoxes.push(d);
    }
    if (p.el === S.selected && p.bounce) { p.bounce = false; Bounce.play(d, { scale: 0.96, over: 0.03 }); }
    d.dataset.n = i + 1;
    d.style.display = p.el.isConnected ? '' : 'none';
    if (!p.el.isConnected) return;
    uiiPlace(d, p.el.getBoundingClientRect());
    const [mg, pd] = d.children;
    if (p.el === S.selected) { mg.classList.remove('on'); pd.classList.remove('on'); }
    else uiiDrawBands(mg, pd, p.el);
  });
  S.pickBoxes.slice(S.picks.length).forEach((d) => { d.style.display = 'none'; });
}

function uiiScheduleDraw() {
  const S = uiiState;
  if (S.holding) { S.drawLater = true; return; }
  if (S.raf) return;
  // A page that changes every frame (a timer, an animation) would rerun the
  // scan back to back — 45-120 ms each on 60,000 elements — and keys like Esc
  // would queue behind it. After a scan of d ms, wait 3·d before the next:
  // a small page still redraws every frame, a big one leaves 75% free.
  const go = () => {
    S.raf = requestAnimationFrame(() => {
      S.raf = 0;
      const t0 = performance.now();
      uiiDrawOutlines();
      S.drawEnd = performance.now();
      S.drawMs = S.drawEnd - t0;
    });
  };
  const wait = (S.drawEnd || 0) + 3 * (S.drawMs || 0) - performance.now();
  if (wait > 0) { S.raf = -1; S.drawTimer = setTimeout(go, wait); } else go();
}
