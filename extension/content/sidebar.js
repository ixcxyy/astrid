(() => {
  'use strict';
  const {ui, store, native, library:lib, icon, logo} = Astrid;
  const {el, button, action, root, label, guard} = ui;
  const settings = store.settings;
  const small = matchMedia('(max-width: 760px)');
  const dragType = 'application/x-astrid-chat';
  let original = false, drawer = false, scope, snapshot, current, previous, pending, available;
  let dragId, searching = false, renderId = 0, lastMode;
  const app = {
    original(show) { original = show; layout(); },
    dismissMobile() { if (drawer) { drawer = false; layout(); } },
    search(p) {
      scope = p;
      searching = true;
      if (settings.collapsed && !small.matches) store.update({collapsed:false});
      if (small.matches) { drawer = true; layout(); }
      query.value = '';
      render();
      query.focus();
    },
    go(item) {
      pending = null;
      clearSearch();
      app.dismissMobile();
      native.navigate(item.url);
    },
    async startLocal(p) {
      pending = {project:p, existing:new Set(snapshot.chats.map(c => c.id)), created:Date.now(), ready:false};
      if (!await actions.run('new')) { pending = null; return; }
      ui.notify('Der nächste neue Chat wird lokal in „' + p.title + '“ abgelegt.');
      refresh();
    }
  };
  const actions = Astrid.actions(app);
  const area = el('aside','sidebar');
  area.setAttribute('aria-label','Astrid');
  const content = el('nav','library');
  content.setAttribute('aria-label','Chats und Projekte');
  const query = ui.field('', 'Suchen');
  query.type = 'search';
  query.className = 'search-input';
  const shortcut = el('kbd','','Alt K');
  const reset = button('Suche schließen','x',clearSearch, 'icon',15);
  const search = el('div','search',icon('search',17), query, shortcut, reset);
  const scopeRow = el('div','scope');
  const resize = el('div','resize');
  const [minWidth,maxWidth] = store.limits.sidebarWidth;
  resize.tabIndex = 0;
  resize.setAttribute('role','separator');
  resize.setAttribute('aria-orientation','vertical');
  resize.setAttribute('aria-label','Sidebar-Breite');
  resize.setAttribute('aria-valuemin',minWidth);
  resize.setAttribute('aria-valuemax',maxWidth);
  const overlay = button('Seitenleiste schließen',null,() => app.dismissMobile(),'shade');
  const floating = button('Astrid öffnen',null, () => {
    original = false;
    if (small.matches) drawer = true;
    if (settings.focus) store.update({focus:false});
    layout();
  }, 'launcher');
  root.append(overlay,area,floating);

  function clearSearch() {
    scope = null;
    searching = false;
    query.value = '';
    query.blur();
    render();
  }
  query.oninput = () => { searching = true; render(); };
  query.onfocus = () => { if (!searching) { searching = true; render(); } };
  query.onkeydown = e => {
    if (e.key === 'Escape') { e.preventDefault(); clearSearch(); }
    if (e.key === 'Enter') { e.preventDefault(); content.querySelector('.chat-link, .project-link, .action')?.click(); }
  };
  function newChat() { pending = null; clearSearch(); return actions.run('new'); }
  function toggle() {
    if (small.matches) { drawer = !drawer; layout(); return; }
    return store.update({collapsed:!settings.collapsed});
  }
  function shortcutButton() {
    const b = action('Neuer Chat','square-pen', newChat,'primary new-chat');
    b.append(el('kbd','','Alt N'));
    return b;
  }

  function build(mode) {
    area.replaceChildren();
    if (mode === 'rail') {
      area.append(
        button('Seitenleiste öffnen','panel-left-open',toggle),
        button('Neuer Chat','square-pen',newChat,'primary icon'),
        button('Suchen','search',() => app.search()),
        button('Projekt erstellen','folder-plus',e => actions.addProject(e.currentTarget)),
        el('div','spacer'),
        button('ChatGPT-Navigation','panel-top-open',() => app.original(true)),
        button('Einstellungen','settings',ui.preferences)
      );
      return;
    }
    const header = el('div','brand',logo(29),el('strong','','Astrid'),
      button('Seitenleiste schließen',small.matches?'x':'panel-left-close',toggle,'icon',19));
    const footer = el('div','foot',
      action('Einstellungen','settings',ui.preferences),
      button('ChatGPT-Navigation','panel-top-open',() => app.original(true)));
    if (settings.layout === 'full') footer.append(button('Fokusmodus','focus',() => store.update({focus:true})));
    area.append(header,shortcutButton(),search,scopeRow,content,footer,resize);
    render();
  }

  function layout() {
    const enabled = available && settings.enabled && !original;
    const mobile = small.matches;
    const focus = settings.layout === 'full' && settings.focus;
    const rail = !mobile && settings.collapsed;
    const width = rail ? 58 : settings.sidebarWidth;
    const visible = enabled && !focus && (!mobile || drawer);
    root.dataset.theme = snapshot?.dark ? 'dark' : 'light';
    root.dataset.compact = String(settings.compact);
    root.dataset.motion = String(settings.animations);
    root.style.setProperty('--accent',settings.accent);
    root.style.setProperty('--width', width + 'px');
    area.hidden = !visible;
    floating.hidden = visible || !settings.enabled || !available;
    floating.classList.toggle('return',original);
    overlay.hidden = !visible || !mobile;
    resize.hidden = mobile;
    resize.setAttribute('aria-valuenow',String(settings.sidebarWidth));
    area.classList.toggle('rail',rail);
    if (!floating.hidden) {
      label(floating,original ? 'Zurück zu Astrid' : focus ? 'Fokusmodus beenden' : 'Astrid öffnen');
      floating.replaceChildren(original ? logo(22) : icon(focus?'shrink':'panel-left-open',19));
      if (original) floating.append('Zurück zu Astrid');
    }
    if (!settings.enabled || !available) {
      original = false;
      pending = null;
      ui.close();
    }
    const mode = rail ? 'rail' : (mobile ? 'drawer-' : 'wide-') + settings.layout;
    if (mode !== lastMode) { lastMode = mode; build(mode); }
    native.apply({...settings,enabled}, visible && !mobile ? width : 0);
  }

  function section(id, name, tools = []) {
    const closed = lib.get('closed:' + id) === true;
    const group = el('section','group');
    const heading = action(name,closed?'chevron-right':'chevron-down',
      () => lib.set('closed:' + id,!closed),'group-title');
    heading.setAttribute('aria-expanded',String(!closed));
    group.append(el('div','group-header',heading,...tools));
    content.append(group);
    return closed ? null : group;
  }

  function chatRow(c, glyph = 'message-square') {
    const link = label(el('a','chat-link',icon(glyph,16), el('span','truncate',c.title)), c.title);
    if (c.alias) link.append(el('span','badge','Lokal'));
    link.href = c.url;
    link.draggable = false;
    link.onclick = event => {
      if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      app.go(c);
    };
    const tools = button('Optionen für ' + c.title,'ellipsis',e => actions.chatMenu(e.currentTarget,c),'icon more');
    const row = el('div','row chat ' + glyph,link,tools);
    if (c.id === snapshot.currentId) {
      row.classList.add('active');
      link.setAttribute('aria-current','page');
    }
    row.draggable = true;
    row.ondragstart = event => {
      dragId = c.id;
      event.dataTransfer.setData(dragType, c.id);
      event.dataTransfer.effectAllowed = 'move';
      row.classList.add('dragging');
    };
    row.ondragend = () => {
      dragId = null;
      row.classList.remove('dragging');
      area.querySelectorAll('.drop').forEach(node => node.classList.remove('drop'));
    };
    ui.context(row,anchor => actions.chatMenu(anchor,c));
    return row;
  }

  function projectRow(p, flat = false) {
    const open = !flat && lib.get('closed:' + p.id) === false;
    const local = lib.isLocal(p.id);
    const toggleProject = () => lib.set('closed:' + p.id,open);
    const glyph = el('span','project-icon', icon(p.glyph || (open?'folder-open':'folder'),16));
    glyph.style.setProperty('--project',p.color || colorsForId(p.id));
    const name = button(p.title,null,() => flat ? app.search(p) : toggleProject(),'project-link');
    name.append(glyph,el('span','truncate',p.title));
    if (local) name.append(el('span','badge','Lokal'));
    if (!flat) {
      name.append(icon(open?'chevron-down':'chevron-right',13));
      name.setAttribute('aria-expanded',String(open));
    }
    const options = button('Projektmenü ' + p.title,'ellipsis',e => actions.projectMenu(e.currentTarget,p),'icon more');
    const add = button('Hinzufügen zu ' + p.title,'plus',e => actions.projectMenu(e.currentTarget,p,true),'icon',16);
    const row = el('div','row project',name,options,add);
    const block = el('div','project-block',row);
    ui.context(row,anchor => actions.projectMenu(anchor,p));
    block.ondragover = event => {
      if (!dragId || !event.dataTransfer.types.includes(dragType)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      row.classList.add('drop');
    };
    block.ondragleave = event => { if (!block.contains(event.relatedTarget)) row.classList.remove('drop'); };
    block.ondrop = guard(event => {
      row.classList.remove('drop');
      if (!dragId || event.dataTransfer.getData(dragType) !== dragId) return;
      event.preventDefault();
      const c = app.model.chats.find(it => it.id === dragId);
      dragId = null;
      if (c && !actions.belongs(c,p)) return actions.assign(c,p);
    });
    if (open) {
      const tree = el('div','tree');
      for (const c of app.model.chats.filter(c => actions.belongs(c,p))) tree.append(chatRow(c));
      if (!local) tree.append(action('Projekt öffnen','arrow-up-right',() => app.go(p)));
      tree.append(action(local?'Dokumente':'Dateien hinzufügen','files',
        () => local ? actions.files(p) : actions.run('files',p)));
      tree.append(action('Neuer Chat','plus',() => actions.start(p)));
      block.append(tree);
    }
    return block;
  }
  function colorsForId(id) {
    const palette = ['#188174','#6854df','#2978ca','#c76728','#b54480'];
    return palette[Array.from(id).reduce((sum,ch) => sum + ch.charCodeAt(0),0) % palette.length];
  }

  async function results(p, term, token) {
    const {chats, projects} = app.model;
    if (p) {
      scopeRow.append(icon('folder-search',15), el('span','truncate', p.title),
        button('Projektfilter entfernen','x', () => app.search(),'icon',14));
    } else {
      for (const proj of projects.filter(p => lib.matches(p.title,term))) content.append(projectRow(proj,true));
    }
    const list = chats.filter(c => (!p || actions.belongs(c,p)) && lib.matches(c.title, term));
    for (const chat of list) content.append(chatRow(chat));
    if (p && lib.isLocal(p.id)) {
      if (p.notes && lib.matches(p.notes,term)) content.append(action('Anweisungen','notebook-pen', () => actions.projectNotes(p)));
      const files = await Astrid.documents.list(p.id);
      if (token !== renderId) return;
      for (const doc of files.filter(d => lib.matches(d.name,term))) {
        content.append(action(doc.name,'file-text', () => actions.files(p,doc.name)));
      }
    }
    if (!content.childElementCount) content.append(el('p','empty','Keine passenden Einträge geladen.'));
    if (!p) content.append(action('In ChatGPT suchen','search',() => actions.run('search'),'action native-search'));
    else if (!lib.isLocal(p.id)) content.append(action('Projekt in ChatGPT öffnen','arrow-up-right',() => app.go(p)));
  }
  function render() {
    if (!snapshot) return;
    const token = ++renderId;
    const {chats,projects,sort} = app.model = lib.model(snapshot);
    const scroll = content.scrollTop;
    content.replaceChildren();
    scopeRow.replaceChildren();
    if (scope) scope = projects.find(p => p.id === scope.id);
    reset.hidden = !searching;
    shortcut.hidden = searching;
    if (searching) {
      results(scope,query.value,token).catch(() => ui.notify('Lokale Dokumente konnten nicht geladen werden.'));
      return;
    }
    if (pending) {
      scopeRow.append(icon('folder-input',15),el('span','truncate',pending.project.title + ' · Lokal'),
        button('Zuordnung abbrechen','x', () => { pending = null; render(); },'icon',14));
    }
    for (const [id,name] of [['pin','Angepinnt'],['star','Favoriten']]) {
      const marked = chats.filter(c => c[id]);
      if (marked.length) {
        const group = section(id,name,[el('span','badge','Lokal')]);
        if (group) for (const c of marked) group.append(chatRow(c,id));
      }
    }
    const folders = section('projects','Projekte',[
      button('Projekt erstellen','plus', e => actions.addProject(e.currentTarget),'icon',16)
    ]);
    if (folders) {
      for (const p of projects) folders.append(projectRow(p));
      if (!projects.length) folders.append(action('Projekt hinzufügen','folder-plus',e => actions.addProject(e.currentTarget),'action subtle'));
    }
    const history = section('recent','Letzte Chats',[
      button('Chats sortieren','arrow-up-down',e => actions.sort(e.currentTarget),'icon',15)
    ]);
    if (history) {
      let last;
      const recent = chats.filter(c => !c.pin && !c.star && !c.folder && !projects.some(p => c.projectId === p.id));
      for (const c of recent) {
        const group = lib.dayGroup(sort === 'date' ? c.date : c.active);
        if (sort !== 'name' && last !== group && (group !== 'Weitere Chats' || last)) {
          history.append(el('div','period',group));
        }
        last = group;
        history.append(chatRow(c));
      }
      if (!recent.length) {
        history.append(el('p','empty','Keine weiteren Chats geladen.'),
          action('ChatGPT-Navigation','arrow-up-right',() => app.original(true),'action subtle'));
      }
    }
    content.scrollTop = scroll;
  }

  function refresh() {
    const active = native.available();
    if (available !== active) {
      available = active;
      layout();
    }
    if (!active || !settings.enabled) return;
    const next = native.scan();
    const signature = JSON.stringify(next);
    if (previous === signature && !pending) return;
    previous = signature;
    snapshot = next;
    root.dataset.theme = next.dark?'dark':'light';
    if (current !== next.currentId) {
      current = next.currentId;
      if (settings.enabled && current) lib.visit(current).catch(() => ui.notify('Aktivität konnte nicht gespeichert werden.'));
    }
    if (pending) {
      if (!current) pending.ready = true;
      if (Date.now() - pending.created > 30 * 60 * 1000 || !lib.project(pending.project.id).id ||
          (pending.ready && pending.existing.has(current))) pending = null;
      else if (pending.ready && current && settings.enabled) {
        const chat = next.chats.find(c => c.id === current);
        if (chat) {
          const p = pending.project;
          pending = null;
          guard(() => actions.assign(chat,p))();
        }
      }
    }
    render();
  }

  const widthAt = px => Math.max(minWidth, Math.min(maxWidth, px));
  resize.onpointerdown = event => {
    if (event.button !== 0) return;
    event.preventDefault();
    resize.setPointerCapture(event.pointerId);
  };
  resize.onpointermove = event => {
    if (!resize.hasPointerCapture(event.pointerId)) return;
    const width = widthAt(Math.round(event.clientX));
    root.style.setProperty('--width',width + 'px');
    document.documentElement.style.setProperty('--astrid-inset',width + 'px');
    resize.setAttribute('aria-valuenow',String(width));
  };
  resize.onlostpointercapture = guard(() => store.update({sidebarWidth:Number(resize.getAttribute('aria-valuenow'))}));
  resize.ondblclick = guard(() => store.update({sidebarWidth:store.defaults.sidebarWidth}));
  resize.onkeydown = guard(event => {
    if (!['ArrowRight','ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    return store.update({sidebarWidth:widthAt(settings.sidebarWidth + (event.key === 'ArrowRight'?8:-8))});
  });
  document.addEventListener('keydown',guard(e => {
    if (!available || !settings.enabled || original || ui.dialog || e.defaultPrevented || e.repeat || e.isComposing) return;
    if (e.key === 'Escape' && drawer && !searching) { app.dismissMobile(); return; }
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !['KeyK','KeyN'].includes(e.code)) return;
    e.preventDefault();
    if (e.code === 'KeyN') return newChat();
    if (settings.focus) store.update({focus:false});
    app.search();
  }));
  function failSafe() {
    native.apply({...settings,enabled:false},0);
    ui.host.remove();
  }
  Promise.all([store.ready,lib.ready,ui.ready]).then(() => {
    refresh();
    layout();
    lib.subscribe(render);
    let enabled = settings.enabled;
    store.subscribe(() => {
      layout();
      if (enabled !== settings.enabled) {
        enabled = settings.enabled;
        if (enabled) refresh();
      }
    });
    small.addEventListener('change',() => { drawer = false; layout(); });
    const disconnect = native.observe(() => {
      if (!chrome.runtime?.id) { disconnect(); failSafe(); return; }
      refresh();
    });
  }).catch(failSafe);
})();
