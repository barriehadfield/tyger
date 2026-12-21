// Phone menu: opens from the burger, closes on any link.
// mobile menu
var nav = document.querySelector('nav.side');
document.getElementById('menu').onclick = function () {
  nav.classList.toggle('open');
};
nav.addEventListener('click', function (e) {
  if (e.target.closest('a')) nav.classList.remove('open');
}); // also when the tap lands on a name or icon inside the link
