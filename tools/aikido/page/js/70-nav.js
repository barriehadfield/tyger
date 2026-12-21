// Highlights the current section in the side menu; back-to-top button.
// active nav item
var links = {};
document.querySelectorAll('nav.side a').forEach(function (a) {
  links[a.getAttribute('href').slice(1)] = a;
});
var heads = [].slice.call(document.querySelectorAll('main h2[id], main section[id]'));
var io = new IntersectionObserver(
  function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting) {
        var a = links[e.target.id];
        if (a) {
          document.querySelectorAll('nav.side a.act').forEach(function (x) {
            x.classList.remove('act');
          });
          a.classList.add('act');
        }
      }
    });
  },
  { rootMargin: '-60px 0px -70% 0px' }
);
heads.forEach(function (h) {
  io.observe(h);
});
document.getElementById('totop').onclick = function () {
  window.scrollTo(0, 0);
};
