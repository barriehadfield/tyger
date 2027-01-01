// In-page jumps: history-aware scrolling, the flash highlight, and external links in new tabs.
// in-page jumps go into browser history so Back returns to where you were.
// pushState throws in the Claude artifact sandbox, so fall back to a plain scroll there.
var canHist = true,
  vdState = null, // set by the video dialog: reopens (state.vd) or closes it on Back/Forward
  vdNow = null, // set by the video dialog: a copy of its history state while it's open, else null
  vdTime = null, // set by the video dialog: where its video is, in seconds
  vdHold = null; // set for a moment: the video window reopens paused at vdHold.t (44-principles.js)
try {
  history.scrollRestoration = 'manual';
  history.replaceState({ y: window.scrollY }, '');
} catch (_) {
  canHist = false;
}
function flash(el) {
  // something in a principle's hidden entry (44-principles.js): a talk opens in the video window, anything else
  // opens the principle's reading panel
  var pr = el.closest && el.closest('main .prx');
  if (pr) {
    showTab('lib');
    var pa = el.classList.contains('vid') && el.querySelector('a.yt');
    return pa ? pa.click() : openPrinciple(pr.dataset.pr);
  }
  // something in a technique's hidden detail (28-techcards.js): a video opens in the video window,
  // anything else (its notes, its table) lands on the technique's card
  var hid = el.closest && el.closest('main .tcx');
  if (hid) {
    var va = el.classList.contains('vid') && el.querySelector('a.yt');
    if (va) {
      showTab('lib');
      return va.click();
    }
    var h = hid;
    while (h && !(h.matches && h.matches('h3.tk'))) h = h.previousElementSibling;
    if (h) el = h;
  }
  if (typeof lvfReveal === 'function') lvfReveal(el); // a technique hidden by the level filter: show All
  var inSyl = el.closest && el.closest('#syllabus');
  showTab(
    inSyl
      ? 'syl'
      : el.closest && el.closest('#progress')
        ? 'prog'
        : el.closest && el.closest('#help')
          ? 'help'
          : 'lib'
  );
  var stage = inSyl && el.closest('.syl-stage');
  if (stage) showStage(stage.dataset.stage, true);
  // a whole stage: show it from the top, no highlight
  if (stage === el) return window.scrollTo(0, 0);
  for (
    var d = el.closest && el.closest('details');
    d;
    d = d.parentElement && d.parentElement.closest('details')
  )
    d.open = true;
  el.scrollIntoView({ block: 'start' });
  el.classList.remove('flash');
  void el.offsetWidth;
  el.classList.add('flash');
}
function jump(id) {
  var el = document.getElementById(id);
  // an id in the .xref sections before they've arrived (05-xref.js): jump once they're in
  if (!el && !xrefDone)
    return xrefReady(function () {
      if (document.getElementById(id)) jump(id);
    });
  if (!el) return;
  if (canHist) {
    try {
      // keep an open dialog's details on the entry we leave (vd), so Back reopens it
      history.replaceState({ y: window.scrollY, tab: TAB, vd: (history.state || {}).vd }, '');
      history.pushState({ id: id }, '', '#' + id);
    } catch (_) {
      canHist = false;
    }
  }
  flash(el);
}
window.addEventListener('popstate', function (e) {
  var st = e.state || {};
  prLayers(st); // the video window, a principle's panel and its player, as the entry had them (44-principles.js)
  if (typeof st.y === 'number') {
    if (st.tab) showTab(st.tab);
    window.scrollTo(0, st.y);
    return;
  }
  var id = st.id || location.hash.slice(1),
    el = id && document.getElementById(id);
  if (el) flash(el);
  else if (id && !xrefDone)
    xrefReady(function () {
      var x = document.getElementById(id);
      if (x) flash(x);
    });
  else window.scrollTo(0, 0);
});
// instant in-page jumps
document.addEventListener('click', function (e) {
  var a = e.target.closest('a[href^="#"]');
  if (!a || e.metaKey || e.ctrlKey) return;
  var id = a.getAttribute('href').slice(1);
  if (!id || (!document.getElementById(id) && xrefDone)) return;
  e.preventDefault();
  jump(id);
});
// an address into the .xref sections (#ref-seminars) on load: they arrive after the page, so land there then
window.addEventListener('load', function () {
  var h = location.hash.slice(1);
  if (!h || xrefDone || document.getElementById(h) || /^video-/.test(h)) return;
  xrefReady(function () {
    var el = document.getElementById(h);
    if (el && location.hash === '#' + h) flash(el);
  });
});
// external links always open in a new tab
document.addEventListener('click', function (e) {
  var a = e.target.closest('a[href]');
  if (!a || a.target === '_blank') return;
  var h = a.getAttribute('href');
  if (!/^https?:/i.test(h) || a.host === location.host) return;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
});
