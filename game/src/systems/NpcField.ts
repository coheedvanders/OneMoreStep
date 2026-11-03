import Phaser from 'phaser';
import { NPCS } from '../config/npcConfig';
import { loadImage, npcContent, petDialogue, textureKey, worldDialogue, type WorldContent } from '../content/content';
import type { ClimbPlatform } from '../../../shared/src/levels/climb';
import type { PetMoment } from '../../../shared/src/content/schema';
import { LineBag, NpcPlanner, type NpcSpot } from '../../../shared/src/levels/npcPlacement';
import { setting } from '../state/settingsStore';
import { bakeFrames, type BakedFrames } from '../ui/bakeFrames';
import { SpeechBubble } from '../ui/SpeechBubble';

// The world's NPCs on the climb (owner, 2026-11-03; GAME_DESIGN §8): placed at random each run on
// plain platforms, with no collision; each says one line 1.5 s after coming into view, and the
// pet answers. Their `-standing` sheet is the talking animation, its first pose the rest. The pet
// also talks by itself: a story line now and then, and by chance a line of its own on a reward,
// momentum, its skill, its ultimate and just after. One bubble at a time. Visual only: nothing here touches physics, the run or its scores.

export type DialogueCase = 'atlasNotYetFound' | 'atlasFound' | 'endless';

interface LiveNpc {
  spot: NpcSpot;
  sprite: Phaser.GameObjects.Sprite;
  visibleMs: number;
  spoke: boolean;
}

// What the field needs of the climb.
export interface NpcHost {
  platforms(): readonly ClimbPlatform[];
  surface(n: number): { left: number; right: number; top: number } | null;
  petHead(): { x: number; y: number };
  view(): Phaser.Geom.Rectangle;
}

const bakedKey = (id: string) => `npc-${id}`;
const talkKey = (id: string) => `npc-${id}-talk`;
// The menu's Show NPC switch (owner, 2026-11-03) leaves them out of the run.
const worldNpcs = (world: WorldContent) => (setting('showNpcs') ? (world.npcs ?? []).filter((id) => npcContent(id)) : []);

// Queue the sheets not baked yet (call in preload).
export function loadNpcArt(scene: Phaser.Scene, world: WorldContent): void {
  for (const id of worldNpcs(world)) if (!scene.textures.exists(bakedKey(id))) loadImage(scene, npcContent(id)!.sheet.image);
}

// Bake each sheet small and free it (call in create).
function prepareArt(scene: Phaser.Scene, id: string): BakedFrames {
  const npc = npcContent(id)!;
  const source = textureKey(npc.sheet.image);
  const baked = bakeFrames(scene, source, npc.sheet.frames, bakedKey(id), NPCS.bakeHeightPx, scene.textures.exists(source));
  if (!scene.anims.exists(talkKey(id))) {
    scene.anims.create({ key: talkKey(id), frames: baked.frames.map((frame) => ({ key: baked.key, frame })), frameRate: NPCS.talkFps, repeat: -1 });
  }
  return baked;
}

