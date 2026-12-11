import type Phaser from 'phaser';

// The treat count in its chip: where it likes to sit, moved and shrunk so a long number stays
// between the icon (left) and the chip's edge (right).
export function fitCount(text: Phaser.GameObjects.Text, centre: number, left: number, right: number): void {
  const scale = Math.min(1, (right - left) / text.width);
  const half = (text.width * scale) / 2;
  text.setScale(scale).setX(Math.min(right - half, Math.max(left + half, centre)));
}
