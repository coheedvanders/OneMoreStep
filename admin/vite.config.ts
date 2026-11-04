import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { ADMIN, contentSecurityPolicy } from './src/config.ts';

// The admin app (local only, never published): always a build, served at exactly
// http://localhost:4175, so what is tested is what runs under the strict security policy.
const root = dirname(fileURLToPath(import.meta.url));
const ICONS_DIR = resolve(root, '../assets/admin-icon');
const FAVICON = '/icons/ios/32.png';

// The icons stay in assets/admin-icon. Those the app names (the manifest's and the favicon)
// are put into the git-ignored build output, under /icons/ with the same path.
function adminShell(): Plugin {
  return {
    name: 'one-more-step-admin-shell',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) => ({
        html,
        tags: [
          { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: contentSecurityPolicy() }, injectTo: 'head-prepend' },
          { tag: 'link', attrs: { rel: 'icon', type: 'image/png', href: FAVICON }, injectTo: 'head' },
        ],
      }),
    },
    generateBundle() {
      const manifest = JSON.parse(readFileSync(resolve(root, 'public/manifest.webmanifest'), 'utf8')) as { icons: { src: string }[] };
      for (const path of [FAVICON, ...manifest.icons.map((icon) => icon.src)]) {
        const source = readFileSync(resolve(ICONS_DIR, path.slice('/icons/'.length)));
        this.emitFile({ type: 'asset', fileName: path.slice(1), source });
      }
    },
  };
}

const local = {
  host: 'localhost',
  port: ADMIN.port,
  // Fail rather than pick another port: the API would refuse any other origin.
  strictPort: true,
  headers: {
    'Content-Security-Policy': `${contentSecurityPolicy()}; frame-ancestors 'none'`,
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
  },
};

export default defineConfig({
  base: '/',
  // Nothing comes in from environment files or variables: no prefix matches this.
  envPrefix: 'ONE_MORE_STEP_ADMIN_READS_NO_ENV_',
  plugins: [adminShell()],
  server: { host: local.host, port: local.port, strictPort: local.strictPort },
  preview: local,
  build: {
    outDir: 'dist',
    // The service worker lists these names, so they don't change between builds.
    modulePreload: { polyfill: false },
    rollupOptions: {
      output: {
        entryFileNames: 'assets/admin.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/admin[extname]',
      },
    },
  },
});
