// Welcome (#welcome, page/welcome.html): a three-step wizard. 1 what the library does (scrolls; live demos,
// js/16-welcome-demos.js), 2 which syllabus: TAE, Kai or none (both only if already chosen on the Syllabus tab) (setView, js/10-view.js), 3 the terms.
// On a first visit it must be finished: Next needs a choice on step 2 and the terms ticked on step 3, and Esc can't skip it.
// aikido-welcome holds the version accepted. Raise WELCOME to show it to everyone again (new terms, or later a "what's new").
// About › Terms reopens it at step 1 with the current choice; once accepted it can simply be closed (✕ or Esc).
var welcome = (function () {
  var WELCOME = 1,
    dlg = document.getElementById('welcome');
  if (!dlg || !dlg.showModal) return { open: function () {} };
  var done = false,
    step = 0,
    ok = dlg.querySelector('#wl-ok'),
    next = dlg.querySelector('.wz-next'),
    back = dlg.querySelector('.wz-back'),
    hint = dlg.querySelector('.wz-hint'),
    body = dlg.querySelector('.wz-body'),
    pages = [].slice.call(dlg.querySelectorAll('.wz-page')),
    steps = [].slice.call(dlg.querySelectorAll('.wz-steps li')),
    picks = [].slice.call(dlg.querySelectorAll('.wz-opts input')),
    xbtn = dlg.querySelector('.wz-x'),
    tabSyl = dlg.querySelector('.wz-tabs .syl'),
    pt = dlg.querySelector('.wz-pt'),
    cue = dlg.querySelector('.wz-cue');
  // step 1 scrolls, which isn't obvious on landing: a cue at the bottom until the visitor scrolls; clicking it moves
  // down to the next feature
  function cueOff() {
    cue.classList.toggle('off', body.scrollTop > 40);
  }
  body.addEventListener('scroll', cueOff, { passive: true });
  cue.querySelector('button').addEventListener('click', function () {
    var top = body.getBoundingClientRect().top;
    var f = [].slice.call(dlg.querySelectorAll('.wz-feat')).filter(function (x) {
      return x.getBoundingClientRect().top - top > 40;
    })[0];
    body.scrollTo({ top: f ? body.scrollTop + f.getBoundingClientRect().top - top - 20 : body.scrollHeight });
  });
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
  function can() {
    return step === 1 ? !!choice() : step === 2 ? ok.checked : true;
  }
  function paint() {
    pages.forEach(function (p, i) {
      p.hidden = i !== step;
    });
    steps.forEach(function (li, i) {
      li.classList.toggle('on', i === step);
      li.classList.toggle('done', i < step);
    });
    back.hidden = step === 0;
    next.textContent = step === 2 ? 'Start exploring' : 'Next';
    next.disabled = !can();
    hint.textContent =
      step === 0
        ? 'Scroll down to see what it does'
        : step === 1
          ? choice()
            ? ''
            : 'Choose a syllabus, or none'
          : ok.checked
            ? 'You’ll see this once. It’s always in About › Terms.'
            : 'Tick to accept the terms';
    xbtn.hidden = !accepted();
    var c = choice();
    tabSyl.classList.toggle('gone', c === 'none');
    pt.innerHTML =
      c === 'none'
        ? 'No Syllabus tab: <b>Techniques</b> and <b>Progress</b> cover everything.'
        : c === 'both'
          ? 'The Syllabus tab shows both, as you have it now.'
          : c === 'iw'
            ? 'The Syllabus tab shows the <b>Traditional Aikido Europe</b> grades, 6th kyu to Dan.'
            : c === 'kai'
              ? 'The Syllabus tab shows the <b>Takemusu Aikido Kai</b> grades, 7th kyu to 1st kyu.'
              : 'Choose one to carry on.';
  }
  function go(s) {
    step = s;
    paint();
    body.scrollTop = 0;
    cueOff();
    body.focus({ preventScroll: true });
  }
  next.addEventListener('click', function () {
    if (!can()) return;
    if (step < 2) return go(step + 1);
    done = true; // also for this visit, in case storage is blocked
    store.set('aikido-welcome', String(WELCOME));
    setView(choice()); // sets the Syllabus tab's checkboxes too, or hides the tab
    dlg.close();
  });
  back.addEventListener('click', function () {
    if (step > 0) go(step - 1);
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
      b.checked = b.value === 'none' ? v === 'none' : v === 'both' || v === b.value;
    });
    if (!dlg.open) dlg.showModal();
    go(0);
    wzDemos(dlg);
  }
  if (!accepted()) open();
  [].forEach.call(document.querySelectorAll('.wl-again'), function (b) {
    b.addEventListener('click', open);
  });
  return { open: open };
})();
