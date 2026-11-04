// The prod release's config: only `build:release` points the game at prod, and every other
// build stays on what game/.env says. Builds into a temporary folder. Calls no API.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ADMIN } from '../admin/src/config.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PROD = { guest: 'https://a5be5zymx3.execute-api.ap-southeast-1.amazonaws.com/prod-v1', operation: 'https://w6elr8oom3.execute-api.ap-southeast-1.amazonaws.com/prod-v1' };
const DEV_HOSTS = ['0uminkc762', 'dg9ymfk0lb'];

function envFile(name: string): Record<string, string> {
  const lines = readFileSync(join(ROOT, 'game', name), 'utf8').split(/\r?\n/).filter((line) => line && !line.startsWith('#'));
  return Object.fromEntries(lines.map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
}

function scripts(dir: string): string {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? [scripts(path)] : name.endsWith('.js') ? [readFileSync(path, 'utf8')] : [];
  }).join('\n');
}

test('the release file holds the prod addresses and nothing else; the example stays on dev', () => {
  assert.deepEqual(envFile('.env.release'), { VITE_GUEST_API_URL: PROD.guest, VITE_OPERATION_API_URL: PROD.operation });
  const example = envFile('.env.example');
  assert.ok(example.VITE_GUEST_API_URL?.endsWith('/dev-v1'));
  assert.ok(example.VITE_OPERATION_API_URL?.endsWith('/dev-v1'));
});

test('the release file is in git, and other env files stay out', () => {
  const ignored = (path: string) => {
    try {
      execFileSync('git', ['check-ignore', '-q', path], { cwd: ROOT });
      return true;
    } catch {
      return false;
    }
  };
  assert.equal(ignored('game/.env.release'), false);
  assert.equal(ignored('game/.env'), true);
  assert.equal(ignored('game/.env.local'), true);
});

test('the admin app names the same stage: prod-v1', () => {
  assert.equal(ADMIN.stages.prod.baseUrl, 'https://6j0m247bmd.execute-api.ap-southeast-1.amazonaws.com/prod-v1');
});

test('a release build talks to prod and has no dev address in it', () => {
  const out = mkdtempSync(join(tmpdir(), 'oms-release-build-'));
  try {
    const env: NodeJS.ProcessEnv = { ...process.env };
    delete env.VITE_GUEST_API_URL;
    delete env.VITE_OPERATION_API_URL;
    execFileSync(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', 'game', '--mode', 'release', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'], { cwd: ROOT, env, stdio: 'pipe' });
    const code = scripts(out);
    assert.ok(code.includes(PROD.guest));
    assert.ok(code.includes(PROD.operation));
    for (const host of DEV_HOSTS) assert.ok(!code.includes(host), host);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('the plain build command is not the release one', () => {
  const root = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
  const game = JSON.parse(readFileSync(join(ROOT, 'game/package.json'), 'utf8')) as { scripts: Record<string, string> };
  assert.equal(game.scripts.build, 'vite build');
  assert.equal(game.scripts['build:release'], 'vite build --mode release');
  assert.ok(root.scripts['build:release']?.includes('build:release -w game'));
  assert.ok(!root.scripts.build?.includes('release'));
});
