(() => {
  'use strict';

  const A = globalThis.Astrid;
  const accents = [
    ['Violett', '#6854df'], ['Blau', '#2266d3'], ['Petrol', '#0a8279'],
    ['Grün', '#38843a'], ['Orange', '#c05a1d'], ['Pink', '#c33c76']
  ];

  function element(tag, classes, ...content) {
    const node = document.createElement(tag);
    if (classes) node.className = classes;
    node.append(...content);
    return node;
  }

  function button(classes, label, action, icon) {
    const control = element('button', classes);
    control.type = 'button';
    if (icon) control.append(A.icon(icon, 16));
    if (label) control.append(label);
    control.addEventListener('click', action);
    return control;
  }

  function group(classes, label) {
    const container = element('div', classes);
    container.setAttribute('role', 'radiogroup');
    container.setAttribute('aria-label', label);
    return container;
  }

  // Keep the controls mounted during storage updates so a drag or keystroke
  // is never interrupted by a write from the page or another tab.
  function mount(container, { close } = {}) {
    const { store } = A;
    const controls = [];
    const root = element('section', 'astrid-settings');
    root.lang = 'de';
    const notice = element('p', 'as-notice');
    notice.setAttribute('role', 'alert');

    async function update(patch) {
      notice.textContent = '';
      try {
        await store.update(patch);
      } catch {
        render();
        notice.textContent = 'Änderung konnte nicht gespeichert werden. Versuche es erneut.';
      }
    }

    function input(type, key, label) {
      const field = element('input');
      field.type = type;
      field.name = key;
      field.setAttribute('aria-label', label);
      field.addEventListener(type === 'range' ? 'input' : 'change', () => {
        if (type === 'range') update({ [key]: field.valueAsNumber });
        else if (type === 'checkbox') update({ [key]: field.checked });
        else if (field.value === 'sidebar') update({ layout: 'sidebar', focus: false });
        else update({ [key]: field.value });
      });
      controls.push(field);
      return field;
    }

    function slider(key, title) {
      const [min, max] = store.limits[key];
      const field = input('range', key, title);
      field.min = min;
      field.max = max;
      return element('label', 'as-slider', title, field, element('span', 'as-value'));
    }

    function toggle(key, title, icon) {
      const field = input('checkbox', key, title);
      field.setAttribute('role', 'switch');
      return element('label', 'as-toggle', A.icon(icon, 17), title, field);
    }

    const heading = element('h2', '', 'Astrid', element('span', '', 'Einstellungen'));
    const header = element('header', 'as-header', A.logo(28), heading);
    if (close) {
      const exit = button('as-close', '', () => close(), 'x');
      exit.setAttribute('aria-label', 'Einstellungen schließen');
      header.append(exit);
    }

    const choices = group('as-layout', 'Layout');
    for (const [mode, title] of [['sidebar', 'Sidebar Only'], ['full', 'Full Experience']]) {
      const field = input('radio', 'layout', title);
      field.value = mode;
      const preview = element('span', 'as-preview', element('i'), element('i'), element('i'));
      preview.setAttribute('aria-hidden', 'true');
      choices.append(element('label', 'as-option', field, preview, title));
    }
    const hint = element('p', 'as-hint');
    hint.setAttribute('aria-live', 'polite');

    const palette = group('as-palette', 'Akzentfarbe');
    for (const [name, hex] of accents) {
      const field = input('radio', 'accent', name);
      field.value = hex;
      const swatch = element('label', 'as-swatch', field, A.icon('check', 14));
      swatch.title = name;
      swatch.style.setProperty('--swatch', hex);
      palette.append(swatch);
    }

    const panel = element('div', 'as-panel',
      choices, hint,
      slider('chatWidth', 'Chatbreite'),
      slider('sidebarWidth', 'Sidebar-Breite'),
      slider('fontSize', 'Schriftgröße'),
      element('div', 'as-colors', 'Akzentfarbe', palette),
      element('div', 'as-toggles',
        toggle('compact', 'Kompakter Modus', 'rows-3'),
        toggle('focus', 'Fokusmodus', 'focus'),
        toggle('animations', 'Animationen', 'sparkles')
      ),
      button('as-restore', 'Originaldesign wiederherstellen', () => update({ enabled: false }), 'rotate-ccw')
    );
    const paused = element('div', 'as-paused',
      element('p', '', 'Das Originaldesign von ChatGPT ist aktiv. Deine Astrid-Einstellungen bleiben erhalten.'),
      button('as-enable', 'Astrid aktivieren', () => update({ enabled: true }))
    );
    const footer = element('footer', 'as-footer', 'Lokal gespeichert', ' · ', 'v' + chrome.runtime.getManifest().version);
    root.append(header, panel, paused, notice, footer);
    container.append(root);

    function render() {
      const s = store.settings;
      const sidebarOnly = s.layout === 'sidebar';
      root.style.setProperty('--as-accent', s.accent);
      root.dataset.motion = String(s.animations);
      panel.hidden = !s.enabled;
      paused.hidden = s.enabled;
      const description = sidebarOnly
        ? 'Der Chat behält das Originaldesign von ChatGPT.'
        : 'Chat und Eingabefeld werden mittig ausgerichtet.';
      if (hint.textContent !== description) hint.textContent = description;
      for (const field of controls) {
        const value = s[field.name];
        if (field.type === 'radio') field.checked = value === field.value;
        if (field.type === 'checkbox') field.checked = value;
        if (field.type === 'range') {
          field.value = value;
          field.setAttribute('aria-valuetext', value + ' Pixel');
          field.nextElementSibling.textContent = value + ' px';
          const progress = (value - field.min) / (field.max - field.min);
          field.style.setProperty('--progress', progress * 100 + '%');
        }
        field.disabled = sidebarOnly && ['chatWidth', 'fontSize', 'focus'].includes(field.name);
      }
    }
    render();
    const unsubscribe = store.subscribe(render);
    return () => {
      unsubscribe();
      root.remove();
    };
  }

  A.settings = { mount };
})();
