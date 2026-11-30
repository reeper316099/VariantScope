// Runs the Go desktop app's self-test (nav or gene) once, in background mode with a throwaway data
// folder, and exits with its result. On Linux CI there is no screen, so it runs under xvfb-run.
// Usage: node scripts/selftest-desktop-go.mjs <nav|gene>
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const mode = process.argv[2];
if (mode !== 'nav' && mode !== 'gene') {
  console.error('Usage: node scripts/selftest-desktop-go.mjs <nav|gene>');
  process.exit(2);
}
const BIN = path.join(import.meta.dirname, '..', 'desktop', 'build', 'bin');
// The built app for this system.
const exe = {
  darwin: path.join(BIN, 'VariantScope.app', 'Contents', 'MacOS', 'VariantScope'),
  win32: path.join(BIN, 'VariantScope.exe'),
  linux: path.join(BIN, 'VariantScope'),
}[process.platform];
if (!exe || !existsSync(exe)) {
  console.error(`No built app found at ${exe}. Run node scripts/build-desktop-go.mjs first.`);
  process.exit(2);
}

const userData = mkdtempSync(path.join(tmpdir(), 'vs-selftest-'));
const env = {
  ...process.env,
  VARIANTSCOPE_SELFTEST: mode,
  VARIANTSCOPE_BACKGROUND: '1',
  VARIANTSCOPE_USER_DATA: userData,
};
const [cmd, args] =
  process.platform === 'linux' && !process.env.DISPLAY ? ['xvfb-run', ['-a', exe]] : [exe, []];
const result = spawnSync(cmd, args, { env, stdio: 'inherit', timeout: 300_000 });
// On Windows the web view's helper processes can keep files open for a moment after the app has
// quit, so retry the cleanup; a leftover temporary folder must not fail the test.
try {
  rmSync(userData, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
} catch (err) {
  console.warn(`Could not remove the temporary data folder (${err.code}); leaving it.`);
}
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
