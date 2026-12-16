// Loads the demo data in /data. Swap these fetches for calls to your own API
// (or your platform's product feed) when you connect a real backend.

const cache = new Map();

export class FileProtocolError extends Error {
  constructor() {
    super('Browsers block loading data from file:// pages. Run "npm start" (or any static server) and open http://127.0.0.1:8080/ instead.');
    this.name = 'FileProtocolError';
  }
}

export function loadJSON(name) {
  if (location.protocol === 'file:') return Promise.reject(new FileProtocolError());
  if (!cache.has(name)) {
    const request = fetch(`data/${name}.json`).then((response) => {
      if (!response.ok) throw new Error(`Could not load data/${name}.json (HTTP ${response.status}).`);
      return response.json();
    });
    request.catch(() => cache.delete(name));
    cache.set(name, request);
  }
  return cache.get(name);
}

export function loadAll(names) {
  return Promise.all(names.map(loadJSON));
}

// Shows a readable message at the top of <main> when data cannot be loaded.
export function showLoadError(error) {
  console.error(error);
  const main = document.querySelector('main');
  if (!main || main.querySelector('.load-error')) return;
  const box = document.createElement('p');
  box.className = 'notice notice-error load-error';
  box.setAttribute('role', 'alert');
  box.textContent = error instanceof FileProtocolError ? error.message : `Something went wrong while loading the store data. ${error.message}`;
  const container = main.querySelector('.container') || main;
  container.prepend(box);
}
