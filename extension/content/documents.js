(() => {
  const astrid = globalThis.Astrid ??= {};

  async function request(action, projectId, extra = {}) {
    let response;
    try {
      response = await chrome.runtime.sendMessage({ type: 'astrid.documents', action, projectId, ...extra });
    } catch {
      throw new Error('Lokaler Dateispeicher nicht erreichbar. Bitte lade die Seite neu.');
    }
    if (!response || response.error) throw new Error(response?.error || 'Keine Antwort vom Dateispeicher.');
    return response.value;
  }

  astrid.documents = {
    async list(projectId) {
      const entries = await request('list', projectId);
      return entries.sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
    },

    async add(projectId, file) {
      if (!(file instanceof File)) throw new Error('Bitte wähle eine Datei aus.');
      if (file.size > 10 * 1024 * 1024) throw new Error('Die Datei darf maximal 10 MiB groß sein.');
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reader.onabort = () => reject(new Error('Die Datei konnte nicht gelesen werden.'));
        reader.onload = () => resolve(reader.result.slice(reader.result.lastIndexOf(',') + 1));
        reader.readAsDataURL(file);
      });
      return request('add', projectId, { name: file.name, data });
    },

    async download(projectId, id) {
      const { name, data } = await request('download', projectId, { id });
      const bytes = Uint8Array.fromBase64
        ? Uint8Array.fromBase64(data)
        : Uint8Array.from(atob(data), c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
      // Keep the link detached so page scripts never see its URL in the DOM.
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    },

    async remove(projectId, id) { await request('remove', projectId, { id }); },
    async clear(projectId) { await request('clear', projectId); },
  };
})();
