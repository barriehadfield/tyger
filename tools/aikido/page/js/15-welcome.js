// Welcome (#welcome, page/welcome.html): one screen. What the site is and the terms (the syllabus is chosen on the
// Syllabus tab: js/10-view.js). On a first visit Start needs the
// tick, and Esc can't skip it. aikido-welcome holds the version accepted. Raise WELCOME to show it to everyone again
// (new terms, or a "what's new"). About › Terms of use reopens it; once accepted it can simply be closed (✕ or Esc).
var welcome = (function () {
  var WELCOME = 2,
    dlg = document.getElementById('welcome');
  if (!dlg || !dlg.showModal) return { open: function () {} };
  var done = false,
    ok = dlg.querySelector('#wl-ok'),
    start = dlg.querySelector('.wz-next'),
    body = dlg.querySelector('.wz-body'),
    xbtn = dlg.querySelector('.wz-x');
  function accepted() {
    return done || (+store.get('aikido-welcome') || 0) >= WELCOME;
  }
  function paint() {
    start.disabled = !ok.checked;
    xbtn.hidden = !accepted();
  }
  start.addEventListener('click', function () {
    if (start.disabled) return;
    done = true; // also for this visit, in case storage is blocked
    store.set('aikido-welcome', String(WELCOME));
    dlg.close();
  });
  ok.addEventListener('change', paint);
  xbtn.addEventListener('click', function () {
    if (accepted()) dlg.close();
  });
  // Esc can't skip it on a first visit
  // (Chrome lets a second Esc close it anyway, so if it closes unaccepted, open it again at once)
  dlg.addEventListener('cancel', function (e) {
    if (!accepted()) e.preventDefault();
  });
  dlg.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !accepted()) e.preventDefault();
  });
  dlg.addEventListener('close', function () {
    if (!accepted()) dlg.showModal();
  });
  function open() {
    ok.checked = accepted();
    if (!dlg.open) dlg.showModal();
    paint();
    body.scrollTop = 0;
  }
  if (!accepted()) open();
  [].forEach.call(document.querySelectorAll('.wl-again'), function (b) {
    b.addEventListener('click', open);
  });
  return { open: open };
})();
