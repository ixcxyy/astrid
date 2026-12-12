(() => {
  'use strict';

  const { store, settings } = globalThis.Astrid;
  const main = document.querySelector('main');
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    document.body.dataset.theme = scheme.matches ? 'dark' : 'light';
  }
  applyTheme();
  scheme.addEventListener('change', applyTheme);

  store.ready.then(() => settings.mount(main)).catch(error => {
    console.error('Astrid', error);
    main.textContent = 'Einstellungen konnten nicht geladen werden. Öffne das Popup erneut.';
  });
})();
