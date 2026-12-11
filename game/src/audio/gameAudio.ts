import Phaser from 'phaser';
import { AUDIO } from '../config/audioConfig';
import { assetUrl, currentWorld, GAME, petContent } from '../content/content';
import type { GameMusicId, SoundId } from '../../../shared/src/content/schema';

// Everything the game plays (owner, 2026-11-03), through the game's one sound manager, so
// the menu's Sound switch (`sound.mute`) covers it all. A sound that isn't loaded or has no
// file is simply silent. Effects and stings load with the run. A music loop is big once
// decoded (tens of MB), so it loads in the background outside any scene, play starts when
// it's ready, and only the loop in use is kept. The World Builder runs with no audio.

const key = (path: string) => `audio:${path}`;
const lastPlayed = new Map<SoundId, number>();

// The loop playing (or wanted, while it loads) and the one kept decoded.
let wantedLoop: string | null = null;
let keptLoop: string | null = null;
let music: Phaser.Sound.BaseSound | null = null;
const fetching = new Set<string>();

// Call once for the game: nothing plays while the app is in the background.
export function setupAudio(game: Phaser.Game): void {
  game.events.on(Phaser.Core.Events.HIDDEN, () => game.sound.pauseAll());
  game.events.on(Phaser.Core.Events.VISIBLE, () => game.sound.resumeAll());
}

// Queue the effects, stings and the pet's skill sound (call in preload).
export function loadRunSounds(scene: Phaser.Scene, petId: string): void {
  const paths = [...Object.values(GAME.sounds ?? {}), GAME.music?.gameOver, GAME.music?.celebration, petContent(petId).skillSound];
  for (const path of paths) if (path && !scene.cache.audio.exists(key(path))) scene.load.audio(key(path), assetUrl(path));
}

// A few effects for a screen outside a run (call in preload).
export function loadSounds(scene: Phaser.Scene, ids: readonly SoundId[]): void {
  for (const id of ids) {
    const path = GAME.sounds?.[id];
    if (path && !scene.cache.audio.exists(key(path))) scene.load.audio(key(path), assetUrl(path));
  }
}

export function playSound(scene: Phaser.Scene, id: SoundId, rate = 1): void {
  const path = GAME.sounds?.[id];
  if (!path || scene.sound.locked || !scene.cache.audio.exists(key(path))) return;
  const now = scene.game.loop.time;
  if (now - (lastPlayed.get(id) ?? -Infinity) < (AUDIO.minGapMs[id] ?? 0)) return;
  lastPlayed.set(id, now);
  scene.sound.play(key(path), { rate, volume: AUDIO.volume[id] ?? 1 });
}

// The pet casting its skill (pet.json `skillSound`).
export function playSkillSound(scene: Phaser.Scene, petId: string): void {
  const path = petContent(petId).skillSound;
  if (!path || scene.sound.locked || !scene.cache.audio.exists(key(path))) return;
  scene.sound.play(key(path));
}

export function playHomeMusic(scene: Phaser.Scene): void {
  playLoop(scene, GAME.music?.home, AUDIO.music.home);
}

export function playClimbMusic(scene: Phaser.Scene): void {
  playLoop(scene, currentWorld().music?.climb, AUDIO.music.climb);
}

// A short piece of music in place of the loop (which stays decoded for the next run).
export function playSting(scene: Phaser.Scene, id: Exclude<GameMusicId, 'home'>): void {
  stopMusic();
  wantedLoop = null;
  const path = GAME.music?.[id];
  if (!path || scene.sound.locked || !scene.cache.audio.exists(key(path))) return;
  music = scene.sound.add(key(path), { volume: AUDIO.music[id] });
  music.once(Phaser.Sound.Events.COMPLETE, stopMusic);
  music.play();
}

function stopMusic(): void {
  music?.stop();
  music?.destroy();
  music = null;
}

function playLoop(scene: Phaser.Scene, path: string | undefined, volume: number): void {
  // Moving between screens with the same music keeps it going.
  if (path && path === wantedLoop) return;
  stopMusic();
  wantedLoop = path ?? null;
  const { sound, cache } = scene;
  if (keptLoop && keptLoop !== path) {
    sound.removeByKey(key(keptLoop));
    cache.audio.remove(key(keptLoop));
    keptLoop = null;
  }
  if (!path) return;
  keptLoop = path;
  const begin = () => {
    if (wantedLoop !== path || music) return;
    // Browsers and phones hold all audio until the first touch.
    if (sound.locked) {
      sound.once(Phaser.Sound.Events.UNLOCKED, begin);
      return;
    }
    music = sound.add(key(path), { loop: true, volume });
    music.play();
  };
  if (cache.audio.exists(key(path))) begin();
  else fetchLoop(sound, path, begin);
}

// Decoded straight into the audio cache: a scene's loader would show the loading screen and
// be dropped when the scene ends. Web Audio only, so no music on a device without it.
function fetchLoop(sound: Phaser.Sound.BaseSoundManager, path: string, done: () => void): void {
  if (!(sound instanceof Phaser.Sound.WebAudioSoundManager)) return;
  const decoded = (decodedKey: string) => {
    if (decodedKey !== key(path)) return;
    sound.off(Phaser.Sound.Events.DECODED, decoded);
    fetching.delete(path);
    done();
  };
  sound.on(Phaser.Sound.Events.DECODED, decoded);
  if (fetching.has(path)) return;
  fetching.add(path);
  fetch(assetUrl(path))
    .then((response) => response.arrayBuffer())
    .then((data) => sound.decodeAudio(key(path), data))
    .catch((e: unknown) => {
      sound.off(Phaser.Sound.Events.DECODED, decoded);
      fetching.delete(path);
      console.error(`Failed to load music "${path}"`, e);
    });
}
