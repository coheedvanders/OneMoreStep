import Phaser from 'phaser';
import type { ClimbText } from '../../../shared/src/levels/climb';
import { textFont, whenFontReady } from '../ui/textFonts';

// A climb's free text (owner, 2026-10-26; climb.json `texts`): decoration placed by hand
// in the World Builder, at any spot, size and angle, in one of the five text fonts and
// a colour. No body, no gameplay effect; drawn behind the pet, in front of the platforms.

export const TEXT_DEPTH = 1.6;

export function addClimbText(scene: Phaser.Scene, t: ClimbText, baseY: number): Phaser.GameObjects.Text {
  const f = textFont(t.font);
  const text = scene.add
    .text(t.x, baseY - t.h, t.text, {
      fontFamily: f.family,
      fontStyle: String(f.weight),
      fontSize: `${t.size}px`,
      color: t.color,
      align: 'center',
    })
    .setOrigin(0.5)
    .setAngle(t.angle)
    .setShadow(0, Math.max(2, t.size * 0.06), 'rgba(29, 58, 43, 0.45)', Math.max(2, t.size * 0.08), false, true)
    .setDepth(TEXT_DEPTH);
  // Drawn before its font arrived: redraw it once the font is in.
  whenFontReady(t.font, () => text.active && text.setFontFamily(f.family));
  return text;
}
