// Copies the page's small saved items (saved-genes list, folders, recent searches, theme) from
// Chromium's storage to <userData>/preferences.json when the window closes. The Go version of the
// desktop app reads that file (desktop/preferences.go), so your list and folders come with you
// when you switch. Saved API responses are not copied (they are already files on disk).
import { rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

// The same name rule as the Go app: the page's own "vs:" items, never "vs:http:..." responses.
const KEY = /^vs:[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const MAX_ITEM = 1 << 20;
const MAX_TOTAL = 5 << 20;
const READ_TIMEOUT_MS = 2000;

// Runs in the page: every localStorage item as {name: text}.
const READ_SCRIPT =
  'JSON.stringify(Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])))';

// Keeps only allowed items within the size limits (same limits as the Go app).
export function pickPreferences(all) {
  const out = {};
  let total = 0;
  for (const [key, value] of Object.entries(all ?? {})) {
    if (!KEY.test(key) || typeof value !== 'string' || value.length > MAX_ITEM) continue;
    if (total + value.length > MAX_TOTAL) continue;
    out[key] = value;
    total += value.length;
  }
  return out;
}

// Writes the file atomically (temporary file, then rename).
export async function writePreferences(userData, items) {
  const file = path.join(userData, 'preferences.json');
  const tmp = `${file}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(items));
  await rename(tmp, file);
}

// Reads the items from the window's page and writes them; gives up quietly after 2 s so closing
// the window never hangs. Resolves true if the file was written.
export async function exportPreferences(win, userData) {
  try {
    const raw = await Promise.race([
      win.webContents.executeJavaScript(READ_SCRIPT),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), READ_TIMEOUT_MS)),
    ]);
    await writePreferences(userData, pickPreferences(JSON.parse(raw)));
    return true;
  } catch {
    return false;
  }
}
