// Welcome dialog (#welcome, page/welcome.html): on a first visit it must be accepted (choose a syllabus, tick the terms, Proceed).
// Proceed saves the syllabus choice through setView() (js/10-view.js), as if chosen on the Syllabus tab.
// aikido-welcome holds the version accepted. Raise WELCOME to show it to everyone again (new terms, or later a "what's new").
// Help › About reopens it; once accepted it can simply be closed.
var welcome = (function () {
  var WELCOME = 1,
    dlg = document.getElementById('welcome');
  if (!dlg || !dlg.showModal) return { open: function () {} };
  var done = false,
    ok = dlg.querySelector('#wl-ok'),
    go = dlg.querySelector('.wl-go'),
    need = dlg.querySelector('.wl-need'),
    picks = [].slice.call(dlg.querySelectorAll('.wl-pick input'));
  function accepted() {
    return done || (+store.get('aikido-welcome') || 0) >= WELCOME;
  }
  // the syllabus choice: the ticked ones, as an aikido-view value ('both', 'iw', 'kai'), or '' for none
  function choice() {
    var on = picks.filter(function (b) {
      return b.checked;
    });
    return on.length > 1 ? 'both' : on.length ? on[0].value : '';
  }
  function sync() {
    var p = choice();
    go.disabled = !(ok.checked && p);
    need.textContent =
      !p && !ok.checked
        ? 'Choose a syllabus and accept the terms to continue.'
        : !p
          ? 'Choose a syllabus to continue.'
          : !ok.checked
            ? 'Accept the terms to continue.'
            : 'You’ll see this once. It’s always in Help › About.';
  }
  ok.addEventListener('change', sync);
  picks.forEach(function (b) {
    b.addEventListener('change', sync);
  });
  go.addEventListener('click', function () {
    done = true; // also for this visit, in case storage is blocked
    store.set('aikido-welcome', String(WELCOME));
    setView(choice()); // sets the Syllabus tab's checkboxes too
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
    // first visit: nothing ticked, so everyone chooses; reopened later: the current choice
    var v = accepted() ? store.get('aikido-view') || 'iw' : '';
    picks.forEach(function (b) {
      b.checked = v === 'both' || v === b.value;
    });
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
