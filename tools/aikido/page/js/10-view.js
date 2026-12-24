// Which syllabuses the Syllabus tab shows: the checkboxes at its top (syllabus.py picker()). Only that tab changes;
// the Techniques tab, videos, search and Progress always show every style. At least one stays ticked.
// Stored as before in aikido-view: 'both', 'iw' or 'kai', or 'none' (no syllabus: the Syllabus tab is hidden, body.no-syl;
// chosen in the welcome or in Help). A new visitor gets the Iwama (TAE) syllabus.
var sylPick = [].slice.call(document.querySelectorAll('.syl-pick input'));
function setView(v) {
  if (['both', 'iw', 'kai', 'none'].indexOf(v) < 0) v = 'both';
  document.body.classList.remove('only-iw', 'only-kai', 'no-syl');
  if (v === 'none') document.body.classList.add('no-syl');
  else if (v !== 'both') document.body.classList.add('only-' + v);
  sylPick.forEach(function (b) {
    b.checked = v === 'both' || v === b.value;
  });
  store.set('aikido-view', v);
  if (v === 'none') {
    if (store.get('aikido-tab') === 'syl') store.set('aikido-tab', 'lib');
    if (typeof TAB !== 'undefined' && TAB === 'syl') showTab('lib');
  }
  paintHelpSyl(v);
}
// Help › Choosing a syllabus: the same choice, so the Syllabus tab can be brought back after choosing none
var helpSyl = [].slice.call(document.querySelectorAll('.help-syl input'));
function paintHelpSyl(v) {
  (helpSyl || []).forEach(function (b) {
    b.checked = b.value === 'none' ? v === 'none' : v === 'both' || v === b.value;
  });
}
helpSyl.forEach(function (b) {
  b.onchange = function () {
    if (b.value === 'none') return setView(b.checked ? 'none' : 'iw');
    var on = helpSyl.filter(function (x) {
      return x.value !== 'none' && x.checked;
    });
    setView(on.length > 1 ? 'both' : on.length ? on[0].value : 'none');
  };
});
sylPick.forEach(function (b) {
  b.onchange = function () {
    var on = sylPick.filter(function (x) {
      return x.checked;
    });
    if (!on.length) b.checked = true; // never none
    on = sylPick.filter(function (x) {
      return x.checked;
    });
    setView(on.length > 1 ? 'both' : on[0].value);
  };
});
setView(store.get('aikido-view') || 'iw');
