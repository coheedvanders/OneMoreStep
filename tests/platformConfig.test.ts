import assert from 'node:assert/strict';
import test from 'node:test';
import { ONLINE } from '../game/src/config/apiConfig.ts';
import { RATING } from '../game/src/config/ratingConfig.ts';

// In Node the platform is "web": the Android values stay the default, and iOS has its own entries.
test('device types name each platform the API knows', () => {
  assert.deepEqual(ONLINE.deviceType, { web: 'Web', android: 'Android', ios: 'iOS' });
});

test('outside iOS the store link is Google Play\'s (adConfig reads Vite\'s environment, so Node can\'t load it)', () => {
  assert.ok(RATING.storeUrl.startsWith('https://play.google.com/'));
});
