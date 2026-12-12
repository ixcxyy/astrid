// Local project attachments live on the extension origin, outside ChatGPT's storage.
const MAX_BYTES = 10 * 1024 * 1024;
const UUID = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
class DocumentError extends Error {}

function safeName(name) {
  if (typeof name !== 'string') throw new DocumentError('Ungültiger Dateiname.');
  let clean = name.split(/[\\/]/).pop()
    .replace(/[\x00-\x1f\x7f<>:"|?*\u202a-\u202e\u2066-\u2069]/g, '_')
    .trim().replace(/^\.+|[. ]+$/g, '') || 'Dokument';
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(clean)) clean = '_' + clean;
  if (new TextEncoder().encode(clean).length > 255) {
    throw new DocumentError('Der Dateiname ist zu lang. Bitte kürze ihn.');
  }
  return clean;
}

// Chromium messages use JSON. Derive the real size from the encoded bytes.
function byteLength(data) {
  if (typeof data !== 'string' || data.length > 4 * Math.ceil(MAX_BYTES / 3)
      || data.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(data)) {
    throw new DocumentError('Ungültige Datei oder mehr als 10 MiB.');
  }
  const size = data.length * 3 / 4 - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0);
  if (size > MAX_BYTES) throw new DocumentError('Die Datei darf maximal 10 MiB groß sein.');
  return size;
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('astrid-documents', 1);
    request.onupgradeneeded = () => {
      // Separate metadata so listing a project never reads file contents.
      request.result.createObjectStore('metadata');
      request.result.createObjectStore('files');
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function handle({ action, projectId, id, name, data }) {
  if (typeof projectId !== 'string' || !projectId.startsWith('local-') || !UUID.test(projectId.slice(6))) {
    throw new DocumentError('Dateien lassen sich nur in lokalen Projekten verwalten.');
  }
  if (!['list', 'add', 'download', 'remove', 'clear'].includes(action)) {
    throw new DocumentError('Unbekannte Dateiaktion.');
  }
  if (['remove', 'download'].includes(action) && (typeof id !== 'string' || !UUID.test(id))) {
    throw new DocumentError('Ungültige Dokument-ID.');
  }
  const info = action === 'add'
    ? { id: crypto.randomUUID(), name: safeName(name), size: byteLength(data) }
    : null;
  const key = [projectId, info?.id ?? id];
  const project = IDBKeyRange.bound([projectId, ''], [projectId, '\uffff']);
  const db = await openDatabase();
  try {
    const read = action === 'list' || action === 'download';
    const tx = db.transaction(['metadata', 'files'], read ? 'readonly' : 'readwrite');
    const metadata = tx.objectStore('metadata');
    const files = tx.objectStore('files');
    let result, contents;
    switch (action) {
      case 'list':
        result = metadata.getAll(project);
        break;
      case 'add':
        metadata.add(info, key);
        files.add(data, key);
        break;
      case 'download':
        result = metadata.get(key);
        contents = files.get(key);
        break;
      case 'clear':
      case 'remove': {
        const target = action === 'clear' ? project : key;
        metadata.delete(target);
        files.delete(target);
        break;
      }
    }
    // Both stores commit together. Never signal success on a partial write.
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
    });
    if (action === 'download') {
      if (!result.result || typeof contents.result !== 'string') {
        throw new DocumentError('Die Datei wurde nicht gefunden.');
      }
      return { ...result.result, data: contents.result };
    }
    return result ? result.result : info;
  } finally {
    db.close();
  }
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message?.type !== 'astrid.documents' || sender.id !== chrome.runtime.id
      || sender.frameId !== 0 || !sender.url?.startsWith('https://chatgpt.com/')) return;
  handle(message).then(value => reply({ value }), error => {
    let text = 'Der lokale Dateispeicher ist nicht verfügbar.';
    if (error?.name === 'QuotaExceededError') text = 'Zu wenig lokaler Speicherplatz.';
    if (error instanceof DocumentError) text = error.message;
    reply({ error: text });
  });
  return true;
});
