// Which syllabuses the Syllabus tab shows: the checkboxes at its top (syllabus.py picker()). Only that tab changes;
// the Techniques tab, videos, search and Progress always show every style. At least one stays ticked.
// Stored as before in aikido-view: 'both', 'iw' or 'kai'. A new visitor gets the Iwama (TAE) syllabus.
var sylPick = [].slice.call(document.querySelectorAll('.syl-pick input'));
function setView(v) {
  if (['both', 'iw', 'kai'].indexOf(v) < 0) v = 'both';
  document.body.classList.remove('only-iw', 'only-kai');
  if (v !== 'both') document.body.classList.add('only-' + v);
  sylPick.forEach(function (b) {
    b.checked = v === 'both' || v === b.value;
  });
  store.set('aikido-view', v);
}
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
