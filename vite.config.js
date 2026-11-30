// Vite config: one codebase, two builds (web for GitHub Pages, electron for the desktop app).
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { buildCsp } from './electron/csp.js';

// Injects the CSP <meta> tag into built HTML only (the dev server needs inline styles for HMR).
function cspPlugin(isElectron) {
  return {
    name: 'variantscope-csp',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: buildCsp(isElectron ? 'electron' : 'web'),
        },
        injectTo: 'head-prepend',
      },
    ],
  };
}

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// 3Dmol contains one eval() that only runs if a callback is passed as a *string* (a py3Dmol
// feature). We never do that, and the strict CSP would block it anyway, so the build replaces it
// with a thrown error: the shipped bundle contains no eval. The build fails if the code changes.
function noEvalPlugin() {
  const EVAL_CALL = 'callback = eval("(" + callback + ")");';
  return {
    name: 'variantscope-no-eval',
    apply: 'build',
    transform(code, id) {
      if (!id.includes('3Dmol.es6.js')) return null;
      if (!code.includes(EVAL_CALL))
        throw new Error('3Dmol eval call not found: update noEvalPlugin.');
      return code.replace(EVAL_CALL, 'throw new Error("String callbacks are not supported.");');
    },
  };
}

// Go desktop build only: loads the saved items (/vs-preferences.js, made by Go) and
// desktop/bridge/wails-bridge.js (which defines window.api) before the app's own code, and ships
// the bridge next to index.html.
function wailsBridgePlugin() {
  const BRIDGE = 'desktop/bridge/wails-bridge.js';
  return {
    name: 'variantscope-wails-bridge',
    apply: 'build',
    transformIndexHtml: () => [
      // Served by the Go app itself (the saved items); must load before the bridge.
      { tag: 'script', attrs: { src: './vs-preferences.js' }, injectTo: 'head' },
      { tag: 'script', attrs: { src: './wails-bridge.js' }, injectTo: 'head' },
    ],
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'wails-bridge.js',
        source: readFileSync(new URL(`./${BRIDGE}`, import.meta.url), 'utf8'),
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // "electron" is the Electron build; "desktop" is the Go (Wails) build. Both are desktop pages
  // with no direct network access, served from the app itself.
  const isDesktopGo = mode === 'desktop';
  const isElectron = mode === 'electron' || isDesktopGo;
  return {
    root: 'src',
    // Electron serves files from its own app:// protocol; Pages needs the repo-name subpath.
    base: isElectron ? './' : (process.env.VITE_BASE ?? '/'),
    define: { __APP_VERSION__: JSON.stringify(version), __E2E__: JSON.stringify(mode === 'e2e') },
    plugins: [noEvalPlugin(), cspPlugin(isElectron), ...(isDesktopGo ? [wailsBridgePlugin()] : [])],
    server: { port: 5173, strictPort: true },
    build: {
      outDir: isDesktopGo
        ? '../desktop/frontend/dist'
        : isElectron
          ? '../dist/electron-renderer'
          : mode === 'e2e'
            ? '../dist/e2e'
            : '../dist/web',
      emptyOutDir: true,
      target: 'es2022',
    },
  };
});
