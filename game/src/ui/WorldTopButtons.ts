import Phaser from 'phaser';
import { ONLINE } from '../config/apiConfig';
import { hasPetVisual, petAnimKey } from '../pets/petAtlas';
import { getSelectedPet } from '../state/petSelectionStore';

// World selection's round buttons beside the leaderboard (owner, 2026-11-03): the selected pet,
// which goes back to pet selection, and the menu. Shown in a build with no API too, where the
// menu takes the corner. Drawn in code, like OnlineButtons. Look TEMPORARY.

const FILL = 0xfff6e6;
const EDGE = 0x3f7a5a;
const GAP = 12;

export class WorldTopButtons {
  private readonly pet: Phaser.GameObjects.Container;
  private readonly menu: Phaser.GameObjects.Container;

  constructor(
    private readonly scene: Phaser.Scene,
    handlers: { onPet: () => void; onMenu: () => void },
  ) {
    this.pet = this.button(handlers.onPet, (r) => this.petPicture(r));
    this.menu = this.button(handlers.onMenu, (r) => {
      const g = scene.add.graphics().fillStyle(EDGE, 1);
      for (const y of [-0.34, -0.06, 0.22]) g.fillRoundedRect(-r * 0.46, y * r, r * 0.92, r * 0.14, r * 0.07);
      return [g];
    });
  }

  private button(onPress: () => void, inside: (r: number) => Phaser.GameObjects.GameObject[]): Phaser.GameObjects.Container {
    const r = ONLINE.buttons.size / 2;
    const g = this.scene.add.graphics();
    g.fillStyle(FILL, 0.97).fillCircle(0, 0, r);
    const ring = this.scene.add.graphics();
    ring.lineStyle(5, EDGE, 1).strokeCircle(0, 0, r - 2.5);
    const button = this.scene.add.container(0, 0, [g, ...inside(r), ring]).setDepth(10);
    button.setSize(r * 2, r * 2).setInteractive({ useHandCursor: true });
    button.on(Phaser.Input.Events.POINTER_DOWN, onPress);
    return button;
  }

  // The pet's selection pose, or its name's initial before its art is baked.
  private petPicture(r: number): Phaser.GameObjects.GameObject[] {
    const { scene } = this;
    const pet = getSelectedPet();
    const frame = hasPetVisual(scene, pet) ? scene.anims.get(petAnimKey(pet, 'select'))?.frames[0]?.frame : undefined;
    if (!frame) return [scene.add.text(0, 0, pet[0].toUpperCase(), { fontStyle: 'bold', fontSize: `${Math.round(r)}px`, color: '#3f7a5a' }).setOrigin(0.5)];
    const image = scene.add.image(0, 0, frame.texture.key, frame.name);
    image.setScale((r * 1.7) / Math.max(image.width, image.height));
    return [image];
  }

  // `cup`: whether the leaderboard's button holds the corner.
  layout(width: number, insets: { top: number }, scale: number, cup: boolean): void {
    const { size, margin } = ONLINE.buttons;
    const y = insets.top + (margin + size / 2) * scale;
    const x = (slot: number) => width - (margin + size / 2 + slot * (size + GAP)) * scale;
    this.menu.setScale(scale).setPosition(x(cup ? 1 : 0), y);
    this.pet.setScale(scale).setPosition(x(cup ? 2 : 1), y);
  }
}
