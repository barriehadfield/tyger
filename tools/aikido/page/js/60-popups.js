// Glossary popups (#tip): hover on desktop, tap on touch screens.
// The popup shows the term and its short definition only. On a touch screen a technique's name also gets
// "Videos and notes", which opens the video window (48-syllabus.js). The first tap shows the popup; a second tap
// follows the term's link.
var tip = document.createElement('div');
tip.id = 'tip';
tip.setAttribute('role', 'tooltip');
tip.hidden = true;
document.body.appendChild(tip);
var tipFor = null,
  tipT = 0,
  touch = !!(window.matchMedia && matchMedia('(hover: none)').matches);
function showTip(el) {
  clearTimeout(tipT);
  if (tipFor === el && !tip.hidden) return;
  tipFor = el;
  tip.textContent = '';
  var b = document.createElement('b');
  b.textContent = el.textContent;
  tip.appendChild(b);
  var p = document.createElement('span');
  p.textContent = el.dataset.d || '';
  tip.appendChild(p);
  var k =
    touch && el.getAttribute('href') && TECHNAMES[el.textContent.replace(/\s+/g, ' ').trim().toLowerCase()];
  if (k && techVids(k).length) {
    var a = document.createElement('a');
    a.href = el.getAttribute('href');
    a.className = 'x';
    a.dataset.tech = k;
    a.textContent = 'Videos and notes \u2192';
    tip.appendChild(document.createElement('br'));
    tip.appendChild(a);
  }
  tip.hidden = false;
  var r = el.getBoundingClientRect(),
    w = tip.offsetWidth,
    ht = tip.offsetHeight;
  var x = Math.min(Math.max(8, r.left), innerWidth - w - 8),
    y = r.bottom + 6;
  if (y + ht > innerHeight - 8) y = Math.max(8, r.top - ht - 6);
  tip.style.left = x + 'px';
  tip.style.top = y + 'px';
}
function hideTip() {
  clearTimeout(tipT);
  tip.hidden = true;
  tipFor = null;
}
function laterHide() {
  clearTimeout(tipT);
  tipT = setTimeout(hideTip, 300);
}
if (!touch) {
  document.addEventListener('mouseover', function (e) {
    var t = e.target.closest('.term');
    if (t) showTip(t);
    else if (e.target.closest('#tip')) clearTimeout(tipT);
  });
  document.addEventListener('mouseout', function (e) {
    if (e.target.closest('.term,#tip')) laterHide();
  });
}
document.addEventListener(
  'click',
  function (e) {
    var t = e.target.closest('.term');
    if (t && (touch || !t.getAttribute('href')) && tipFor !== t) {
      e.preventDefault();
      e.stopPropagation();
      showTip(t);
      return;
    }
    if (t && !t.getAttribute('href')) {
      hideTip();
      return;
    }
    if (!e.target.closest('#tip') || e.target.closest('#tip a')) hideTip();
  },
  true
);
document.addEventListener('focusin', function (e) {
  var t = e.target.closest && e.target.closest('.term');
  if (t && t.matches(':focus-visible')) showTip(t);
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && !tip.hidden) hideTip();
});
window.addEventListener(
  'scroll',
  function () {
    if (!tip.hidden) hideTip();
  },
  { passive: true }
);
