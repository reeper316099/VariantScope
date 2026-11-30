// Desktop end-to-end tests for the Go (Wails) app, ported from the Electron tests. They run the
// real built app on Windows and drive its page through WebView2's debugging port, which is
// Microsoft's documented way to test WebView2 apps. Playwright cannot drive the macOS (WebKit) or
// Linux (WebKitGTK) web views, so this file only runs on Windows (GitHub Actions); macOS and Linux
// are covered by the Go app's own self-tests (scripts/selftest-desktop-go.mjs).
// The app's test hooks (desktop/e2e.go) are switched on with VARIANTSCOPE_E2E=1 only.
// Build first: node scripts/build-desktop-go.mjs
import { chromium, expect, test } from '@playwright/test';
import { spawn } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PANELS, panelState, selectInTable, waitSettled } from './helpers.js';

test.skip(
  process.platform !== 'win32',
  'Windows only: Playwright reaches the app through WebView2',
);

const ROOT = path.join(import.meta.dirname, '..', '..');
const EXE = path.join(ROOT, 'desktop', 'build', 'bin', 'VariantScope.exe');
const { version } = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const APP_URL = 'http://wails.localhost/';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let nextPort = 9301;

// Starts the app with a data folder and its test hooks on, connects Playwright to its page, and
// returns {page, close}. Each launch uses a new debugging port.
async function launch(userData, env = {}) {
  expect(existsSync(EXE), 'run `node scripts/build-desktop-go.mjs` first').toBe(true);
  const port = nextPort++;
  const child = spawn(EXE, [], {
    env: {
      ...process.env,
      VARIANTSCOPE_USER_DATA: userData,
      VARIANTSCOPE_E2E: '1',
      VARIANTSCOPE_E2E_CDP_PORT: String(port),
      ...env,
    },
    stdio: 'ignore',
  });
  const exited = new Promise((resolve) => child.once('exit', resolve));
  let browser;
  for (const deadline = Date.now() + 45_000; !browser;) {
    try {
      browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
    } catch (err) {
      if (Date.now() > deadline)
        throw new Error("The app's debugging port never opened.", { cause: err });
      await sleep(300);
    }
  }
  let page;
  for (const deadline = Date.now() + 30_000; !page;) {
    page = browser
      .contexts()
      .flatMap((c) => c.pages())
      .find((p) => p.url().startsWith(APP_URL));
    if (!page) {
      if (Date.now() > deadline) throw new Error('The app page never appeared.');
      await sleep(200);
    }
  }
  page.setDefaultTimeout(30_000);
  await page.waitForLoadState('load');
  // The app has started once it has filled in its version label.
  await expect(page.locator('#env-label')).toContainText('Desktop app');
  const close = async () => {
    await browser.close().catch(() => {});
    child.kill();
    await Promise.race([exited, sleep(10_000)]);
    await sleep(1000); // let WebView2's helper processes let go of the data folder
  };
  return { page, browser, close };
}

// Calls a bound Go method (only the test hooks need this; the app itself uses window.api).
const goCall = (page, method, ...args) =>
  page.evaluate(([m, a]) => window.go.main.App[m](...a), [method, args]);

