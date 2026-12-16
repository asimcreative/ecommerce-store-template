// Runs in <head> before the page paints, so there is no flash of the wrong
// theme. Keep it a classic script (not a module) and keep it tiny.
(function () {
  var root = document.documentElement;
  var pref = null;
  try {
    pref = localStorage.getItem('sitara-theme');
  } catch (error) {
    // Storage can be blocked (private mode, strict settings). Follow the system theme.
  }
  var dark = pref ? pref === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  root.classList.add('js');
})();
