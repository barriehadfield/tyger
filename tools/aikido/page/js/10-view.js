// Which syllabuses the Syllabus tab shows: the checkboxes at its top (syllabus.py picker()). Only that tab changes;
// the Techniques tab, videos, search and Progress always show every style. At least one stays ticked.
// Stored as before in aikido-view: 'both', 'iw' or 'kai', or 'none' (no syllabus: the Syllabus tab is hidden, body.no-syl;
// chosen in About). Unset (a new visitor, or every box unticked) shows the tab's empty state (body.syl-unset,
// .syl-empty in syllabus.py), where the visitor picks one.
var sylPick = [].slice.call(document.querySelectorAll('.syl-pick input'));
function setView(v) {
  if (['both', 'iw', 'kai', 'none', ''].indexOf(v) < 0) v = 'both';
  document.body.classList.remove('only-iw', 'only-kai', 'no-syl', 'syl-unset');
  if (v === '') document.body.classList.add('syl-unset');
  else if (v === 'none') document.body.classList.add('no-syl');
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
    if (b.value === 'none') return setView(b.checked ? 'none' : '');
    var on = helpSyl.filter(function (x) {
      return x.value !== 'none' && x.checked;
    });
    setView(on.length > 1 ? 'both' : on.length ? on[0].value : '');
  };
});
// the empty state's buttons
[].forEach.call(document.querySelectorAll('.syl-empty button[data-v]'), function (b) {
  b.onclick = function () {
    setView(b.getAttribute('data-v'));
  };
});
sylPick.forEach(function (b) {
  b.onchange = function () {
    var on = sylPick.filter(function (x) {
      return x.checked;
    });
    setView(on.length > 1 ? 'both' : on.length ? on[0].value : ''); // none ticked: the empty state
  };
});
setView(store.get('aikido-view') || '');
