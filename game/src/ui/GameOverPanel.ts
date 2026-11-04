import { adsEnabled } from '../ads/ads';
import { ADS } from '../config/adConfig';
import { safeAreaInsets } from './safeArea';
import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';
import { RUN } from '../config/runConfig';
import { getPetVisual, petAnimKey } from '../pets/petAtlas';
import type { PetId } from '../pets/petIds';
import { formatRunTime } from '../state/runRecordsStore';
import { Celebration } from './celebration';
import { colorOf, ensureHudFont, fitWidth, hudText } from './hudFont';
import type { ItemArt } from './itemArt';

// The game-over screen (owner, 2026-10-27, replacing the panel of stats and then a
// table of them: "it looks like entering an accounting system; make it satisfying").
// What it does, and why (research notes in GAME_DESIGN §2):
// - Only this run's floor and time (the owner's choice), the floor counting up from 0
//   like a score tally, so the result lands as a small reward rather than a report.
// - A friendly headline by how it went: NICE CLIMB!, or SO CLOSE! when it ended just
//   short of the best, and the line under the button says how many floors would have
//   beaten it. Near misses are the strongest pull to try again in the studies we found.
// - The call to play again is the game's own name, ONE MORE STEP!, on a big breathing
//   button; a tap anywhere still starts the next run at once (the run loop's rule).
// - A new best is a moment: the count turns gold as it passes the old best, a coral
//   ribbon stamps NEW BEST! onto the card with a jolt, pastel confetti bursts from it in
//   straight lines (a burst reads cleanly that way), treats (the game's own art) fly out
//   spinning, soft sun rays turn behind the card, and the pet stands on the card playing
//   its celebration. Then: "Can you climb even higher?"
// Everything is drawn from the game's art and the HUD font, in its pastel colours (the
// celebration's pieces in ui/celebration.ts, shared with the atlas found card).
// Values: RUN.gameOver; words: RUN.copy.over.

const DEPTH = 300;

export interface GameOverInfo {
  platform: number;
  timeMs: number;
  // The best before this run (null: none, or a practice run that keeps none).
  previousBest: number | null;
  newBest: boolean;
  pet: PetId;
  treat: ItemArt['treat'];
}

export class GameOverPanel {
  private readonly root: Phaser.GameObjects.Container;
  private readonly celebrate: boolean;
  private readonly fx: Celebration;
  // When a tap may start the next run (a new best's stamp is seen first).
  readonly readyInMs: number;

