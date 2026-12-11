import { Capacitor } from '@capacitor/core';

// Texture memory on iPhone (owner, 2026-12-12: the first TestFlight build reloaded the game
// when a climb started, and ran laggy on an iPhone 13 mini). A climb held ~275 MB of textures,
// most of it 2752 × 1536 sheets drawn at a fraction of their size. On iOS the big sheets named
// below are shrunk as they arrive (ui/shrinkTexture.ts); every frame box and scale in the
// content stays in the original pixels. Android and the web are unchanged.
// TEMPORARY values (not owner-approved): the share of the original size each kind of sheet keeps.
export const TEXTURE_BUDGET = {
  // Drawn at about 0.85 of their size, so only a light cut.
  background: 0.75,
  // Drawn at 0.1 to 0.45 of their size.
  platform: 0.5,
  // Pet, effect, ambient and aura sheets: cropped and baked smaller at start (the pet's atlas is
  // drawn at about 0.6 of the sheet), so the 0.65 keeps their sharpness.
  sheet: 0.65,
  // The splash and home pictures, drawn at about 0.5.
  welcome: 0.6,
} as const;

// On for iOS only. For checks in a browser, open the dev server with ?shrink in the address.
export function textureShrinkOn(): boolean {
  if (Capacitor.getPlatform() === 'ios') return true;
  return import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('shrink');
}
