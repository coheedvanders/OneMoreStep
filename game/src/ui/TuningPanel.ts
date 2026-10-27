import type Phaser from 'phaser';
import { JUMP_ASSIST, MOMENTUM, MOMENTUM_DEFAULTS, MOVEMENT, MOVEMENT_DEFAULTS } from '../config/petConfig';

// Development-only overlay for tuning movement live (Milestone 3 playtests).
// Sliders write straight into MOVEMENT / MOMENTUM / JUMP_ASSIST, which the game reads every
// frame; nothing is saved. "Copy values" puts the current numbers on the clipboard
// so they can be written back into petConfig.ts.

interface SliderSpec {
  group: Record<string, number>;
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
}

const movement = MOVEMENT as unknown as Record<string, number>;
const momentum = MOMENTUM as unknown as Record<string, number>;

const SLIDERS: SliderSpec[] = [
  { group: movement, key: 'runSpeed', label: 'Walk speed (no momentum)', min: 200, max: 700, step: 10 },
  { group: movement, key: 'jumpVelocity', label: 'Jump power', min: 600, max: 1600, step: 10 },
  { group: movement, key: 'gravity', label: 'Gravity', min: 1200, max: 4500, step: 50 },
  { group: movement, key: 'airAcceleration', label: 'Air control', min: 0, max: 5000, step: 100 },
  { group: movement, key: 'airBrake', label: 'Air brake (no input; 0 = keep momentum)', min: 0, max: 5000, step: 100 },
  { group: movement, key: 'maxFallSpeed', label: 'Max fall speed', min: 600, max: 2400, step: 50 },
  { group: momentum, key: 'runSpeed', label: 'Momentum: full run speed', min: 400, max: 900, step: 10 },
  { group: momentum, key: 'rampMs', label: 'Momentum: walk → full run (ms)', min: 200, max: 2000, step: 50 },
  { group: momentum, key: 'jumpBoost', label: 'Momentum: extra jump height at full run (× normal)', min: 0, max: 1.5, step: 0.05 },
  { group: momentum, key: 'chainBoost', label: 'Momentum: extra height per chained jump', min: 0, max: 1, step: 0.05 },
  { group: momentum, key: 'maxJumpMultiplier', label: 'Momentum: max jump height (× normal)', min: 1, max: 3, step: 0.05 },
  { group: momentum, key: 'chainWindowMs', label: 'Momentum: re-jump within (ms) to chain', min: 50, max: 1000, step: 25 },
  { group: momentum, key: 'keepMs', label: 'Momentum: kept after landing (ms)', min: 0, max: 600, step: 25 },
  { group: momentum, key: 'landingKeep', label: 'Momentum: share a landing keeps', min: 0, max: 1, step: 0.05 },
  { group: momentum, key: 'tricksAt', label: 'Tricks flip from momentum', min: 0, max: 1, step: 0.05 },
];

let open = false; // remembered across scene restarts

export function mountTuningPanel(scene: Phaser.Scene): void {
  const root = document.createElement('div');
  root.style.cssText =
    // Below the run's pause button in the corner (dev only).
    'position:fixed;top:calc(max(8px,env(safe-area-inset-top)) + 56px);right:8px;z-index:10;' +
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
    derived.textContent =
      `Jump ≈ ${Math.round(height)} px high, ${air.toFixed(2)} s in the air, ≈ ${Math.round(run * air)} px across at walking speed. ` +
      `Full momentum: ≈ ${Math.round(height * Math.min(MOMENTUM.maxJumpMultiplier, 1 + MOMENTUM.jumpBoost))} px high; chained up to ≈ ${Math.round(height * MOMENTUM.maxJumpMultiplier)} px.`;
    values.textContent = JSON.stringify({ ...MOVEMENT, momentum: { ...MOMENTUM }, coyote: JUMP_ASSIST.coyote, buffer: JUMP_ASSIST.buffer });
  };

  const inputs: HTMLInputElement[] = [];
  for (const s of SLIDERS) {
    const row = document.createElement('label');
    row.style.cssText = 'display:block;margin:4px 0;';
    const caption = document.createElement('span');
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(s.min);
    input.max = String(s.max);
    input.step = String(s.step);
    input.value = String(s.group[s.key]);
    input.style.cssText = 'width:100%;';
    const show = () => (caption.textContent = `${s.label}: ${s.group[s.key]}`);
    input.addEventListener('input', () => {
      s.group[s.key] = Number(input.value);
      if (s.group === movement && s.key === 'gravity') scene.physics.world.gravity.y = MOVEMENT.gravity;
      show();
      refresh();
    });
    show();
    row.append(caption, input);
    panel.append(row);
    inputs.push(input);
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
    Object.assign(MOMENTUM, MOMENTUM_DEFAULTS);
    scene.physics.world.gravity.y = MOVEMENT.gravity;
    SLIDERS.forEach((s, i) => (inputs[i].value = String(s.group[s.key])));
    panel.querySelectorAll('label > span').forEach((el, i) => (el.textContent = `${SLIDERS[i].label}: ${SLIDERS[i].group[SLIDERS[i].key]}`));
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
