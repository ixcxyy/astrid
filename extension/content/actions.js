(() => {
  'use strict';
  const {native, library:lib, ui, documents:docs} = Astrid;
  const {el, button, field, action, modal, menu, close, notify} = ui;
  const folders = [
    ['folder','Ordner'], ['rocket','Rakete'], ['graduation-cap','Studium'],
    ['code-xml','Code'], ['briefcase-business','Arbeit'], ['book-open','Buch'],
    ['mountain','Reisen'], ['lightbulb','Idee'], ['globe','Welt'], ['heart','Herz']
  ];
  const colors = [
    ['#6854df','Violett'], ['#2274cd','Blau'], ['#09877b','Türkis'], ['#50892d','Grün'],
    ['#cc6a27','Orange'], ['#c7447a','Pink'], ['#875135','Braun'], ['#64687a','Grau']
  ];
  function required(input) {
    input.required = true;
    input.pattern = '.*\\S.*';
    return input;
  }
  const note = content => el('p','note',content);
  const local = p => lib.isLocal(p.id);
  const belongs = (c,p) => local(p) ? c.folder === p.id : c.projectId === p.id;

  function editProject(p) {
    const id = p?.id || 'local-' + crypto.randomUUID();
    let glyph = p?.glyph || 'folder', color = p?.color || colors[0][0];
    const controls = el('div','stack');
    const name = required(field(p?.title || '', 'Ordnername'));
    if (lib.isLocal(id)) controls.append(name);
    const icons = el('div','picker');
    const paints = el('div','picker');
    function preview() {
      [...icons.children].forEach((b,i) => {
        b.setAttribute('aria-pressed', folders[i][0] === glyph);
        b.style.color = color;
      });
      [...paints.children].forEach((b,i) => b.setAttribute('aria-pressed',colors[i][0] === color));
    }
    for (const [value,title] of folders) {
      icons.append(button(title,value, () => { glyph = value; preview(); },'icon',18));
    }
    for (const [value,title] of colors) {
      const b = button(title,'check', () => { color = value; preview(); },'paint',14);
      b.style.background = value;
      paints.append(b);
    }
    preview();
    controls.append(el('strong','','Symbol'),icons,el('strong','','Farbe'),paints,
      note(lib.isLocal(id)
        ? 'Lokal in diesem Browserprofil. Ordner, Dateien und Notizen werden nicht an ChatGPT übertragen.'
        : 'Nur das Symbol und die Farbe in Astrid werden geändert.'));
    modal(!p ? 'Lokaler Ordner' : 'Darstellung anpassen', controls, p ? 'Speichern' : 'Erstellen', async () => {
      const record = {...lib.project(id), glyph, color};
      if (lib.isLocal(id)) Object.assign(record,{id,title:name.value.trim()});
      await lib.set('project:' + id, record);
      if (!p) await lib.set('closed:projects',false);
    });
  }

  function projectNotes(p) {
    const input = el('textarea','field');
    input.rows = 7;
    input.maxLength = 20000;
    input.value = p.notes || '';
    input.placeholder = 'Anweisungen und Notizen für dieses Projekt …';
    modal('Lokale Anweisungen',el('div','stack',input,
      note('Diese Notiz bleibt lokal. ChatGPT verwendet sie erst, wenn du sie selbst in einen Chat kopierst.')),
      'Speichern', () => lib.set('project:' + p.id, {...lib.project(p.id), notes:input.value}));
  }

  async function files(p, search = '') {
    const input = el('input');
    input.type = 'file';
    input.multiple = true;
    input.hidden = true;
    const list = el('div','choices');
    const find = field(search,'Dateinamen suchen');
    const add = action('Dateien auswählen','upload', () => input.click(), 'primary');
    const content = el('div','stack',find,list,input,add,note('Nur lokal · bis 10 MiB pro Datei. ChatGPT erhält keinen Zugriff.'));
    modal('Dokumente · ' + p.title,content);
    let entries = [];
    function render() {
      list.replaceChildren();
      for (const doc of entries.filter(d => lib.matches(d.name, find.value))) {
        const download = action(doc.name, 'file-text', () => docs.download(p.id,doc.id));
        download.title = doc.name + ' herunterladen · ' + Math.ceil(doc.size / 1024) + ' KB';
        const remove = button('Datei entfernen', 'trash-2', () => {
          modal('Lokale Datei entfernen?',note(doc.name + ' wird aus diesem Browserprofil gelöscht.'), 'Entfernen',
            async () => { await docs.remove(p.id,doc.id); await files(p); }, true);
        });
        list.append(el('div','line',download,remove));
      }
      if (!list.childElementCount) list.append(note(entries.length ? 'Keine Treffer.' : 'Noch keine Dokumente.'));
    }
    find.oninput = render;
    input.onchange = ui.guard(async () => {
      add.disabled = true;
      const warning = content.nextElementSibling;
      warning.textContent = '';
      try {
        for (const file of input.files) await docs.add(p.id,file);
      } finally {
        find.value = input.value = '';
        add.disabled = false;
        entries = await docs.list(p.id);
        render();
      }
    });
    entries = await docs.list(p.id);
    render();
  }

  function actions(app) {
    // All operations affecting ChatGPT go through its own controls. Never simulate a send.
    async function run(key, item, project) {
      app.dismissMobile();
      if (['account','rename','remove','move'].includes(key)) app.original(true);
      const ok = await native.act(key, item, project);
      if (!ok) {
        app.original(true);
        const help = {
          newProject:'Wähle in ChatGPT neben „Projekte“ das Plus.',
          newInProject:'Öffne das Projekt und beginne dort einen Chat.',
          files:'Wähle im Projekt „Quellen“ und dann „Quellen hinzufügen“.',
          instructions:'Öffne im Projekt das Menü „…“ und die Projekteinstellungen.',
          search:'Nutze die Chat-Suche in der Originalansicht.',
          move:'Öffne das Chatmenü „…“ und wähle „In Projekt verschieben“.',
          remove:'Wähle im Chatmenü „Aus Projekt entfernen“.',
          rename:'Wähle „Umbenennen“ im Chatmenü oder nutze einen lokalen Namen.'
        };
        notify('Steuerelement nicht gefunden. ' + (help[key] || 'Nutze die Originalansicht.'));
      } else if (key === 'move') notify('Prüfe in ChatGPT das Ziel „' + project.title + '“ und bestätige es bei Bedarf.');
      return ok;
    }

    async function assign(chat,p) {
      if (local(p)) {
        await lib.mark(chat,{folder:p.id});
        await lib.set('closed:' + p.id,false);
        await lib.set('closed:projects',false);
        notify('Lokal in „' + p.title + '“ abgelegt.');
      } else {
        modal('In ChatGPT verschieben?', note('„' + chat.title + '“ in „' + p.title +
          '“ verschieben? In einem geteilten Projekt können andere den Chat sehen. Prüfe das Ziel auch in ChatGPT.'),
          'Weiter zu ChatGPT', () => { close(); return run('move', chat, p); });
      }
    }

    function choose(title, items, select) {
      const input = field('', 'Suchen …');
      const list = el('div','choices');
      function refresh() {
        list.replaceChildren();
        for (const item of items.filter(it => lib.matches(it.title,input.value))) {
          const caption = item.title + (local(item) ? ' · Lokal' : '');
          list.append(action(caption,item.glyph || (item.url?.includes('/c/') ? 'message-square' : 'folder'),
            () => { close(); return select(item); }));
        }
        if (!list.children.length) list.append(note('Keine weiteren geladenen Einträge.'));
      }
      input.oninput = refresh;
      refresh();
      modal(title,el('div','stack',input,list));
    }
    function chooseChat(p) {
      choose('Chat hinzufügen',app.model.chats.filter(c => !belongs(c,p)), c => assign(c,p));
    }
    function chooseProject(c) {
      const items = app.model.projects.filter(p => !belongs(c,p));
      if (!items.length) {
        modal('Kein weiteres Projekt',note('Erstelle einen Ordner oder lade weitere Projekte in ChatGPT.'),
          'Lokaler Ordner', () => editProject());
      } else choose('Projekt wählen',items,p => assign(c,p));
    }

    function alias(c) {
      const input = field(c.alias ?? c.title, 'Lokaler Name');
      modal('Lokal umbenennen',el('div','stack',input,note('Leer lassen, um wieder den Namen aus ChatGPT zu verwenden.')),
        'Speichern', () => lib.mark(c,{alias:input.value.trim() || null}));
    }
    function chatMenu(anchor,c) {
      menu(anchor, c.title, [
        [c.pin?'pin-off':'pin', c.pin?'Loslösen · lokal':'Anpinnen · lokal', () => lib.mark(c,{pin:!c.pin})],
        [c.star?'star-off':'star', c.star?'Favorit entfernen · lokal':'Als Favorit · lokal', () => lib.mark(c,{star:!c.star})],
        ['folder-input','In Projekt verschieben', () => chooseProject(c)],
        c.folder && ['folder-minus','Aus lokalem Ordner lösen', () => lib.mark(c,{folder:null})],
        '-',
        ['pencil','In ChatGPT umbenennen', () => run('rename',c)],
        ['text-cursor-input','Lokal umbenennen', () => alias(c)],
        c.projectId && ['folder-minus','Aus Projekt entfernen', () =>
          modal('Aus Projekt entfernen?', note('Der Chat „' + c.title + '“ bleibt in ChatGPT erhalten.'),
            'Entfernen', () => { close(); return run('remove',c); }, true),'red']
      ]);
    }
    const start = p => local(p) ? app.startLocal(p) : run('newInProject',p);
    function projectMenu(anchor,p,quick = false) {
      const isLocal = local(p);
      const rows = [
        ['square-pen','Neuer Chat', () => start(p)],
        ['message-square','Chat hinzufügen', () => chooseChat(p)],
        ['files', isLocal ? 'Dokumente · lokal':'Dateien hinzufügen', () => isLocal ? files(p) : run('files',p)],
        ['notebook-pen', isLocal ? 'Anweisungen · lokal':'Projektanweisungen', () => isLocal ? projectNotes(p) : run('instructions',p)],
        '-',
        ['search','Im Projekt suchen', () => app.search(p)]
      ];
      if (!quick) rows.push(
        !isLocal && ['external-link','In ChatGPT öffnen', () => app.go(p)],
        ['palette',isLocal ? 'Ordner bearbeiten' : 'Darstellung · lokal', () => editProject(p)],
        isLocal && ['trash-2','Ordner löschen', () =>
          modal('Lokalen Ordner löschen?',note('Dokumente und Notizen in „' + p.title + '“ werden gelöscht. Die Chats bleiben erhalten.'),
            'Ordner löschen', () => lib.removeProject(p.id),true),'red']
      );
      menu(anchor, p.title + (isLocal?' · Lokal':' · ChatGPT'),rows);
    }
    function addProject(anchor) {
      menu(anchor,'Projekt erstellen',[
        ['folder-plus','ChatGPT-Projekt', () => run('newProject')],
        ['monitor','Lokaler Ordner', () => editProject()]
      ]);
    }
    function sort(anchor) {
      const options = [['activity','Letzte Aktivität','history'],['date','Datum','calendar-clock'],['name','Name','text-cursor-input']];
      menu(anchor,'Chats sortieren',options.map(([key,title,glyph]) =>
        [app.model.sort === key?'check':glyph,title,() => lib.set('sort',key)]));
    }
    return {start, run, projectMenu, chatMenu, addProject, assign, sort, files, belongs, projectNotes};
  }
  Astrid.actions = actions;
})();
