// Welcome dialog (#welcome, page/welcome.html): on a first visit it must be accepted (tick the terms, Proceed).
// aikido-welcome holds the version accepted. Raise WELCOME to show it to everyone again (new terms, or later a "what's new").
// Help › About reopens it; once accepted it can simply be closed.
var welcome = (function () {
  var WELCOME = 1,
    dlg = document.getElementById('welcome');
  if (!dlg || !dlg.showModal) return { open: function () {} };
  var done = false,
    ok = dlg.querySelector('#wl-ok'),
    go = dlg.querySelector('.wl-go');
  function accepted() {
    return done || (+store.get('aikido-welcome') || 0) >= WELCOME;
  }
  function sync() {
    go.disabled = !ok.checked;
  }
  ok.addEventListener('change', sync);
  go.addEventListener('click', function () {
    done = true; // also for this visit, in case storage is blocked
    store.set('aikido-welcome', String(WELCOME));
    dlg.close();
  });
  // Esc can't skip the terms on a first visit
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
  dlg.querySelector('.wl-fb').addEventListener('click', function () {
    if (accepted()) dlg.close();
  });
  function open() {
    ok.checked = accepted();
    sync();
    if (!dlg.open) dlg.showModal();
    dlg.querySelector('.wl-scroll').scrollTop = 0;
  }
  if (!accepted()) open();
  [].forEach.call(document.querySelectorAll('.wl-again'), function (b) {
    b.addEventListener('click', open);
  });
  return { open: open };
})();
