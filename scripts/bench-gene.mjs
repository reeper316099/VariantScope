// Times opening a gene in the desktop app, the same way for the Electron and Go builds.
// Usage: node scripts/bench-gene.mjs <electron|go> <path to executable> [runs] [gene]
// Each launch runs desktop/selftest/gene.js in the app's page: it searches the gene and measures
// the time until every panel has finished. Launch 1 uses an empty data folder, so it downloads
// everything (depends on the internet). Launches 2..runs+1 reuse that folder, so the gene opens
// from saved data (this is the app's own speed). Apps run in background mode (never take focus).
import { _electron as electron } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const [kind, exe, runsArg, geneArg] = process.argv.slice(2);
if (!['electron', 'go'].includes(kind) || !exe) {
  console.error('Usage: node scripts/bench-gene.mjs <electron|go> <executable> [runs] [gene]');
  process.exit(2);
}
const RUNS = Number(runsArg ?? 5);
const GENE = geneArg ?? 'TP53';
const ROOT = path.join(import.meta.dirname, '..');
const SCRIPT = readFileSync(path.join(ROOT, 'desktop', 'selftest', 'gene.js'), 'utf8');

// Runs the Go app in its "gene" self-test mode; resolves {loadMs, states}.
function runGo(userData) {
  return new Promise((resolve, reject) => {
    const child = spawn(exe, [], {
      env: {
        ...process.env,
        VARIANTSCOPE_SELFTEST: 'gene',
        VARIANTSCOPE_SELFTEST_GENE: GENE,
        VARIANTSCOPE_BACKGROUND: '1',
        VARIANTSCOPE_USER_DATA: userData,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    const timer = setTimeout(() => child.kill('SIGKILL'), 300_000);
    child.on('exit', (code) => {
      clearTimeout(timer);
      const value = (name) => out.match(new RegExp(`\\[selftest\\] ${name}: (.*)`))?.[1];
      const loadMs = Number(value('load-ms'));
      if (code !== 0 || !Number.isFinite(loadMs))
        return reject(new Error(`Go self-test failed (code ${code}):\n${out.slice(-2000)}`));
      resolve({ loadMs, states: value('states') });
    });
  });
}

// Runs the Electron app and the same page script through Playwright; resolves {loadMs, states}.
async function runElectron(userData) {
  const app = await electron.launch({
    executablePath: exe,
    env: { ...process.env, VARIANTSCOPE_BACKGROUND: '1', VARIANTSCOPE_USER_DATA: userData },
    timeout: 60_000,
  });
  try {
    const page = await app.firstWindow();
    await page.waitForSelector('#gene-input');
    const reports = {};
    let finished;
    const done = new Promise((resolve) => (finished = resolve));
    await page.exposeFunction('__vsReport', (name, value) => {
      reports[name] = value;
      if (name === 'done') finished();
    });
    await page.evaluate(`window.__vsGene = ${JSON.stringify(GENE)};\n${SCRIPT}`);
    await Promise.race([
      done,
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 300_000)),
    ]);
    const states = JSON.parse(reports.states);
    if (reports.error || Object.values(states).some((s) => s !== 'ready'))
      throw new Error(`Electron run did not finish cleanly: ${JSON.stringify(reports)}`);
    return { loadMs: Number(reports['load-ms']), states: reports.states };
  } finally {
    await app.close();
  }
}

// The middle value of a list of numbers.
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const run = kind === 'go' ? runGo : runElectron;
const userData = mkdtempSync(path.join(tmpdir(), 'vs-bench-gene-'));
try {
  const network = await run(userData);
  const cached = [];
  for (let i = 0; i < RUNS; i++) cached.push((await run(userData)).loadMs);
  console.log(
    JSON.stringify({
      label: kind,
      gene: GENE,
      firstLoadFromInternetMs: network.loadMs,
      savedDataLoadMsMedian: median(cached),
      savedDataLoadMsAll: cached,
    }),
  );
} finally {
  rmSync(userData, { recursive: true, force: true });
}
