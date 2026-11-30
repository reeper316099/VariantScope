// Times desktop startup and measures memory, the same way for the Electron and Go builds.
// Usage: node scripts/bench-desktop.mjs <label> <path to executable> [runs]
// The app runs in background mode with a throwaway data folder, so it never takes focus.
// "Startup" is the time from launching the process until the home page first asks the desktop
// side for its saved data (the app prints "[bench] ready"). Memory is the total resident memory
// of the app's processes 3 seconds later, including the web engine processes it started.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const [label, exe, runsArg] = process.argv.slice(2);
if (!label || !exe) {
  console.error('Usage: node scripts/bench-desktop.mjs <label> <executable> [runs]');
  process.exit(2);
}
const RUNS = Number(runsArg ?? 5);
const READY_TIMEOUT_MS = 60_000;

// Reads every process as {pid, ppid, rss (KB), started (epoch ms), command}.
function processes() {
  const out = execFileSync('ps', ['-axo', 'pid=,ppid=,rss=,lstart=,comm='], { encoding: 'utf8' });
  return out
    .trim()
    .split('\n')
    .map((line) => {
      const m = line.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(\w+ \w+\s+\d+ [\d:]+ \d+)\s+(.*)$/);
      return m && { pid: +m[1], ppid: +m[2], rss: +m[3], started: Date.parse(m[4]), command: m[5] };
    })
    .filter(Boolean);
}

// Sums resident memory of the app and its children, plus WebKit helper processes started after
// launch (macOS runs a WKWebView's engine in separate processes that are not children).
function memoryMb(rootPid, launchedAt) {
  const all = processes();
  const tree = new Set([rootPid]);
  for (let grew = true; grew;) {
    grew = false;
    for (const p of all)
      if (tree.has(p.ppid) && !tree.has(p.pid)) {
        tree.add(p.pid);
        grew = true;
      }
  }
  const webkit = all.filter(
    (p) => /com\.apple\.WebKit/.test(p.command) && p.started >= launchedAt - 1000,
  );
  const kb = all.filter((p) => tree.has(p.pid)).reduce((sum, p) => sum + p.rss, 0);
  const webkitKb = webkit.reduce((sum, p) => sum + p.rss, 0);
  return { totalMb: (kb + webkitKb) / 1024, processes: tree.size + webkit.length };
}

// Launches the app once; resolves {startupMs, memory} or rejects on timeout or early exit.
function runOnce(userData) {
  return new Promise((resolve, reject) => {
    // lstart has one-second resolution, so round down to catch helpers started this second.
    const launchedAt = Math.floor(Date.now() / 1000) * 1000;
    const t0 = performance.now();
    const child = spawn(exe, [], {
      env: {
        ...process.env,
        VARIANTSCOPE_BENCH: '1',
        VARIANTSCOPE_BACKGROUND: '1',
        VARIANTSCOPE_USER_DATA: userData,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let done = false;
    const exited = new Promise((resolve) => child.once('exit', resolve));
    // Stops the app and waits until it has really exited (an app still closing would hold the
    // one-window-per-data-folder lock and make the next launch quit at once).
    const finish = (fn) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      child.kill('SIGTERM');
      const force = setTimeout(() => child.kill('SIGKILL'), 5000);
      exited.then(() => {
        clearTimeout(force);
        fn();
      });
    };
    const timer = setTimeout(
      () => finish(() => reject(new Error('Timed out waiting for "[bench] ready".'))),
      READY_TIMEOUT_MS,
    );
    let buffer = '';
    const onData = (chunk) => {
      buffer += chunk;
      if (!buffer.includes('[bench] ready')) return;
      const startupMs = performance.now() - t0;
      buffer = '';
      setTimeout(() => {
        const memory = memoryMb(child.pid, launchedAt);
        finish(() => resolve({ startupMs, memory }));
      }, 3000);
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('exit', (code) => {
      if (!done) finish(() => reject(new Error(`The app exited early (code ${code}).`)));
    });
  });
}

// The middle value of a list of numbers.
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const userData = mkdtempSync(path.join(tmpdir(), 'vs-bench-'));
try {
  await runOnce(userData); // warm-up run (not counted): fills the OS file cache
  const results = [];
  for (let i = 0; i < RUNS; i++) {
    results.push(await runOnce(userData));
    await new Promise((r) => setTimeout(r, 1500));
  }
  const summary = {
    label,
    runs: RUNS,
    startupMsMedian: Math.round(median(results.map((r) => r.startupMs))),
    startupMsAll: results.map((r) => Math.round(r.startupMs)),
    memoryMbMedian: Math.round(median(results.map((r) => r.memory.totalMb))),
    processes: results[0].memory.processes,
  };
  console.log(JSON.stringify(summary, null, 2));
} finally {
  rmSync(userData, { recursive: true, force: true });
}
