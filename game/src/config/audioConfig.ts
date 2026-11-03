import type { SoundId } from '../../../shared/src/content/schema';

// Sound and music (owner, 2026-11-03; which file plays when: GAME_DESIGN §2). The files'
// paths are content (content/game.json `sounds` and `music`, world.json `music`).
// TEMPORARY: every value here, until the sounds have been heard on a phone.
export const AUDIO = {
  // Set from the files' measured loudness (ASSET_INVENTORY.md, Sound), so the two loops
  // and the stings sit level under the effects. A sound not listed plays at 1.
  music: { home: 0.25, climb: 1, gameOver: 0.5, celebration: 0.6 },
  // The lightning's file is quiet (peak -15 dB) and should stand out over the music.
  // The soft landing's file peaks at full level and went over the limit with the music (phone, 2026-11-03).
  volume: { landSoft: 0.5, skipLightning: 2 } as Partial<Record<SoundId, number>>,
  // A sound can't restart sooner than this (several treats collected on one frame).
  minGapMs: { treat: 40, mana: 60 } as Partial<Record<SoundId, number>>,
  // A landing that gains this many floors or more is a heavy one.
  heavyLandFloors: 2,
  // The one combo note, raised a semitone per floor, at most an octave.
  comboTick: { semitonesPerFloor: 1, maxSemitones: 12 },
  // Footsteps while walking on the ground: the files in turn, one each this often.
  steps: { ids: ['step01', 'step02', 'step03'] as const, everyMs: 280 },
} as const;
