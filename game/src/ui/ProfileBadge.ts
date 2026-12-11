import Phaser from 'phaser';
import { HOME } from '../config/homeConfig';
import { OPENING } from '../config/openingConfig';
import { getProfile, myUserId } from '../online/online';
import { profilePictureUrl } from './profilePictures';
import { holdToOpen } from './holdPress';

// The player's picture and name on the home screen (owner, 2026-11-02 and 2026-12-11): held, the
// picture opens the profile. The picture comes from the profile's profilePictureRef; the drawn
// icon stays for a missing or unknown one. Only the picture cut to a circle is kept, as a
// texture. Look TEMPORARY.

const PICTURE_TEXTURE = 'online-profile-picture';

// The name last fetched, so it doesn't pop in again on coming back to the screen.
let lastUsername = '';

export class ProfileBadge {
  private scene: Phaser.Scene;
  private button: Phaser.GameObjects.Container | null = null;
  private picture: Phaser.GameObjects.Image | null = null;
  private name: Phaser.GameObjects.Text | null = null;
  private size = 0;
  private nameRoom = 0;
  private alive = true;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.refresh();
  }

  // Draws it into `parent` (the screen is rebuilt on every layout).
  draw(parent: Phaser.GameObjects.Container, x: number, y: number, size: number, nameRoom: number, onOpen: () => void, onShort: () => void): void {
    const { scene } = this;
    const r = size / 2;
    this.size = size;
    this.nameRoom = nameRoom;
    const g = scene.add.graphics();
    g.fillStyle(0xfff6e6, 0.97).fillCircle(0, 0, r + 5);
    g.fillStyle(0x3f7a5a, 1).fillCircle(0, -r * 0.2, r * 0.3).fillRoundedRect(-r * 0.5, r * 0.15, r, r * 0.45, r * 0.22);
    const ring = scene.add.graphics().lineStyle(8, 0x3f7a5a, 1).strokeCircle(0, 0, r - 4);
    this.button = scene.add.container(x + r, y, [g, ring]);
    this.picture = null;
    holdToOpen(scene, this.button, r, onOpen, onShort);
    this.name = scene.add
      .text(x + size + HOME.who.nameGap, y, '', { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: `${HOME.who.fontSize}px`, color: '#fff6e6', stroke: '#2f5a45', strokeThickness: 7 })
      .setOrigin(0, 0.5);
    parent.add([this.button, this.name]);
    if (scene.textures.exists(PICTURE_TEXTURE)) this.showPicture();
    this.showName();
  }

  private showName(): void {
    const name = this.name;
    if (!name?.scene) return;
    name.setText(lastUsername);
    name.setScale(Math.min(1, this.nameRoom / Math.max(1, name.width)));
  }

  // Fetched again after the profile changes.
  refresh(): void {
    const asked = myUserId();
    void getProfile().then((result) => {
      if (!this.alive || myUserId() !== asked) return;
      if (!result.ok || !result.value) {
        // The saved player is gone (deleted, or unknown): drop what was shown for them.
        if (myUserId() === null) {
          this.clearPicture();
          lastUsername = '';
          this.showName();
        }
        return;
      }
      lastUsername = result.value.username ?? lastUsername;
      this.showName();
      void this.showPictureOf(result.value.profilePictureRef);
    });
  }

  async showPictureOf(ref: string | null | undefined): Promise<void> {
    const url = await profilePictureUrl(ref);
    if (!this.alive) return;
    if (!url) return this.clearPicture();
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => undefined);
    if (!this.alive || !image.width) return;
    const px = HOME.who.bakePx;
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
    if (this.picture?.scene) this.picture.destroy();
    this.picture = null;
    const { textures } = this.scene;
    if (textures.exists(PICTURE_TEXTURE)) textures.remove(PICTURE_TEXTURE);
  }

  private showPicture(): void {
    if (!this.button?.scene) return;
    this.picture = this.scene.add.image(0, 0, PICTURE_TEXTURE).setDisplaySize(this.size - 8, this.size - 8);
    // Above the drawn icon, under the ring.
    this.button.addAt(this.picture, 1);
  }

  destroy(): void {
    this.alive = false;
  }
}
