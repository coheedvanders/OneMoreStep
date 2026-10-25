import type Phaser from 'phaser';

// Device safe-area insets (notch, home indicator) converted to game pixels.
// env() only resolves on real elements, so measure a hidden probe.
let probe: HTMLDivElement | undefined;

export function safeAreaInsets(scale: Phaser.Scale.ScaleManager): { top: number; bottom: number } {
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;visibility:hidden;pointer-events:none;' +
      'padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);';
    document.body.appendChild(probe);
  }
  const style = getComputedStyle(probe);
  return {
    top: (parseFloat(style.paddingTop) || 0) * scale.displayScale.y,
    bottom: (parseFloat(style.paddingBottom) || 0) * scale.displayScale.y,
  };
}