test.describe.serial('Desktop app (Go, Windows)', () => {
  const userData = mkdtempSync(path.join(tmpdir(), 'vs-e2e-go-'));
  const saveDir = path.join(userData, 'exports');
  const openedLog = path.join(userData, 'opened.txt');
  const hookEnv = { VARIANTSCOPE_E2E_SAVE_DIR: saveDir, VARIANTSCOPE_E2E_OPENED_LOG: openedLog };
  let app;
  let page;
  const errors = [];

  // Starts (or restarts) the app for this group and collects page errors.
  const open = async () => {
    app = await launch(userData, hookEnv);
    page = app.page;
    // The CSP and navigation tests break the rules on purpose, so the browser's own "Refused
    // to ..." messages about those attempts are expected and not collected.
    page.on(
      'console',
      (m) =>
        m.type() === 'error' &&
        !/Refused to|Content Security Policy/.test(m.text()) &&
        errors.push(m.text()),
    );
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  };

  test.beforeAll(async () => {
    mkdirSync(saveDir, { recursive: true });
    await open();
  });
  test.afterAll(async () => {
    await app?.close();
  });

  test('launches with the right title, origin and desktop label', async () => {
    expect(await page.title()).toBe('VariantScope');
    expect(page.url()).toBe(APP_URL);
    await expect(page.locator('#env-label')).toContainText(`Desktop app v${version} (win32)`);
  });

  test('security: no Node in the page, the bridge has exactly its functions', async () => {
    expect(
      await page.evaluate(() => [typeof require, typeof process, typeof module, typeof Buffer]),
    ).toEqual(['undefined', 'undefined', 'undefined', 'undefined']);
    expect(await page.evaluate(() => Object.keys(window.api).sort())).toEqual([
      'deleteCache',
      'fetchJson',
      'getAppInfo',
      'listCache',
      'openExternal',
      'preferences',
      'saveFile',
    ]);
    // Everything Go offers the page: the app's functions plus the switched-off test hooks.
    expect(await page.evaluate(() => Object.keys(window.go.main.App).sort())).toEqual([
      'DeleteCache',
      'E2EClickMenu',
      'E2EMenu',
      'FetchJSON',
      'GetAppInfo',
      'ListCache',
      'OpenExternal',
      'RemovePreference',
      'SaveFile',
      'SelfTestReport',
      'SetPreference',
    ]);
  });

  test('security: strict CSP blocks eval, inline scripts and direct network access', async () => {
    const result = await page.evaluate(
      () =>
        new Promise((resolve) => {
          // Deliberate: a string timeout is eval, and this test proves the CSP blocks it.
          // eslint-disable-next-line no-implied-eval
          setTimeout('window.__stringEval = 1', 0);
          const script = document.createElement('script');
          script.textContent = 'window.__inline = 1';
          document.head.append(script);
          fetch('https://rest.uniprot.org/').then(
            () => resolve({ fetched: true }),
            () =>
              setTimeout(
                () =>
                  resolve({
                    fetched: false,
                    stringEval: window.__stringEval === 1,
                    inline: window.__inline === 1,
                  }),
                300,
              ),
          );
        }),
    );
    expect(result).toEqual({ fetched: false, stringEval: false, inline: false });
  });

  test('security: external navigation, new windows and permissions are blocked', async () => {
    await page.evaluate(() => {
      window.location.href = 'https://example.com/';
    });
    await page.waitForTimeout(1000);
    expect(page.url()).toBe(APP_URL);
    const pagesBefore = app.browser.contexts().flatMap((c) => c.pages()).length;
    expect(await page.evaluate(() => window.open('https://example.com/') === null)).toBe(true);
    await page.waitForTimeout(500);
    expect(app.browser.contexts().flatMap((c) => c.pages()).length).toBe(pagesBefore);
    expect(
      await page.evaluate(() =>
        navigator.permissions.query({ name: 'geolocation' }).then((p) => p.state),
      ),
    ).not.toBe('granted');
  });

  test('security: the host allowlist rejects other hosts, http, bad arguments and bad links', async () => {
    const blocked = await page.evaluate(() => window.api.fetchJson('https://example.com/'));
    expect(blocked).toMatchObject({ ok: false });
    expect(blocked.error).toContain('allowlist');
    expect(
      (
        await page.evaluate(() =>
          window.api.fetchJson('http://rest.uniprot.org/uniprotkb/P04637.json'),
        )
      ).error,
    ).toContain('https');
    expect(
      (await page.evaluate(() => window.api.fetchJson('https://rest.uniprot.org.evil.com/'))).ok,
    ).toBe(false);
    expect(
      await page.evaluate(() => {
        try {
          window.api.fetchJson(123);
          return 'no error';
        } catch (e) {
          return e.message;
        }
      }),
    ).toContain('non-empty string');
    expect(
      await page.evaluate(() => {
        try {
          window.api.saveFile('exe', 'x', 'y');
          return 'no error';
        } catch (e) {
          return e.message;
        }
      }),
    ).toContain('csv or png');
    expect(await page.evaluate(() => window.api.openExternal('https://example.com/'))).toEqual({
      ok: false,
    });
    expect(await page.evaluate(() => window.api.openExternal('file:///C:/Windows'))).toEqual({
      ok: false,
    });
  });

  test('security: the saved-data functions validate their input and cannot reach outside the cache', async () => {
    const bad = (target) =>
      page.evaluate((t) => {
        try {
          return window.api.deleteCache(t) instanceof Promise ? 'accepted' : 'no promise';
        } catch (e) {
          return e.message;
        }
      }, target);
    expect(await bad(123)).toContain('"all" or an array');
    expect(await bad('everything')).toContain('"all" or an array');
    expect(await bad({ length: 1 })).toContain('"all" or an array');
    // A well-formed list with unsafe tags reaches Go, which refuses it: 0 files removed.
    expect(await page.evaluate(() => window.api.deleteCache(['../evil', 'a/b', 'lower']))).toBe(0);
    expect(await page.evaluate(() => window.api.listCache())).toEqual(expect.any(Array));
  });

  test('search works through Go: TP53 loads, all panels ready, 3D view present', async () => {
    await page.fill('#gene-input', 'TP53');
    await page.press('#gene-input', 'Enter');
    const states = await waitSettled(page);
    for (const name of PANELS) expect(states[name], name).toBe('ready');
    await expect(page.locator('#viewer canvas')).toBeVisible();
    await expect(page.locator('#table tbody tr')).toHaveCount(50);
    const overview = page.locator('#overview-panel');
    await expect(overview).toHaveAttribute('data-state', 'ready');
    await expect(overview).toContainText('17p13.1');
    await expect(overview).toContainText('GRCh38');
    await expect(overview).toContainText('transcription factor');
    await expect(overview).not.toContainText('Not loaded');
    await selectInTable(page, 'p.Arg175His');
    await page.waitForTimeout(1200);
    expect(await page.locator('#viewer').getAttribute('data-selected-residue')).toBe('ARG175');
  });

  test('menu: structure, shortcuts, Focus Search, Toggle Dark Mode', async () => {
    const menu = await goCall(page, 'E2EMenu');
    const labels = menu.map((i) => i.label);
    const accel = (label) => menu.find((i) => i.label === label)?.accelerator;
    for (const label of [
      'File',
      'View',
      'Help',
      'Export CSV',
      'Export PNG',
      'Clear cache',
      'Focus Search',
      'Toggle Dark Mode',
      'About VariantScope',
      'GitHub Repository',
      'Report an Issue',
      'Data Sources',
    ])
      expect(labels, label).toContain(label);
    expect(accel('Export CSV')).toBe('CmdOrCtrl+E');
    expect(accel('Focus Search')).toBe('CmdOrCtrl+K');
    expect(accel('Toggle Dark Mode')).toBe('CmdOrCtrl+D');

    await page.locator('#theme-toggle').focus();
    await goCall(page, 'E2EClickMenu', 'Focus Search');
    await expect(page.locator('#gene-input')).toBeFocused();
    const before = await page.locator('html').getAttribute('data-theme');
    await goCall(page, 'E2EClickMenu', 'Toggle Dark Mode');
    await expect.poll(() => page.locator('html').getAttribute('data-theme')).not.toBe(before);
    await goCall(page, 'E2EClickMenu', 'Toggle Dark Mode');
  });

  test('menu: Export CSV and Export PNG save real files (no Save dialog in tests)', async () => {
    // Export writes the table's current rows, so clear the R175H filter left by the earlier test.
    await page.fill('#table input[type=search]', '');
    await goCall(page, 'E2EClickMenu', 'Export CSV');
    const csvPath = path.join(saveDir, 'TP53_variants.csv');
    await expect.poll(() => existsSync(csvPath)).toBe(true);
    const csv = readFileSync(csvPath, 'utf8').trim().split('\n');
    expect(csv[0]).toContain('gene,clinvar_id,protein_change');
    expect(csv.length).toBeGreaterThan(1000);
    await goCall(page, 'E2EClickMenu', 'Export PNG');
    const pngPath = path.join(saveDir, 'TP53_structure.png');
    await expect.poll(() => existsSync(pngPath)).toBe(true);
    const png = readFileSync(pngPath);
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(png.length).toBeGreaterThan(5_000);
  });

  test('menu: Help links open only allowlisted https pages (recorded, not opened)', async () => {
    for (const label of [
      'GitHub Repository',
      'Report an Issue',
      'UniProt',
      'AlphaFold DB',
      'ClinVar',
      'gnomAD',
    ])
      await goCall(page, 'E2EClickMenu', label);
    // A link inside the page goes through the same allowlist.
    await page.evaluate(() =>
      window.api.openExternal('https://github.com/reeper316099/VariantScope'),
    );
    await expect
      .poll(() => (existsSync(openedLog) ? readFileSync(openedLog, 'utf8').trim().split('\n') : []))
      .toEqual([
        'https://github.com/reeper316099/VariantScope',
        'https://github.com/reeper316099/VariantScope/issues',
        'https://www.uniprot.org/',
        'https://alphafold.ebi.ac.uk/',
        'https://www.ncbi.nlm.nih.gov/clinvar/',
        'https://gnomad.broadinstitute.org/',
        'https://github.com/reeper316099/VariantScope',
      ]);
  });

  test('BRCA1 also loads through Go', async () => {
    await page.fill('#gene-input', 'BRCA1');
    await page.press('#gene-input', 'Enter');
    const states = await waitSettled(page);
    for (const name of PANELS) expect(states[name], name).toBe('ready');
  });

  test('no page errors during the whole session (besides the deliberate CSP probes)', async () => {
    console.log('[desktop] collected page errors:', JSON.stringify(errors));
    expect(errors).toEqual([]);
  });

  test('the saved data lives in its own folder, apart from the web view data', async () => {
    const dir = path.join(userData, 'api-cache');
    expect(existsSync(dir)).toBe(true);
    expect(readdirSync(dir).length).toBeGreaterThan(10);
    expect(readdirSync(dir).every((f) => f.endsWith('.json'))).toBe(true);
    expect(existsSync(path.join(userData, 'preferences.json'))).toBe(true);
  });

  test('saved data persists across restarts: TP53 loads fast from disk and says it is cached', async () => {
    await app.close();
    await open();
    const started = Date.now();
    await page.fill('#gene-input', 'TP53');
    await page.press('#gene-input', 'Enter');
    const states = await waitSettled(page, 60_000);
    for (const name of PANELS) expect(states[name], name).toBe('ready');
    expect((Date.now() - started) / 1000).toBeLessThan(12);
    await expect(page.locator('#gene-header')).toContainText('cached');
  });

  test('home page: genes are saved automatically and listed with their size', async () => {
    await page.click('#brand-button');
    await expect(page.locator('#welcome')).toBeVisible();
    await expect(page.locator('#results')).toBeHidden();
    const tp53 = page.locator('.gene-card[data-symbol=TP53]');
    await expect(tp53).toBeVisible();
    await expect(tp53).toContainText('variants analysed');
    await expect(tp53).toContainText('pathogenic or likely pathogenic');
    await expect(tp53).toContainText(/\d+(\.\d)? MB/);
    await expect(page.locator('.gene-card[data-symbol=BRCA1]')).toBeVisible();
    await expect(page.locator('#home-storage')).toContainText('saved genes');
    const saved = await page.evaluate(() => window.api.listCache());
    expect(saved.map((g) => g.group)).toEqual(expect.arrayContaining(['TP53', 'BRCA1']));
    const files = readdirSync(path.join(userData, 'api-cache'));
    expect(files.some((f) => f.startsWith('TP53~'))).toBe(true);
  });

  test('home page: Open shows a saved gene straight from disk, no download', async () => {
    const started = Date.now();
    await page.click('.gene-card[data-symbol=TP53] >> text=Open');
    const states = await waitSettled(page, 60_000);
    for (const name of PANELS) expect(states[name], name).toBe('ready');
    expect((Date.now() - started) / 1000).toBeLessThan(12);
    await expect(page.locator('#gene-header')).toContainText('cached');
    await expect(page.locator('#gene-header')).not.toContainText('Out of date');
  });

  test('header: Refresh data downloads the gene again and replaces the saved copy', async () => {
    await expect(page.locator('#gene-header')).toContainText('cached');
    await page.getByRole('button', { name: 'Refresh data' }).click();
    await expect(page.locator('#banners')).toContainText('Refreshing TP53');
    await expect(page.locator('#gene-header')).not.toContainText('cached', { timeout: 120_000 });
    for (const name of PANELS) expect(await panelState(page, name), name).toBe('ready');
  });

  test('home page: Delete removes only that gene (files, list entry and recent search)', async () => {
    await page.click('#brand-button');
    const card = page.locator('.gene-card[data-symbol=BRCA1]');
    await card.getByRole('button', { name: 'Delete BRCA1' }).click();
    await expect(card).toBeVisible();
    await expect(card.getByRole('button', { name: 'Delete BRCA1' })).toContainText('Click again');
    await card.getByRole('button', { name: 'Delete BRCA1' }).click();
    await expect(card).toHaveCount(0);
    await expect(page.locator('#banners')).toContainText('Deleted the saved data for BRCA1');
    const saved = await page.evaluate(() => window.api.listCache());
    expect(saved.map((g) => g.group)).not.toContain('BRCA1');
    expect(saved.map((g) => g.group)).toContain('TP53');
    expect(readdirSync(path.join(userData, 'api-cache')).some((f) => f.startsWith('BRCA1~'))).toBe(
      false,
    );
    await expect(page.locator('#recent-searches')).not.toContainText('BRCA1');
  });

  test('home page: the saved list survives a restart', async () => {
    await app.close();
    await open();
    await expect(page.locator('.gene-card[data-symbol=TP53]')).toBeVisible();
    await expect(page.locator('.gene-card[data-symbol=BRCA1]')).toHaveCount(0);
  });

  test('single instance: a second launch with the same data folder exits immediately', async () => {
    const child = spawn(EXE, [], {
      env: { ...process.env, VARIANTSCOPE_USER_DATA: userData },
      stdio: 'ignore',
    });
    const code = await new Promise((resolve) => {
      const timer = setTimeout(() => {
        child.kill();
        resolve('still running');
      }, 15_000);
      child.on('exit', (c) => {
        clearTimeout(timer);
        resolve(c);
      });
    });
    expect(code).not.toBe('still running');
    await expect(page.locator('#env-label')).toContainText('Desktop app'); // first copy still fine
  });

  test('menu: Clear cache empties the saved data and the home page list', async () => {
    await goCall(page, 'E2EClickMenu', 'Clear cache');
    await expect(page.locator('#banners')).toContainText('Cache cleared');
    await expect
      .poll(() =>
        existsSync(path.join(userData, 'api-cache'))
          ? readdirSync(path.join(userData, 'api-cache')).length
          : 0,
      )
      .toBe(0);
    await page.click('#brand-button');
    await expect(page.locator('.gene-card')).toHaveCount(0);
    await expect(page.locator('#home-empty')).toBeVisible();
  });
});

