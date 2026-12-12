import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';

// Each tab gets its own isolated world but shares storage events with the popup.
function profile(initial = {}) {
  const saved = structuredClone(initial);
  const listeners = new Set();
  const notify = changes => queueMicrotask(() => {
    for (const fn of listeners) fn(structuredClone(changes), 'local');
  });
  const local = {
    async get(keys) {
      if (keys === null) return structuredClone(saved);
      const defaults = Array.isArray(keys) ? {} : keys;
      const result = { ...defaults };
      for (const key of Array.isArray(keys) ? keys : Object.keys(keys)) {
        if (Object.hasOwn(saved, key)) result[key] = saved[key];
      }
      return structuredClone(result);
    },
    async set(patch) {
      Object.assign(saved, structuredClone(patch));
      notify(Object.fromEntries(Object.entries(patch).map(([key, newValue]) => [key, { newValue }])));
    },
    async remove(key) {
      const oldValue = saved[key];
      delete saved[key];
      notify({ [key]: { oldValue } });
    },
  };
  const chrome = { storage: { local, onChanged: { addListener: fn => listeners.add(fn) } } };
  async function tab() {
    const context = createContext({ chrome });
    for (const file of ['shared/store.js', 'content/library.js']) {
      const source = readFileSync(new URL('../extension/' + file, import.meta.url), 'utf8');
      runInContext(source, context, { filename: file });
    }
    const { store, library } = context.Astrid;
    await Promise.all([store.ready, library.ready]);
    return context.Astrid;
  }
  return { tab, saved, local };
}

test('Settings are validated, applied immediately and persisted across tabs', async () => {
  const { tab, saved } = profile({ accent: 'nope', chatWidth: 40, compact: 'yes' });
  const { store } = await tab();
  const other = await tab();
  assert.equal(store.settings.accent, store.defaults.accent);
  assert.equal(store.settings.chatWidth, 520);
  assert.equal(store.settings.compact, false);
  const updates = [];
  const unsubscribe = other.store.subscribe(prefs => updates.push(prefs.layout));
  const write = store.update({ layout: 'sidebar', sidebarWidth: 640, fontSize: 14.6, typo: true });
  assert.equal(store.settings.layout, 'sidebar');
  await write;
  assert.equal(other.store.settings.sidebarWidth, 440);
  assert.equal(saved.fontSize, 15);
  assert.ok(!('typo' in saved));
  unsubscribe();
  await other.store.update({ focus: true, animations: false });
  assert.equal(store.settings.animations, false);
  assert.equal((await tab()).store.settings.focus, true);
  await store.update(store.defaults);
  assert.deepEqual(updates, ['sidebar']);
  assert.deepEqual({ ...other.store.settings }, { ...store.defaults });
});

test('Failed settings writes roll back to the last saved values', async () => {
  const { tab, local } = profile({ fontSize: 18 });
  const { store } = await tab();
  local.set = async () => { throw new Error('quota'); };
  await assert.rejects(store.update({ fontSize: 14, enabled: false }), /quota/);
  assert.equal(store.settings.fontSize, 18);
  assert.equal(store.settings.enabled, true);
});

const chat = { id: 'a', title: 'Idee 10', url: '/c/a', date: 50 };
const second = { id: 'b', title: 'Idee 2', url: '/c/b', date: 75 };
const folder = { id: 'local-' + crypto.randomUUID(), title: 'Archiv' };
const snapshot = { chats: [chat, second], projects: [{ id: 'p', title: 'Plan' }] };
const ids = items => Array.from(items, item => item.id);

