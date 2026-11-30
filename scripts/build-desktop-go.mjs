// Builds the Go (Wails) desktop app for this computer: the shared UI with Vite, then the Go app
// with the version from package.json. On macOS it then ad-hoc signs the app, like
// scripts/adhoc-sign.cjs does for Electron (no Apple certificate is used).
// Usage: node scripts/build-desktop-go.mjs [wails platform, e.g. darwin/arm64] [--installer]
// --installer (Windows only) also makes the NSIS installer. It installs for the current user (no
// administrator needed, like the Electron installer) and, if the PC has no WebView2 runtime,
// runs Microsoft's small WebView2 setup, which downloads it.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const DESKTOP = path.join(ROOT, 'desktop');
const { version } = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const args = process.argv.slice(2);
const installer = args.includes('--installer') && process.platform === 'win32';
const platform = args.find((a) => !a.startsWith('--'));

// Runs a command, showing its output, and stops the build if it fails.
const run = (cmd, args, cwd = ROOT) =>
  execFileSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' });

// Keeps wails.json's product version (used in Info.plist and the Windows file info) in step.
const wailsJsonPath = path.join(DESKTOP, 'wails.json');
const wailsJson = JSON.parse(readFileSync(wailsJsonPath, 'utf8'));
if (wailsJson.info.productVersion !== version) {
  wailsJson.info.productVersion = version;
  writeFileSync(wailsJsonPath, `${JSON.stringify(wailsJson, null, 2)}\n`);
}

run('npm', ['run', 'build:desktop']);
const startedAt = Date.now();
// Called directly, never through a shell: a shell would split the -ldflags value at its spaces.
// (On Windows that means naming wails.exe, because only a shell looks up the .exe ending.)
const wails = spawnSync(
  process.platform === 'win32' ? 'wails.exe' : 'wails',
  [
    'build',
    '-s', // the UI was built above
    '-skipbindings', // the bridge calls window.go directly; no generated JS/TS files needed
    '-trimpath',
    ...(platform ? ['-platform', platform] : []),
    // Linux: use WebKitGTK 4.1 (the version current Ubuntu ships; 4.0 is no longer available).
    ...(process.platform === 'linux' ? ['-tags', 'webkit2_41'] : []),
    ...(installer ? ['-nsis', '-installscope', 'user', '-webview2', 'download'] : []),
    '-ldflags',
    `-s -w -X main.version=${version}`,
  ],
  { cwd: DESKTOP, stdio: 'inherit' },
);
if (wails.error) {
  console.error(`Could not start wails: ${wails.error.message}`);
  process.exit(1);
}
if (wails.status !== 0) {
  // On macOS, Wails' own signing step fails inside iCloud Drive (file metadata) after the app was
  // built; the signing below replaces it. Anything else, or a missing fresh app, is a real failure.
  const exe = path.join(
    DESKTOP,
    'build',
    'bin',
    'VariantScope.app',
    'Contents',
    'MacOS',
    'VariantScope',
  );
  let fresh;
  try {
    fresh = process.platform === 'darwin' && statSync(exe).mtimeMs >= startedAt - 1000;
  } catch {
    fresh = false; // no app was built
  }
  if (!fresh) process.exit(wails.status ?? 1);
  console.log('Wails could not sign the app (iCloud file metadata); signing it again below.');
}

// Ad-hoc signs a macOS app and checks the signature; returns false if the check fails.
function signMac(app) {
  // codesign refuses files carrying extended attributes, so clear them first.
  run('xattr', ['-cr', app]);
  const sign = spawnSync('codesign', ['--force', '--deep', '--sign', '-', app], {
    stdio: 'inherit',
  });
  if (sign.status !== 0) return false;
  const check = spawnSync('codesign', ['--verify', '--deep', '--strict', app], {
    stdio: 'inherit',
  });
  return check.status === 0;
}

if (process.platform === 'darwin') {
  const app = path.join(DESKTOP, 'build', 'bin', 'VariantScope.app');
  if (!signMac(app)) {
    // Inside iCloud Drive, macOS adds Finder metadata back right away, so the signature never
    // verifies there. Sign a copy outside the synced folder instead (see README, iCloud note).
    const outside = path.join(tmpdir(), 'variantscope-go', 'VariantScope.app');
    rmSync(path.dirname(outside), { recursive: true, force: true });
    mkdirSync(path.dirname(outside), { recursive: true });
    run('ditto', ['--norsrc', '--noextattr', app, outside]);
    if (!signMac(outside)) process.exit(1);
    console.log(`Signed app (outside iCloud Drive): ${outside}`);
  } else {
    console.log(`Signed app: ${app}`);
  }
}
