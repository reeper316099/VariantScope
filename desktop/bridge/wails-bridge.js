// Desktop (Go + Wails) only. Gives the shared UI the same window.api the Electron preload gave
// it, so nothing in src/ needs Wails-specific code. Each function checks its arguments, then
// calls a Go method that Wails binds as window.go.main.App.<Name> (Go checks them again).
// Wails loads its runtime (which creates window.go) before this file, and only this app's own
// page may call those methods.
(function () {
  'use strict';

  // The bound Go methods.
  const goApp = () => window.go.main.App;

  // Throws unless `value` is a non-empty string no longer than `max` characters.
  function requireString(value, name, max) {
    if (typeof value !== 'string' || value.length === 0 || value.length > max) {
      throw new TypeError(`${name} must be a non-empty string (max ${max} characters).`);
    }
    return value;
  }

  // Encodes bytes as base64 (Wails sends arguments as JSON, which has no byte type).
  function toBase64(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  }

  // Fetches an allowlisted API URL through Go (CORS-free, rate-limited, saved on disk).
  function fetchJson(url, options = {}) {
    requireString(url, 'url', 4096);
    const clean = { method: 'GET', body: '', responseType: 'json', noCache: false, group: '' };
    if (options.method !== undefined) {
      if (options.method !== 'GET' && options.method !== 'POST')
        throw new TypeError('method must be GET or POST.');
      clean.method = options.method;
    }
    if (options.body !== undefined) clean.body = requireString(options.body, 'body', 1_000_000);
    if (options.responseType !== undefined) {
      if (options.responseType !== 'json' && options.responseType !== 'text') {
        throw new TypeError('responseType must be json or text.');
      }
      clean.responseType = options.responseType;
    }
    if (options.noCache !== undefined) clean.noCache = options.noCache === true;
    if (options.group !== undefined) clean.group = requireString(options.group, 'group', 20);
    return goApp().FetchJSON(url, clean);
  }

  // Opens a native "Save as" dialog and writes the file; kind is "csv" (text) or "png" (bytes).
  function saveFile(kind, suggestedName, data) {
    if (kind !== 'csv' && kind !== 'png') throw new TypeError('kind must be csv or png.');
    requireString(suggestedName, 'suggestedName', 200);
    if (typeof data === 'string') return goApp().SaveFile(kind, suggestedName, data, false);
    if (data instanceof Uint8Array)
      return goApp().SaveFile(kind, suggestedName, toBase64(data), true);
    throw new TypeError('data must be a string or Uint8Array.');
  }

  // Asks Go to open an allowlisted https link in the system browser.
  function openExternal(url) {
    requireString(url, 'url', 4096);
    return goApp().OpenExternal(url);
  }

  // Lists saved data per gene: [{group, bytes, entries}] (for the home page).
  function listCache() {
    return goApp().ListCache();
  }

  // Deletes the saved data of some genes (an array of up to 100 gene tags) or all of it ("all").
  function deleteCache(target) {
    if (target === 'all') return goApp().DeleteCache(true, []);
    const valid = Array.isArray(target) && target.length <= 100;
    if (!valid) throw new TypeError('target must be "all" or an array of gene tags.');
    target.forEach((g) => requireString(g, 'gene tag', 20));
    return goApp().DeleteCache(false, target);
  }

  // Returns {name, version, platform, arch} for the About line.
  function getAppInfo() {
    return goApp().GetAppInfo();
  }

  // The page's small saved items (saved-genes list, folders, recent searches, theme), with the
  // same methods as localStorage. Go hands over the saved copy before the app starts
  // (/vs-preferences.js sets window.__vsPreferences); every change is written back to the
  // preferences file in the data folder.
  const savedItems =
    window.__vsPreferences && typeof window.__vsPreferences === 'object'
      ? window.__vsPreferences
      : {};
  const items = new Map(Object.entries(savedItems).filter(([, v]) => typeof v === 'string'));
  delete window.__vsPreferences;
  const preferences = Object.freeze({
    getItem: (key) => (items.has(String(key)) ? items.get(String(key)) : null),
    setItem(key, value) {
      const k = String(key);
      const v = String(value);
      if (v.length > 1_000_000) throw new DOMException('Item too large.', 'QuotaExceededError');
      items.set(k, v);
      goApp()
        .SetPreference(k, v)
        .catch(() => {});
    },
    removeItem(key) {
      const k = String(key);
      items.delete(k);
      goApp()
        .RemovePreference(k)
        .catch(() => {});
    },
    keys: () => [...items.keys()],
  });

  window.api = Object.freeze({
    preferences,
    fetchJson,
    saveFile,
    openExternal,
    listCache,
    deleteCache,
    getAppInfo,
  });

  // Menu actions from Go arrive as a Wails event and are passed on as the same "vs:menu" DOM
  // event the Electron menu used. The page ignores names it does not know.
  window.runtime.EventsOn('vs:menu', (action) => {
    if (typeof action === 'string') {
      window.dispatchEvent(new CustomEvent('vs:menu', { detail: action }));
    }
  });
})();
