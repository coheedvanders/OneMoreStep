import Phaser from 'phaser';
import type { NpcParts } from '../../../shared/src/content/schema';
import { npcPose } from './npcRig';

// Draws one NPC from its head and body (art-3d/cut_npcs.py). Visual only.

const FADE_S = 0.07; // a new body or head fades in over the old one

export class NpcActor {
  private readonly box: Phaser.GameObjects.Container;
  private readonly body: Layer;
  private readonly head: Layer;
  private t = Math.random() * 7; // so two never move in step
  private talk: number | null = null;

  constructor(
    scene: Phaser.Scene,
    key: string,
    private readonly parts: NpcParts,
    readonly height: number, // on screen
    depth: number,
  ) {
    this.body = new Layer(scene, key, parts);
    this.head = new Layer(scene, key, parts);
    this.box = scene.add.container(0, 0, [...this.body.images, ...this.head.images]).setDepth(depth);
    this.box.setScale(height / parts.height);
    this.update(0);
  }

  get x(): number {
    return this.box.x;
  }
  get y(): number {
    return this.box.y;
  }

  setPosition(x: number, y: number): void {
    this.box.setPosition(x, y);
  }

  setTalking(talking: boolean): void {
    this.talk = talking ? 0 : null;
  }

  update(seconds: number): void {
    this.t += seconds;
    if (this.talk !== null) this.talk += seconds;
    const pose = npcPose(this.t, this.talk);
    const { pivot, neck } = this.parts;
    const scale = this.height / this.parts.height;
    this.box.scaleY = scale * pose.sy;
    this.body.show(pose.body, seconds, (image, p) => image.setPosition(p.left - pivot.x, p.top - pivot.y));
    // The head turns about the neck: its origin is put there.
    this.head.show(pose.head, seconds, (image, p) =>
      image
        .setOrigin((neck.x - p.left) / (p.w / this.parts.pxPerRefPx), (neck.y - p.top) / (p.h / this.parts.pxPerRefPx))
        .setPosition(neck.x - pivot.x, neck.y - pivot.y)
        .setAngle(pose.angle),
    );
  }

  destroy(): void {
    this.box.destroy();
  }
}

// Two images of one part: the one shown, and under it the one it is replacing.
class Layer {
  readonly images: Phaser.GameObjects.Image[];
  private shown = '';
  private previous = '';
  private faded = 1;

  constructor(
    scene: Phaser.Scene,
    key: string,
    private readonly parts: NpcParts,
  ) {
    this.images = [0, 1].map(() => scene.add.image(0, 0, key).setOrigin(0, 0).setScale(1 / parts.pxPerRefPx).setVisible(false));
  }

  show(name: string, seconds: number, place: (image: Phaser.GameObjects.Image, part: NpcParts['parts'][string]) => void): void {
    if (name !== this.shown) {
      this.previous = this.shown;
      this.faded = this.shown ? 0 : 1;
      this.shown = name;
    }
    this.faded = Math.min(1, this.faded + seconds / FADE_S);
    const [under, over] = this.images;
    const set = (image: Phaser.GameObjects.Image, part: string, alpha: number) => {
      image.setVisible(true).setFrame(part).setAlpha(alpha);
      place(image, this.parts.parts[part]);
    };
    if (this.faded < 1) set(under, this.previous, 1);
    else under.setVisible(false);
    set(over, this.shown, this.faded);
  }
}
