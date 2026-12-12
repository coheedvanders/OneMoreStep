import { Capacitor } from '@capacitor/core';

// Texture memory on iPhone (owner, 2026-12-12: the first TestFlight build reloaded the game when a
// climb started, and ran laggy on an iPhone 13 mini). A climb held ~275 MB of textures, ~630 MB at
// the load peak, mostly 2752 × 1536 sheets drawn at a fraction of their size. On iOS the iOS build
// loads smaller copies of the big sheets instead (made by `python tools/ios_assets.py shrink` into the
// git-ignored game/ios-art/, with each sheet's original size in manifest.json; the shares kept are
// in that tool's SHRINK_RULES: backgrounds 0.75, platforms 0.5, splash and home 0.6, pet, effect,
// ambient and aura sheets 0.65; TEMPORARY, not owner-approved). The texture keeps its original size
// (ui/shrinkTexture.ts), so every frame box and scale in the content stays in original pixels.
// Android does the same (tools/android.mjs makes the copies for each build); the web is unchanged.
// A runtime shrink of the full-size image was tried first and
// made the reloads worse on the phone (it decodes the full image first), so it was removed.

// On for the iOS and Android apps. For checks in a browser, open the dev server with ?shrink in the address (needs
// game/ios-art/ made by the tool above).
export function textureShrinkOn(): boolean {
  const platform = Capacitor.getPlatform();
  if (platform === 'ios' || platform === 'android') return true;
  return import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('shrink');
}
