(() => {
  'use strict';
  globalThis.Astrid = {};
  const defaults = Object.freeze({
    enabled: true, layout: 'full', chatWidth: 780, sidebarWidth: 290,
    fontSize: 16, accent: '#6854df', compact: false, focus: false,
    animations: true, collapsed: false
  });
  const limits = { chatWidth: [520, 1100], sidebarWidth: [236, 440], fontSize: [13, 22] };
  function clean(key, value) {
    if (Object.hasOwn(limits, key) && Number.isFinite(value)) {
      const [min, max] = limits[key];
      return Math.max(min, Math.min(max, Math.round(value)));
    }
    if (key === 'layout' && ['full', 'sidebar'].includes(value)) return value;
    if (key === 'accent' && /^#[\da-f]{6}$/i.test(value)) return value;
    if (typeof defaults[key] === 'boolean' && typeof value === 'boolean') return value;
    return defaults[key];
  }

  // One storage key per preference. A slider in a second tab cannot overwrite other settings.
  const settings = { ...defaults };
  const subscribers = new Set();
  const pending = new Map();
  function change(patch) {
    let dirty = false;
    for (const [k, v] of Object.entries(patch)) {
      if (!Object.hasOwn(defaults, k)) continue;
      const next = clean(k, v);
      if (settings[k] !== next) {
        settings[k] = next;
        dirty = true;
      }
    }
    if (dirty) for (const fn of subscribers) fn(settings);
  }

  const ready = chrome.storage.local.get(Object.keys(defaults)).then(change);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const patch = {};
    for (const [key, event] of Object.entries(changes)) {
      if (!pending.has(key) && Object.hasOwn(defaults, key)) patch[key] = event.newValue;
    }
    change(patch);
  });

  async function update(patch) {
    const values = {};
    const token = Symbol();
    for (const [key, value] of Object.entries(patch)) {
      if (!Object.hasOwn(defaults, key)) continue;
      values[key] = clean(key, value);
      pending.set(key, token);
    }
    change(values);
    try {
      await chrome.storage.local.set(values);
    } catch (error) {
      change(await chrome.storage.local.get(defaults));
      throw error;
    } finally {
      for (const key of Object.keys(values)) if (pending.get(key) === token) pending.delete(key);
    }
  }

  Astrid.store = {
    settings, defaults, limits, ready, update,
    subscribe(fn) {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    }
  };
})();
