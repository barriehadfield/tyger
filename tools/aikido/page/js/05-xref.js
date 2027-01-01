// The secondary sections at the end of About (.xref: More videos by topic, Reference, Links, Sources and credits,
// Video channels) come from their own file, xref.html (sitegen/xref.py), fetched after the page has loaded, so the
// first load is smaller. Whatever each feature sets up on the page's nodes at load (stars, marks, search...) it
// registers with onRoot(fn): fn(document) runs now, and fn(.xref) once the sections are in. xrefReady(fn) runs fn
// once they are in (or have failed to load, as in the Claude artifact sandbox): a jump to an id in there waits for it.
var XREF = document.querySelector('.xref[data-src]'),
  xrefDone = !XREF,
  xrefQ = [],
  xrefRoots = [],
  xrefGo = false;
function onRoot(fn) {
  xrefRoots.push(fn);
  fn(document);
}
function xrefReady(fn) {
  if (xrefDone) return fn();
  xrefQ.push(fn);
  loadXref();
}
function xrefEnd() {
  xrefDone = true;
  var q = xrefQ;
  xrefQ = [];
  q.forEach(function (fn) {
    fn();
  });
}
function xrefFill(html) {
  XREF.innerHTML = html;
  XREF.removeAttribute('data-src');
  xrefRoots.forEach(function (fn) {
    fn(XREF);
  });
  try {
    document.dispatchEvent(new Event('xref'));
  } catch (_) {}
  if (typeof paint === 'function') paint(); // levels, marks, technique cards and Progress, now with these videos
}
function loadXref() {
  if (xrefGo || xrefDone) return;
  xrefGo = true;
  // nothing to fetch from a file:// page or a sandboxed frame (origin "null"): go without them, with no console error
  if (!/^https?:$/.test(location.protocol) || window.origin === 'null') return setTimeout(xrefEnd);
  try {
    fetch(XREF.dataset.src)
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.text();
      })
      .then(xrefFill, function () {}) // no file (the artifact sandbox, a file:// page): the page works without them
      .then(xrefEnd, function (e) {
        xrefEnd();
        throw e;
      });
  } catch (_) {
    xrefEnd();
  }
}
if (XREF)
  window.addEventListener('load', function () {
    setTimeout(loadXref);
  });
