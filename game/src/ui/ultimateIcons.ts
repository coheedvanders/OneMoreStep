import Phaser from 'phaser';
import type { PetUltimate } from '../../../shared/src/content/schema';

// The ultimates' icons (owner, 2026-10-25: a wind icon for Choco's, a rocket icon for
// Boba's), drawn in code on the ultimate button and the store's ultimate card. `r` is
// the icon's half-size; `color` its main colour, `alpha` its opacity. TEMPORARY drawings
// until there is art.

const P = (x: number, y: number) => new Phaser.Geom.Point(x, y);

export function drawUltimateIcon(g: Phaser.GameObjects.Graphics, kind: PetUltimate, cx: number, cy: number, r: number, color: number, alpha: number): void {
  if (kind === 'wind') drawWind(g, cx, cy, r, color, alpha);
  else drawRocket(g, cx, cy, r, color, alpha);
}

// Three gusts, each a stroke ending in a curl.
function drawWind(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, color: number, alpha: number): void {
  const gust = (y: number, x0: number, x1: number, curl: number, up: boolean, width: number) => {
    g.lineStyle(width, color, alpha).beginPath();
    g.moveTo(cx + x0 * r, cy + y * r);
    g.lineTo(cx + x1 * r, cy + y * r);
    // The curl: round from the line's end back over (up) or under it.
    const ccx = cx + x1 * r;
    const ccy = cy + (y + (up ? -curl : curl)) * r;
    const start = up ? Math.PI / 2 : -Math.PI / 2;
    for (let i = 1; i <= 10; i++) {
      const a = start + (up ? -1 : 1) * (i / 10) * Math.PI * 1.35;
      g.lineTo(ccx + Math.cos(a) * curl * r, ccy + Math.sin(a) * curl * r);
    }
    g.strokePath();
  };
  const w = Math.max(3, r * 0.17);
  gust(-0.42, -0.85, 0.3, 0.24, true, w);
  gust(0.02, -0.95, 0.5, 0.26, true, w * 1.1);
  gust(0.46, -0.6, 0.12, 0.22, false, w);
}

// A small rocket flying up and to the right, with a flame.
function drawRocket(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number, color: number, alpha: number): void {
  const turn = Math.PI / 4; // pointing up-right
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const at = (x: number, y: number) => P(cx + (x * cos - y * sin) * r, cy + (x * sin + y * cos) * r);
  // Flame first, behind the body.
  g.fillStyle(0xff8a3d, alpha).fillPoints([at(-0.2, 0.55), at(0, 1.05), at(0.2, 0.55)], true);
  g.fillStyle(0xffd34d, alpha).fillPoints([at(-0.11, 0.55), at(0, 0.85), at(0.11, 0.55)], true);
  // Fins.
  g.fillStyle(color, alpha * 0.85);
  g.fillPoints([at(-0.28, 0.12), at(-0.55, 0.6), at(-0.24, 0.48)], true);
  g.fillPoints([at(0.28, 0.12), at(0.55, 0.6), at(0.24, 0.48)], true);
  // Body, a rounded nose.
  const body = [at(0, -0.95)];
  for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2);
    body.push(at(Math.cos(a) * 0.3, -0.45 + Math.sin(a) * 0.5));
  }
  body.push(at(0.26, 0.55), at(-0.26, 0.55));
  for (let i = 6; i >= 0; i--) {
    const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2);
    body.push(at(-Math.cos(a) * 0.3, -0.45 + Math.sin(a) * 0.5));
  }
  g.fillStyle(color, alpha).fillPoints(body, true);
  // Window.
  const win = at(0, -0.25);
  g.fillStyle(0x6fd3ff, alpha).fillCircle(win.x, win.y, r * 0.13);
}
