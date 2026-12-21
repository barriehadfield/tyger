// Both / Iwama / Kai column switch, remembered per browser.
// column toggle
var seg = document.querySelectorAll('.seg button');
function setView(v) {
  document.body.classList.remove('only-iw', 'only-kai');
  if (v !== 'both') document.body.classList.add('only-' + v);
  seg.forEach(function (b) {
    b.classList.toggle('on', b.dataset.v === v);
  });
  store.set('aikido-view', v);
}
seg.forEach(function (b) {
  b.onclick = function () {
    setView(b.dataset.v);
  };
});
setView(store.get('aikido-view') || 'both');
