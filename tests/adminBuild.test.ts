// The admin app's build: no secret reaches it, its security policy is strict, its icons come
// from assets/admin-icon, and the service worker caches its own files and nothing else.
// Builds into a temporary folder, with stand-in secrets in the environment. Calls no API.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { ADMIN, contentSecurityPolicy } from '../admin/src/config.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = mkdtempSync(join(tmpdir(), 'oms-admin-build-'));
const STAND_IN = 'STAND-IN-SECRET-5f3a9c';
const LOOKS_LIKE_A_MAC = /\b[0-9a-f]{2}([:-][0-9a-f]{2}){5}\b/i;

function allFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? allFiles(path) : [path];
  });
}

before(() => {
  execFileSync(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', 'admin', '--outDir', OUT, '--emptyOutDir', '--logLevel', 'error'], {
    cwd: ROOT,
    env: {
      ...process.env,
      VITE_ADMIN_KEY: STAND_IN,
      VITE_ADMIN_MAC: STAND_IN,
      VITE_X_ADMIN_KEY: STAND_IN,
      ADMIN_KEY: STAND_IN,
      ADMIN_MAC: STAND_IN,
      X_ADMIN_KEY: STAND_IN,
      X_ADMIN_MAC: STAND_IN,
    },
    stdio: 'pipe',
  });
});

after(() => rmSync(OUT, { recursive: true, force: true }));

test('no secret from the environment or of a secret shape reaches the build', () => {
  const files = allFiles(OUT).filter((file) => !file.endsWith('.png'));
  assert.ok(files.length >= 4);
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    assert.ok(!text.includes(STAND_IN), `${file} holds an environment value`);
    assert.ok(!LOOKS_LIKE_A_MAC.test(text), `${file} holds a MAC address`);
    assert.ok(!/X-Admin-Key["']?\s*:\s*["'][^"']+["']/i.test(text), `${file} holds a fixed key header`);
  }
});

test('the admin source holds no MAC address or long secret-like value', () => {
  const files = [...allFiles(join(ROOT, 'admin/src')), join(ROOT, 'admin/vite.config.ts'), join(ROOT, 'admin/public/sw.js')];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    assert.ok(!LOOKS_LIKE_A_MAC.test(text), `${file} holds a MAC address`);
    assert.ok(!/['"`][A-Za-z0-9+/_=-]{32,}['"`]/.test(text), `${file} holds a long value that could be a key`);
  }
});

test('the page carries the strict policy: own files, and only the API besides', () => {
  const policy = contentSecurityPolicy();
  for (const part of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "base-uri 'none'", "form-action 'none'"]) assert.ok(policy.includes(part), part);
  assert.ok(!policy.includes('unsafe'));
  assert.ok(!policy.includes('*'));
  const html = readFileSync(join(OUT, 'index.html'), 'utf8');
  const meta = /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(html);
  assert.equal(meta?.[1]?.replaceAll('&#39;', "'"), policy);
  assert.ok(html.indexOf('Content-Security-Policy') < html.indexOf('<script'), 'the policy comes before any script');
  // No inline script or style: the policy would stop them.
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html));
  assert.ok(!/<style\b|\sstyle="|\son\w+="/.test(html));
  assert.ok(!/(?:src|href)="https?:/.test(html), 'nothing loads from another site');
  for (const stage of Object.values(ADMIN.stages)) assert.ok(policy.includes(new URL(stage.baseUrl).origin));
});

test('the port is 4175 and strict, for the build served and for a dev server', () => {
  assert.equal(ADMIN.port, 4175);
  const config = readFileSync(join(ROOT, 'admin/vite.config.ts'), 'utf8');
  assert.ok(/host: 'localhost'/.test(config));
  assert.ok(/strictPort: true/.test(config));
  assert.ok(/preview: local/.test(config));
  assert.ok(/server: \{ host: local\.host, port: local\.port, strictPort: local\.strictPort \}/.test(config));
});

test('dev is the default stage', () => {
  assert.equal(ADMIN.defaultStage, 'dev');
  assert.ok(ADMIN.stages.dev.baseUrl.endsWith('/dev-v1'));
  assert.ok(ADMIN.stages.prod.baseUrl.endsWith('/prod-v1'));
});

