// Tests for copying the Electron page's saved items to preferences.json (for the Go app).
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  exportPreferences,
  pickPreferences,
  writePreferences,
} from '../../electron/preferences-export.js';

describe('preferences export', () => {
  it('keeps the page items and drops saved responses, other names and oversized items', () => {
    const picked = pickPreferences({
      'vs:library': '{"value":["TP53"]}',
      'vs:folders': '{}',
      'vs:theme': '"dark"',
      'vs:recent-searches': '[]',
      'vs:http:TP53:GET\nhttps://x\n': '{}',
      other: 'x',
      'vs:big': 'a'.repeat((1 << 20) + 1),
      'vs:number': 5,
    });
    expect(Object.keys(picked).sort()).toEqual([
      'vs:folders',
      'vs:library',
      'vs:recent-searches',
      'vs:theme',
    ]);
  });

  it('writes the file the Go app reads', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'vs-prefs-'));
    try {
      await writePreferences(dir, { 'vs:theme': '"dark"' });
      expect(JSON.parse(readFileSync(path.join(dir, 'preferences.json'), 'utf8'))).toEqual({
        'vs:theme': '"dark"',
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('reads the items from the page, and gives up (false) if the page does not answer', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'vs-prefs-'));
    try {
      const page = (result) => ({ webContents: { executeJavaScript: () => result } });
      const ok = await exportPreferences(page(Promise.resolve('{"vs:theme":"\\"dark\\""}')), dir);
      expect(ok).toBe(true);
      expect(readFileSync(path.join(dir, 'preferences.json'), 'utf8')).toContain('vs:theme');
      const failed = await exportPreferences(page(Promise.reject(new Error('gone'))), dir);
      expect(failed).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
