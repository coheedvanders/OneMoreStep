// The admin app stays apart (handover, 2026-11-04): the game and World Builder can't import
// it or its API client, it can't import them, and its source has no way in for secrets or
// for player text as HTML.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = /\.(ts|tsx|js|mjs|cjs|html)$/;
const IMPORT = /\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)|\bimport\s*['"]([^'"]+)['"]|\brequire\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
const GLOB = /import\.meta\.glob(?:<[^(]*>)?\(\s*(\[[^\]]*\]|'[^']*'|"[^"]*")/g;

function sourceFiles(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist' || name === 'android') continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) found.push(...sourceFiles(path));
    else if (SOURCE.test(name)) found.push(path);
  }
  return found;
}

// What a file imports, as paths from the repo's root (a package name stays as written).
function importsOf(file: string, text: string): string[] {
  return [...text.matchAll(IMPORT)]
    .map((match) => match[1] ?? match[2] ?? match[3] ?? match[4])
    .filter((spec): spec is string => spec !== undefined)
    .map((spec) => (spec.startsWith('.') ? relative(ROOT, resolve(dirname(file), spec)).split(sep).join('/') : spec));
}

const reachesAdmin = (path: string) => path === 'admin' || path.startsWith('admin/') || /(^|\/)AdminService(\.ts)?$/.test(path);
const leavesAdmin = (path: string) => path.startsWith('game/') || path.startsWith('world-builder/') || path.startsWith('api/');

test('the check itself catches each way of importing', () => {
  const file = join(ROOT, 'game/src/x.ts');
  for (const line of [
    "import { ReportClient } from '../../shared/src/services/AdminService.ts';",
    "import type { ReportClient } from '../../shared/src/services/AdminService';",
    "export { ADMIN } from '../../admin/src/config.ts';",
    "import '../../admin/src/main.ts';",
    "const m = await import('../../admin/src/config.ts');",
    "const m = require('../../shared/src/services/AdminService');",
  ]) {
    assert.ok(importsOf(file, line).some(reachesAdmin), line);
  }
  assert.ok(!importsOf(file, "import { UserClient } from '../../shared/src/services/GuestService.ts';").some(reachesAdmin));
});

test('the game, World Builder, API scaffold, tools and other shared code never import the admin app or AdminService', () => {
  const others = ['game', 'world-builder', 'api', 'tools', 'shared'].flatMap((dir) => sourceFiles(join(ROOT, dir)));
  assert.ok(others.length > 100, `only ${others.length} files found`);
  for (const file of others) {
    const bad = importsOf(file, readFileSync(file, 'utf8')).filter(reachesAdmin);
    assert.deepEqual(bad, [], relative(ROOT, file));
  }
});

test('asset and content globs in the game and World Builder leave the admin app and its icons out', () => {
  for (const file of ['game', 'world-builder'].flatMap((dir) => sourceFiles(join(ROOT, dir, 'src')))) {
    for (const match of readFileSync(file, 'utf8').matchAll(GLOB)) {
      const patterns = match[1]!;
      if (!patterns.includes('assets/**')) continue;
      // Only the images can reach the icons; the audio glob can't match a png.
      if (patterns.includes('png')) assert.ok(patterns.includes('!../../../assets/admin-icon/**'), `${relative(ROOT, file)} would bundle the admin icons`);
    }
    assert.ok(!/admin\/|AdminService/.test([...readFileSync(file, 'utf8').matchAll(GLOB)].map((m) => m[1]).join('\n')), relative(ROOT, file));
  }
});

test('the admin app imports only itself and shared/', () => {
  const files = sourceFiles(join(ROOT, 'admin'));
  assert.ok(files.length > 3);
  for (const file of files) {
    const bad = importsOf(file, readFileSync(file, 'utf8')).filter(leavesAdmin);
    assert.deepEqual(bad, [], relative(ROOT, file));
  }
});

test('no package outside node: and vite comes into the admin app, and no third-party resource loads', () => {
  for (const file of sourceFiles(join(ROOT, 'admin'))) {
    const text = readFileSync(file, 'utf8');
    for (const spec of importsOf(file, text)) {
      const ok = spec.startsWith('admin/') || spec.startsWith('shared/') || spec.startsWith('node:') || spec === 'vite';
      assert.ok(ok, `${relative(ROOT, file)} imports ${spec}`);
    }
    if (file.endsWith('.html')) assert.ok(!/(src|href)="https?:/.test(text), `${relative(ROOT, file)} loads from another site`);
  }
  const pkg = JSON.parse(readFileSync(join(ROOT, 'admin/package.json'), 'utf8')) as { private?: boolean; dependencies?: object; devDependencies?: object };
  assert.equal(pkg.private, true);
  assert.equal(pkg.dependencies, undefined);
  assert.deepEqual(Object.keys(pkg.devDependencies ?? {}).sort(), ['typescript', 'vite']);
});

test('the admin source reads no environment, logs nothing and never writes HTML', () => {
  for (const file of sourceFiles(join(ROOT, 'admin/src'))) {
    const text = readFileSync(file, 'utf8');
    const name = relative(ROOT, file);
    assert.ok(!text.includes('import.meta.env'), `${name} reads the environment`);
    assert.ok(!/\bconsole\./.test(text), `${name} logs`);
    assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|DOMParser|createContextualFragment|\beval\(|new Function/.test(text), `${name} writes HTML or code`);
    assert.ok(!/setAttribute\(\s*['"](style|on)/.test(text), `${name} sets an inline style or handler`);
  }
});

test('the admin app has no environment files', () => {
  for (const name of ['.env', '.env.local', '.env.development', '.env.production']) assert.ok(!existsSync(join(ROOT, 'admin', name)), name);
});

test('nothing deploys the admin app', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
  for (const [name, command] of Object.entries(pkg.scripts)) {
    if (/admin/.test(command) || /admin/.test(name)) assert.ok(['dev:admin', 'build:admin', 'typecheck'].includes(name), `script ${name}`);
  }
  const workflows = join(ROOT, '.github/workflows');
  if (existsSync(workflows)) for (const name of readdirSync(workflows)) assert.ok(!readFileSync(join(workflows, name), 'utf8').includes('admin'), name);
  assert.ok(!readFileSync(join(ROOT, 'tools/android.mjs'), 'utf8').includes('admin'));
});