test.describe.serial('Desktop app (Go, Windows): offline', () => {
  const offlineData = mkdtempSync(path.join(tmpdir(), 'vs-e2e-go-offline-'));
  // A proxy address where nothing listens makes every request from Go fail, like a dead connection.
  const OFFLINE = { HTTPS_PROXY: 'http://127.0.0.1:9', HTTP_PROXY: 'http://127.0.0.1:9' };

  test('online first, to save TP53', async () => {
    const app = await launch(offlineData);
    await app.page.fill('#gene-input', 'TP53');
    await app.page.press('#gene-input', 'Enter');
    const states = await waitSettled(app.page);
    for (const name of PANELS) expect(states[name], name).toBe('ready');
    await app.close();
  });

  test('offline: an old saved gene still opens, labelled out of date, and a failed Refresh keeps it', async () => {
    // Make every saved response 8 days old. It is NOT deleted for its age; it is only labelled.
    const dir = path.join(offlineData, 'api-cache');
    for (const file of readdirSync(dir)) {
      const entry = JSON.parse(readFileSync(path.join(dir, file), 'utf8'));
      entry.fetchedAt = Date.now() - 8 * 86_400_000;
      writeFileSync(path.join(dir, file), JSON.stringify(entry));
    }
    const app = await launch(offlineData, OFFLINE);
    const { page } = app;
    await page.fill('#gene-input', 'TP53');
    await page.press('#gene-input', 'Enter');
    const states = await waitSettled(page, 90_000);
    for (const name of PANELS) expect(states[name], name).toBe('ready');
    await expect(page.locator('#banners')).toContainText('may be out of date');
    await expect(page.locator('#gene-header')).toContainText('Out of date');
    await expect(page.locator('#gene-header')).toContainText('cached 8 days ago');
    await page.getByRole('button', { name: 'Refresh data' }).click();
    await expect(page.locator('#banners .banner-error')).toContainText('Could not refresh TP53');
    await expect(page.locator('#gene-header h2')).toHaveText('TP53');
    await expect(page.locator('#table tbody tr').first()).toBeVisible();
    await page.click('#brand-button');
    await expect(page.locator('.gene-card[data-symbol=TP53]')).toContainText('Out of date');
    await app.close();
  });

  test('offline: a gene that was never saved shows a friendly error quickly', async () => {
    const app = await launch(offlineData, OFFLINE);
    const started = Date.now();
    await app.page.fill('#gene-input', 'MLH1');
    await app.page.press('#gene-input', 'Enter');
    await expect(app.page.locator('#banners .banner-error')).toContainText('offline');
    await expect(app.page.locator('#banners .banner-error')).toContainText('MLH1');
    expect(Date.now() - started).toBeLessThan(15_000);
    await app.close();
  });
});

