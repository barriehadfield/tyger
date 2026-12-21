// In-page jumps: history-aware scrolling, the flash highlight, and external links in new tabs.
// in-page jumps go into browser history so Back returns to where you were.
// pushState throws in the Claude artifact sandbox, so fall back to a plain scroll there.
var canHist = true;
try {
  history.scrollRestoration = 'manual';
  history.replaceState({ y: window.scrollY }, '');
} catch (_) {
  canHist = false;
}
function flash(el) {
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
  if (!el) return;
  if (canHist) {
    try {
      history.replaceState({ y: window.scrollY }, '');
      history.pushState({ id: id }, '', '#' + id);
    } catch (_) {
      canHist = false;
    }
  }
  flash(el);
}
window.addEventListener('popstate', function (e) {
  var st = e.state || {};
  if (typeof st.y === 'number') {
    window.scrollTo(0, st.y);
    return;
  }
  var id = st.id || location.hash.slice(1),
    el = id && document.getElementById(id);
  if (el) flash(el);
  else window.scrollTo(0, 0);
});
// instant in-page jumps
document.addEventListener('click', function (e) {
  var a = e.target.closest('a[href^="#"]');
  if (!a || e.metaKey || e.ctrlKey) return;
  var id = a.getAttribute('href').slice(1);
  if (!document.getElementById(id)) return;
  e.preventDefault();
  jump(id);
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
