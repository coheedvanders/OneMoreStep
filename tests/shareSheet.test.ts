// Unit tests for sharing with the picture and without it (GAME_DESIGN §2 "Rating and sharing").
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sendShare, type SharePayload } from '../game/src/rating/shareSheet.ts';

// A sheet that keeps what it was given and fails as told, one answer per call.
function sheet(...answers: (Error | string)[]) {
  const sent: SharePayload[] = [];
  const send = async (payload: SharePayload) => {
    sent.push(payload);
    const answer = answers[sent.length - 1];
    if (answer instanceof Error) throw answer;
    return { activityType: answer };
  };
  return { sent, send };
}

const words = { text: 'hello', dialogTitle: 'Share' };
const withPicture = { ...words, files: ['file:///card.jpg'] };
const picture = async () => 'file:///card.jpg';

test('the picture goes with the words', async () => {
  const { sent, send } = sheet('app');
  assert.deepEqual(await sendShare(send, 'hello', 'Share', picture), { activityType: 'app' });
  assert.deepEqual(sent, [withPicture]);
});

test('no picture, or one that fails to draw: the words alone', async () => {
  for (const none of [async () => null, async () => Promise.reject(new Error('no canvas'))]) {
    const { sent, send } = sheet('app');
    await sendShare(send, 'hello', 'Share', none);
    assert.deepEqual(sent, [words]);
  }
});

test('a sheet that can’t take the file gets the words alone', async () => {
  const { sent, send } = sheet(new Error('only file urls are supported'), 'app');
  assert.deepEqual(await sendShare(send, 'hello', 'Share', picture), { activityType: 'app' });
  assert.deepEqual(sent, [withPicture, words]);
});

test('a closed sheet is not opened again', async () => {
  const { sent, send } = sheet(new Error('Share canceled'), 'app');
  await assert.rejects(sendShare(send, 'hello', 'Share', picture), /canceled/);
  assert.deepEqual(sent, [withPicture]);
});

test('a failure after the sheet was up does not open it again', async () => {
  for (const message of ['Error sharing item', 'Can\'t share while sharing is in progress']) {
    const { sent, send } = sheet(new Error(message), 'app');
    await assert.rejects(sendShare(send, 'hello', 'Share', picture));
    assert.deepEqual(sent, [withPicture], message);
  }
});

test('a picture that takes too long is left out', async () => {
  const { sent, send } = sheet('app');
  await sendShare(send, 'hello', 'Share', () => new Promise<string>(() => undefined), 10);
  assert.deepEqual(sent, [words]);
});
