// Packages the built Go desktop app (desktop/build/bin) into an installer for this system and
// writes it to release-go/. Run node scripts/build-desktop-go.mjs first.
//   macOS: VariantScope-<version>-mac-<arch>.dmg (Apple's own hdiutil; drag the app to Applications)
//   Windows: VariantScope-Setup-<version>-win-x64.exe (the NSIS installer; build with --installer)
//            and VariantScope-Portable-<version>-win-x64.exe (the app itself; needs WebView2)
// Usage: node scripts/package-desktop-go.mjs
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const BIN = path.join(ROOT, 'desktop', 'build', 'bin');
const OUT = path.join(ROOT, 'release-go');
const { version } = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const arch = process.arch === 'arm64' ? 'arm64' : 'x64';

// Runs a command, showing its output, and stops if it fails.
const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });

// macOS: a compressed disk image with the app and a shortcut to the Applications folder.
function packageMac() {
  const app = path.join(BIN, 'VariantScope.app');
  if (!existsSync(app)) throw new Error(`No app at ${app}; build it first.`);
  const stage = mkdtempSync(path.join(tmpdir(), 'vs-dmg-'));
  try {
    // ditto copies the app without iCloud Drive file metadata (which breaks the signature).
    const staged = path.join(stage, 'VariantScope.app');
    run('ditto', ['--norsrc', '--noextattr', app, staged]);
    // The app must be the version being released.
    const built = execFileSync(
      'plutil',
      [
        '-extract',
        'CFBundleShortVersionString',
        'raw',
        path.join(staged, 'Contents', 'Info.plist'),
      ],
      { encoding: 'utf8' },
    ).trim();
    if (built !== version) {
      throw new Error(`The built app is version ${built}, not ${version}. Rebuild it first.`);
    }
    // Ad-hoc sign the clean copy (no Apple certificate is used) and stop if it does not verify.
    run('codesign', ['--force', '--deep', '--sign', '-', staged]);
    run('codesign', ['--verify', '--deep', '--strict', staged]);
    symlinkSync('/Applications', path.join(stage, 'Applications'));
    const dmg = path.join(OUT, `VariantScope-${version}-mac-${arch}.dmg`);
    run('hdiutil', [
      'create',
      '-volname',
      `VariantScope ${version}`,
      '-srcfolder',
      stage,
      '-format',
      'UDZO',
      '-ov',
      dmg,
    ]);
    console.log(`Made ${dmg}`);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

// Windows: the installer Wails made with NSIS, and the app itself as the portable version.
function packageWindows() {
  const made = readdirSync(BIN).find((f) => /-installer\.exe$/i.test(f));
  if (!made) throw new Error('No installer in desktop/build/bin; build with --installer first.');
  const setup = path.join(OUT, `VariantScope-Setup-${version}-win-x64.exe`);
  const portable = path.join(OUT, `VariantScope-Portable-${version}-win-x64.exe`);
  copyFileSync(path.join(BIN, made), setup);
  copyFileSync(path.join(BIN, 'VariantScope.exe'), portable);
  console.log(`Made ${setup}\nMade ${portable}`);
}

mkdirSync(OUT, { recursive: true });
if (process.platform === 'darwin') packageMac();
else if (process.platform === 'win32') packageWindows();
else {
  console.error(`Packaging for ${process.platform} is not written yet.`);
  process.exit(1);
}
