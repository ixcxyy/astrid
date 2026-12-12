(() => {
  'use strict';
  const data = new Map();
  const listeners = new Set();
  const prefix = 'lib:';
  const ready = chrome.storage.local.get(null).then(values => {
    for (const [key, value] of Object.entries(values)) {
      if (key.startsWith(prefix)) data.set(key.slice(prefix.length), value);
    }
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    let dirty = false;
    for (const [key, {newValue}] of Object.entries(changes)) {
      if (!key.startsWith(prefix)) continue;
      const id = key.slice(prefix.length);
      if (newValue === undefined) data.delete(id);
      else data.set(id, newValue);
      dirty = true;
    }
    if (dirty) listeners.forEach(fn => fn());
  });
  const get = key => data.get(key);
  const set = (key, value) => chrome.storage.local.set({ [prefix + key]: value });
  const remove = key => chrome.storage.local.remove(prefix + key);
  const meta = id => get('chat:' + id) || {};
  const project = id => get('project:' + id) || {};
  const norm = text => String(text ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('de');
  const matches = (text, query) => norm(text).includes(norm(query.trim()));
  const nameOrder = new Intl.Collator('de', { numeric: true, sensitivity: 'base' });
  const isLocal = id => id?.startsWith('local-');

  // Never cache the whole ChatGPT history. Only explicit marks keep a link and its title.
  function mark(chat, patch) {
    const record = {
      ...meta(chat.id), id: chat.id, title: chat.original || chat.title, url: chat.url,
      date: chat.date, ...patch
    };
    if (!record.pin && !record.star && !record.alias && !record.folder) return remove('chat:' + chat.id);
    return set('chat:' + chat.id, record);
  }
  async function removeProject(id) {
    if (!isLocal(id)) throw new Error('Nur lokale Ordner können entfernt werden.');
    await Astrid.documents.clear(id);
    const changes = [];
    for (const [key, item] of data) {
      if (key.startsWith('chat:') && item.folder === id) changes.push(mark(item, {folder:null}));
    }
    await Promise.all(changes);
    await remove('closed:' + id);
    await remove('project:' + id);
  }
  function visit(id) {
    if (!id) return;
    const recent = (get('visits') || []).filter(entry => entry[0] !== id);
    recent.unshift([id, Date.now()]);
    return set('visits', recent.slice(0, 500));
  }
  function model(snapshot) {
    const visits = new Map(get('visits') || []);
    const projects = snapshot.projects.map(p => ({...p, ...project(p.id)}));
    const links = new Map(snapshot.chats.map(c => [c.id, c]));
    for (const [key, item] of data) {
      if (key.startsWith('project:') && isLocal(item.id)) projects.push(item);
      if (key.startsWith('chat:') && !links.has(item.id)) links.set(item.id, item);
    }
    const chats = [...links.values()].map(item => {
      const props = meta(item.id);
      return {
        ...item, original:item.title, title:props.alias || item.title, alias:props.alias,
        star:props.star, pin:props.pin, folder:props.folder,
        active:Math.max(visits.get(item.id) || 0, item.date || 0)
      };
    });
    const sort = get('sort') || 'activity';
    if (sort === 'name') {
      const byName = (a, b) => nameOrder.compare(a.title, b.title);
      chats.sort(byName);
      projects.sort(byName);
    } else if (sort === 'date') {
      chats.sort((a,b) => (b.date || 0) - (a.date || 0));
    } else chats.sort((a,b) => b.active - a.active);
    return {chats, projects, sort};
  }
  function dayGroup(time, now = new Date()) {
    if (!time) return 'Weitere Chats';
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (time >= midnight) return 'Heute';
    midnight.setDate(midnight.getDate() - 1);
    if (time >= midnight) return 'Gestern';
    midnight.setDate(midnight.getDate() - 5);
    return time >= midnight ? 'Letzte 7 Tage' : 'Älter';
  }

  Astrid.library = {
    ready, get, set, remove, meta, project, mark, removeProject, visit, model, matches,
    dayGroup, isLocal, subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
})();
