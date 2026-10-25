import Phaser from 'phaser';
import { PAWQUAKE } from '../../config/abilityConfig';
import { ensureHudFont, HUD_GLOW } from '../../ui/hudFont';

// Pawquake's mid-air crack (owner, 2026-10-25: "a quake impact mid air, like cracking";
// PAWQUAKE.crack): where Choco stomps, the air cracks. Jagged cracks shoot out from the
// stomp point, mostly sideways and down like a shattering pane, some branching, with a
// flash at the centre and shards flying off; they hold a moment and fade. TEMPORARY,
// drawn in code until there is art: one Graphics and the soft glow image per stomp,
// destroyed when it ends. Visual only.

type Point = { x: number; y: number };
interface Crack {
  points: Point[]; // the zigzag, from the centre out
  delay: number; // share of the growth before it starts (branches start late)
}

export function playQuakeCrack(scene: Phaser.Scene, x: number, y: number, depth: number): void {
  const c = PAWQUAKE.crack;
  const cracks: Crack[] = [];
  const zigzag = (from: Point, angle: number, length: number, segments: number): Point[] => {
    const pts = [from];
    for (let i = 1; i <= segments; i++) {
      const along = (length * i) / segments;
      const jag = i === segments ? 0 : (Math.random() * 2 - 1) * c.jagPx;
      pts.push({ x: from.x + Math.cos(angle) * along - Math.sin(angle) * jag, y: from.y + Math.sin(angle) * along + Math.cos(angle) * jag });
    }
    return pts;
  };
  for (let i = 0; i < c.cracks; i++) {
    // Spread around the circle with a lean downward, where the stomp pushed.
    const angle = (i / c.cracks) * Math.PI * 2 + (Math.random() - 0.5) * 0.5 + 0.35;
    const length = Phaser.Math.Between(c.lengthPx[0], c.lengthPx[1]);
    const points = zigzag({ x, y }, angle, length, c.segments);
    cracks.push({ points, delay: 0 });
    if (Math.random() < c.branchChance) {
      const at = points[Math.floor(c.segments / 2)];
      const side = Math.random() < 0.5 ? -1 : 1;
      cracks.push({ points: zigzag(at, angle + side * (0.5 + Math.random() * 0.4), length * 0.45, 3), delay: 0.45 });
    }
  }
  const shards = Array.from({ length: c.shards }, (_, i) => ({
    angle: (i / c.shards) * Math.PI * 2 + Math.random() * 0.6,
    dist: c.shardDistance * (0.6 + Math.random() * 0.6),
    spin: (Math.random() * 2 - 1) * 6,
    color: c.shardColors[i % c.shardColors.length],
  }));

  ensureHudFont(scene); // bakes the glow image too
  const flash = scene.add.image(x, y, HUD_GLOW).setDepth(depth).setTint(c.glow).setBlendMode(Phaser.BlendModes.NORMAL);
  const g = scene.add.graphics().setDepth(depth + 0.01);
  const total = c.growMs + c.holdMs + c.fadeMs;
  const draw = (ms: number) => {
    const grow = Math.min(1, ms / c.growMs);
    const fade = ms <= c.growMs + c.holdMs ? 1 : 1 - (ms - c.growMs - c.holdMs) / c.fadeMs;
    const flashT = Math.min(1, ms / (c.growMs + c.holdMs));
    flash.setScale((c.flashSize / 256) * (0.4 + 0.8 * flashT)).setAlpha(0.85 * (1 - flashT));
    g.clear();
    for (const [width, color, alpha] of [
      [c.width * 5, c.glow, 0.3],
      [c.width * 2.2, c.edge, 0.9],
      [c.width, c.core, 1],
    ] as const) {
      for (const crack of cracks) {
        const shown = Phaser.Math.Clamp((grow - crack.delay) / (1 - crack.delay), 0, 1);
        if (shown <= 0) continue;
        g.lineStyle(crack.delay > 0 ? width * 0.6 : width, color, alpha * fade);
        g.beginPath();
        strokePart(g, crack.points, shown);
        g.strokePath();
      }
    }
    // Shards fly out and tumble as the cracks open.
    const t = ms / total;
    for (const s of shards) {
      const d = s.dist * (1 - (1 - t) * (1 - t));
      const sx = x + Math.cos(s.angle) * d;
      const sy = y + Math.sin(s.angle) * d + 40 * t * t;
      const r = c.shardSize * (1 - 0.5 * t);
      const a = s.spin * t;
      g.fillStyle(s.color, fade);
      g.fillTriangle(sx + Math.cos(a) * r, sy + Math.sin(a) * r, sx + Math.cos(a + 2.4) * r * 0.7, sy + Math.sin(a + 2.4) * r * 0.7, sx + Math.cos(a + 4) * r * 0.8, sy + Math.sin(a + 4) * r * 0.8);
    }
  };
  draw(0);
  scene.tweens.addCounter({
    from: 0,
    to: total,
    duration: total,
    onUpdate: (tween) => draw(tween.getValue() ?? 0),
    onComplete: () => {
      g.destroy();
      flash.destroy();
    },
  });
}

// The first `share` of a polyline's length.
function strokePart(g: Phaser.GameObjects.Graphics, pts: Point[], share: number): void {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  let left = total * share;
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length && left > 0; i++) {
    const seg = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    const k = Math.min(1, left / seg);
    g.lineTo(pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k);
    left -= seg;
  }
}
