// All knowledge of ChatGPT's DOM lives here. No private API, tokens or message bodies.
(() => {
  'use strict';
  const A = globalThis.Astrid ??= {};
  const html = document.documentElement;
  const darkMode = matchMedia('(prefers-color-scheme: dark)');
  const sidebarSelector = [
    '#stage-slideover-sidebar', '#sidebar', '[data-testid="sidebar"]', '[data-app-shell-sidebar]',
    '[data-sidebar-nav-list]', 'nav[aria-label*="chat history" i]', 'nav[aria-label*="Chatverlauf" i]'
  ].join(',');
  const chatBody = '[data-testid^="conversation-turn-"], [data-message-author-role], [data-turn-id], .markdown';
  const composer = '#prompt-textarea, [data-chatgpt-composer] [contenteditable="true"], form[data-type="unified-composer"] textarea';
  const quiet = chatBody + ', #prompt-textarea, [data-chatgpt-composer], #astrid-root';
  const links = 'a[href*="/c/"], a[href*="/g/g-p-"], a[href*="/project/"]';
  const text = s => s?.replace(/\s+/g, ' ').trim() || '';
  const mainPane = () => document.querySelector('main') || document.querySelector('[role="main"], [data-app-shell-main-pane]');
  function available() {
    // Login, verification and static pages share the same origin. Wait for the app shell.
    if (/^\/(?:auth|api|backend-api|share|codex)(?:\/|$)/.test(location.pathname)) return false;
    return !!(sidebar() || document.querySelector(composer + ', [data-chatgpt-composer], [data-testid^="conversation-turn-"]'));
  }
  function isDark() {
    const theme = html.dataset.theme;
    return html.classList.contains('dark') || theme === 'dark'
      || (!html.classList.contains('light') && theme !== 'light' && darkMode.matches);
  }

  function sidebar() {
    const side = document.querySelector(sidebarSelector);
    if (side && !side.closest(quiet) && !side.querySelector('main, [role="main"]')) {
      return side.closest('aside, [data-app-shell-sidebar]') || side.closest('nav') || side;
    }
    return [...document.querySelectorAll('nav,aside')].find(el =>
      !el.closest('main, [role="main"], article') && el.querySelector(links)
    );
  }

  // A project URL often ends in a mutable name slug. Keep IDs stable across a rename.
  function route(value) {
    let url;
    try { url = new URL(value, location.origin); } catch { return {}; }
    if (url.origin !== location.origin || url.username || url.password) return {};
    const path = url.pathname.replace(/\/$/, '') || '/';
    const chatId = path.match(/^(?:\/g\/[^/]+|\/project\/[^/]+)?\/c\/([\w-]+)$/)?.[1];
    const key = path.match(/^\/g\/(g-p-[^/]+)(?:\/project|\/c\/[\w-]+)?$/)?.[1];
    const projectId = key?.match(/^g-p-(?:[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}|[\da-f]{32})(?=-|$)/i)?.[0]
      || key || path.match(/^\/project\/([\w-]+)(?:\/c\/[\w-]+)?$/)?.[1];
    return { chatId, projectId, path };
  }

  function rowDate(link) {
    const row = link.closest('li, [role="listitem"]') || link;
    const stamp = link.dataset.updatedAt || link.querySelector('time[datetime]')?.dateTime
      || row.dataset.updatedAt || row.querySelector('time[datetime]')?.dateTime
      || link.dataset.createdAt || row.dataset.createdAt;
    if (!stamp) return undefined;
    const ms = /^\d{10}(\d{3})?$/.test(stamp) ? Number(stamp) * (stamp.length === 10 ? 1000 : 1) : Date.parse(stamp);
    return Number.isFinite(ms) ? ms : undefined;
  }

  function titleOf(link) {
    const label = link.querySelector('[data-testid$="title"], .truncate, [dir="auto"]');
    if (label && text(label.textContent)) return text(label.textContent);
    const copy = link.cloneNode(true);
    copy.querySelectorAll('svg,button,[role="button"],[aria-hidden="true"],.sr-only,time').forEach(el => el.remove());
    return text(copy.textContent) || text(link.title || link.getAttribute('aria-label'));
  }

  function historyLinks() {
    const side = sidebar();
    const items = side ? [...side.querySelectorAll(links)] : [];
    // On the project overview ChatGPT may render additional chats only in the main pane.
    const here = route(location.href);
    if (here.projectId && !here.chatId) {
      mainPane()?.querySelectorAll(links).forEach(link => {
        if (!link.closest(quiet) && !side?.contains(link)) items.push(link);
      });
    }
    return { side, here, items };
  }

  function scan() {
    const { side, here, items } = historyLinks();
    const projects = new Map(), chats = new Map();
    for (const link of items) {
      const { chatId, projectId, path } = route(link.href);
      if (!chatId && !projectId) continue;
      const title = titleOf(link);
      if (!title) continue;
      if (!chatId) {
        if (!projects.has(projectId)) projects.set(projectId, { id: projectId, title, url: path });
        continue;
      }
      const existing = chats.get(chatId);
      const container = link.closest('[data-project-id], li:has(> a[href$="/project"])');
      const folder = container?.querySelector(':scope > a[href$="/project"]');
      const parent = projectId || container?.dataset.projectId || (folder && route(folder.href).projectId)
        || (!side?.contains(link) && here.projectId) || existing?.projectId;
      chats.set(chatId, {
        id: chatId, title, url: path, projectId: parent,
        date: rowDate(link) ?? existing?.date
      });
    }
    return {
      chats: [...chats.values()], projects: [...projects.values()], currentId: here.chatId,
      currentProjectId: here.projectId || chats.get(here.chatId)?.projectId, dark: isDark()
    };
  }

  let dock, applied;
  function positionSidebar() {
    const side = sidebar();
    const main = mainPane();
    // A native mobile drawer can trap focus. Never make an open modal invisible.
    let panel = side?.closest('dialog, [aria-modal="true"], [role="dialog"]') || side?.contains(main)
      ? undefined : side;
    // Claim the outer column, including wrappers left behind by a collapsed native nav.
    if (panel && main && !main.contains(panel)) {
      while (panel.parentElement && panel.parentElement !== document.body && !panel.parentElement.contains(main)) {
        panel = panel.parentElement;
      }
    }
    if (dock !== panel) {
      dock?.removeAttribute('data-astrid-native');
      dock = panel;
      dock?.setAttribute('data-astrid-native', '');
    }
    const style = dock && getComputedStyle(dock);
    const floating = !style || ['absolute', 'fixed'].includes(style.position) || style.display === 'none';
    html.toggleAttribute('data-astrid-inset', floating);
    html.toggleAttribute('data-astrid-dark', isDark());
  }

  function apply(settings, width) {
    applied = settings.enabled;
    const vars = {
      '--astrid-inset': width + 'px', '--astrid-chat': settings.chatWidth + 'px',
      '--astrid-font': settings.fontSize + 'px', '--astrid-accent': settings.accent
    };
    for (const [name, value] of Object.entries(vars)) {
      if (applied) html.style.setProperty(name, value);
      else html.style.removeProperty(name);
    }
    if (applied) {
      html.dataset.astridLayout = settings.layout;
      html.toggleAttribute('data-astrid-compact', settings.compact);
      html.toggleAttribute('data-astrid-motion', settings.animations);
      positionSidebar();
    } else {
      for (const name of ['layout', 'compact', 'motion', 'inset', 'dark']) html.removeAttribute('data-astrid-' + name);
      dock?.removeAttribute('data-astrid-native');
      dock = undefined;
    }
  }

  function observe(onChange) {
    // Coalesce React commits. Streaming tokens and composer edits do not affect the index.
    let timer;
    const schedule = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = undefined;
        if (applied) positionSidebar();
        onChange();
      }, 100);
    };
    const watcher = new MutationObserver(records => {
      if (records.some(({ target }) => !(target.parentElement?.closest(quiet) || target.matches?.(quiet)))) schedule();
    });
    watcher.observe(document.body, {
      childList: true, subtree: true, characterData: true, attributes: true,
      attributeFilter: ['href', 'datetime', 'data-theme', 'data-updated-at', 'data-created-at']
    });
    watcher.observe(html, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    const controller = new AbortController();
    const opts = { signal: controller.signal };
    window.addEventListener('popstate', schedule, opts);
    window.addEventListener('resize', schedule, opts);
    window.navigation?.addEventListener('currententrychange', schedule, opts);
    darkMode.addEventListener('change', schedule, opts);
    return () => { controller.abort(); watcher.disconnect(); clearTimeout(timer); };
  }

  function navigate(url) {
    const { chatId, projectId, path } = route(url);
    if (!chatId && !projectId && path !== '/') return false;
    const anchor = historyLinks().items.find(link => route(link.href).path === path);
    if (anchor) anchor.click();
    else location.assign(path);
    return true;
  }

  // Direct test IDs first, exact accessible names second. Never click a chat whose
  // user-chosen title happens to be the same as a command.
  const actions = {
    new: ['sidebar-new-chat-button,create-new-chat-button,new-chat-button', /^(new chat|neuer chat)$/i],
    search: ['sidebar-search-button,search-chats-button', /^(search chats|chats durchsuchen|chats suchen)$/i],
    newProject: ['create-project-button,sidebar-new-project-button,new-project-button', /^(new project|create project|neues projekt|projekt erstellen)$/i],
    account: ['accounts-profile-button,profile-button,sidebar-profile-button', /^(open profile menu|profilmenü öffnen|benutzermenü öffnen)$/i],
    files: ['project-add-files-button,project-add-sources-button', /^(add (files|sources)|dateien hinzufügen|quellen hinzufügen)$/i],
    sources: ['project-sources-tab', /^(sources|quellen)$/i],
    instructions: ['project-settings-button,project-instructions-button', /^(project settings|project instructions|edit instructions|add instructions|projekteinstellungen|projektanweisungen|(hinweise|anweisungen) (bearbeiten|hinzufügen))$/i],
    projectMenu: ['project-options-button,project-menu-button', /^(project options|more project options|projektoptionen|weitere projektoptionen)$/i],
    more: ['project-more-button', /^(more options|weitere optionen|mehr optionen)$/i],
    rename: ['rename-chat-menu-item', /^(rename( chat)?|(chat )?umbenennen)$/i],
    remove: ['remove-from-project-menu-item', /^(remove from project|aus (dem )?projekt entfernen)$/i],
    move: ['move-to-project-menu-item', /^(move to project|in (ein )?projekt verschieben)$/i]
  };
  const controls = 'button,[role="button"],[role="menuitem"],[role="tab"],a[href="/"]';
  function command(root, action) {
    if (!root) return;
    const [ids, names] = actions[action];
    const selector = ids.split(',').map(id => '[data-testid="' + id + '"]').join(',');
    const eligible = el => !el.matches(':disabled,[aria-disabled="true"]') &&
      !el.closest(quiet + ',form,[hidden],' + links);
    const direct = root.querySelector(selector);
    if (direct && eligible(direct)) return direct;
    return [...root.querySelectorAll(controls)].find(el => eligible(el) &&
      [el.getAttribute('aria-label'), el.title, el.textContent].some(v => names.test(text(v))));
  }

  async function waitFor(get, timeout = 1000) {
    const end = performance.now() + timeout;
    do {
      const found = get();
      if (found) return found;
      await new Promise(resolve => setTimeout(resolve, 50));
    } while (performance.now() < end);
  }

  const menus = () => [...document.querySelectorAll('[role="menu"]:not([data-state="closed"])')];
  async function openMenu(trigger) {
    if (!trigger || trigger.matches(':disabled,[aria-disabled="true"]')) return;
    const before = new Set(menus());
    const opened = () => {
      const id = trigger.getAttribute('aria-controls');
      return menus().find(el => !before.has(el) && (!id || el.id === id));
    };
    // Radix triggers listen to pointerdown, simpler implementations listen to click.
    if (trigger.matches('[aria-haspopup="menu"]')) {
      trigger.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse', button: 0 }));
      const menu = await waitFor(opened, 150);
      if (menu) return menu;
    }
    if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click();
    return waitFor(opened);
  }

  async function chatAction(action, item, project) {
    const link = historyLinks().items.find(node => route(node.href).chatId === item?.id);
    if (!link || !item?.id) return false;
    const row = link.closest('li, [role="listitem"]') || link.parentElement;
    const options = 'button[aria-haspopup="menu"],[data-testid$="-options"],[data-testid="conversation-options-button"],button[aria-label*="option" i]';
    const trigger = link.querySelector(options) || (row.querySelectorAll('a[href*="/c/"]').length === 1 && row.querySelector(options));
    const menu = await openMenu(trigger);
    const entry = command(menu, action);
    if (!entry) return false;
    entry.click();
    if (action === 'move' && project?.id) {
      // An identically named project may be shared. Only select a machine-identified
      // destination. Otherwise leave the native picker open for the user.
      const picker = await waitFor(() => menus().find(el => el !== menu), 500);
      const destination = [...(picker?.querySelectorAll('[role="menuitem"]') || [])].find(el =>
        el.dataset.projectId === project.id ||
          (el.href && route(el.href).projectId === project.id && !route(el.href).chatId)
      );
      if (destination && !destination.matches('[aria-disabled="true"],:disabled')) destination.click();
    }
    return true;
  }

  async function projectAction(action, item) {
    if (!item?.id || route(item.url).projectId !== item.id || route(item.url).chatId) return false;
    const atProject = () => route(location.href).path === route(item.url).path;
    if (!atProject()) navigate(item.url);
    const main = await waitFor(() => atProject() && mainPane(), 3000);
    if (!main) return false;
    if (action === 'newInProject') {
      const input = await waitFor(() => atProject() && mainPane()?.querySelector(composer), 2000);
      if (!input || input.matches(':disabled,[aria-disabled="true"]')) return false;
      input.focus();
      return document.activeElement === input;
    }
    const header = () => document.querySelector('[data-testid="project-header"], [data-app-shell-page-header], #page-header')
      || mainPane()?.querySelector('header');
    const find = name => atProject() && (command(mainPane(), name) || command(header(), name));
    let control = await waitFor(() => find(action), 500);
    if (!control && action === 'files') {
      const sourceTab = find('sources');
      if (sourceTab) {
        sourceTab.click();
        control = await waitFor(() => find(action));
      }
    }
    if (!control && action === 'instructions' && atProject()) {
      const menu = await openMenu(find('projectMenu') || command(header(), 'more'));
      if (atProject()) control = command(menu, action);
    }
    if (!control || !atProject()) return false;
    control.click();
    return true;
  }

  async function act(action, item, project) {
    if (['rename', 'move', 'remove'].includes(action)) return chatAction(action, item, project);
    if (['newInProject', 'files', 'instructions'].includes(action)) return projectAction(action, item);
    if (!['new', 'newProject', 'search', 'account'].includes(action)) return false;
    const button = command(sidebar(), action) || command(document.querySelector('header'), action);
    if (!button) return action === 'new' && navigate('/');
    if (action === 'account' && button.matches('[aria-haspopup="menu"]')) return !!(await openMenu(button));
    button.click();
    return true;
  }

  A.native = { available, scan, observe, apply, navigate, act };
})();
