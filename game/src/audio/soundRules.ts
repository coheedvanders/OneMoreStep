// When sounds play and how they're pitched: no Phaser, so it can be unit-tested
// (tests/soundRules.test.ts).

// The playback rate of a combo's nth floor: the first at the file's own pitch.
export function comboTickRate(floors: number, cfg: { semitonesPerFloor: number; maxSemitones: number }): number {
  const semitones = Math.min(Math.max(0, floors - 1) * cfg.semitonesPerFloor, cfg.maxSemitones);
  return 2 ** (semitones / 12);
}

const AURA_ORDER = ['none', 'min', 'mid', 'max'] as const;
export type AuraLevel = (typeof AURA_ORDER)[number];

// The stage to announce when the aura goes from one stage to another: only a rise has a sound.
export function auraRise(from: AuraLevel, to: AuraLevel): Exclude<AuraLevel, 'none'> | null {
  return to !== 'none' && AURA_ORDER.indexOf(to) > AURA_ORDER.indexOf(from) ? to : null;
}

// Footsteps while walking: a step at once, then one every `everyMs`, each file in turn.
export class StepTimer {
  private leftMs = 0;
  private next = 0;
  private readonly everyMs: number;
  private readonly count: number;

  constructor(everyMs: number, count: number) {
    this.everyMs = everyMs;
    this.count = count;
  }

  // The file to play this frame, or null.
  update(walking: boolean, deltaMs: number): number | null {
    if (!walking) {
      this.leftMs = 0;
      return null;
    }
    this.leftMs -= deltaMs;
    if (this.leftMs > 0) return null;
    this.leftMs = this.everyMs;
    const step = this.next;
    this.next = (this.next + 1) % this.count;
    return step;
  }
}
