// Welcome (#welcome, page/welcome.html): one screen. What the site is, which syllabus (TAE, Kai or none; setView,
// js/10-view.js), and the terms. On a first visit Start needs a choice and the tick, and Esc can't skip it.
// aikido-welcome holds the version accepted. Raise WELCOME to show it to everyone again (new terms, or a "what's new").
// About › Terms of use reopens it with the current choice; once accepted it can simply be closed (✕ or Esc).
var welcome = (function () {
  var WELCOME = 1,
    dlg = document.getElementById('welcome');
  if (!dlg || !dlg.showModal) return { open: function () {} };
  var done = false,
    ok = dlg.querySelector('#wl-ok'),
    start = dlg.querySelector('.wz-next'),
    body = dlg.querySelector('.wz-body'),
    picks = [].slice.call(dlg.querySelectorAll('.wz-opts input')),
    xbtn = dlg.querySelector('.wz-x');
  function accepted() {
    return done || (+store.get('aikido-welcome') || 0) >= WELCOME;
  }
  // the syllabus choice as an aikido-view value ('both', 'iw', 'kai', 'none'), or '' if nothing is ticked
  function choice() {
    var on = picks.filter(function (b) {
      return b.checked;
    });
    if (!on.length) return '';
    if (on[0].value === 'none') return 'none';
    return on.length > 1 ? 'both' : on[0].value;
  }
  function paint() {
    start.disabled = !(choice() && ok.checked);
    xbtn.hidden = !accepted();
  }
  start.addEventListener('click', function () {
    if (start.disabled) return;
    done = true; // also for this visit, in case storage is blocked
    store.set('aikido-welcome', String(WELCOME));
    setView(choice()); // sets the Syllabus tab's checkboxes too, or hides the tab
    dlg.close();
  });
  ok.addEventListener('change', paint);
  // one choice: ticking one clears the others (the Syllabus tab can still show both, but the welcome doesn't offer it;
  // someone reopening it with both on sees both ticked until they choose)
  picks.forEach(function (b) {
    b.addEventListener('change', function () {
      if (b.checked)
        picks.forEach(function (x) {
          if (x !== b) x.checked = false;
        });
      paint();
    });
  });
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
    // first visit: nothing ticked, so everyone chooses; reopened later: the current choice
    var v = accepted() ? store.get('aikido-view') || 'iw' : '';
    picks.forEach(function (b) {
      b.checked = b.value === 'none' ? v === 'none' : v === 'both' || v === b.value;
    });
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
