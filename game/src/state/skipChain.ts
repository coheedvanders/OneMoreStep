import type { ReducedMotion, SkipChainConfig, SkipChainLevel, SkipChainTrigger } from '../config/skipChainConfig';

// Floor-skip chain rewards (owner, 2026-10-31; config/skipChainConfig.ts): which reward a
// combo landing earns, from the floors it skipped (the same `gained` that drives the
// landing impact, so the floors are never worked out twice). Pure, no Phaser
// (tests/skipChain.test.ts). The scene feeds every combo landing that gained floors, and
// resets the chain when the combo ends (a failed jump, a lower or same floor, the window
// running out) and during the ultimate (its skips are random).

export interface SkipChainTiming {
  popMs: number;
  shakeMs: number;
  holdMs: number;
  fadeMs: number;
}

// A reward ready to detect and show: the config checked, defaults and speed applied.
export interface ResolvedSkipReward {
  id: string;
  text: string;
  color: string;
  trigger: SkipChainTrigger;
  intensity: number; // 1 … levels
  timing: SkipChainTiming;
  particles: boolean;
  sound: boolean;
}

const whole = (v: unknown, min: number): number | null => (typeof v === 'number' && Number.isInteger(v) && v >= min ? v : null);
const ms = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback);

// The trigger with whole, sensible numbers, or null (the reward is then left out).
function checkTrigger(t: SkipChainTrigger | undefined): SkipChainTrigger | null {
  if (!t) return null;
  if (t.type === 'chain') {
    const skip = whole(t.skip, 1);
    const count = whole(t.count, 1);
    return skip !== null && count !== null ? { type: 'chain', skip, count } : null;
  }
  if (t.type === 'transition') {
    const afterSkip = whole(t.afterSkip, 1);
    const afterCount = whole(t.afterCount, 1);
    const min = whole(t.min, 1);
    const max = t.max === undefined ? undefined : whole(t.max, 1);
    if (afterSkip === null || afterCount === null || min === null || max === null || (max !== undefined && max < min)) return null;
    return { type: 'transition', afterSkip, afterCount, min, ...(max === undefined ? {} : { max }) };
  }
  return null;
}

// The rewards that can fire, in priority order. Disabled ones, and ones with no text or a
// broken trigger, are left out (never thrown on); out-of-range numbers fall back to the
// global defaults or are clamped. The whole system off: none.
export function resolveSkipChain(cfg: SkipChainConfig): ResolvedSkipReward[] {
  if (!cfg.enabled) return [];
  const speed = typeof cfg.speed === 'number' && Number.isFinite(cfg.speed) && cfg.speed > 0 ? Math.min(4, Math.max(0.25, cfg.speed)) : 1;
  const base = { popMs: ms(cfg.timing.popMs, 180), shakeMs: ms(cfg.timing.shakeMs, 250), holdMs: ms(cfg.timing.holdMs, 450), fadeMs: ms(cfg.timing.fadeMs, 350) };
  const levels = Math.max(1, cfg.levels.length);
  const out: ResolvedSkipReward[] = [];
  const seen = new Set<string>();
  for (const r of cfg.rewards) {
    const trigger = checkTrigger(r.trigger);
    if (!r.enabled || !trigger || typeof r.text !== 'string' || r.text.trim() === '' || seen.has(r.id)) continue;
    seen.add(r.id);
    const holdMs = ms(r.holdMs, base.holdMs);
    // A total duration override keeps the pop, shake and fade in their proportions.
    const moving = base.popMs + base.shakeMs + base.fadeMs;
    const total = ms(r.durationMs, moving + holdMs);
    const k = moving > 0 ? Math.max(0, total - holdMs) / moving : 0;
    const timing = { popMs: (base.popMs * k) / speed, shakeMs: (base.shakeMs * k) / speed, holdMs: holdMs / speed, fadeMs: (base.fadeMs * k) / speed };
    const intensity = Math.min(levels, Math.max(1, Math.round(typeof r.intensity === 'number' && Number.isFinite(r.intensity) ? r.intensity : 1)));
    out.push({
      id: r.id,
      text: r.text,
      color: r.color,
      trigger,
      intensity,
      timing,
      particles: cfg.particles && r.particles !== false,
      sound: cfg.sound && r.sound !== false,
    });
  }
  return out;
}

