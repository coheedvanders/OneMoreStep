import Phaser from 'phaser';
import { NPCS } from '../config/npcConfig';
import { OPENING } from '../config/openingConfig';
import { WORLD_WIDTH } from '../../../shared/src/levels/climb';
import { bubblePages } from './bubblePages';

// A line spoken in the climb (owner, 2026-11-03): a see-through bubble in the world over someone's
// head, sized to its text up to a maximum width. At most two rows at a time: a longer line goes on
// to a next page. Words appear one at a time, and it goes 1.5 s after the last. It follows its
// speaker and takes no input.
export class SpeechBubble {
  private readonly box: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly pages: string[][][];
  private page = 0;
  private pageMs = 0;
  private shown = 0;
  private w = 0;
  private h = 0;
  private drawnTip = -1;
  private fading = 0;

  constructor(
    scene: Phaser.Scene,
    line: string,
    private readonly anchor: () => { x: number; y: number },
  ) {
    const b = NPCS.bubble;
    this.label = scene.add.text(0, 0, '', { fontFamily: OPENING.text.fontFamily, fontStyle: 'bold', fontSize: `${b.fontSize}px`, color: b.color }).setDepth(b.depth + 0.1);
    this.box = scene.add.graphics().setDepth(b.depth);
    this.pages = bubblePages(line, (text) => this.label.setText(text).width, b.maxWidth, b.maxRows);
    this.openPage();
  }

  // True while the words are still coming (the speaker's mouth moves).
  get speaking(): boolean {
    return this.page < this.pages.length - 1 || this.shown < this.pageWords();
  }

  private pageWords(): number {
    return this.pages[this.page].flat().length;
  }

  // Sized for the whole page first, so the box doesn't grow as its words come.
  private openPage(): void {
    const b = NPCS.bubble;
    this.pageMs = 0;
    this.shown = 0;
    this.label.setText(this.pages[this.page].map((row) => row.join(' ')).join('\n'));
    this.w = this.label.width + b.padding * 2;
    this.h = this.label.height + b.padding * 2;
    this.label.setText('');
    this.drawnTip = -1;
    this.reveal(1);
    this.place();
  }

  private reveal(count: number): void {
    this.shown = count;
    let left = count;
    const rows: string[] = [];
    for (const row of this.pages[this.page]) {
      if (left <= 0) break;
      rows.push(row.slice(0, left).join(' '));
      left -= row.length;
    }
    this.label.setText(rows.join('\n'));
  }

  // Returns false once it has gone.
  update(deltaMs: number): boolean {
    this.pageMs += deltaMs;
    const words = this.pageWords();
    const due = Math.min(words, 1 + Math.floor(this.pageMs / NPCS.wordMs));
    if (due !== this.shown) this.reveal(due);
    const lastWordAt = (words - 1) * NPCS.wordMs;
    const last = this.page === this.pages.length - 1;
    if (!last && this.pageMs >= lastWordAt + NPCS.pageHoldMs) {
      this.page++;
      this.openPage();
      return true;
    }
    if (last && this.pageMs >= lastWordAt + NPCS.holdMs) {
      this.fading += deltaMs;
      const alpha = 1 - this.fading / NPCS.fadeMs;
      if (alpha <= 0) {
        this.destroy();
        return false;
      }
      this.box.setAlpha(alpha);
      this.label.setAlpha(alpha);
    }
    this.place();
    return true;
  }

  private place(): void {
    const b = NPCS.bubble;
    const { x, y } = this.anchor();
    const left = Phaser.Math.Clamp(x - this.w / 2, b.edge, WORLD_WIDTH - this.w - b.edge);
    const top = y - b.gap - b.tail - this.h;
    this.box.setPosition(left, top);
    this.label.setPosition(left + b.padding, top + b.padding);
    // The tail points down at the speaker, wherever the edge of the world pushed the bubble.
    const tip = Math.round(Phaser.Math.Clamp(x - left, b.radius + b.tail, this.w - b.radius - b.tail));
    if (tip !== this.drawnTip) this.draw(tip);
  }

  private draw(tip: number): void {
    const b = NPCS.bubble;
    this.drawnTip = tip;
    this.box.clear();
    this.box.fillStyle(b.fill, b.fillAlpha).fillRoundedRect(0, 0, this.w, this.h, b.radius);
    this.box.fillTriangle(tip - b.tail, this.h, tip + b.tail, this.h, tip, this.h + b.tail);
    this.box.lineStyle(3, b.line, b.lineAlpha).strokeRoundedRect(0, 0, this.w, this.h, b.radius);
    this.box.lineBetween(tip - b.tail, this.h, tip, this.h + b.tail).lineBetween(tip + b.tail, this.h, tip, this.h + b.tail);
  }

  destroy(): void {
    this.box.destroy();
    this.label.destroy();
  }
}
