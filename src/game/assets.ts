// Single source of asset URLs. Each file is imported straight from assets/ so Vite
// serves it in dev and fingerprints it in the build; a missing or renamed file
// fails the build. Measured sizes and frame layouts live in ASSET_INVENTORY.md.

import logo from '../../assets/logo.png';
import bobaIdle from '../../assets/pets/boba/boba-idle.png';
import bobaMidair from '../../assets/pets/boba/boba-midair.png';
import bobaTricks from '../../assets/pets/boba/boba-tricks.png';
import bobaWalk from '../../assets/pets/boba/boba-walk.png';
import bobaWallgrab from '../../assets/pets/boba/boba-wallgrab.png';
import chocoIdle from '../../assets/pets/choco/choco-idle.png';
import chocoMidair from '../../assets/pets/choco/choco-midair.png';
import chocoTricks from '../../assets/pets/choco/choco-tricks.png';
import chocoWalk from '../../assets/pets/choco/choco-walk.png';
import chocoWallgrab from '../../assets/pets/choco/choco-wallgrab.png';
import welcomeHome from '../../assets/welcome/welcome-home.jpg';
import welcomeSplash from '../../assets/welcome/welcome-splash.jpg';
import ambientFalling from '../../assets/world/the-sprout-trail/ambient/falling.png';
import ambientFallingCollide from '../../assets/world/the-sprout-trail/ambient/falling-collide.png';
import ambientFloating from '../../assets/world/the-sprout-trail/ambient/floating.png';
import ambientFloatingCollide from '../../assets/world/the-sprout-trail/ambient/floating-collide.png';
import effectLanding from '../../assets/world/the-sprout-trail/effects/landing.png';
import effectLandingMultiplier from '../../assets/world/the-sprout-trail/effects/landing-multiplier.png';
import effectWalking from '../../assets/world/the-sprout-trail/effects/walking.png';
import effectRunning from '../../assets/world/the-sprout-trail/effects/running.png';
import backgroundStarting from '../../assets/world/the-sprout-trail/background/background-starting.jpg';
import backgroundLower from '../../assets/world/the-sprout-trail/background/background-lower.jpg';
import backgroundMid from '../../assets/world/the-sprout-trail/background/background-mid.jpg';
import backgroundHigher from '../../assets/world/the-sprout-trail/background/background-higher.jpg';
import backgroundPeak from '../../assets/world/the-sprout-trail/background/background-peak.jpg';
import platformBouncy from '../../assets/world/the-sprout-trail/platform/platform-bouncy.png';
import platformMoving from '../../assets/world/the-sprout-trail/platform/platform-moving.png';
import platformStandard from '../../assets/world/the-sprout-trail/platform/platform-standard.png';
import platformTemporary from '../../assets/world/the-sprout-trail/platform/platform-temporary.png';
import platformWallbounce from '../../assets/world/the-sprout-trail/platform/platform-wallbounce.png';

export const ASSETS = {
  // Transparent title logo for the home screen (owner, 2026-10-22).
  logo,
  pets: {
    boba: { idle: bobaIdle, walk: bobaWalk, midair: bobaMidair, wallgrab: bobaWallgrab, tricks: bobaTricks },
    choco: { idle: chocoIdle, walk: chocoWalk, midair: chocoMidair, wallgrab: chocoWallgrab, tricks: chocoTricks },
  },
  welcome: {
    splash: welcomeSplash,
    home: welcomeHome,
  },
  // Tier order is fixed by GAME_DESIGN.md §8: starting → lower → mid → higher → peak.
  backgrounds: {
    starting: backgroundStarting,
    lower: backgroundLower,
    mid: backgroundMid,
    higher: backgroundHigher,
    peak: backgroundPeak,
  },
  platforms: {
    standard: platformStandard,
    bouncy: platformBouncy,
    moving: platformMoving,
    temporary: platformTemporary,
    wallbounce: platformWallbounce,
  },
  // The Sprout Trail's ambient objects and gameplay effects (owner, 2026-10-22).
  // Frames and roles: src/game/effects/effectSheets.ts.
  ambient: {
    falling: ambientFalling,
    fallingCollide: ambientFallingCollide,
    floating: ambientFloating,
    floatingCollide: ambientFloatingCollide,
  },
  effects: {
    landing: effectLanding,
    landingMultiplier: effectLandingMultiplier,
    walking: effectWalking,
    running: effectRunning,
  },
} as const;

// Phaser texture keys, kept next to the URLs they load.
export const TEXTURE_KEYS = {
  welcomeSplash: 'welcome-splash',
  welcomeHome: 'welcome-home',
  logo: 'logo',
  platformStandard: 'platform-standard',
  platformWallbounce: 'platform-wallbounce',
  platformBouncy: 'platform-bouncy',
  platformTemporary: 'platform-temporary',
  platformMoving: 'platform-moving',
} as const;
