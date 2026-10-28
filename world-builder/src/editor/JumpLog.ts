import type { ClimbScene } from '../../../game/src/scenes/ClimbScene';

// The jump log (owner, 2026-10-27: "during the live preview, the max distance reached per
// jump from the floor I started, as a log I can see on the screen"). Every jump from the
// ground is followed until the pet lands: how high its feet got above the take-off (the
// apex, double jumps, skills and launches in that air time included) and how far it got
// sideways from the take-off point, then one line: from which floor to which, up and
// across in game px, and the jump's momentum multiplier when it had one. The newest lines
// on top, the record rise and reach since the test-play started (or the log was cleared)
// underneath. Reads the pet only; never changes the run.

const LINES = 8;

const CSS = `
#jump-log { position: fixed; left: 8px; top: 96px; z-index: 20; width: 300px; max-width: calc(100vw - 16px);
  font: 12px/1.35 ui-monospace, "SF Mono", Menlo, Consolas, monospace; color: #3f2a1a;
  background: rgba(255, 246, 230, 0.94); border: 3px solid #3f7a5a; border-radius: 14px; padding: 6px 8px; box-shadow: 0 3px 0 rgba(63, 42, 26, .2); }
#jump-log .head { display: flex; align-items: center; gap: 6px; font: 700 13px "Arial Rounded MT Bold", "Nunito", system-ui, sans-serif; color: #3f7a5a; margin-bottom: 3px; }
#jump-log .head span { flex: 1; }
#jump-log button { font: 700 11px system-ui, sans-serif; background: #7a6a55; color: #fff; border: 0; border-radius: 10px; padding: 2px 8px; cursor: pointer; }
#jump-log .line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#jump-log .line:first-of-type { font-weight: 700; }
#jump-log .best { margin-top: 4px; padding-top: 3px; border-top: 1px solid #e3d3b6; color: #7a6a55; }
#jump-log .empty { color: #7a6a55; }
`;

interface Air {
  from: number;
  x: number;
  feetY: number;
  rise: number;
  across: number;
  multiplier: number;
}

export class JumpLog {
  private readonly box: HTMLDivElement;
  private air: Air | null = null;
  private lines: string[] = [];
  private best = { rise: 0, across: 0 };

  constructor(private readonly scene: ClimbScene) {
    if (!document.getElementById('jump-log-style')) {
      const style = document.createElement('style');
      style.id = 'jump-log-style';
      style.textContent = CSS;
      document.head.append(style);
    }
    document.getElementById('jump-log')?.remove();
    this.box = document.createElement('div');
    this.box.id = 'jump-log';
    document.body.append(this.box);
    this.render();
  }

  setVisible(on: boolean): void {
    this.box.style.display = on ? '' : 'none';
  }

  // Each frame (the run's last move is what the pet's events describe).
  update(): void {
    const pet = this.scene.playPet;
    const b = pet.body;
    const { jumped, landed } = pet.events;
    if (landed && !landed.perch && this.air) this.finish(this.scene.standingFloor);
    if (jumped && !jumped.perch) {
      this.air = { from: this.scene.standingFloor, x: b.center.x, feetY: b.bottom, rise: 0, across: 0, multiplier: pet.lastJump.multiplier };
    }
    const air = this.air;
    if (!air) return;
    air.rise = Math.max(air.rise, air.feetY - b.bottom);
    air.across = Math.max(air.across, Math.abs(b.center.x - air.x));
  }

  private finish(to: number): void {
    const a = this.air!;
    this.air = null;
    const rise = Math.round(a.rise);
    const across = Math.round(a.across);
    const gained = to - a.from;
    const boost = a.multiplier > 1.01 ? `  ×${a.multiplier.toFixed(2)}` : '';
    this.lines.unshift(`#${a.from} → #${to} (${gained >= 0 ? '+' : ''}${gained}): up ${rise}, across ${across}${boost}`);
    this.lines.length = Math.min(this.lines.length, LINES);
    this.best = { rise: Math.max(this.best.rise, rise), across: Math.max(this.best.across, across) };
    this.render();
  }

  private clear(): void {
    this.lines = [];
    this.best = { rise: 0, across: 0 };
    this.render();
  }

  private render(): void {
    const head = document.createElement('div');
    head.className = 'head';
    const title = document.createElement('span');
    title.textContent = 'Jump log (px from the take-off)';
    const clear = document.createElement('button');
    clear.textContent = 'Clear';
    clear.addEventListener('click', () => this.clear());
    head.append(title, clear);
    const rows = this.lines.length
      ? this.lines.map((text) => Object.assign(document.createElement('div'), { className: 'line', textContent: text }))
      : [Object.assign(document.createElement('div'), { className: 'empty', textContent: 'Jump: each landing adds a line.' })];
    const best = Object.assign(document.createElement('div'), { className: 'best', textContent: `Highest ${this.best.rise} px up · farthest ${this.best.across} px across` });
    this.box.replaceChildren(head, ...rows, best);
  }

  destroy(): void {
    this.box.remove();
  }
}
