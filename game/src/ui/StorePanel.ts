import Phaser from 'phaser';
import { OPENING } from '../config/openingConfig';
import { RUN } from '../config/runConfig';
import { storeOffer, type StoreBalances, type StoreItem } from '../state/store';
import { addIcon } from './AbilityHud';
import type { ItemArt } from './itemArt';
import { drawUltimateIcon } from './ultimateIcons';
import type { PetUltimate } from '../../../shared/src/content/schema';

// The store's panel (owner, 2026-10-23), shown while the run is paused on a store
// platform: the store's title (world.json `store.title`), the player's treats, mana
// and double-jump charges against their capacities, one card per item with its icon,
// price and what it restores, a BUY button each, and CLOSE. The purchase rules live
// in state/store.ts and the scene applies them; this only draws and reports taps.
// A purchase locks the buttons briefly, so a double tap buys once. Look and wording
// are TEMPORARY, in the game-over panel's style.

const DEPTH = 200;
const BOX = { w: 600, top: -360 } as const;
const CARD_STEP = 165;
const BUSY_MS = 250;
const COLORS = { buy: 0x3f7a5a, off: 0x9a9a8c, card: 0xf3e6cf, ink: '#3f2a1a', poor: '#c0392b' } as const;

function textStyle(size: number, color: string = OPENING.text.promptColor, stroke = true): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: OPENING.text.fontFamily,
    fontStyle: 'bold',
    fontSize: `${size}px`,
    color,
    stroke: OPENING.text.promptStroke,
    strokeThickness: stroke ? Math.round(size * 0.16) : 0,
  };
}

// The ultimate card's icon: a gold disc with the pet's ultimate drawn on it, radius r.
function ultimateIcon(scene: Phaser.Scene, r: number, kind: PetUltimate | null): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.fillStyle(0xffc93c, 1).fillCircle(0, 0, r);
  g.lineStyle(4, 0xffffff, 1).strokeCircle(0, 0, r);
  if (kind) drawUltimateIcon(g, kind, 0, 0, r * 0.62, 0xffffff, 1);
  return g;
}

interface Placed {
  o: Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform & Phaser.GameObjects.Components.Visible;
  dx: number;
  dy: number;
}

interface Button {
  bg: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  w: number;
  h: number;
}

export interface StorePanelHandlers {
  balances(): StoreBalances;
  buy(item: StoreItem): void;
  close(): void;
}

export class StorePanel {
  private readonly placed: Placed[] = [];
  private readonly balanceTexts: Phaser.GameObjects.Text[] = [];
  private readonly cards: { item: StoreItem; restore: Phaser.GameObjects.Text; price: Phaser.GameObjects.Text; left: Phaser.GameObjects.Text; buy: Button }[] = [];
  private busy = false;

