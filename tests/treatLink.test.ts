import { helpFromUrl, helpShareUrl } from '../game/src/online/climbLink.ts';
import assert from 'node:assert/strict';
import { climbFromUrl, climbShareUrl } from '../game/src/online/climbLink.ts';
import { test } from 'node:test';
import { TREATS } from '../game/src/config/treatConfig.ts';
import { normalizeTreatCode, treatCodeFromUrl } from '../game/src/online/treatLink.ts';

test('a treat code ignores case, spaces and hyphens', () => {
  assert.equal(normalizeTreatCode(' k7p-2qx ', 6), 'K7P2QX');
  assert.equal(normalizeTreatCode('K7P2Q', 6), null);
  assert.equal(normalizeTreatCode('K7P2QO', 6), null, 'O is not in the alphabet');
});

test('only the game scheme and the treat page give a code', () => {
  assert.equal(treatCodeFromUrl('onemorestep://treat/K7P2QX', TREATS), 'K7P2QX');
  assert.equal(treatCodeFromUrl(`${TREATS.linkBase}k7p2qx?from=qr`, TREATS), 'K7P2QX');
  assert.equal(treatCodeFromUrl('https://example.com/treat/K7P2QX', TREATS), null);
  assert.equal(treatCodeFromUrl('onemorestep://treat/', TREATS), null);
});

test('a climb link carries its code, and the pass only after #', () => {
  const cfg = { appScheme: 'onemorestep', linkBase: 'https://x.dev/climb/' };
  assert.equal(climbShareUrl(cfg.linkBase, 'u-ab12cd', null), 'https://x.dev/climb/U-AB12CD');
  const url = climbShareUrl(cfg.linkBase, 'u-ab12cd', 'K7QMP2');
  assert.equal(url, 'https://x.dev/climb/U-AB12CD#K7QMP2');
  assert.deepEqual(climbFromUrl(url, cfg), { climbId: 'u-ab12cd', pass: 'K7QMP2' });
  assert.deepEqual(climbFromUrl('onemorestep://climb/U-AB12CD', cfg), { climbId: 'u-ab12cd', pass: null });
  assert.equal(climbFromUrl('onemorestep://treat/ABCDEF', cfg), null);
  assert.equal(climbFromUrl('https://x.dev/climb/!!', cfg), null);
});

test('a shared request for help carries its world, and its code when private', () => {
  const links = { appScheme: 'onemorestep', linkBase: 'https://example.test/help/' };
  const open = { world: 'the-sprout-trail', code: null };
  assert.deepEqual(helpFromUrl(helpShareUrl(links.linkBase, 'the-sprout-trail'), links), open);
  assert.deepEqual(helpFromUrl('onemorestep://help/the-sprout-trail', links), open);
  assert.deepEqual(helpFromUrl(helpShareUrl(links.linkBase, 'the-sprout-trail', 'K7P2QX'), links), { world: 'the-sprout-trail', code: 'K7P2QX' });
  assert.equal(helpFromUrl('onemorestep://climb/ABC', links), null);
  assert.equal(helpFromUrl('onemorestep://help/<script>', links), null);
});
