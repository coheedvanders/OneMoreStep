import assert from 'node:assert/strict';
import test from 'node:test';
import { sourceScale } from '../game/src/ui/sourceScale.ts';

type FakeTexture = Parameters<typeof sourceScale>[0];
const texture = (recordedWidth: number, imageWidth: number) => ({ source: [{ width: recordedWidth, image: { width: imageWidth } }] }) as unknown as FakeTexture;

test('an unshrunk texture has scale 1', () => {
  assert.equal(sourceScale(texture(2752, 2752)), 1);
});

test('a shrunk texture reports its share of the original size', () => {
  assert.equal(sourceScale(texture(2752, 1376)), 0.5);
});

test('a texture with no size falls back to 1', () => {
  assert.equal(sourceScale(texture(0, 100)), 1);
});