test('the manifest makes it installable, with icons from assets/admin-icon at their stated sizes', () => {
  const manifest = JSON.parse(readFileSync(join(OUT, 'manifest.webmanifest'), 'utf8')) as {
    name: string; short_name: string; start_url: string; display: string; icons: { src: string; sizes: string; type: string }[];
  };
  assert.ok(manifest.name && manifest.short_name);
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.display, 'standalone');
  const sizes = manifest.icons.map((icon) => icon.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
  for (const icon of manifest.icons) {
    const built = readFileSync(join(OUT, icon.src));
    const original = readFileSync(join(ROOT, 'assets/admin-icon', icon.src.slice('/icons/'.length)));
    assert.ok(built.equals(original), `${icon.src} differs from its asset`);
    // A PNG's width and height are at bytes 16 and 20.
    assert.equal(`${built.readUInt32BE(16)}x${built.readUInt32BE(20)}`, icon.sizes, icon.src);
  }
});

// The real sw.js, run with stand-ins for what a browser gives it.
function loadWorker() {
  const listeners = new Map<string, (event: unknown) => void>();
  const fetched: string[] = [];
  const stored = new Map<string, unknown>();
  const added: string[] = [];
  const cache = {
    addAll: async (urls: string[]) => void added.push(...urls),
    put: async (key: string, value: unknown) => void stored.set(key, value),
  };
  const sandbox = {
    self: {
      addEventListener: (name: string, listener: (event: unknown) => void) => void listeners.set(name, listener),
      location: { origin: 'http://localhost:4175' },
      skipWaiting: async () => undefined,
      clients: { claim: async () => undefined },
    },
    caches: {
      open: async () => cache,
      keys: async () => [],
      delete: async () => true,
      match: async (key: string) => stored.get(key),
    },
    fetch: async (request: { url: string }) => {
      fetched.push(request.url);
      return { ok: true, clone: () => ({ copy: request.url }) };
    },
    URL,
    Promise,
    Response: { error: () => 'network error' },
  };
  vm.runInNewContext(readFileSync(join(ROOT, 'admin/public/sw.js'), 'utf8'), sandbox);
  const onFetch = (url: string, method = 'GET') => {
    let answered: Promise<unknown> | null = null;
    listeners.get('fetch')!({ request: { url, method }, respondWith: (value: Promise<unknown>) => (answered = value) });
    return answered as Promise<unknown> | null;
  };
  return { listeners, onFetch, stored, added, fetched };
}

test('the service worker leaves every API request alone', () => {
  const worker = loadWorker();
  for (const stage of Object.values(ADMIN.stages)) {
    for (const path of ['/v1/reports', '/v1/reports/summary', '/v1/reports/a.USERNAME.b/audit', '/v1/users/a/audit']) {
      assert.equal(worker.onFetch(stage.baseUrl + path), null, path);
    }
    for (const path of ['/v1/reports/a.USERNAME.b/dismiss', '/v1/users/a/delete']) assert.equal(worker.onFetch(stage.baseUrl + path, 'POST'), null, path);
  }
  assert.equal(worker.fetched.length, 0);
  assert.equal(worker.stored.size, 0);
});

test('the service worker caches only the listed files of this origin', async () => {
  const worker = loadWorker();
  // Not listed, or not a GET: no answer from the worker, nothing cached.
  assert.equal(worker.onFetch('http://localhost:4175/v1/reports'), null);
  assert.equal(worker.onFetch('http://localhost:4175/anything.json'), null);
  assert.equal(worker.onFetch('http://localhost:4175/assets/admin.js', 'POST'), null);
  assert.equal(worker.onFetch('https://example.com/assets/admin.js'), null);
  assert.equal(worker.stored.size, 0);
  // A listed file comes from the network, and a copy is kept.
  await worker.onFetch('http://localhost:4175/assets/admin.js');
  await new Promise((done) => setImmediate(done));
  assert.deepEqual([...worker.stored.keys()], ['/assets/admin.js']);
  assert.deepEqual(worker.fetched, ['http://localhost:4175/assets/admin.js']);
});

test('the service worker lists exactly what the build makes', () => {
  const worker = loadWorker();
  let installed: Promise<unknown> | undefined;
  worker.listeners.get('install')!({ waitUntil: (value: Promise<unknown>) => (installed = value) });
  return Promise.resolve(installed).then(() => {
    const built = allFiles(OUT)
      .map((file) => `/${relative(OUT, file).split(sep).join('/')}`)
      .filter((path) => path !== '/sw.js');
    assert.deepEqual([...worker.added].filter((path) => path !== '/').sort(), built.sort());
    assert.ok(worker.added.includes('/'));
  });
});
