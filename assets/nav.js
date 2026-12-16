document.querySelectorAll('.nav').forEach(function (nav) {
  const toggle = nav.querySelector('.menu-toggle');
  function showMenu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  }
  toggle.addEventListener('click', function () {
    showMenu(!nav.classList.contains('is-open'));
  });
  document.addEventListener('click', function (event) {
    if (!toggle.contains(event.target)) showMenu(false);
  });
  nav.addEventListener('focusout', function (event) {
    if (event.relatedTarget && !nav.contains(event.relatedTarget)) showMenu(false);
  });
  nav.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      showMenu(false);
      toggle.focus();
    }
  });
});
