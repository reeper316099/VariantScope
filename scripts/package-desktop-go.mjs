// Packages the built Go desktop app (desktop/build/bin) into an installer for this system and
// writes it to release-go/. Run node scripts/build-desktop-go.mjs first.
//   macOS: VariantScope-<version>-mac-<universal|arm64|x64>.dmg (Apple's hdiutil; drag to Applications)
//   Windows: VariantScope-Setup-<version>-win-x64.exe (the NSIS installer; build with --installer)
//            and VariantScope-Portable-<version>-win-x64.exe (the app itself; needs WebView2),
//            plus the Microsoft Store package release-go-store/VariantScope-Store-<version>-x64.msix
//            (MakeAppx from the Windows SDK; unsigned, the Store signs it; not for GitHub Releases)
//   Linux: VariantScope-<version>-linux-amd64.deb (dpkg-deb; apt installs GTK and WebKitGTK)
//          and VariantScope-<version>-linux-x64.tar.gz (just the program)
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
  writeFileSync,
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
    // A universal app (Apple Silicon and Intel in one) is named "universal".
    const archs = execFileSync(
      'lipo',
      ['-archs', path.join(staged, 'Contents', 'MacOS', 'VariantScope')],
      { encoding: 'utf8' },
    ).trim();
    const macArch = archs.includes('x86_64') && archs.includes('arm64') ? 'universal' : arch;
    const dmg = path.join(OUT, `VariantScope-${version}-mac-${macArch}.dmg`);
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
  packageStore();
}

// Finds MakeAppx.exe in the newest installed Windows SDK.
function findMakeAppx() {
  const kits = path.join(
    process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)',
    'Windows Kits',
    '10',
    'bin',
  );
  const versions = existsSync(kits)
    ? readdirSync(kits)
        .filter((v) => /^10\./.test(v))
        .sort()
        .reverse()
    : [];
  for (const v of versions) {
    const exe = path.join(kits, v, 'x64', 'makeappx.exe');
    if (existsSync(exe)) return exe;
  }
  throw new Error('MakeAppx.exe not found (install the Windows SDK).');
}

// Windows: the Microsoft Store package (MSIX). Same identity, logos and capability as the
// Electron app's Store package; the Store signs it when it is submitted.
function packageStore() {
  const stage = mkdtempSync(path.join(tmpdir(), 'vs-msix-'));
  try {
    const assets = path.join(stage, 'Assets');
    mkdirSync(assets);
    copyFileSync(path.join(BIN, 'VariantScope.exe'), path.join(stage, 'VariantScope.exe'));
    for (const logo of readdirSync(path.join(ROOT, 'build', 'appx'))) {
      copyFileSync(path.join(ROOT, 'build', 'appx', logo), path.join(assets, logo));
    }
    const template = readFileSync(
      path.join(ROOT, 'desktop', 'build', 'windows', 'msix', 'AppxManifest.xml'),
      'utf8',
    );
    writeFileSync(
      path.join(stage, 'AppxManifest.xml'),
      template.replaceAll('__VERSION__', version),
    );
    const storeOut = path.join(ROOT, 'release-go-store');
    mkdirSync(storeOut, { recursive: true });
    const msix = path.join(storeOut, `VariantScope-Store-${version}-x64.msix`);
    // MakeAppx checks the manifest against Microsoft's schema while packing.
    run(findMakeAppx(), ['pack', '/d', stage, '/p', msix, '/o']);
    console.log(`Made ${msix}`);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

// Linux: a .deb (program, menu entry, icon; the libraries come from apt) and a .tar.gz.
function packageLinux() {
  const program = path.join(BIN, 'VariantScope');
  if (!existsSync(program)) throw new Error(`No program at ${program}; build it first.`);
  const stage = mkdtempSync(path.join(tmpdir(), 'vs-deb-'));
  try {
    const dir = (...parts) => {
      const full = path.join(stage, ...parts);
      mkdirSync(full, { recursive: true });
      return full;
    };
    copyFileSync(program, path.join(dir('usr', 'bin'), 'variantscope'));
    copyFileSync(
      path.join(ROOT, 'build', 'icon.png'),
      path.join(dir('usr', 'share', 'pixmaps'), 'variantscope.png'),
    );
    writeFileSync(
      path.join(dir('usr', 'share', 'applications'), 'variantscope.desktop'),
      [
        '[Desktop Entry]',
        'Type=Application',
        'Name=VariantScope',
        'Comment=Gene variant explorer (AlphaFold, ClinVar, gnomAD). Educational use only.',
        'Exec=variantscope',
        'Icon=variantscope',
        'Categories=Science;Biology;Education;',
        'Terminal=false',
        '',
      ].join('\n'),
    );
    // Ubuntu 24.04 renamed GTK's package (the "t64" change), so either name is accepted.
    writeFileSync(
      path.join(dir('DEBIAN'), 'control'),
      [
        'Package: variantscope',
        `Version: ${version}`,
        'Section: science',
        'Priority: optional',
        'Architecture: amd64',
        'Maintainer: reeper316099 <reeper316099@users.noreply.github.com>',
        'Depends: libgtk-3-0t64 | libgtk-3-0, libwebkit2gtk-4.1-0',
        'Homepage: https://github.com/reeper316099/VariantScope',
        'Description: Gene variant explorer (AlphaFold, ClinVar, gnomAD)',
        ' Shows where disease-linked protein variants cluster in the AlphaFold structure,',
        ' using ClinVar and gnomAD data. Educational use only. Not medical advice.',
        '',
      ].join('\n'),
    );
    run('chmod', ['755', path.join(stage, 'usr', 'bin', 'variantscope')]);
    const deb = path.join(OUT, `VariantScope-${version}-linux-amd64.deb`);
    run('dpkg-deb', ['--root-owner-group', '--build', stage, deb]);
    const tar = path.join(OUT, `VariantScope-${version}-linux-x64.tar.gz`);
    run('tar', ['-czf', tar, '-C', BIN, 'VariantScope']);
    console.log(`Made ${deb}\nMade ${tar}`);
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

mkdirSync(OUT, { recursive: true });
if (process.platform === 'darwin') packageMac();
else if (process.platform === 'win32') packageWindows();
else if (process.platform === 'linux') packageLinux();
else {
  console.error(`Packaging for ${process.platform} is not written yet.`);
  process.exit(1);
}