// The run of combo landings that skipped the same number of floors, and the reward each
// new landing earns (at most one).
export class SkipChain {
  private readonly rewards: ResolvedSkipReward[];
  private skip = 0; // floors each landing in the current run skipped (0: none)
  private count = 0;
  private lastLanding = -Infinity;

  constructor(rewards: ResolvedSkipReward[]) {
    this.rewards = rewards;
  }

  // A combo landing, number `landing` (rising; a number already seen is ignored, so one
  // landing never counts twice), that skipped `floors` floors.
  landing(landing: number, floors: number): ResolvedSkipReward | null {
    if (!Number.isFinite(landing) || landing <= this.lastLanding) return null;
    this.lastLanding = landing;
    if (!Number.isInteger(floors) || floors < 1) {
      this.reset();
      return null;
    }
    const before = { skip: this.skip, count: this.count };
    this.count = floors === this.skip ? this.count + 1 : 1;
    this.skip = floors;
    for (const r of this.rewards) if (fires(r.trigger, floors, before, this.count)) return r;
    return null;
  }

  // How many landings in a row the current chain has.
  get streak(): number {
    return this.count;
  }

  // The chain broken (the combo ended, or the ultimate's random skips).
  reset(): void {
    this.skip = 0;
    this.count = 0;
  }
}

function fires(t: SkipChainTrigger, floors: number, before: { skip: number; count: number }, count: number): boolean {
  if (t.type === 'chain') return floors === t.skip && count >= t.count;
  return floors !== t.afterSkip && before.skip === t.afterSkip && before.count >= t.afterCount && floors >= t.min && (t.max === undefined || floors <= t.max);
}

// The reward's words, with the chain's count once it has grown (DOUBLE SKIP! x3).
export function rewardWords(r: ResolvedSkipReward, streak: number, cfg: SkipChainConfig): string {
  return r.trigger.type === 'chain' && streak >= cfg.streakFrom ? `${r.text} x${streak}` : r.text;
}

// How a reward looks (presentation only): its level's values scaled by the global
// multiplier, or the plain fade when motion is reduced.
export interface SkipChainLook {
  reduced: boolean;
  size: number;
  flash: number;
  cheer: string;
  popFrom: number;
  peak: number;
  shakePx: number;
  glowPx: number;
  glowAlpha: number;
  particles: number;
  risePx: number;
  floatPx: number;
  rays: boolean;
}

export function reducedMotion(mode: ReducedMotion, systemPrefersReduced: boolean): boolean {
  return mode === 'always' || (mode !== 'never' && systemPrefersReduced);
}

// How much a chain's count adds to the shake and glow.
export function streakBoost(streak: number, cfg: SkipChainConfig): number {
  if (streak < cfg.streakFrom) return 1;
  return Math.min(cfg.streakBoost.max, 1 + cfg.streakBoost.perLanding * (streak - cfg.streakFrom + 1));
}

export function skipChainLook(r: ResolvedSkipReward, cfg: SkipChainConfig, reduced: boolean, streak = 0): SkipChainLook {
  const level: SkipChainLevel = cfg.levels[r.intensity - 1] ?? { glowPx: 0, glowAlpha: 0, size: cfg.place.size, flash: 0, cheer: '', peak: 1.15, shakePx: 0, particles: 0, risePx: 0, rays: false };
  if (reduced) return { reduced, glowPx: 0, glowAlpha: 0, size: level.size, flash: 0, cheer: level.cheer, popFrom: 1, peak: 1, shakePx: 0, particles: 0, risePx: 0, floatPx: 0, rays: false };
  const m = typeof cfg.intensityMultiplier === 'number' && Number.isFinite(cfg.intensityMultiplier) ? Math.max(0, cfg.intensityMultiplier) : 1;
  const boost = streakBoost(streak, cfg);
  return {
    reduced,
    size: level.size,
    flash: level.flash * Math.min(1, m),
    cheer: level.cheer,
    popFrom: cfg.popFrom,
    peak: 1 + Math.max(0, level.peak - 1) * m,
    shakePx: level.shakePx * m * boost,
    glowPx: level.glowPx * Math.min(1, m) * boost,
    glowAlpha: Math.min(1, level.glowAlpha * Math.min(1, m) * boost),
    particles: r.particles ? Math.round(level.particles * m) : 0,
    risePx: level.risePx * m,
    floatPx: cfg.floatPx,
    rays: level.rays && m > 0,
  };
}
