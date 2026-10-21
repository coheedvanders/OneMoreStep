import type Phaser from 'phaser';
import { JUMP_ASSIST, MOVEMENT, MOVEMENT_DEFAULTS, type MovementTuning } from '../config/petConfig';

// Development-only overlay for tuning movement live (Milestone 3 playtests).
// Sliders write straight into MOVEMENT / JUMP_ASSIST, which the game reads every
// frame; nothing is saved. "Copy values" puts the current numbers on the clipboard
// so they can be written back into petConfig.ts.

interface SliderSpec {
  key: keyof MovementTuning;
  label: string;
  min: number;
  max: number;
  step: number;
}

const SLIDERS: SliderSpec[] = [
  { key: 'runSpeed', label: 'Run speed', min: 200, max: 700, step: 10 },
  { key: 'jumpVelocity', label: 'Jump power', min: 600, max: 1600, step: 10 },
  { key: 'gravity', label: 'Gravity', min: 1200, max: 4500, step: 50 },
  { key: 'airAcceleration', label: 'Air control', min: 0, max: 5000, step: 100 },
  { key: 'airBrake', label: 'Air brake (no input; 0 = keep momentum)', min: 0, max: 5000, step: 100 },
  { key: 'maxFallSpeed', label: 'Max fall speed', min: 600, max: 2400, step: 50 },
];

let open = false; // remembered across scene restarts

export function mountTuningPanel(scene: Phaser.Scene): void {
  const root = document.createElement('div');
  root.style.cssText =
    'position:fixed;top:max(8px,env(safe-area-inset-top));right:8px;z-index:10;' +
    'font:12px/1.35 system-ui,sans-serif;color:#fff;user-select:none;-webkit-user-select:none;';
  const toggle = document.createElement('button');
  toggle.textContent = 'Tune';
  toggle.style.cssText =
    'float:right;padding:6px 12px;border:0;border-radius:8px;background:rgba(63,122,90,.85);color:#fff;font:inherit;font-weight:600;';
  const panel = document.createElement('div');
  panel.style.cssText =
    'clear:both;margin-top:6px;width:240px;padding:10px;border-radius:10px;background:rgba(20,30,25,.86);';
  root.append(toggle, panel);

  const derived = document.createElement('div');
  derived.style.cssText = 'margin:6px 0;color:#cfe8d8;';
  const values = document.createElement('code');
  values.style.cssText = 'display:block;margin-top:6px;font-size:10px;word-break:break-all;color:#cfe8d8;';

  const refresh = () => {
    const { jumpVelocity: v, gravity: g, runSpeed: run } = MOVEMENT;
    const height = (v * v) / (2 * g);
    const air = (2 * v) / g;
    derived.textContent = `Jump ≈ ${Math.round(height)} px high, ${air.toFixed(2)} s in the air, ≈ ${Math.round(run * air)} px across at full run`;
    values.textContent = JSON.stringify({ ...MOVEMENT, coyote: JUMP_ASSIST.coyote, buffer: JUMP_ASSIST.buffer });
  };

  const inputs: Partial<Record<keyof MovementTuning, HTMLInputElement>> = {};
  for (const s of SLIDERS) {
    const row = document.createElement('label');
    row.style.cssText = 'display:block;margin:4px 0;';
    const caption = document.createElement('span');
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(s.min);
    input.max = String(s.max);
    input.step = String(s.step);
    input.value = String(MOVEMENT[s.key]);
    input.style.cssText = 'width:100%;';
    const show = () => (caption.textContent = `${s.label}: ${MOVEMENT[s.key]}`);
    input.addEventListener('input', () => {
      MOVEMENT[s.key] = Number(input.value);
      if (s.key === 'gravity') scene.physics.world.gravity.y = MOVEMENT.gravity;
      show();
      refresh();
    });
    show();
    row.append(caption, input);
    panel.append(row);
    inputs[s.key] = input;
  }

  const assistToggle = (flag: 'coyote' | 'buffer', text: string) => {
    const label = document.createElement('label');
    label.style.cssText = 'display:block;margin:6px 0;';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.dataset.assist = flag;
    box.checked = JUMP_ASSIST[flag];
    box.addEventListener('change', () => {
      JUMP_ASSIST[flag] = box.checked;
      refresh();
    });
    label.append(box, ` ${text}`);
    return label;
  };
  const coyote = assistToggle('coyote', `Coyote time (${JUMP_ASSIST.coyoteMs} ms after leaving an edge)`);
  const buffer = assistToggle('buffer', `Jump buffer (${JUMP_ASSIST.bufferMs} ms before landing)`);

  const buttons = document.createElement('div');
  buttons.style.cssText = 'display:flex;gap:6px;margin-top:6px;';
  const button = (text: string, onClick: () => void) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = 'flex:1;padding:5px;border:0;border-radius:6px;background:#3f7a5a;color:#fff;font:inherit;';
    b.addEventListener('click', onClick);
    buttons.append(b);
    return b;
  };
  button('Reset', () => {
    Object.assign(MOVEMENT, MOVEMENT_DEFAULTS);
    scene.physics.world.gravity.y = MOVEMENT.gravity;
    for (const s of SLIDERS) inputs[s.key]!.value = String(MOVEMENT[s.key]);
    panel.querySelectorAll('label > span').forEach((el, i) => (el.textContent = `${SLIDERS[i].label}: ${MOVEMENT[SLIDERS[i].key]}`));
    refresh();
  });
  const copy = button('Copy values', () => {
    navigator.clipboard?.writeText(values.textContent ?? '').then(
      () => (copy.textContent = 'Copied'),
      () => (copy.textContent = 'Copy failed: read below'),
    );
  });

  panel.append(coyote, buffer, derived, buttons, values);
  const applyOpen = () => {
    panel.style.display = open ? 'block' : 'none';
    toggle.textContent = open ? 'Close' : 'Tune';
  };
  toggle.addEventListener('click', () => {
    open = !open;
    applyOpen();
  });
  // Keep taps on the panel from reaching the game canvas underneath.
  for (const type of ['pointerdown', 'touchstart', 'mousedown']) root.addEventListener(type, (e) => e.stopPropagation());

  applyOpen();
  refresh();
  document.body.append(root);
  scene.events.once('shutdown', () => root.remove());
}
