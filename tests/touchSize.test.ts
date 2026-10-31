// The < and > buttons sized in real millimetres (owner, 2026-10-31): game px per mm on
// real phones (the game's 720 px fill the screen's width), the row's room, the floor.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mmToGamePx, moveButtonSize } from '../game/src/ui/touchSize.ts';

const RULES = { mm: 16, cssPxPerMm: 6, minPx: 128 };
// Game px per CSS px when 720 game px fill a screen this many CSS px wide.
const on = (cssWidth: number) => 720 / cssWidth;

test('mm become game px through the CSS px per mm and the display scale', () => {
  assert.equal(mmToGamePx(10, 6, 2), 120);
  // iPhone 15 (393 CSS px wide): 16 mm is ~176 game px.
  assert.equal(Math.round(mmToGamePx(16, 6, on(393))), 176);
});

test('the buttons are 16 mm tall, as wide as the row allows', () => {
  // The row has 146 px for each (the right-handed row with a skill button).
  const iphone = moveButtonSize(RULES, on(393), 146);
  assert.deepEqual(iphone, { width: 146, height: 176 });
  // A small phone (iPhone SE, 375 CSS px) gets more game px for the same mm.
  const se = moveButtonSize(RULES, on(375), 146);
  assert.deepEqual(se, { width: 146, height: 184 });
  // With room (no skill button, say) they are square.
  assert.deepEqual(moveButtonSize(RULES, on(393), 400), { width: 176, height: 176 });
});

test('never below the floor: a desktop screen or a tight row', () => {
  // A desktop window showing the game 1000 CSS px wide: 16 mm would be ~69 game px.
  assert.deepEqual(moveButtonSize(RULES, on(1000), 146), { width: 128, height: 128 });
  assert.equal(moveButtonSize(RULES, on(393), 90).width, 128);
});