export class NpcField {
  private readonly art = new Map<string, BakedFrames>();
  private readonly planner: NpcPlanner;
  private readonly bags = new Map<string, LineBag>();
  private waiting: NpcSpot[] = [];
  private live: LiveNpc[] = [];
  private bubble: SpeechBubble | null = null;
  private talking: LiveNpc | null = null;
  private reply: { line: string; inMs: number } | null = null;
  private seenPlatforms = 0;
  private silent = false;
  private randomInMs = 0;
  private sincePetSpoke = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly host: NpcHost,
    private readonly world: WorldContent,
    private readonly petId: string,
    private readonly dialogueCase: DialogueCase,
    startAt: number,
  ) {
    const ids = worldNpcs(world);
    for (const id of ids) this.art.set(id, prepareArt(scene, id));
    this.planner = new NpcPlanner(ids, NPCS.placement, Math.random, startAt);
    this.randomInMs = this.nextRandomMs();
    this.sincePetSpoke = NPCS.petTalk.minGapMs;
    // The menu's Show Dialogues switch: no bubbles at all.
    this.silent = !setting('showDialogues');
  }

  // Each frame of play.
  update(deltaMs: number): void {
    const platforms = this.host.platforms();
    if (platforms.length !== this.seenPlatforms) {
      this.seenPlatforms = platforms.length;
      this.waiting.push(...this.planner.extend(platforms));
    }
    this.waiting = this.waiting.filter((spot) => {
      if (!this.host.surface(spot.n)) return true;
      this.spawn(spot);
      return false;
    });
    const view = this.host.view();
    this.live = this.live.filter((npc) => {
      const surface = this.host.surface(npc.spot.n);
      if (!surface) {
        if (this.talking === npc) this.endTalk();
        npc.sprite.destroy();
        return false;
      }
      npc.sprite.setPosition(surface.left + (surface.right - surface.left) * npc.spot.along, surface.top);
      const visible = surface.top > view.top && surface.top < view.bottom;
      npc.visibleMs = visible ? npc.visibleMs + deltaMs : 0;
      if (visible && !npc.spoke && npc.visibleMs >= NPCS.speakAfterVisibleMs && !this.bubble && !this.reply) this.speak(npc);
      return true;
    });
    this.updateTalk(deltaMs);
    this.sincePetSpoke += deltaMs;
    this.randomInMs -= deltaMs;
    if (this.randomInMs <= 0) {
      this.randomInMs = this.nextRandomMs();
      const line = this.lineFor(this.petId);
      if (line) this.petSays(line);
    }
  }

  private nextRandomMs(): number {
    const [from, to] = NPCS.petTalk.randomEveryMs;
    return from + Math.random() * (to - from);
  }

  // A moment in the run: by chance, a line of the pet's own.
  petMoment(kind: PetMoment): void {
    if (Math.random() >= NPCS.petTalk.chance[kind]) return;
    const lines = petDialogue(this.petId)?.[kind];
    if (!lines) return;
    const key = `${this.petId}:${kind}`;
    let bag = this.bags.get(key);
    if (!bag) {
      bag = new LineBag(lines, Math.random);
      this.bags.set(key, bag);
    }
    // An ultimate is shorter than the gap, so its start would otherwise always silence its end.
    this.petSays(bag.next(), kind === 'ultimateAfter');
  }

  // Unless someone is talking, or the pet just did.
  private petSays(line: string | null, anyGap = false): void {
    if (!line || this.silent || this.bubble || this.reply || (!anyGap && this.sincePetSpoke < NPCS.petTalk.minGapMs)) return;
    this.sincePetSpoke = 0;
    this.bubble = new SpeechBubble(this.scene, line, () => this.host.petHead());
  }

  // The run has ended: everyone stops talking.
  hush(): void {
    this.silent = true;
    this.reply = null;
    this.endTalk();
    this.bubble?.destroy();
    this.bubble = null;
  }

  private spawn(spot: NpcSpot): void {
    const baked = this.art.get(spot.id);
    if (!baked) return;
    const sprite = this.scene.add.sprite(0, 0, baked.key, baked.frames[0]).setOrigin(0.5, 1).setDepth(NPCS.depth);
    sprite.setScale((NPCS.standingHeightPx * npcContent(spot.id)!.sizeScale) / baked.height);
    this.live.push({ spot, sprite, visibleMs: 0, spoke: false });
  }

  private lineFor(speaker: string): string | null {
    const speakers = worldDialogue(this.world.id)?.speakers[speaker];
    if (!speakers) return null;
    let bag = this.bags.get(speaker);
    if (!bag) {
      const lines = this.dialogueCase === 'endless' ? speakers.endless : this.dialogueCase === 'atlasFound' ? speakers.atlas.found : speakers.atlas.notYetFound;
      bag = new LineBag(lines, Math.random);
      this.bags.set(speaker, bag);
    }
    return bag.next();
  }

  private speak(npc: LiveNpc): void {
    npc.spoke = true;
    if (this.silent) return;
    const line = this.lineFor(npc.spot.id);
    if (!line) return;
    this.talking = npc;
    npc.sprite.play(talkKey(npc.spot.id));
    this.bubble = new SpeechBubble(this.scene, line, () => ({ x: npc.sprite.x, y: npc.sprite.y - npc.sprite.displayHeight }));
    const answer = this.lineFor(this.petId);
    this.reply = answer ? { line: answer, inMs: NPCS.petReplyDelayMs } : null;
  }

  private updateTalk(deltaMs: number): void {
    if (this.bubble) {
      const alive = this.bubble.update(deltaMs);
      if (this.talking && !this.bubble.speaking) this.endTalk();
      if (!alive) this.bubble = null;
      return;
    }
    if (!this.reply) return;
    this.reply.inMs -= deltaMs;
    if (this.reply.inMs > 0) return;
    this.bubble = new SpeechBubble(this.scene, this.reply.line, () => this.host.petHead());
    this.reply = null;
    this.sincePetSpoke = 0;
  }

  private endTalk(): void {
    const npc = this.talking;
    this.talking = null;
    if (!npc?.sprite.active) return;
    npc.sprite.stop();
    npc.sprite.setFrame(this.art.get(npc.spot.id)!.frames[0]);
  }
}
