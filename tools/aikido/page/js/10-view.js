// The Style dropdown (Both / Iwama / Kai): which style's columns and videos show, remembered per browser.
var styleSel = document.getElementById('style');
function setView(v) {
  if (['both', 'iw', 'kai'].indexOf(v) < 0) v = 'both';
  document.body.classList.remove('only-iw', 'only-kai');
  if (v !== 'both') document.body.classList.add('only-' + v);
  styleSel.value = v;
  styleSel.dataset.v = v;
  store.set('aikido-view', v);
}
styleSel.onchange = function () {
  setView(styleSel.value);
};
// a new visitor sees Iwama only (Barrie's main path); Both and Kai are a choice away
setView(store.get('aikido-view') || 'iw');
