// Phone menu: opens from the burger, closes on any link.
// mobile menu
var nav = document.querySelector('nav.side');
// the menu is part of the Techniques tab: from Syllabus, Progress or About it switches there first (48-syllabus.js)
document.getElementById('menu').onclick = function () {
  if (typeof TAB !== 'undefined' && TAB !== 'lib') {
    goTab('lib');
    return nav.classList.add('open');
  }
  nav.classList.toggle('open');
};
nav.addEventListener('click', function (e) {
  if (e.target.closest('a')) nav.classList.remove('open');
}); // also when the tap lands on a name or icon inside the link
