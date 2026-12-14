/* The hub reads the same theme key as the four games and applies it before
   the first paint. The toggle lives in hub.js. */
(() => {
  try {
    document.documentElement.dataset.theme = localStorage.getItem('quenbly.theme.v1') === 'light' ? 'light' : 'dark';
  } catch (error) {
    document.documentElement.dataset.theme = 'dark';
  }
})();