// Folders on the home page (desktop app only). The saved list is seeded straight into the
// preferences file through Go, so these tests need no network and no downloads.
test.describe.serial('Desktop app (Go, Windows): folders', () => {
  const folderData = mkdtempSync(path.join(tmpdir(), 'vs-e2e-go-folders-'));
  let app;
  let page;
  const errors = [];

  const open = async () => {
    app = await launch(folderData);
    page = app.page;
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  };
  const gene = (symbol) => page.locator(`.gene-card[data-symbol=${symbol}]`);
  const folder = (name) => page.locator(`.folder-card[data-name="${name}"]`);
  const crumbs = () => page.getByRole('navigation', { name: 'Folder path' });
  const dialog = () => page.locator('dialog[open]');

  // Drags one element onto another with real mouse movements (what a person does).
  const drag = async (source, target) => {
    await source.scrollIntoViewIfNeeded();
    const from = await source.boundingBox();
    const to = await target.boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + 12);
    await page.mouse.down();
    await page.mouse.move(from.x + from.width / 2 + 12, from.y + 24, { steps: 4 });
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
    await page.mouse.up();
  };
  const newFolder = async (name) => {
    await page.click('#new-folder');
    await dialog().getByRole('textbox', { name: 'Folder name' }).fill(name);
    await dialog().getByRole('button', { name: 'Create' }).click();
  };

  test.beforeAll(async () => {
    await open();
    await page.evaluate(async () => {
      const entry = (symbol, at) => ({
        symbol,
        accession: 'P00000',
        proteinName: `${symbol} protein`,
        length: 100,
        queries: [],
        savedAt: Date.now(),
        lastOpenedAt: at,
        partial: false,
        analysed: 10,
        pathogenicPct: 50,
        capped: false,
      });
      const library = { TP53: entry('TP53', 3), BRCA1: entry('BRCA1', 2), CFTR: entry('CFTR', 1) };
      await window.go.main.App.SetPreference(
        'vs:library',
        JSON.stringify({ value: library, savedAt: Date.now(), ttl: null }),
      );
    });
    await page.reload();
    await expect(page.locator('#env-label')).toContainText('Desktop app');
    await expect(gene('TP53')).toBeVisible();
  });
  test.afterAll(async () => {
    await app?.close();
  });

  test('the desktop home page offers folders, with genes at the top level', async () => {
    await expect(page.locator('#new-folder')).toBeVisible();
    await expect(crumbs()).toContainText('All genes');
    await expect(page.locator('.gene-card')).toHaveCount(3);
    await expect(
      gene('TP53').getByRole('button', { name: /Choose the folders for TP53/ }),
    ).toBeVisible();
  });

  test('create a folder, and nest another inside it', async () => {
    await newFolder('Cancer');
    await expect(folder('Cancer')).toBeVisible();
    await expect(folder('Cancer')).toContainText('0 genes');
    await folder('Cancer').getByRole('button', { name: 'Open folder Cancer' }).click();
    await expect(crumbs()).toContainText('All genes');
    await expect(crumbs().locator('.crumb-current')).toHaveText('Cancer');
    await expect(page.locator('#home-empty')).toContainText('This folder is empty');
    await newFolder('Breast');
    await expect(folder('Breast')).toBeVisible();
    await folder('Breast').getByRole('button', { name: 'Open folder Breast' }).click();
    await expect(crumbs()).toContainText('Cancer');
    await expect(crumbs().locator('.crumb-current')).toHaveText('Breast');
    // The breadcrumb takes you back up.
    await crumbs().getByRole('button', { name: 'Cancer' }).click();
    await expect(folder('Breast')).toBeVisible();
    await crumbs().getByRole('button', { name: 'All genes' }).click();
    await expect(folder('Cancer')).toBeVisible();
    await expect(folder('Breast')).toHaveCount(0);
  });

  test('a duplicate or empty name shows a message and keeps the dialog open', async () => {
    await page.click('#new-folder');
    await dialog().getByRole('textbox', { name: 'Folder name' }).fill('cancer');
    await dialog().getByRole('button', { name: 'Create' }).click();
    await expect(dialog().getByRole('alert')).toContainText('already exists');
    await dialog().getByRole('textbox', { name: 'Folder name' }).fill('   ');
    await dialog().getByRole('button', { name: 'Create' }).click();
    await expect(dialog().getByRole('alert')).toContainText('Type a name');
    await page.keyboard.press('Escape');
    await expect(dialog()).toHaveCount(0);
  });

  test('"Folders..." puts one gene in several folders; it leaves the top level', async () => {
    await gene('BRCA1')
      .getByRole('button', { name: /Choose the folders for BRCA1/ })
      .click();
    await dialog().getByLabel('Cancer', { exact: true }).check();
    await dialog().getByLabel('Cancer / Breast', { exact: true }).check();
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(gene('BRCA1')).toHaveCount(0);
    await expect(folder('Cancer')).toContainText('1 gene');
    await folder('Cancer').getByRole('button', { name: 'Open folder Cancer' }).click();
    await expect(gene('BRCA1')).toBeVisible();
    await folder('Breast').getByRole('button', { name: 'Open folder Breast' }).click();
    await expect(gene('BRCA1')).toBeVisible();
    await crumbs().getByRole('button', { name: 'All genes' }).click();
  });

  test('drag and drop: a gene onto a folder, and a folder onto a folder', async () => {
    await drag(gene('TP53'), folder('Cancer'));
    await expect(gene('TP53')).toHaveCount(0);
    await newFolder('Heart');
    await drag(folder('Heart'), folder('Cancer'));
    await expect(folder('Heart')).toHaveCount(0);
    await folder('Cancer').getByRole('button', { name: 'Open folder Cancer' }).click();
    await expect(folder('Heart')).toBeVisible();
    await expect(gene('TP53')).toBeVisible();
    // Dropping on a breadcrumb moves it up: TP53 goes back to the top level.
    await drag(gene('TP53'), crumbs().getByRole('button', { name: 'All genes' }));
    await expect(gene('TP53')).toHaveCount(0);
    await crumbs().getByRole('button', { name: 'All genes' }).click();
    await expect(gene('TP53')).toBeVisible();
  });

  test('"Move to..." moves a folder, and refuses to put it inside itself', async () => {
    await folder('Cancer').getByRole('button', { name: 'Move folder Cancer' }).click();
    const own = dialog().getByLabel('Cancer / Breast', { exact: true });
    await expect(own).toHaveCount(0); // its own subfolders are not offered
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    await newFolder('Archive');
    await folder('Cancer').getByRole('button', { name: 'Move folder Cancer' }).click();
    await dialog().getByLabel('Archive', { exact: true }).check();
    await dialog().getByRole('button', { name: 'Move' }).click();
    await expect(folder('Cancer')).toHaveCount(0);
    await folder('Archive').getByRole('button', { name: 'Open folder Archive' }).click();
    await expect(folder('Cancer')).toBeVisible();
    await crumbs().getByRole('button', { name: 'All genes' }).click();
  });

  test('rename a folder', async () => {
    await folder('Archive').getByRole('button', { name: 'Rename folder Archive' }).click();
    await dialog().getByRole('textbox', { name: 'Folder name' }).fill('Old work');
    await dialog().getByRole('button', { name: 'Rename' }).click();
    await expect(folder('Old work')).toBeVisible();
    await expect(folder('Archive')).toHaveCount(0);
  });

  test('the layout survives a restart (saved in preferences.json)', async () => {
    await app.close();
    await open();
    await expect(folder('Old work')).toBeVisible();
    await expect(gene('TP53')).toBeVisible();
    await folder('Old work').getByRole('button', { name: 'Open folder Old work' }).click();
    await folder('Cancer').getByRole('button', { name: 'Open folder Cancer' }).click();
    await expect(crumbs()).toContainText('Old work');
    await expect(gene('BRCA1')).toBeVisible();
    await crumbs().getByRole('button', { name: 'All genes' }).click();
    const prefs = JSON.parse(readFileSync(path.join(folderData, 'preferences.json'), 'utf8'));
    expect(prefs['vs:folders']).toContain('Old work');
  });

  test('deleting only a folder keeps its genes saved; deleting with contents removes them', async () => {
    // "Old work" holds Cancer (which holds BRCA1 and Breast). Delete only "Old work".
    await folder('Old work').getByRole('button', { name: 'Delete folder Old work' }).click();
    await expect(dialog()).toContainText('subfolder');
    await dialog().getByRole('button', { name: 'Delete folder only' }).click();
    await expect(folder('Old work')).toHaveCount(0);
    await expect(folder('Cancer')).toBeVisible(); // moved up one level
    await expect(page.locator('.gene-card[data-symbol]')).toHaveCount(2); // TP53 + CFTR at the top
    // Cancer holds BRCA1 (also in Breast). Delete with contents: BRCA1 is only in these two.
    await folder('Cancer').getByRole('button', { name: 'Delete folder Cancer' }).click();
    await expect(dialog()).toContainText('BRCA1');
    await dialog().getByRole('button', { name: 'Delete folder and everything inside' }).click();
    await expect(folder('Cancer')).toHaveCount(0);
    await expect(page.locator('#home-storage')).toContainText('2 saved genes');
    await expect(gene('TP53')).toBeVisible();
    await expect(gene('CFTR')).toBeVisible();
    expect(errors).toEqual([]);
  });
});