  constructor(scene: Phaser.Scene, info: GameOverInfo) {
    const cfg = RUN.gameOver;
    const copy = RUN.copy.over;
    ensureHudFont(scene);
    // A real new best: there was one to beat (a first run gets its own headline).
    this.celebrate = info.newBest && info.previousBest !== null && info.previousBest > 0;
    const best = info.previousBest;
    const gap = best !== null && !info.newBest ? best - info.platform : null;
    const close = gap !== null && gap <= Math.max(cfg.nearMiss.floors, best! * cfg.nearMiss.share);
    const countMs = Math.min(cfg.countMs.max, cfg.countMs.min + cfg.countMs.perFloor * info.platform);
    this.readyInMs = this.celebrate ? countMs + 450 : RUN.retryGuardMs;

    const { width: w, height: h, radius: r } = cfg.card;
    const root = (this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(DEPTH));
    const shade = scene.add.rectangle(0, 0, 4000, 4000, 0x1d3a2b, 0.5).setAlpha(0);
    root.add(shade);
    scene.tweens.add({ targets: shade, alpha: 1, duration: 250 });

    const card = scene.add.container(0, 0);
    root.add(card);
    this.fx = new Celebration(scene, root, card, info.treat, -h / 2);
    // Sun rays behind the card (a new best only), turning slowly.
    if (this.celebrate) this.fx.addRays();
    const box = scene.add.graphics();
    box.fillStyle(0xfff6e6, 0.97).fillRoundedRect(-w / 2, -h / 2, w, h, r);
    box.lineStyle(7, 0x3f7a5a, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    card.add(box);

    // The pet stands on the card's top edge: celebrating for a new best, idle otherwise.
    const visual = getPetVisual(scene, info.pet);
    const celebrateKey = petAnimKey(info.pet, 'celebrate');
    const useCelebrate = this.celebrate && !!visual.extra && scene.anims.exists(celebrateKey);
    const pv = useCelebrate ? visual.extra! : visual;
    const pet = scene.add
      .sprite(0, -h / 2 + 6, pv.textureKey)
      .setOrigin(pv.originX, pv.originY)
      .setScale(pv.spriteScale * cfg.petScale);
    if (useCelebrate) pet.play({ key: celebrateKey, repeat: -1, repeatDelay: 500 });
    else pet.play(petAnimKey(info.pet, 'idle'));
    card.add(pet);

    // Headline (a new best gets the ribbon instead, after the count).
    const headline = hudText(scene, info.newBest ? (this.celebrate ? '' : copy.first) : close ? copy.close : copy.nice, 60, close ? '#ffd34d' : '#fff6e6').setOrigin(0.5);
    headline.setPosition(0, -h / 2 + 78);
    fitWidth(headline, w - 80);
    card.add(headline);

    const floorLabel = hudText(scene, copy.floor, 30, '#c9b49a').setOrigin(0.5).setPosition(0, -110);
    const number = hudText(scene, '0', 150, '#fff6e6').setOrigin(0.5).setPosition(0, -30);
    const time = hudText(scene, `${copy.time}  ${formatRunTime(info.timeMs)}`, 40, '#bfe6ff').setOrigin(0.5).setPosition(0, 70).setAlpha(0);
    fitWidth(time, w - 80);
    card.add([floorLabel, number, time]);

    // The button to play again (the whole screen takes the tap; this is where to look).
    // Its label always inside it (owner, 2026-10-31: it spilled out on an iPhone).
    const pc = cfg.pill;
    const pill = scene.add.container(0, pc.dy).setAlpha(0);
    const pillBg = scene.add.graphics();
    pillBg.fillStyle(cfg.colors.pill, 1).fillRoundedRect(-pc.width / 2, -pc.height / 2, pc.width, pc.height, pc.height / 2);
    pillBg.lineStyle(6, 0xfff6e6, 1).strokeRoundedRect(-pc.width / 2, -pc.height / 2, pc.width, pc.height, pc.height / 2);
    pill.add([pillBg, fitWidth(hudText(scene, copy.again, pc.labelSize, '#ffffff').setOrigin(0.5), pc.width - pc.padX * 2)]);
    const under = gap !== null ? copy.toBeat(gap + 1, close) : this.celebrate ? copy.higher : copy.tap;
    const subline = scene.add
      .text(0, 246, under, { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: '26px', color: close ? '#c98a00' : '#7a6a55', align: 'center', wordWrap: { width: w - 60 } })
      .setOrigin(0.5)
      .setAlpha(0);
    card.add([pill, subline]);

    // The card pops in.
    card.setScale(0.6).setAlpha(0);
    scene.tweens.add({ targets: card, scale: 1, alpha: 1, duration: 360, ease: 'Back.Out' });

    // The floor counts up; passing the old best on a new best turns it gold.
    const counter = { v: 0 };
    let gold = false;
    scene.tweens.add({
      targets: counter,
      v: info.platform,
      delay: 220,
      duration: countMs,
      ease: 'Cubic.Out',
      onUpdate: () => {
        const v = Math.round(counter.v);
        number.setText(String(v));
        if (this.celebrate && !gold && best !== null && v > best) {
          gold = true;
          number.setTint(colorOf('#ffd34d'));
          scene.tweens.add({ targets: number, scale: 1.12, duration: 90, yoyo: true });
        }
      },
      onComplete: () => {
        number.setText(String(info.platform));
        scene.tweens.add({ targets: number, scale: 1.18, duration: 110, yoyo: true, ease: 'Quad.Out' });
        scene.tweens.add({ targets: time, alpha: 1, y: { from: 92, to: 70 }, duration: 260, ease: 'Quad.Out' });
        scene.tweens.add({ targets: [pill, subline], alpha: 1, duration: 260, delay: 120 });
        scene.tweens.add({ targets: pill, scale: 1.06, duration: 620, delay: 400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
        // The new best's moment: the ribbon stamps NEW BEST! on where the headline is.
        if (this.celebrate) this.fx.stamp(headline.y, RUN.copy.newBest);
      },
    });

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy());
    this.layout(scene.scale.width, scene.scale.height);
  }

  layout(width: number, height: number): void {
    // Shrunk to fit a short or narrow screen, centred a little high (the pet stands on top).
    // In the room above the banner.
    const room = height - safeAreaInsets(this.root.scene.scale).bottom - (adsEnabled ? ADS.bannerRoomPx * this.root.scene.scale.displayScale.y : 0);
    const s = Math.min(1, (width - 40) / RUN.gameOver.card.width, (room - 160) / (RUN.gameOver.card.height + 140));
    this.root.setScale(s).setPosition(width / 2, room * 0.5 + 30 * s);
  }

  destroy(): void {
    this.fx.destroy();
    if (this.root.active) this.root.destroy();
  }
}
