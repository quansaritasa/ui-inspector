// A modal <dialog> sits in the top layer, above any z-index, and makes the rest
// of the page inert. The panel stays on top and usable only as a popover inside
// that dialog, so the host follows the dialog that is open and comes back after.

function uiiHome() {
  let open = [];
  try { open = document.querySelectorAll('dialog:modal'); } catch (err) { /* no :modal, no top layer */ }
  return open.length ? open[open.length - 1] : document.documentElement;
}

function uiiRaise() {
  const host = uiiState.host;
  if (!host || !host.showPopover) return;
  const home = uiiHome();
  if (host.parentNode === home && host.isConnected) return;
  home.appendChild(host); // moving it closes the popover
  host.showPopover();
}

function uiiWatchTopLayer() {
  uiiRaise();
  uiiState.topMo = new MutationObserver(uiiRaise);
  uiiState.topMo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
}
