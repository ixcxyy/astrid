(() => {
  'use strict';
  const {icon} = Astrid;
  function el(tag, classes, ...items) {
    const node = document.createElement(tag);
    if (classes) node.className = classes;
    node.append(...items);
    return node;
  }
  function label(node, text) {
    node.title = text;
    node.setAttribute('aria-label', text);
    return node;
  }
  const host = el('div');
  host.id = 'astrid-root';
  const shadow = host.attachShadow({mode:'closed'});
  const root = el('div', 'astrid');
  root.lang = 'de';
  root.dir = 'ltr';
  // Load both sheets before docking so the original page stays usable even if loading fails.
  const ready = Promise.all(['content/sidebar.css', 'shared/settings.css'].map(file =>
    new Promise((resolve, reject) => {
      const link = el('link');
      link.rel = 'stylesheet';
      link.href = chrome.runtime.getURL(file);
      link.onload = resolve;
      link.onerror = reject;
      shadow.append(link);
    })
  ));
  shadow.append(root);
  document.documentElement.append(host);

  const toast = el('div', 'toast');
  toast.setAttribute('role','status');
  toast.hidden = true;
  root.append(toast);
  let timer;
  function notify(message) {
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { toast.hidden = true; }, 5400);
  }
  function guard(fn) {
    return async event => {
      try { await fn(event); }
      catch (error) {
        const message = error.message || '';
        const warning = /^([A-ZÄÖÜ].*)/.test(message) && !/chrome|context|extension|quota|undefined/i.test(message)
          ? message : 'Aktion fehlgeschlagen. Prüfe den Speicherplatz oder lade ChatGPT neu.';
        const display = current?.querySelector('.warning');
        if (display) display.textContent = warning;
        else notify(warning);
      }
    };
  }
  function button(title, glyph, fn, classes = 'icon', size = 17) {
    const b = label(el('button', classes), title);
    b.type = 'button';
    if (glyph) b.append(icon(glyph, size));
    b.addEventListener('click', guard(fn));
    return b;
  }
  function action(title, glyph, fn, classes = 'action') {
    const b = button(title, glyph, fn, classes);
    b.append(el('span', 'truncate', title));
    return b;
  }

  let current, cleanup;
  function close() {
    if (!current) return;
    const dialog = current;
    current = null;
    dialog.close();
    cleanup?.();
    cleanup = null;
    dialog.remove();
  }
  function open(classes, name) {
    close();
    const dialog = el('dialog', classes);
    current = dialog;
    dialog.setAttribute('aria-label', name);
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close();
    });
    root.append(dialog);
    return dialog;
  }
  function modal(title, content, submit, save, danger = false) {
    const dialog = open('modal', title);
    const header = el('div', 'heading', el('h2','', title), button('Schließen','x', close));
    const form = el('form','fields',content,el('div','warning'));
    if (submit) {
      const ok = el('button', danger ? 'danger primary' : 'primary', submit);
      ok.type = 'submit';
      form.append(el('div', 'buttons', action('Abbrechen', null, close, 'cancel'), ok));
      form.addEventListener('submit', guard(async event => {
        event.preventDefault();
        if (ok.disabled) return;
        ok.disabled = true;
        try {
          await save();
          if (current === dialog) close();
        } finally { ok.disabled = false; }
      }));
    } else {
      form.addEventListener('submit', e => e.preventDefault());
    }
    dialog.append(header, form);
    dialog.showModal();
    const first = form.querySelector('input:not([type=file]), textarea');
    if (first) { first.focus(); first.select(); }
    return dialog;
  }
  function preferences() {
    const dialog = open('preferences', 'Astrid – Einstellungen');
    cleanup = Astrid.settings.mount(dialog, {close});
    dialog.showModal();
  }
  function menu(anchor, title, rows) {
    const box = anchor instanceof Element ? anchor.getBoundingClientRect() : anchor;
    const dialog = open('menu', title);
    dialog.append(el('div','menu-heading truncate', title));
    for (const row of rows.filter(Boolean)) {
      if (row === '-') { dialog.append(el('hr')); continue; }
      const [glyph, text, run, variant = ''] = row;
      const b = action(text, glyph, () => { close(); return run(); }, 'action ' + variant);
      dialog.append(b);
    }
    dialog.addEventListener('keydown', e => {
      const keys = ['ArrowUp', 'ArrowDown', 'Home', 'End'];
      if (!keys.includes(e.key) || e.altKey || e.ctrlKey) return;
      const buttons = [...dialog.querySelectorAll('button')];
      const i = buttons.indexOf(shadow.activeElement);
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1
        : (i + (e.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length;
      e.preventDefault();
      buttons[next].focus();
    });
    dialog.showModal();
    const r = dialog.getBoundingClientRect();
    dialog.style.left = Math.max(8, Math.min(box.left, innerWidth - r.width - 8)) + 'px';
    dialog.style.top = Math.max(8, Math.min(box.bottom + 5, innerHeight - r.height - 8)) + 'px';
  }
  function context(node, openMenu) {
    node.addEventListener('contextmenu', event => {
      event.preventDefault();
      event.stopPropagation();
      openMenu({left:event.clientX, bottom:event.clientY});
    });
  }
  function field(text, hint) {
    const input = el('input', 'field');
    input.type = 'text';
    input.value = text;
    input.placeholder = hint;
    input.setAttribute('aria-label', hint);
    input.maxLength = 140;
    input.autocomplete = 'off';
    return input;
  }
  Astrid.ui = {
    host, shadow, root, ready, notify, guard, el, label, button, action, field,
    modal, menu, close, preferences, context, get dialog() { return current; }
  };
})();