test('Only marked chats persist with their alias, original title and one copy per chat', async () => {
  const { tab, saved } = profile();
  const { library } = await tab();
  await library.mark(chat, { star: true, pin: true, alias: 'Entwurf' });
  const { library: restored } = await tab();
  const merged = restored.model(snapshot);
  assert.deepEqual(ids(merged.chats), ['b', 'a']);
  assert.equal(merged.chats[1].title, 'Entwurf');
  assert.equal(merged.chats[1].original, chat.title);
  assert.ok(!('lib:chat:b' in saved));
  const cached = restored.model({ chats: [], projects: [] });
  assert.deepEqual(ids(cached.chats), ['a']);
  assert.ok(cached.chats[0].star && cached.chats[0].pin);
  await restored.mark(chat, { star: false, pin: false, alias: null });
  assert.ok(!('lib:chat:a' in saved));
});

test('A later mark refreshes a renamed or moved chat without losing its pin', async () => {
  const { tab } = profile();
  const { library } = await tab();
  await library.mark(chat, { pin: true });
  const moved = { ...chat, title: 'Neuer Name', url: '/g/g-p-plan/c/a', date: 90 };
  await library.mark(moved, { star: true });
  const [cached] = (await tab()).library.model({ chats: [], projects: [] }).chats;
  assert.equal(cached.title, moved.title);
  assert.equal(cached.url, moved.url);
  assert.equal(cached.date, moved.date);
  assert.ok(cached.pin && cached.star);
});

test('Removing a local folder clears only its attachments and local assignments', async () => {
  const { tab, saved } = profile();
  const astrid = await tab();
  const cleared = [];
  astrid.documents = { clear: async id => cleared.push(id) };
  const { library } = astrid;
  await library.set('project:' + folder.id, folder);
  await library.set('closed:' + folder.id, true);
  await library.set('project:p', { color: '#334455' });
  await library.mark(chat, { folder: folder.id, star: true });
  await library.mark(second, { folder: folder.id });
  assert.deepEqual(ids(library.model(snapshot).projects), ['p', folder.id]);
  await assert.rejects(library.removeProject('p'), /lokale/);
  await library.removeProject(folder.id);
  assert.deepEqual(cleared, [folder.id]);
  assert.ok(!saved['lib:closed:' + folder.id]);
  assert.ok(!saved['lib:chat:b']);
  assert.ok(library.meta('a').star);
  assert.ok(!library.meta('a').folder);
  const { projects, chats } = library.model(snapshot);
  assert.deepEqual(ids(projects), ['p']);
  assert.equal(projects[0].color, '#334455');
  assert.equal(chats.length, 2);
});

test('Visits stay bounded and change activity order independently of date and name', async () => {
  const visits = Array.from({ length: 500 }, (_, i) => [String(i), 1]);
  const { tab } = profile({ 'lib:visits': visits });
  const { library } = await tab();
  const rows = { ...snapshot, chats: [...snapshot.chats, { id: 'c', title: 'Archiv', date: 1 }] };
  await library.visit('a');
  await library.visit('a');
  assert.equal(library.get('visits').length, 500);
  assert.equal(library.get('visits')[1][0], '0');
  assert.deepEqual(ids(library.model(rows).chats), ['a', 'b', 'c']);
  await library.set('sort', 'date');
  assert.deepEqual(ids(library.model(rows).chats), ['b', 'a', 'c']);
  await library.set('sort', 'name');
  await library.set('project:' + folder.id, folder);
  assert.deepEqual(ids(library.model(rows).chats), ['c', 'b', 'a']);
  assert.deepEqual(ids(library.model(snapshot).projects), [folder.id, 'p']);
  assert.equal(library.matches('Universität', ' UNIVERSITAT '), true);
  assert.equal(library.matches('Universität', 'Archiv'), false);
});

test('Chat date groups respect local midnight, month boundaries and missing dates', async () => {
  const { library } = await profile().tab();
  const now = new Date(2026, 0, 1, 13);
  const group = day => library.dayGroup(new Date(2026, 0, day).getTime(), now);
  assert.equal(group(1), 'Heute');
  assert.equal(group(0), 'Gestern');
  assert.equal(group(-5), 'Letzte 7 Tage');
  assert.equal(group(-6), 'Älter');
  assert.equal(library.dayGroup(0, now), 'Weitere Chats');
});
