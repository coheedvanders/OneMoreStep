import Phaser from 'phaser';
import { ONLINE } from '../config/apiConfig';
import { OPENING } from '../config/openingConfig';
import { getProfile, myUserId } from '../online/online';
import { profilePictureUrl } from './profilePictures';

// The two round buttons on world selection (owner, 2026-11-02; GAME_DESIGN.md §10.6), in the
// top corners above the title: left the player's picture (Profile) with their username beside it (2026-11-03), right a cup
// (Leaderboards). Icons drawn in code (no art for them). The picture comes from the profile's
// profilePictureRef; the drawn icon stays for a missing or unknown one. Only the picture cut to
// a circle is kept, as a texture. Look TEMPORARY.

const PICTURE_TEXTURE = 'online-profile-picture';
const FILL = 0xfff6e6;
const EDGE = 0x3f7a5a;
const COIN = 0xe0a92e;

// The username last fetched, so it doesn't pop in again on coming back to the screen.
let lastUsername = '';

export class OnlineButtons {
  private readonly scene: Phaser.Scene;
  private readonly profile: Phaser.GameObjects.Container;
  private readonly boards: Phaser.GameObjects.Container;
  private picture: Phaser.GameObjects.Image | null = null;
  private readonly name: Phaser.GameObjects.Text;
  private nameRoom = 0;
  private alive = true;

  constructor(scene: Phaser.Scene, handlers: { onProfile: () => void; onBoards: () => void }) {
    this.scene = scene;
    this.profile = this.button(handlers.onProfile, (g, r) => {
      g.fillStyle(EDGE, 1).fillCircle(0, -r * 0.2, r * 0.3);
      g.fillStyle(EDGE, 1).fillRoundedRect(-r * 0.5, r * 0.15, r, r * 0.45, r * 0.22);
    });
    this.boards = this.button(handlers.onBoards, (g, r) => {
      g.fillStyle(COIN, 1).fillRoundedRect(-r * 0.36, -r * 0.5, r * 0.72, r * 0.62, r * 0.2);
      g.lineStyle(r * 0.09, COIN, 1).strokeCircle(-r * 0.4, -r * 0.24, r * 0.17).strokeCircle(r * 0.4, -r * 0.24, r * 0.17);
      g.fillStyle(COIN, 1).fillRect(-r * 0.08, r * 0.1, r * 0.16, r * 0.24);
      g.fillStyle(EDGE, 1).fillRoundedRect(-r * 0.32, r * 0.32, r * 0.64, r * 0.16, r * 0.05);
    });
    const { fontSize, strokePx } = ONLINE.buttons.name;
    this.name = scene.add
      .text(0, 0, '', { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: `${fontSize}px`, color: '#fff6e6', stroke: '#2f5a45', strokeThickness: strokePx })
      .setOrigin(0, 0.5)
      .setDepth(10)
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.POINTER_DOWN, handlers.onProfile);
    if (scene.textures.exists(PICTURE_TEXTURE)) this.showPicture();
    this.refresh();
  }

  private button(onPress: () => void, draw: (g: Phaser.GameObjects.Graphics, r: number) => void): Phaser.GameObjects.Container {
    const r = ONLINE.buttons.size / 2;
    const g = this.scene.add.graphics();
    g.fillStyle(FILL, 0.97).fillCircle(0, 0, r);
    draw(g, r);
    const ring = this.scene.add.graphics();
    ring.lineStyle(5, EDGE, 1).strokeCircle(0, 0, r - 2.5);
    const button = this.scene.add.container(0, 0, [g, ring]).setDepth(10);
    button.setSize(r * 2, r * 2).setInteractive({ useHandCursor: true });
    button.on(Phaser.Input.Events.POINTER_DOWN, onPress);
    return button;
  }

  // `rightRoom`: game px the buttons to the left of the cup take.
  layout(width: number, insets: { top: number }, scale: number, rightRoom = 0): void {
    const { size, margin } = ONLINE.buttons;
    const offset = (margin + size / 2) * scale;
    this.profile.setScale(scale).setPosition(offset, insets.top + offset);
    this.boards.setScale(scale).setPosition(width - offset, insets.top + offset);
    // Beside the picture, stopping short of the cup.
    const nameX = offset + (size / 2 + ONLINE.buttons.name.gap) * scale;
    this.name.setScale(scale).setPosition(nameX, insets.top + offset);
    this.nameRoom = (width - offset - (size / 2 + ONLINE.buttons.name.gap + rightRoom) * scale - nameX) / scale;
    this.showName();
  }

  // The username, cut with "…" if it would reach the cup.
  private showName(): void {
    let text = lastUsername;
    this.name.setText(text);
    while (text.length > 1 && this.name.width > this.nameRoom) {
      text = text.slice(0, -1);
      this.name.setText(`${text.trimEnd()}…`);
    }
  }

  // Fetches the profile again and shows its username and picture, if it has them and it loads.
  refresh(): void {
    void getProfile().then((result) => {
      if (!this.alive) return;
      // No guest any more (their data was deleted): nothing of theirs stays up.
      if (!myUserId()) {
        lastUsername = '';
        this.showName();
        this.clearPicture();
        return;
      }
      if (!result.ok) return; // offline: what's showing stays
      if (result.value?.username) {
        lastUsername = result.value.username;
        this.showName();
      }
      this.showPictureOf(result.value?.profilePictureRef);
    });
  }

  // The name's picture, or the drawn icon for a missing or unknown one.
  showPictureOf(ref: string | null | undefined): void {
    void profilePictureUrl(ref).then((url) => {
      if (!this.alive) return;
      if (!url) return this.clearPicture();
      const image = new Image();
      image.onload = () => {
        if (this.alive) this.bake(image);
      };
      image.src = url;
    });
  }

  // The picture cut to a circle, as a texture the button shows.
  private bake(image: HTMLImageElement): void {
    const px = ONLINE.buttons.pictureBakePx;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = px;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.beginPath();
    context.arc(px / 2, px / 2, px / 2, 0, Math.PI * 2);
    context.clip();
    const side = Math.min(image.width, image.height);
    context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, px, px);
    this.clearPicture();
    this.scene.textures.addCanvas(PICTURE_TEXTURE, canvas);
    this.showPicture();
  }

  private clearPicture(): void {
    this.picture?.destroy();
    this.picture = null;
    const { textures } = this.scene;
    if (textures.exists(PICTURE_TEXTURE)) textures.remove(PICTURE_TEXTURE);
  }

  private showPicture(): void {
    const { size } = ONLINE.buttons;
    this.picture = this.scene.add.image(0, 0, PICTURE_TEXTURE).setDisplaySize(size, size);
    // Above the drawn icon, under the ring.
    this.profile.addAt(this.picture, 1);
  }

  destroy(): void {
    this.alive = false;
  }
}