  constructor(
    private readonly scene: Phaser.Scene,
    art: ItemArt,
    title: string,
    items: readonly StoreItem[],
    private readonly chargesPerJump: number,
    // The pet's ultimate, for the ultimate card's icon.
    private readonly ultimate: PetUltimate | null,
    private readonly handlers: StorePanelHandlers,
  ) {
    const copy = RUN.copy.shop;
    // The shade takes every tap outside the panel, so nothing under it reacts.
    const shade = scene.add.rectangle(0, 0, 4000, 4000, 0x1d3a2b, 0.55).setInteractive();
    this.add(shade, 0, 0);
    // CLOSE under the last card; the box grows with the cards.
    const closeY = -60 + (items.length - 1) * CARD_STEP + 170;
    const boxH = closeY + 70 - BOX.top;
    const box = scene.add.graphics();
    box.fillStyle(0xfff6e6, 0.97).fillRoundedRect(-BOX.w / 2, BOX.top, BOX.w, boxH, 36);
    box.lineStyle(6, 0x3f7a5a, 1).strokeRoundedRect(-BOX.w / 2, BOX.top, BOX.w, boxH, 36);
    this.add(box, 0, 0);
    const heading = scene.add.text(0, 0, title, textStyle(46, OPENING.text.titleColor)).setOrigin(0.5);
    heading.setStroke(OPENING.text.titleStroke, 8);
    this.add(heading, 0, -300);

    // Balances: treats, mana, double jumps (with charges against capacity).
    const columns: [keyof ItemArt, string, number][] = [
      ['treat', copy.treats, -190],
      ['manaFlask', copy.mana, 0],
      ['doubleJump', copy.doubleJumps, 190],
    ];
    for (const [icon, label, dx] of columns) {
      this.add(addIcon(scene, art[icon], 46), dx - 50, -222);
      const value = scene.add.text(0, 0, '', textStyle(32, COLORS.ink, false)).setOrigin(0, 0.5);
      this.add(value, dx - 22, -222);
      this.balanceTexts.push(value);
      this.add(scene.add.text(0, 0, label, textStyle(20, COLORS.ink, false)).setOrigin(0.5), dx, -180);
    }
    const chargesLine = scene.add.text(0, 0, '', textStyle(20, COLORS.ink, false)).setOrigin(0.5);
    this.add(chargesLine, 190, -156);
    this.balanceTexts.push(chargesLine);

    // One card per item.
    items.forEach((item, i) => {
      const dy = -60 + i * CARD_STEP;
      const card = scene.add.graphics();
      card.fillStyle(COLORS.card, 1).fillRoundedRect(-270, -75, 540, 150, 24);
      card.lineStyle(3, 0xd9c3a0, 1).strokeRoundedRect(-270, -75, 540, 150, 24);
      this.add(card, 0, dy);
      if (item.id === 'ultimate') this.add(ultimateIcon(scene, 44, this.ultimate), -205, dy);
      else this.add(addIcon(scene, item.id === 'mana' ? art.manaFlask : art.doubleJump, 96), -205, dy);
      this.add(scene.add.text(0, 0, copy.items[item.id] ?? item.id, textStyle(28, COLORS.ink, false)).setOrigin(0, 0.5), -145, dy - 28);
      const restore = scene.add.text(0, 0, '', textStyle(24, '#3f7a5a', false)).setOrigin(0, 0.5);
      this.add(restore, -145, dy + 8);
      this.add(addIcon(scene, art.treat, 30), -130, dy + 44);
      const price = scene.add.text(0, 0, String(item.price), textStyle(26, COLORS.ink, false)).setOrigin(0, 0.5);
      this.add(price, -108, dy + 44);
      const left = scene.add.text(0, 0, '', textStyle(22, COLORS.ink, false)).setOrigin(0, 0.5);
      this.add(left, -30, dy + 44);
      const buy = this.button(150, 84, copy.buy, 175, dy, () => this.press(item));
      this.cards.push({ item, restore, price, left, buy });
    });

    this.drawButton(this.button(260, 90, copy.close, 0, closeY, () => this.handlers.close()), COLORS.buy, copy.close);
    this.refresh();
  }

  // Redraw the balances and each item's state from the current balances.
  refresh(): void {
    const b = this.handlers.balances();
    const [treats, mana, jumps, charges] = this.balanceTexts;
    treats.setText(String(b.treats));
    mana.setText(`${b.mana}/${b.manaMax}`);
    jumps.setText(String(Math.floor(b.charges / this.chargesPerJump)));
    charges.setText(`${b.charges}/${b.chargesMax}`);
    for (const card of this.cards) {
      const offer = storeOffer(card.item, b);
      const copy = RUN.copy.shop;
      card.restore.setText(copy.restores[card.item.id]?.(offer.full || offer.soldOut ? card.item.amount : offer.restores) ?? '');
      card.left.setText(offer.left === null ? '' : copy.left(offer.left));
      card.price.setColor(offer.affordable ? COLORS.ink : COLORS.poor);
      this.drawButton(card.buy, offer.canBuy ? COLORS.buy : COLORS.off, offer.soldOut ? copy.soldOut : offer.full ? copy.full : copy.buy);
    }
  }

  layout(width: number, height: number): void {
    const cx = width / 2;
    // Kept on screen when the box is tall (three or more cards).
    const cy = Math.max(height * 0.46, -BOX.top + 20);
    for (const { o, dx, dy } of this.placed) o.setPosition(cx + dx, cy + dy);
  }

  destroy(): void {
    for (const { o } of this.placed) o.destroy();
    this.placed.length = 0;
  }

  private press(item: StoreItem): void {
    if (this.busy) return;
    this.busy = true;
    this.handlers.buy(item);
    this.refresh();
    this.scene.time.delayedCall(BUSY_MS, () => (this.busy = false));
  }

  private add<T extends Placed['o'] & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T, dx: number, dy: number): T {
    o.setScrollFactor(0).setDepth(DEPTH);
    this.placed.push({ o, dx, dy });
    return o;
  }

  private button(w: number, h: number, label: string, dx: number, dy: number, onPress: () => void): Button {
    const bg = this.add(this.scene.add.graphics(), dx, dy);
    const text = this.add(this.scene.add.text(0, 0, label, textStyle(32, '#ffffff')).setOrigin(0.5), dx, dy);
    const zone = this.add(this.scene.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true }), dx, dy);
    zone.on(Phaser.Input.Events.POINTER_DOWN, onPress);
    return { bg, label: text, w, h };
  }

  private drawButton(button: Button, color: number, label: string): void {
    const { bg, w, h } = button;
    bg.clear();
    bg.fillStyle(color, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 26);
    bg.lineStyle(4, 0xfff6e6, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 26);
    // A long word still fits the button.
    button.label.setText(label).setFontSize(label.length > 5 ? 24 : 32);
  }
}
