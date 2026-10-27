# ONE MORE STEP — Technical Stack and Architecture

## 1. Purpose

This document describes how ONE MORE STEP, a mobile-first 2D side-view platformer, is built: tools, architecture, files, and the temporary tuning values in use (§3, "Temporary defaults"). What the game is and what is decided are in `GAME_DESIGN.md`; milestones and verification evidence are in `DEVELOPMENT_PLAN.md`.

**Engine (Confirmed, 2026-10-21):** Phaser 3 + TypeScript + Vite. Do not switch or mix engines without a new decision. (Phaser 4 is now the `latest` tag on npm; Phaser 3 is pinned deliberately.)

## 2. Engine Recommendation

### Confirmed: Phaser 3 + TypeScript + Vite

Why it fits:
- Phaser is designed for 2D games and provides game scenes, input, cameras, animation, asset loading, and arcade-style physics.
- TypeScript helps keep movement, input, platform behavior, and level data maintainable.
- Vite provides a fast local development server and build pipeline.
- The web build can be tested in desktop browsers and mobile browsers.
- A PWA can be evaluated for installation; Capacitor can later be considered for Android/iOS packaging if native distribution is needed.

Vue may be used for surrounding menus or account/settings UI if justified, but should not be used to implement platformer physics and collision from scratch. Keep the gameplay loop inside Phaser.

### Alternative: Godot

Godot is worth reconsidering if the project needs a more integrated game-editor workflow, scene authoring, physics configuration, and engine-native exports. Switching engines after development begins has a cost. Do not mix Phaser and Godot architectures in one implementation.

## 3. Proposed Toolchain

For the Phaser route:
- Phaser 3
- TypeScript
- Vite
- npm for dependency management and scripts
- Git for version control
- Browser developer tools for runtime inspection
- Optional Capacitor later for mobile packaging
- Optional PWA plugin/configuration when offline installation requirements are clear

Do not install global packages or system-level tools unnecessarily. Prefer project-local dependencies. Inspect existing `package.json`, lockfile, source files, and installed tooling before changing anything.

### Current run/build state (verified 2026-10-21, Milestone 2)

Pinned versions (exact, in the packages' `package.json` and the one `package-lock.json`): `phaser` 3.90.0 (last Phaser 3 release), `vite` 8.3.4, `typescript` 7.0.2, `@types/node` 22.20.5 (the API only), and the climb texts' fonts (2026-10-26, the game's own, bundled; latin only): `@fontsource/fredoka`, `@fontsource/baloo-2`, `@fontsource/nunito`, `@fontsource/sniglet`, `@fontsource/chewy`, all 5.3.0. Requires Node.js `^20.19.0 || >=22.12.0`; verified with Node.js v22.13.1 and npm 10.9.2.

Repository structure (owner, 2026-10-25): npm workspaces, two apps, shared code and an API.

| Folder | What it is |
|---|---|
| `assets/` | The art, unchanged; both apps read it from here (`game/src/content/content.ts` globs it). |
| `game/` | The game (`@one-more-step/game`), the only app that is published: `index.html`, `vite.config.ts`, `src/` (scenes, entities, platforms, systems, ui, effects, state, config, the pets' and worlds' own code), `content/` (the JSON the World Builder publishes into). |
| `world-builder/` | The World Builder (`@one-more-step/world-builder`): its start screen (worlds and climbs), the world editor and the live builder, its own app, never published with the game (the game's build contains none of it). It imports the game's code (the climb scene for the live builder, the content loader) and writes worlds into `game/content/worlds/<world>/world.json` and climbs into `game/content/worlds/<world>/climb/` through its dev server. |
| `shared/` | `@one-more-step/shared`: engine-free code both apps use (`src/content/schema.ts`, `worldOrder.ts`; `src/levels/` climb, reach (checker), generator, placement, treats, stages, collapse, hazards, storm, pushers; `src/config/placementConfig.ts`). No Phaser, no Vite. |
| `api/` | `@one-more-step/api`: prepared for a future API; a Node `http` scaffold answering `GET /health` (port 5180). |
| `tests/` | Unit tests for all packages, run from the root. |

Packages import each other by relative paths (e.g. `../../../shared/src/levels/climb`), not by package name, so the Node test runner runs the pure modules directly. TypeScript: `tsconfig.base.json` and one `tsconfig.json` per package (shared without Vite types; the API with Node's).

| Command | What it does |
|---|---|
| `npm install` | Install the pinned project-local dependencies. |
| `npm run dev:game` (or `npm run dev`) | The game's dev server at `http://localhost:5173`, serving art directly from `assets/`. On the network: `npx vite game --host` (PowerShell drops `--` from `npm run … -- --host`). |
| `npm run dev:builder` | The World Builder at `http://localhost:5174`: make, check, test-play (the live builder) and save climbs into `game/content`. On the network: `npx vite world-builder --host`. |
| `npm run dev:api` | The API scaffold at `http://localhost:5180` (`GET /health`). |
| `npm run typecheck` | `tsc --noEmit` for shared, game, world-builder and api. |
| `npm run build` | Typecheck everything, then the game's production build into `game/dist/` (git-ignored) with fingerprinted asset copies. |
| `npm run build:builder` | The World Builder's build into `world-builder/dist/`, only to check it builds (it is never published). |
| `npm run preview` | Serve the game's production build at `http://localhost:4173` (on the network: `npx vite preview game --host`). |
| `npm test` | Unit tests in `tests/` with Node's built-in test runner and type stripping (no extra dependency). Files under test must avoid TypeScript-only runtime syntax (parameter properties, enums). |

Project layout:

```text
package.json                # the workspaces (game, world-builder, shared, api) and the root scripts
tsconfig.base.json          # strict TypeScript shared by the packages
game/index.html             # the game's page shell, #game mount point
game/vite.config.ts         # base './', publicDir disabled (art comes from assets/), no save route
world-builder/index.html    # the World Builder's page
world-builder/vite.config.ts # its dev server (port 5174) and the save routes into game/content/worlds (climbs, worlds)
world-builder/src/main.ts   # boots the World Builder: its start screen (BuilderScene) and the game's climb scene (the live builder)
api/src/index.ts            # the API scaffold (GET /health)
game/src/main.ts                 # creates the Phaser.Game (the game's scenes only)
game/src/styles/main.css         # full-viewport canvas, no browser touch gestures
game/src/pets/index.ts           # the pets' own code: behaviour registry (pet.json's skill is the source of truth)
game/src/pets/skills.ts          # the signature-skill interface (physics through a narrow pet view, and its look)
game/src/pets/<id>/behavior.ts   # a pet's own behaviour (boba, choco)
game/src/pets/<id>/skills.ts     # its signature skill (boba: the carrot; choco: Pawquake)
game/src/pets/<id>/ultimate.ts   # its ultimate (boba: the rocket; choco: the wind)
game/src/pets/ultimate.ts        # the ultimate interface (PetUltimateDef, UltimateHost, UltimateRun)
game/src/pets/boba/carrot.ts     # the carrot perch: baked art, one-way top for 2 s, shake, drop
game/src/pets/choco/windFx.ts    # the wind ultimate's look (dash streaks, puffs, swirl); drawn in code
game/src/pets/choco/quakeCrack.ts # Pawquake's mid-air crack; drawn in code
game/src/worlds/index.ts         # the worlds' own code: WorldBehavior registry (a content-only world gets the default)
game/src/worlds/the-sprout-trail/world.ts # The Sprout Trail's own code (nothing yet; its fast play wind became Choco's ultimate)
game/src/state/atlasStore.ts     # the worlds whose atlas was found: versioned localStorage value, safe fallback (pure parts unit-tested)
game/src/ui/AtlasBook.ts         # the atlas: its art baked once, the found panel (OPEN / CLOSE) and the book (opening frames, directory, pages, closing)
game/src/ui/atlasPreviews.ts     # the atlas pages' pictures: each entry's art loaded on first opening, baked small, the sources freed
game/src/effects/ChaserBees.ts   # the chaser bees: baked loop, spawn off screen, chase, sting, fly off
game/src/effects/UltimateOrb.ts  # the ultimate charge a side anchor shakes loose: an orb with the pet's icon, caught by touch
game/src/levels/ClimbTexts.ts    # a climb's free texts, drawn behind the platforms
game/src/ui/textFonts.ts         # the five text fonts (bundled @fontsource CSS), loading and redraw once ready
shared/src/levels/chaser.ts      # the chaser: when a bee comes, its speed by floor, in its ranges (pure, unit-tested)
shared/src/levels/sideAnchor.ts  # side anchors: what a landing shakes loose, the surface flush with its edge (pure, unit-tested)
game/content/game.json           # start world (first in world order), default pet, opening screens (splash, home, logo, pet-select background), item art, combo aura sheets
game/content/pets/<id>/pet.json  # a pet: sheets (image, anchor, frame boxes), animations, size scale, order
game/content/worlds/<id>/world.json  # a world, version 2 (2026-10-26; the owner's structure): identity, ambients, dangers, atlas, stages, tints, effects, platforms, store, names and descriptions (written by the World Builder's world editor)
game/content/worlds/<id>/climb/  # the world's climbs, <id>-<atlas|endless>-climb01.json … climb10.json per type (written by the World Builder)
shared/src/content/schema.ts  # content types + validators (pure, unit-tested)
game/src/content/content.ts # loads and validates content; the only path → URL / texture key resolver
game/src/loading.ts         # logs failed asset loads
game/src/config/gameConfig.ts     # logical resolution (TEMPORARY default)
game/src/config/sceneKeys.ts      # scene key constants
game/src/config/openingConfig.ts  # splash timing, home copy, text anchors, typography
game/src/ui/coverImage.ts   # cover-scale full-screen art, map image fractions to screen, fit camera
game/src/ui/logo.ts         # home-screen logo: cut to its visible box, downscaled once, source freed
game/src/ui/safeArea.ts     # device safe-area insets in game pixels
game/src/config/petConfig.ts      # pet size, shared body, movement, animation thresholds (TEMPORARY values)
game/src/config/devFlags.ts       # ?debug, ?pet=, ?dev URL switches
game/src/ui/TouchControls.ts      # < > JUMP buttons (JUMP green while a double jump is ready), skill button left of JUMP (drawing + hit-testing)
game/src/systems/InputController.ts  # keyboard + touch → one MoveIntent
game/src/state/petSelectionStore.ts  # the single selected-pet value; saved on selection, restored on startup
game/src/state/petSelectionStorage.ts # selected pet: versioned localStorage value, validated, safe fallback
game/src/state/bestPlatformStore.ts  # best platform number: versioned localStorage value, validated, safe fallback
game/src/state/runState.ts           # one run: platform number, furthest tier, running / over
game/src/config/runConfig.ts         # RUN: run-loop timings and copy (TEMPORARY values; tier names come from world.json)
game/src/ui/RunHud.ts                # tier banner, best line, floor counter and 100-floor banner, run timer, combo widget (finish), game-over panel
game/src/ui/WarnBubble.ts            # a counter warning: a dark, amber-edged bubble pointing at the mana or double-jump counter, in the HUD font (no texture made); one at a time, queued
game/src/state/skipRewards.ts        # treats and mana for a combo landing that skips floors (pure, unit-tested)
game/src/state/hudWarnings.ts        # when the counter warnings fire and re-arm (pure, unit-tested)
game/src/ui/TipBubble.ts             # a tutorial tip: a bubble with an arrow pointing at what it explains; one at a time, queued
game/src/ui/hudFont.ts               # the HUD font (a bitmap font baked once at startup) and the soft glow image: no GPU uploads when HUD text changes
shared/src/levels/stages.ts            # visual sub-stages: platform and background tints by floor, blended and looped (pure, unit-tested)
shared/src/levels/stageAllow.ts        # what each stage lets the generator place and the run bring (world.json stage platforms / dangers)
game/src/state/bestProgress.ts       # floors left to the previous best (pure, unit-tested)
game/src/ui/BestBadge.ts             # the "floors to best" bubble under the floor number (HUD font)
game/src/effects/LandingImpact.ts    # combo landing impacts: the dust sprinkle (pooled, the world's dust art); the squash is Pet's, the thump the camera's
game/src/state/ultimate.ts           # the ultimate's meter: 0–75 from combo landings and skips, 5 s active, 3 s exhausted with its weakness; skip odds (pure, unit-tested)
game/src/effects/DizzyStars.ts       # the dizzy stars and bar while exhausted after an ultimate (every pet); drawn in code
game/src/ui/ultimateIcons.ts         # the wind and rocket icons, drawn (ultimate button, store card)
game/src/effects/SkipEffects.ts      # skip trails (the flight path lit with dust at +2, flames from +3) and the lightning strike from +5; drawn flames and bolts
game/src/effects/DustTrail.ts        # dust puffs behind the pet on momentum and combo jumps (the world's dust art, pooled)
game/src/state/tipsStore.ts          # tutorial tips already shown: versioned localStorage value, validated, safe fallback (pure, unit-tested)
game/src/state/floorCombo.ts         # the floor combo: qualifying landings, the window on the ground, best (pure, unit-tested)
game/src/state/runRecordsStore.ts    # best combo and longest run per world (versioned localStorage value); run time format (pure, unit-tested)
tests/                               # unit tests (npm test)
shared/src/levels/climb.ts             # climb format: numbered platforms, tiers and ranges (pure, unit-tested)
shared/src/levels/reach.ts             # jump model + checker: reachability, hop arcs (pure, unit-tested)
shared/src/levels/generator.ts         # fills a climb's plan (auto ranges, manual drafts, kept ranges), the Peak's chunks, the random run's climb (pure, unit-tested)
shared/src/levels/placement.ts         # the placement rules (PlatformGenerator): easy backbone, gates needing momentum / skill / double jump / wall bounce, ramp, unlocks (pure, unit-tested)
shared/src/config/placementConfig.ts   # PLACEMENT: backbone, ramp, breathers, type unlocks, gate rates, wall layouts (TEMPORARY); RANDOM_RUN: the random run's report
game/src/levels/reachConfig.ts       # the jump model's inputs from the live game config
game/src/levels/climbPlacements.ts   # climb surface → art and body placement per platform kind
game/src/levels/ClimbStream.ts       # builds platforms near the view, removes them below, generates the Peak
game/src/scenes/ClimbScene.ts        # the run: a random saved climb, streamed, endless; also editor test-play
game/src/levels/climbLibrary.ts      # every saved climb (content/worlds/<world>/climb/*.json)
game/src/platforms/platformArt.ts    # queues the world's platform images for loading (not the store stall)
game/src/platforms/StoreStall.ts     # store stall: frames cut from the store sheet, baked small, open/close animations; visual only
world-builder/src/editor/PlayEditor.ts        # in-play editing during test-play (dev only, passed to ClimbScene)
tests/content.test.ts                # validates every content file; assets exist; frame boxes fit
world-builder/src/editor/BuilderScene.ts      # the World Builder's start screen (DOM card): worlds, their atlas and endless climbs, new world, continue; opens the live editor
world-builder/src/editor/builderKeys.ts       # its scene key
world-builder/src/editor/WorldEditor.ts       # the world editor modal: a new or existing world.json (v2), asset picker with measuring, stages, names; validated, saved via /__worlds/save
world-builder/src/editor/measure.ts           # frames, box, walkable top and surface from an image's alpha (pure, unit-tested)
world-builder/src/editor/HazardRangeModal.ts  # the storm (punisher) and chaser floor ranges of the open climb
world-builder/src/editor/EditorPanel.ts       # World Generator menu (DOM modal over the live editor)
world-builder/src/editor/editorModel.ts       # World Generator state, draft autosave, save to repo
world-builder/src/editor/editorDom.ts         # the World Generator's shared DOM: the run menu's look for its cards, element helpers, the Modal (card over a shade, ✕ / shade / Esc)
world-builder/src/editor/PropertiesModal.ts   # a platform's, wallbounce's or treat's properties in a modal (double-click), editing through editorModel
world-builder/src/editor/RangeModal.ts        # Range generate: a range of floors generated afresh (past the end, the climb grows)
world-builder/src/editor/testCheats.ts        # the test-play helpers' switches (unlimited ultimate, mana, double jumps; no collapse wave), remembered in localStorage
game/src/pets/petIds.ts           # pet ids = content/pets folder names
game/src/pets/petSheets.ts        # a pet's sheets and frame rectangles, from its pet.json
game/src/pets/petAnimations.ts    # which frames play in idle / walk / rise / apex / fall / grab / wallJump / trick, from its pet.json
game/src/pets/petAtlas.ts         # runtime frame extraction → one downscaled atlas per pet
game/src/entities/Pet.ts          # physics body (invisible zone) + following sprite
game/src/entities/petAnimState.ts # animation state from grounded + velocity (pure function)
game/src/platforms/StandardPlatform.ts  # platform art placed on its measured walkable top + collision rectangles (one-way option)
game/src/platforms/WallBounceSurface.ts # wall art mirrored to its straight face + solid body: two bounce faces and a standable top
game/src/platforms/BouncyMushroom.ts    # mushroom frames, flat collision top, launch on valid landing; mounted on a host platform
game/src/platforms/WallPusher.ts        # a wall pusher in the run: the arm (world.json `pusher.arm`, baked small) sliding out of its base (stand-in drawn in code), pushing the pet away; no body
shared/src/levels/pushers.ts              # wall pushers: the arm's cycle and sweep, and where one fits (pure, unit-tested)
game/src/platforms/TemporaryLeaf.ts     # leaf state machine (available → bending → shaking → collapsing → gone)
game/src/platforms/MovingPlatform.ts    # immovable body on a back-and-forth path; supportFor() lets the pet ride it
game/src/platforms/BehaviorPlatforms.ts # falling and fading platforms: standard art + one-way body, collision switched by levels/hazards.ts
shared/src/levels/collapse.ts             # the collapse wave: pace by floor, which platform collapses next (pure, unit-tested)
shared/src/levels/hazards.ts              # falling / fading rules: per-floor curves, which platforms may take one, timing and phases (pure, unit-tested)
game/src/platforms/contact.ts           # shared "is the pet resting on this top?" check
game/src/config/platformConfig.ts       # MUSHROOM / LEAF / MOVER values (TEMPORARY)
game/src/scenes/playgroundRooms.ts      # dev test rooms: one per platform type + the Little Gap route
game/src/ui/TuningPanel.ts              # dev-only live sliders for MOVEMENT and JUMP_ASSIST (Tune button)
game/src/systems/WallBounce.ts          # wall hold → slide → JUMP bounce: contact detection, guards, launch
game/src/systems/CameraController.ts    # camera: vertical smooth follow (Confirmed), bounds per world/screen size
game/src/systems/BackgroundController.ts # five background tiers: load, cover, crossfade by climb progress, parallax drift
game/src/effects/effectSheets.ts        # the world's effect sheets by role, from world.json
game/src/effects/effectAtlas.ts         # runtime atlas + animations for those sheets; sources freed
game/src/effects/EffectPlayer.ts        # pooled effect sprites: one-shot (with fade) or looping
game/src/systems/PetEffects.ts          # landing / multiplier landing / walking / running dust from pet state
game/src/systems/AmbientLife.ts         # falling leaves and rising motes; a touch throws them (velocity, gravity, drag, spin) and is reported for mana
game/src/config/effectsConfig.ts        # PET_DUST, AMBIENT, depths, atlas (TEMPORARY values; looks are in world.json)
game/src/scenes/SplashScene.ts  # welcome splash → fades to home
game/src/scenes/HomeScene.ts    # home screen: title + TAP TO START, tap anywhere
game/src/scenes/PetSelectScene.ts  # pet selection (own screen, Confirmed): two cards, stored pet pre-selected, START
game/src/scenes/WorldSelectScene.ts # world selection after pet selection (always): a card per world with its best floor, locked ones greyed, a coming-soon card, the ATLAS and ENDLESS tiles
game/src/ui/PauseMenu.ts           # the run's menu: the pause button and the panel (resume, restart, change pet, warp world, home, switches)
game/src/state/settingsStore.ts    # the menu's switches (sound, shake, warnings, floors to best): versioned localStorage value, safe fallback (pure, unit-tested)
shared/src/content/worldOrder.ts     # world order and unlocking (pure, unit-tested)
game/src/state/worldSelectionStore.ts   # the selected world (falls back to startWorld if missing or locked)
game/src/state/worldSelectionStorage.ts # selected world: versioned localStorage value, validated, safe fallback
game/src/ui/menuButton.ts          # the selection screens' START button
game/src/config/abilityConfig.ts   # DOUBLE_JUMP, MANA, ULTIMATE, CARROT, ROCKET, PAWQUAKE, TREATS (TEMPORARY values)
game/src/state/manaPool.ts         # mana: spend once if affordable, restore up to max (pure, unit-tested)
game/src/state/store.ts            # store purchases: offer (restore, affordable, full), buy (pure, unit-tested)
game/src/ui/StorePanel.ts          # the store's panel: balances, item cards with BUY, CLOSE; double-tap lock
game/src/ui/itemArt.ts             # item art (treat spin, mana flask, double jump) from game.json, baked small once
game/src/ui/bakeFrames.ts          # cut boxes out of a large image into one small canvas texture (optionally fading each cell's sides)
game/src/effects/ComboAura.ts      # the combo aura behind the pet: three baked loop sheets, crossfades, idle pulse, max swell (presentation only)
game/src/effects/StormCloud.ts     # the storm cloud (world.json `storm`, baked small) and its trap: rain onto the marked platform, crackle and label; visual only
shared/src/levels/storm.ts           # the storm: which platforms it may target, its cycle (wait, warn, strike, trap, expire), springing a trap (pure, unit-tested)
game/src/effects/pawBurst.ts       # TEMPORARY drawn paw-print shockwave (Pawquake), reusable by any skill
game/src/state/doubleJumpCharges.ts # double-jump charges: 5 per double jump, higher-landing rewards, anti-farming, cap, store refill (pure, unit-tested)
game/src/state/treatStore.ts       # treat balance: versioned localStorage value, saved per pickup and per purchase (pure parts unit-tested)
shared/src/levels/treats.ts          # treat placement: route and bonus treats, per auto range (pure, unit-tested)
game/src/levels/TreatField.ts      # treats in the run: drawn near the view (spinning treat art), picked up by the pet, Peak treats
game/src/ui/AbilityHud.ts          # treats at the top centre; double jumps (charge dots) above JUMP and mana (bar) above the skill button; +1 / MAX / mana pop-ups, NO MANA flash
game/src/scenes/PlaygroundScene.ts  # dev test rooms only (?room=)
tools/asset_audit.py        # read-only asset audit (Python 3.8+ with Pillow), not part of the build
```

Development URL switches:
- `?debug` shows physics bodies and a state readout.
- `?pet=boba` or `?pet=choco` picks the pet for this session without saving it (for opening a test room directly).
- The World Generator is the World Builder app (`npm run dev:builder`, port 5174) since 2026-10-25; the game no longer has an `?editor` switch, and its build contains none of the editor. Since 2026-10-26 it opens on its start screen; the schematic view (`EditorScene`) is gone.
- `?room=1`–`9` opens a playground test room (5 is the Milestone 3 Little Gap route, 6 the Milestone 4 tall climb, 7 the Milestone 5 wall route, 8 a freestanding trunk for both faces and the top, 9 the Milestone 9 sample route through every platform type).
- `?dev` shows the dev buttons in a production build.
- `?random` (dev server, or with `?dev`): pet selection's START opens the random run in the selected world (`ClimbScene` data `{ random: true }`).
  - One `PlatformGenerator` (`placement.ts`, the placement rules every generated climb uses since 2026-10-23) fills the world's default plan (`randomClimb()` in `generator.ts`; a store every 200 floors) and carries on past #999 as the Peak. Gates fit the selected pet's skill. Treats are placed as usual.
  - Backbone hops (`PLACEMENT.rules.backbone`, revised 2026-10-23 after the owner's notes): rise 110–160 px measured from the floor below's highest point (a vertical mover's peak); a zig-zag 120–260 px sideways (30% of the time the same way again, and a step that would cross a wall heads back); a floor that overlaps the one below sideways (a sideways mover's sweep counted) at least 140 px higher; never above a store; width 130–240 px; a kind from the unlocked weights; kept only if a normal jump makes it and it sits in no recent normal hop's arc (`clearanceLift` lifts it clear first, then `acceptable`, both shared with `generator.ts`; gates and the fallback hop are kept out of those arcs too, `inRecentArc`), so a normal jump never skips a floor. Ramp: every 100 floors 10 px narrower and 3 px taller, 8 steps at most, never under 90 px wide, and rises never past a comfortable normal jump (~165 px). Every 50th floor a 420 px breather.
  - Gates: from floor 20, a 1 in 12 chance per eligible hop, at least 3 hops apart. The platform where it is decided becomes a 240 px plain runway and the next hop is the gate: a plain standard platform anywhere across the world, reachable with its help and not without (`randomRunReach(skill)`: momentum = 1.5× height at 600 px/s; skill = a normal jump + the pet's skill rise, the carrot ~199 px (Pounce ~148 px until 2026-10-25), Pawquake ~243 px, not makeable with momentum; double jump = a normal jump + a double jump + the skill, not makeable with momentum or the skill alone). Momentum : skill weights 3 : 2; 30% of gates may need a double jump, at least 8 hops after the start or the last one. A gate that can't be fitted becomes a normal hop.
  - Wall-bounce gates (2026-10-23, revised the same day to the owner's three layouts; `planWall`, `singleTrunk`, `shaft`): gate weights momentum : skill : wall 3 : 2 : 3, layouts gap : side : shaft 1 : 1 : 1. The layout is chosen when the runway is placed, and the runway goes where the layout needs it (`backbone(..., at)`); if it can't be reached from the floor below, no gate. The trunk goes on the far side from the floor before the runway.
    - Gap and side: a trunk 100–150 px out from the runway's edge (gap: at least 90 px of open space beyond it; side: its back against the screen's edge), from 30 px below the runway to 90 px above the target; the target 250–310 px above the runway, its near edge 40–100 px back from the face, out of a normal and a momentum jump's reach.
    - Shaft: two facing trunks 200–230 px apart, from 200 px above the runway to 10 px under the target; the target 200 + 150 per bounce (2–3) px above the runway, spanning the shaft; each side cut into pieces no taller than 340 px (a trunk's width grows with its height). The runway is 30 px narrower than the shaft, under it.
    - A trunk must overlap no recent floor and stand in none of the last 3 hops (`trunkConflicts`); later floors must not sit in, or hop into, the last 6 trunk pieces (`clearOfTrunks`). The climb's `walls` is the generator's list, so endless trunks spawn too. Per climb about 4 gap, 6 side and 5 shaft gates.
    - Not modelled by `canHop`; measured in play: gap and side, run-up then jump from the runway's edge: grab ~186–198 px up, bounce peak ~362–375 px; shaft: 2 bounces peak ~537 px, 3 bounces ~718 px.
  - Retries make a new layout; best, records and the treat balance are not saved (like a test-play). The DEV button shows the seed.
  - Notes (`ui/RunNotesPanel.ts`, DOM): a Notes (N) button under Tune, or the N key, pauses the run (`ClimbScene.notesOpen`, physics paused, like the store) and opens a panel at the bottom of the screen; the note starts with the floor stood on (`#10 `). While it is open the game's keyboard is switched off (`keyboard.enabled = false`, global capture off), so typing never moves the pet or presses R. Ctrl+Enter saves, Esc closes. Floor numbers are shown on the platforms (`showNumbers`).
  - Report (`ClimbScene.runReport`): JSON with the seed, world, pet and skill, floor, time, best combo, the notes (floor stood on, run floor, time, text), `PLACEMENT.rules`, the gates, the trunks (face x, facing, bottom and top), and the floors, one per line (`n`, kind, left, right, width, h, rise and sideways gap from the floor below, mover, mushroom, store, gate). Floors up to the run's floor + `RANDOM_RUN.report.floorsAbove` (40), and any floor a note names (#n) + 5; the rest regenerate from the seed. "Copy report" uses the clipboard, or shows the text to copy by hand; "Copy last run" keeps the previous run's report for the session.
  - Measured over 5 climbs of 999, per climb: about 28 momentum, 20 skill and 20 double-jump gates (about 1 hop in 15 a gate, 1 in 50 a double jump); normal-hop rise 132 / 144 / 160 px (10th / median / 90th percentile) since the spacing revision; about 29 momentum, 19 skill and 19 double-jump gates per climb; 1 of the first 95 floors at a wall over 5 climbs (the owner's run had 11 of the first 19).

On the dev server the dev buttons are always shown: next room (N) and reset room (R). The dev pet toggle was retired on 2026-10-22, when the pet-selection screen replaced it. The Tune button (top right) opens live sliders for run speed, jump power, gravity, air control, air brake, and max fall speed, plus the coyote-time and jump-buffer switches. Nothing is saved; "Copy values" copies them for writing back into `petConfig.ts`. Also on the dev server only, `window.__playground` exposes the playground scene and pet for automated checks in the browser.

### Temporary defaults

The values and behaviour in use while their decisions are Open (GAME_DESIGN §14). They are not decisions; change them in the files named.
- Logical resolution 720 × 1280 (9:16 portrait) with `Phaser.Scale.EXPAND`: the whole 720 × 1280 area is always visible, and the canvas grows in one direction to fill the screen (e.g. 720 × 1559 on a 375 × 812 phone). Scenes lay out from `this.scale.width/height` and re-lay out on resize.
- Each scene sets its camera to the current game size on every layout pass (`fitCamera`). Phaser only auto-resizes cameras that still match the previous game size.
- The game starts at `SplashScene` → `HomeScene` → (tap) `PetSelectScene` → (START) `WorldSelectScene` (always, since 2026-10-24) → (START) `ClimbScene`, the run on a random saved climb of the selected world.
  - START's destination is `OPENING.petSelect.destination` (world selection; until 2026-10-24 it was the run when there was one world). The world cards show `BEST FLOOR n` or `No best yet`, and a greyed, non-interactive "Coming soon" card follows the worlds (`OPENING.worldSelect.comingSoon / comingSoonNote`). With a valid `?room=` flag, START opens that playground room instead. World selection's START opens `OPENING.worldSelect.destination` (the run).
- `PlaygroundScene` builds one of nine test rooms: standard + wall, mushroom, leaf, moving platforms, the Little Gap route, the tall climb, the wall route, trunk sides, and the sample route.
  - The sample route (`sampleRoute()` in `playgroundRooms.ts`) places platforms in three lanes (x 110 / 360 / 610, 150 px wide) and zig-zags 110 px up per hop, so two platforms in one lane are ≥ 220 px apart (the one-way layout rule).
  - Rooms are 720 px wide and 1280 px tall unless `worldHeight` says otherwise; the tall climb is 6400 px.
- Camera (behaviour Confirmed, values temporary; `CAMERA` in `CameraController.ts`): vertical-only follow.
  - In a run (`ClimbScene`) the camera only rises (rise-only mode); the dev test rooms follow both ways.
  - The pet sits 62% down the screen, with lerp 0.12 and a dead zone of 10% of the screen height.
  - Bounds are one screen wide, centred on the world, so it never scrolls sideways.
  - When the world is shorter than the screen, the bounds pin the world's floor to the screen's bottom edge, so one-screen rooms stay fixed as before.
- Backgrounds (temporary values, `BACKGROUND` in `BackgroundController.ts`):
  - Progress runs 0 → 1. Each tier starts at its world.json `backgroundStart` (The Sprout Trail: 0, 0.15, 0.35, 0.55, 0.8; the first distribution, Confirmed 2026-10-21, kept as the blend points).
  - In a run, `progressForPlatform(plan, n, tiers)` maps the platform last stood on onto those points: each tier's platform range covers its stretch, and the endless tier's blend uses its first 100 platforms. Jumps in place never move it.
  - In the tall-climb test room (`backgroundProgress: true`) progress is the height of the platform last stood on, from the spawn height to the highest platform; the other rooms show the first tier.
  - The next tier blends in over `blendBefore` (0.06) ending at its boundary (smoothstep).
  - `follow(target, dt)` applies hysteresis (`dropTolerance` 0.03: only drops once the pet is that far below what's shown, about two platforms in the tall room), then eases at `easePerSecond` (3) so each landing blends in.
  - Parallax: each tier drifts slowly downward across its stretch, using 12% extra image size.
  - The images are fixed to the screen and covered to its shape; the landscape art crops at the sides in portrait.
  - All five 2752 × 1536 images are loaded (~17 MB of GPU memory each, ~85 MB in total). The approved downscaling build step would cut this; not implemented yet.
- Platforms as built (`platformConfig.ts`; first built early as prototypes at the owner's request, 2026-10-21):
  - Falling (phase B, 2026-10-24; `FALLING_PLATFORM`): landing starts the warning, 1.2 s at #100 shortening linearly to 0.6 s at #1000 and after; the art shakes 4 px at 22 Hz while it stays solid; then collision is off at once and the art drops (2400 px/s²) and fades over 0.6 s. Look until art: the standard art tinted dusty (`0xc9b49c` × the sub-stage tint) and one drawn crack per 45 px of width, 6 px wide. Landing is detected like the leaf (`blocked.down` and resting on the top).
  - Fading (phase B; `FADING_PLATFORM`): a 3.6 s cycle: fade in 250 ms (not solid), fully there 2.4 s (solid; the last 0.5 s flickering between full and 0.5 alpha every 90 ms), fade out 250 ms from 0.85 alpha (not solid), gone (a 0.18 ghost) until the cycle ends. Each starts at `(n × 7919) mod 3600` ms of its cycle, so neighbours never blink together and a climb always behaves the same. It fades while stood on.
  - Wall pushers (phase D, 2026-10-24; `PUSHER`, `PLACEMENT.rules.pushers`, `levels/pushers.ts`, `platforms/WallPusher.ts`): the placement rules decide one on the last platform once the next floor is known (`PlatformGenerator.maybePusher`, so both neighbours are known): only where gates are placed (auto ranges, the Peak, the random run), from #1000, at least 5 floors after the last, not on a gate's runway; `pusherFor` wants a plain static standard target, a take-off that isn't time-limited, the side of the nearer wall with the arm reaching 12 px past the far edge within 340 px, and the arm's band (16–100 px above the target's top) clear of the standing room (+116 px) of the 9 platforms below and the one above and well clear (150 px) of trunks; then a 0.3 chance, a wait of 1.5–2.5 s and a random phase. The dice are only rolled from #1000, so climbs up to #999 are unchanged. Climbs carry `pushers` (`{ side, h, reach, floor, waitMs, offsetMs }`; the random run's; saved climbs end at #999 so have none); the Peak's come with each chunk (`generateEndless` returns them). `ClimbStream` builds a `WallPusher` when its band nears the view and removes it below, like trunks, and moves it on its own clock (`pusherMs`, advanced in `updatePlatforms`, so it pauses with the run). The arm: out over 500 ms (easing out), holds 1200 ms, back over 500 ms, waits its own time; drawn 84 px tall (the band) and so ~364 px long, its head tip at the edge + extension × reach, mirrored from the right wall, depth 4.6 (in front of the platforms, behind the pet); hidden while in the wall. While the pet's body touches the sweep (the wall to the tip, the band's height) `Pet.shove` sets its speed away from the wall to at least 380 px/s and holds off its steering for 160 ms. The base stand-in: a 44 px stone block (fill 0x8d8576, edge 0x5b5246) 34 px taller than the arm with a dark socket. Measured over 3 random climbs and 800 Peak floors each: 15+ pushers. Checked in a test-play (Choco, 375 × 812) from #995: the first Peak pusher guarded #1036 from the left wall (reach 228 px); the arm came out of the stand-in base over the platform at body height, its head just past the far edge; the pet landed with the arm in and stood safely for 2.2 s, then the arm came out, pushed it at 380 px/s, and it went off the far edge 0.27 s later.
  - Storm cloud (phase C, 2026-10-24; `STORM_CLOUD`, `levels/storm.ts`, `effects/StormCloud.ts`): `StormScheduler` is off until the pet stands on #800, then waits 12–25 s, picks a platform 2–6 floors above the one last stood on that `canTarget` allows (plain standard: no mover, mushroom, store, gate or behaviour; its take-off not a leaf, falling or fading platform) and where the cloud shows on screen (`ClimbScene.stormFits`: built and on screen, the cloud's centre minus a third of its width below the view's top), else tries again after 2 s; warns 1.5 s; strikes (Hold or Lightning, 1 : 1); the trap lasts 5 s, then the next wait starts. Time is the frame's ms, so it pauses with the store and notes. A warned or trapped platform that goes away (collapse, a rebuilt level) cancels the storm. The cloud: the world's storm sheet (six equal boxes around the poses, sharing the top 589 and bottom 947, ASSET_INVENTORY "High-floor hazards"), baked 300 px tall and drawn 220 px wide at depth 5.5, its centre 115 px above the platform top; `charge` (poses 1–4) loops while it warns, `strike` (5–6) plays once at 8 fps, then it fades over 0.5 s (in over 0.3 s). Rain: 6 streaks 22 px long falling at 520 px/s from a quarter of the cloud's height below its centre to the platform's top. The marked platform's art breathes toward 0x9aa1ba while warned (`ClimbStream.setHighlight`: its stage tint multiplied, `multiply` in `stages.ts`, shared with the falling platforms); the trap tints it 0x6f7690 and draws 3 zigzag sparks along its top every 110 ms (pale blue for Hold, yellow for Lightning; depth 2.5) with a HUD-font label (`RUN.copy.storm`). Landing on the trap (the landing event in `applyAbilities`) springs it once: Hold → `Pet.stun(1500, keepMomentum false)`, Lightning → `ManaPool.drain(20)` and `Pet.stun(1000, keepMomentum true)` with an 80 ms flicker. While `pet.stunned` the scene clears the intent (move, jump, skill) and feeds the combo 0 ms, so its window pauses; a lightning stun skips the momentum update and, on release, restarts the keep window as a landing would, so a quick jump keeps the momentum and its chain. Checked in test-plays (Choco, 375 × 812): from #818 the cloud came over #820 with its charge loop, and the first height (200 px above) put it level with #821, so it was lowered and the rain added; it struck 1.5 s after appearing and faded; the trap showed `HOLD` with blue sparks on the darkened #820; landing caught the pet for 1,496 ms, a JUMP pressed meanwhile did nothing, the tint cleared and the trap was used up. Lightning on #828: mana 100 → 80, a 997 ms freeze, momentum 1 during it and at release, the combo kept with its window at 0 ms during the freeze. Above #800 in `climb01`, 21% of platforms can be targeted, and 63% of floors have one 2–6 floors ahead.
  - Collapse wave (2026-10-24; `COLLAPSE_WAVE`, `levels/collapse.ts`): `CollapseWave.step(frame ms, standing, standingMs, onScreen, isStore)` in `ClimbScene.update` (after the camera moves, so it pauses with the store, notes and editing) returns the next platform number from #300 up to and including the one last stood on (revised the same day: it stopped under it at first), the one stood on only once `standingMs` (run time since landing there, `ClimbScene.standingMs`) reaches `standGraceMs` (800 ms at #300 → 300 ms at #2000) or, for a store, `storeStayMs` (6000; shopping pauses the run, so it doesn't count); on screen (`ClimbStream.canCollapse`: its top, or the top of anything drawn on it such as a stall, above the view's bottom edge; not already collapsing; not a gone leaf or dropped falling platform); others are passed over at once. A test-play starting above #300 starts the wave at its start floor. `ClimbStream.collapse(n, shakeMs, gravity)` stops the platform's own behaviour (`freeze`: out of the mover / leaf / falling / fading update lists, a mover stopped; its mushroom keeps updating since 2026-10-27), shakes its visuals (platform art, mushroom, stall, number tag) 4 px at 24 Hz, then turns its colliders off (`collider.active = false`) and drops them from `dropStartSpeed` (15 px/s) with the floor's gravity, at full alpha, until their highest drawn part passes the view's bottom edge, where the platform is despawned (destroyed); Since 2026-10-24 a dropped platform stays standable: its body moves down with its art (`sinkBody`: a static body's zone moved and refreshed, a mover's body position moved), its mushroom stays a launcher (owner, 2026-10-27: it used to be switched off, so a mushroom on a falling platform stopped bouncing): on a plain platform its body follows the sink (`setBase(…, withSprite: false)`, after the landing check, since the pet lands where the physics step left it), on a mover it follows the mover's sinking body; checked in a test-play (#93 collapsed and sinking: the pet dropped on its cap was launched at −1500 px/s), and `collapseSupport()` gives the pet a `GroundSupport` (vy = the drop speed) while it rests on a dropped surface and isn't jumping off, so it rides it down; `standingNumber` counts it (owner: the collision used to be lost on the drop). Checked: #304 sank 143 px with the pet grounded on it (gap 0), a jump off still worked; mover #314's body and art sank together with the pet riding. Shake 600 ms at #300 → 300 ms at #1000 → 200 ms at #2000; gravity 60 → 350 (#1000) → 900 px/s² (#2000); the next starts `nextAfterMs` after the last began (700 ms at #300, 300 at #1000, 150 at #2000), before the last has fallen 100 px, so several fall at once. Measured: #300 sank 16 px in the first 0.4 s of its drop, 93 px by 1.4 s, 229 px by 2.4 s, destroyed 4.3 s after it began; #1000 destroyed 2.2 s after it began. Revised three times the same day (the third: "much slower"; the second had a 0.4 s shake, 30 px/s and 250 px/s² at #300, one every 0.3 s): the first version waited for each to fall 80 px (one every 0.73 s at #300) and faded them out; the second started each 180 ms after the last with a 900 px/s² drop at #300, which the owner found too fast ("forgiving from 300, then faster as the floor increases"). Measured in test-plays: #300 sank 10 px in the first 0.2 s of its drop, 100 px by 0.6 s, 450 px by 1.6 s, and was destroyed 2.1 s after it began; #1000 sank 180 px by 0.6 s and was destroyed at 1.6 s. Checked in test-plays (first version): from #296 with a hop every 0.9 s, #300–#305 collapsed one by one right after the pet left each (#296–#299 untouched, store #301 included); at #1000 with a hop every 0.5 s, every platform shook 150 ms and dropped at 1,800 px/s², right behind the pet; the pet fell through a dropped platform; no console errors. Revised version: three quick hops from #299 to #305 set off #300–#304 120–185 ms apart, two dropping while the next two still shook, all at full alpha; 2 s later all five were destroyed and nothing was left collapsing.
  - How often (`PLACEMENT.rules.hazards`, `placementConfig.ts`): each plain standard platform the generator makes gets a fading roll, then a falling roll; falling from #100 at 8% → 14% (#500) → 20% (#1000) → 25% (#2000), fading from #500 at 10% → 14% (#800) → 18% (#1000) → 22% (#2000), linear between points. No fading right after a leaf, falling or fading platform; no mover after any of them (`isTimeLimited`). Below #100 no dice are rolled, so those climbs are unchanged. `climb01` was regenerated with these rules (same seed, new layout from #100: the extra dice shift the random stream): 67 falling, 30 fading, 0 errors.
  - Mushroom: a valid top landing launches the pet straight up at once at 1500 px/s (389 px above the cap, about 2.3× a normal jump); no horizontal impulse. Frames 1 → 6 play once at launch, 24 fps. Collision is a flat top slightly below the dome's apex, fixed while the art squashes. One launch per landing, 200 ms cooldown.
  - Leaf: landing starts the timer, which keeps running if the pet leaves. Bend (frame 2) 250 ms → warning shake alternating frames 3 and 4 for 750 ms (110 ms per frame) → collapse (frames 5, 6) 2 × 150 ms → gone. Collision switches off when the collapse starts, about 1 s after landing, and stays flat while the art bends. The dev rooms' reset (R) restores leaves for testing only.
  - Movers: horizontal or vertical back-and-forth paths at 120 px/s, pausing 500 ms at each end; paths are per-instance level data. A standing pet is carried exactly and walks relative to the platform (see Riding). Jumping off a rising platform keeps its upward speed.
- Riding: each frame after the physics step, a mover under the pet supplies a `GroundSupport`. The pet then counts as grounded, matches the mover's vertical speed, sits exactly on its top, and walks relative to it. Arcade's own friction carry is switched off. Upward motion more than 300 px/s faster than the mover counts as jumping off; this threshold absorbs the one-frame lag at a turnaround.
- Home title and prompt use a system font stack with an outline, sized from the portrait-equivalent width, kept clear of device safe areas.
- Pet tuning (all in `petConfig.ts`), raised after first owner playtest:
  - Gravity 2600 px/s², run 400 px/s, air acceleration 2600 px/s², air brake 2600 px/s², jump 1040 px/s (peak 199 px measured in open space), max fall 1400 px/s.
  - In the air, the pet steers toward a held direction. With none held, a normal jump slows by `airBrake`; a wall-bounce launch keeps its momentum until landing. Mushroom launches brake like normal jumps since 2026-10-22 (temporary; `Pet.bounceUp` leaves `launched` false).
  - `MOVEMENT` is mutable (the tuning panel writes to it) and read every frame; defaults live in `MOVEMENT_DEFAULTS`.
  - Jump assists (`JUMP_ASSIST`): coyote time ON, 100 ms after leaving the ground without jumping; jump buffer OFF, 120 ms before landing when enabled; one jump per grounding.
  - Momentum (`MOMENTUM`, Confirmed behaviour, temporary values; GAME_DESIGN §5):
    - Run 600 px/s, ramp 300 ms (was 800 ms; too slow for the climbs' zig-zag, full test 2026-10-22), jump boost +50% height, kept 200 ms after landing, tricks from 0.8.
    - Landing cut (owner, 2026-10-27; `landingKeep` 0.4, a tuning-panel slider): the frame a landing is seen, `updateMomentum` multiplies the momentum by `landingKeep`. 0.4 is under `chainFrom` (0.5), so a jump pressed at once is a plain jump of 1.2× height and resets the chain; holding the direction rebuilds full momentum in about 180 ms (the 300 ms ramp from 0.4), inside the 300 ms chain window. Checked in the game's dev server: Choco dropped onto the ground at full momentum read 0.4 once grounded.
    - Wall-bounce landing (owner, 2026-10-27): `launch()` sets `bounceCarry` and resets the chain (`chain` 0, `lastJumpWasMomentum` false); the next landing skips the cut and clears the flag, so the jump after it is one momentum jump (≤ 1.5×), not chained. Checked (game dev server, read on the landing frame): a plain landing at full momentum 0.4; a landing after `setWallGrab(1)`, release and `launch()` 1.0 with chain 0.
    - Chain (owner, 2026-10-22): a jump at momentum ≥ `chainFrom` (0.5) is a momentum jump; one taken within `chainWindowMs` (300) of landing after another momentum jump adds 1 to the chain. Height multiplier = min(`maxJumpMultiplier` 2, 1 + momentum × (`jumpBoost` 0.5 + `chainBoost` 0.25 × chain)). `Pet.lastJump` exposes the multiplier and chain for the readout and tests; stopping, turning or being blocked clears the chain.
    - `Pet.updateMomentum()` holds a 0–1 value. It ramps while grounded and holding one direction, is frozen in the air, and resets on stopping (after the keep window), turning, or being blocked.
    - Walls: `setWallGrab(side)` stores the momentum (`wallMomentum`), and `updateMomentum` is skipped while holding, so pressing into the wall isn't "blocked". `launch()` (wall bounce only) restores it with the launch direction. A release without a bounce resets it.
    - Ground and air target speed = walk + momentum × (run − walk). Jump velocity × √(height multiplier).
    - A jump at or above `tricksAt` sets `trickJump`, and `syncVisual` plays `trick` while rising or at the apex, then `fall`.
    - The tuning panel has sliders for every value; `MOMENTUM` is mutable like `MOVEMENT`. The `?debug` readout shows momentum %.
- One-way platforms (`ONE_WAY` in `platformConfig.ts`: standard, moving, temporary):
  - `makeOneWay()` keeps only the body's top face (`checkCollision.down/left/right = false`), for both static and moving bodies.
  - Arcade only separates when the feet cross the top within one frame's movement, so a pet already partway through is never snapped up.
  - Mushrooms are one-way too since 2026-10-22 (`ONE_WAY.mushroom`, owner: a solid mushroom bumped the head of jumps from below). Wall bodies stay solid. The test rooms' floor also stays solid; it is only a safety net.
- Mushrooms are mounted on a host: the room data gives `{ on: { kind: 'ledge' | 'mover', index }, at }`.
  - The scene places each mushroom on the host's surface with cap width `MUSHROOM.capOfHostSurface` (0.5) × host width.
  - On a moving host, `setBase()` repositions it every frame after the mover updates (`StaticBody.updateFromGameObject()` refreshes Arcade's static index).
  - Shared body 72 × 116; apex band |vy| < 160 px/s.
  - Frame rates 6 / 14–16 / 14 fps (idle / walk / rise).
- Wall bounce (`WALL_BOUNCE`), confirmed behaviour hold → slide → JUMP:
  - On contact, gravity is switched off for the pet and it hangs for 250 ms.
  - It then slides, accelerating at 600 px/s² up to 220 px/s.
  - JUMP launches it away at 420 px/s and up at 980 px/s (≈ 177 px extra rise measured), with a 180 ms horizontal input lock and 250 ms cooldown.
  - Contact tolerance 3 px. No second grab of the same wall until the pet lands or touches another wall, so two facing trunks 220 px apart form a climbable shaft (about 176 px gained per bounce).
  - Pushing away from the wall, or landing, lets go. Walking off a trunk's top drops past its side without grabbing when the pet keeps moving away; landing on the top counts as landing.
  - Each `WallBounceSurface` exposes two `faces` (straight front at source x 1572, back at the bulge median x 1141) and `surfaceY` (top at source y ≈ 176). `WallBounce` grabs whichever face the pet is flush with and bounces away from that face. The body is solid on every side, so its top is standable.
  - Visuals: `WallBounce` tells the pet which side the held wall is on (`Pet.setWallGrab`), and the sprite plays `grab` (wallgrab 1 → 4 from contact, then holds 4) facing the wall. After a bounce, `Pet.startWallJump` shows `wallJump` (wallgrab 5 → 6) once, facing the launch. `grab` at 30 fps (owner, 2026-10-27: at 12 fps the four poses took 333 ms, so the clinging pose came late and read as lag; now 133 ms), `wallJump` at 12 fps; both temporary, in each pet.json.
  - Wallgrab frames use a `wall` anchor: centred vertically like midair, with the art's front (right) edge on the body's right edge, so mirrored or not, the paws meet the bounce face.
- Playground layout: the area in front of the wall is open so a bounce can land on ledge 1. Room 5 follows the one-way layout rule: no platform within one jump height above a hop's path (GAME_DESIGN §6).
- Touch buttons: 128 px squares (JUMP 168 × 128), 28 px margin, 12 px extra hit area, above the bottom safe-area inset. Up to 5 simultaneous touches (a direction, JUMP, the skill and SHOP, plus a spare; was 3).
- Lost touch releases (found on an iPhone, 2026-10-23; reproduced in the pane's phone emulation): Safari sometimes never delivers a finger's `touchend` (Control Center, a notification, the toolbar), so Phaser kept that pointer down. Two failures: the pet ran on with no finger down, and a few lost releases filled every touch slot; and after a focus loss the old code ignored all touches until every pointer was up, which never happened, so input stayed dead for the rest of the run. `InputController` now listens to every touch event on the window (capture, passive), keeps the identifiers in its `touches` list (all fingers really down), and each frame resets (`Pointer.reset()`, which also frees the slot) any active touch pointer missing from it; a focus loss or hidden page resets every touch pointer at once. Checked in phone emulation: a held RIGHT + a focus loss with its release lost, then taps → jumps (were ignored for good); a lost RIGHT release → the pet stops at the next touch (ran on); four lost releases → JUMP still works (was refused); holding a direction while tapping JUMP still works.
- Taps during a slow frame (round 2, 2026-10-23): buttons were read once per frame, so a quick tap that began and ended inside one long frame (the HUD moments below stalled frames on the iPhone) was never seen. `InputController.onTouchEvent` also hit-tests each `touchstart` (`scale.transformX/Y` of its page position) and latches a JUMP or skill press; `update()` counts a latched press once even if the finger has lifted (a held press still counts once). Checked: a tap that began and ended between two frames jumped; a held press jumped once.
- The HUD font (`ui/hudFont.ts`, round 2, 2026-10-23): every Phaser Text change redraws a canvas and uploads it to the GPU, and the iPhone playtest found the game hanging at exactly the HUD moments (floor banner, combo, combo end, tips, the stage shake). Measured in the browser: a combo increase uploaded 4 textures (181 KB), reaching a stage 7 (274 KB), the floor banner 2 (229 KB), the combo finish 1 (139 KB), each `+n` pop 2 plus a new text object, and the timer about 11 a second. Now a bitmap font is baked once at startup (`ensureHudFont`: 73 glyphs: a space, digits, letters, `+-!?:.,%/'`, drawn at 96 px in the HUD's font with its outline (18% line width) on a 1024-px-wide canvas; white fill, so colour is a tint that leaves the outline dark) and every changing HUD text is a BitmapText: the floor counter and banner, timer, combo label, number, stage label and finish, the treat, mana and double-jump counters, and the pop-ups (pooled, never destroyed). The combo glow is a soft white radial image (`hud-glow`, 256 px, baked once) tinted and scaled behind the number. After the change: 0 uploads for each of those events and 0 during a second of play with the timer running. The tier banner, the game-over panel, the store panel and the tips stay Phaser Text (each changes once, while play pauses or once per device).
- Keyboard (desktop development): Left/Right or A/D to move, Space, Up or W to jump (in midair: the double jump), X or Shift for the skill button, F for the ultimate button (latched on keydown, so a quick press between frames counts), Down or S to open and close the store on a store platform, P (or Esc outside a test-play) to open and close the menu.
- Left-handed controls (owner, 2026-10-24; the menu's `leftHanded` switch, default off): `TouchControls.layout(..., { leftHanded })` puts `<` and `>` at the bottom right (in that order) and JUMP at the bottom left with the skill button right of it; the counters follow the buttons (`AbilityHud` anchors on their rects); the ultimate button moves to the left edge with its TAP TO notice to its right; `RunHud.setComboSide(true)` right-aligns the combo label, number and stage label at width − 20 (the bar ends there, the glow, shake and treat pop-ups mirror). Toggling it relays out the run at once. Checked (375 × 812): JUMP x 28, QUAKE 228, `<` 416, `>` 564, the ultimate button x 28, the combo at x 700 right-aligned; switching back restored the right-handed layout; saved as `"leftHanded":true` / `false`.
- The run's menu (owner, 2026-10-24; `ui/PauseMenu.ts`, `state/settingsStore.ts`, `RUN.menu`, `RUN.copy.menu`): a 64 px round pause button 16 px from the top-right corner below the safe area (depth 150; the timer moved 78 px left of it; the dev Tune and Notes buttons moved 56 px down). `ClimbScene.openMenu` (not with the store, editing, notes open or the run over) pauses physics and records `menuPausedAt`; `update` then skips the timer and returns early like the store; `closeMenu` shifts `runStartedAt` by the time spent in the menu, so the timer doesn't count it, and ignores jump and skill presses for 150 ms. The panel (depth 210, Phaser text since the run is paused): PAUSED, RESUME, RESTART, CHANGE PET, WARP WORLD, HOME (only RESUME and RESTART in a test-play), then four ON/OFF switches. Leaving actions call `saveRunRecords()` (shared with game over, saving once: best platform, best combo, longest run; nothing in practice runs) and then restart the scene or start `HomeScene` / `PetSelectScene` / `WorldSelectScene`. Switches (key `one-more-step:settings`, value `{"v":1,"sound":true,"shake":true,"warnings":true,"bestBadge":true}`; missing or broken → all on; blocked storage → for the session): `sound` sets Phaser's global `sound.mute` (at `SplashScene` and run start, and on toggling), `shake` gates `CameraController.kick` in `landingImpact`, `warnings` gates `showWarning`, `bestBadge` hides the floors-to-best bubble, `leftHanded` (the Controls row, reading LEFT or RIGHT, always in the "on" colour) mirrors the controls (below). Checked in the dev build (375 × 812): the flow splash → home → pet → world (The Sprout Trail with BEST FLOOR 400, the coming-soon card) → run; the menu froze the timer at 1.567 s for 2.5 s with physics paused and resumed from there; Sound and Floors to best switched off, saved, sound muted, bubble hidden; WARP WORLD → world selection, HOME → home (with a lowered stored best of 2 and combo of 1, leaving at floor 3 saved best 3 and combo 3), RESTART → a fresh run, CHANGE PET → pet selection; a test-play's menu had only RESUME and RESTART.
- Skill button (`TOUCH_LAYOUT`): a 128 px square 32 px left of JUMP (more than two 12 px hit slops, so the touch areas never overlap), only for a pet with an active skill; labelled from `RUN.copy.skillButton` (`CARROT`, `QUAKE`; `POUNCE` until 2026-10-25). Coral while the skill can fire and its mana cost is affordable, faded otherwise. JUMP turns green while a midair JUMP would be a double jump.
- Double jump (`DOUBLE_JUMP` in `abilityConfig.ts`): runs start with 0 charges, 5 charges per double jump, one capacity for the whole run of 25 double jumps (owner, 2026-10-23; the per-tier world.json `doubleJump` override was removed), reward 1 charge. A landing earns when the jump left the ground from a different platform (by number; the starting ground and trunk tops by height) and the feet end at least `minRise` (8 px) higher, in world heights. A double jump sets the upward speed to 1040 px/s (the normal jump, 199 px), whatever the fall speed. One per air time (owner, 2026-10-27): `ClimbScene.doubleJumpedThisAir` is set when one is used and cleared on real ground (not Boba's carrot); `canDoubleJump()` (the green JUMP, its tip and the press) also needs it clear, except in a test-play with the unlimited double jumps helper, where several may follow each other. Checked (game dev server): with charges, the first press used one, the next two were refused; in a test-play with the helper, three in one air time.
- The carrot (`CARROT`, Boba's skill since 2026-10-25; Nitro Pounce until then: 900 px/s up, 520 px/s sideways): see "Boba's carrot" below.
- Pawquake (`PAWQUAKE`): upward speed set to at least 1150 px/s (about 230 px of extra rise; a faster rise is kept), no change to the horizontal speed. Burst (`PAWQUAKE.burst`, `effects/pawBurst.ts`): a paw print growing to 90 px and a ring to 180 px, both fading over 420 ms, and 8 sparks flying 85 px in mint, cream and gold, spawned at the feet and left in place.
- Mana (`MANA`): max 100, each run starts at 100, the carrot 5, Pawquake 5 (owner's values). No regeneration over time; +3 per falling leaf and +2 per floating mote touched (`ambientRestore`, by kind): `AmbientLife.update()` returns the frame's touches (each object once, when it is thrown) and `ClimbScene` restores mana, capped, with a `+n mana` pop where it was hit.
- Store (world.json `store`; panel copy `RUN.copy.shop`): mana refill 10 treats → +50 mana, double jump 15 treats → +1 double jump, ultimate charge 25 treats → +25 (2026-10-25; a fast play charge, 25 treats, until then: `StoreBalances.ultimateCharge` / `ultimateRoom` from `UltimateMeter.charge` / `room`, which is 0 unless charging, so the card reads FULL then, and only up to full; the scene adds it with `UltimateMeter.add`, popping ULTIMATE READY! when it fills it; the card shows the pet's ultimate icon on a gold disc, and a pet without an ultimate gets no card; checked: meter 30 → 55 for 25 treats, then refused with 5 left) (the world.json `amount` counts double jumps; `buyItem()` adds `amount × chargesPerJump` charges, keeping the charges towards the next one, capped at the tier's capacity); the full price even when capped. Counters: the double-jump and mana rows sit 64 px above the top of JUMP and the skill button (`TouchControls.rectOf`), dots and bar 32 px under each row; their pop-ups rise from just above them. A pet without a skill button would show mana beside the treats. SHOP prompt centred 330 px above the screen's bottom, clear of those counters (`RUN.shopButtonAboveBottom`); jump and skill presses ignored for 150 ms after closing (`RUN.storeResumeGuardMs`); BUY locked 250 ms after a purchase.
- Store platforms: generated ones are 220–240 px wide (`STORE_WIDTH` in `placement.ts`) so the stall stands taller than the pet. Stall (`STORE_STALL` in `platformConfig.ts`): 0.85 of the platform's width, between 150 and 210 px, depth 2 (behind the pet), frames baked at 400 px tall. `climb01`'s three stores were widened to 220 px (centred) with no change in the checker's 12 warnings.
- Treats (`TREATS`): drawn 40 px wide, picked up within 24 px of the pet's body, a 5 px float over 1.6 s. Placement: per standard or leaf platform, a 15% chance of a route treat 48 px above its centre, a 4% chance of a bonus treat whose touch needs the feet to rise 1.4 normal jumps (skipped where a normal jump from a nearby platform could reach it). Movers, mushroom platforms and stores get none. In the Peak, chunks get treats with the same rules and a random seed per run.
- Generated climbs (owner, 2026-10-23: the random run's placement rules for the World Generator's auto ranges and drafts and the endless Peak; `PLACEMENT.rules` in `placementConfig.ts`, the same for every world, the values listed under `?random` above; reach margins in `reachConfig.ts`):
  - `generateClimbPlatforms(plan, tiers, seed, rules, reach, previous?, onKept?, handWalls?)` returns `{ platforms, walls }`. Each range gets its own `PlatformGenerator`, seeded by `rangeSeed` (its place in the plan). Auto ranges have gates; manual drafts don't (`gates: false`). Kept manual ranges move with the platform below them as before.
  - Floors are counted for the rules (ramp, breathers, unlocks, `fromFloor`) as `n − tier.from + the tier's default start`, so an edit in one tier leaves later tiers' generated ranges the same shape. `generate(existing, count, firstFloor, lastFloor)` reads the gates among the last 10 platforms for spacing, and places no gate on a range's last floor when another range follows.
  - Reach: `climbReach()` for saved climbs, the weakest pet's skill (the carrot: a fresh normal jump, ~199 px, since 2026-10-25; Pounce ~148 px before; a pet with no skill makes skill gates impossible, so none are placed); `placementReach(skill)` for the Peak and the random run, the pet being played.
  - Platforms carry `gate: 'momentum' | 'skill' | 'doubleJump' | 'wall'`; generated trunks carry `generated: true`. Generate replaces generated trunks and keeps hand-placed ones (`handWalls`, which new floors keep clear of). The editor locks generated trunks (`isWallEditable`) and shows a platform's gate.
  - Kind rules: no mushroom after a mushroom; no mover after a leaf or a mover; after a mushroom the next floor's centre is 130–190 px from the cap toward the side with more room, and the zig-zag keeps that way (`AFTER_MUSHROOM_SIDE`).
  - Trunks: floors stay out of trunks and at least a jump plus the body's height (~315 px) below any trunk they sit under; gate targets keep clear of trunks; a new gate trunk keeps 60 px sideways and 150 px up and down from other trunks.
  - Fallback, when nothing random fits: a search over positions (nearest a zig-zag step first) and rises (lowest first) for a plain floor a normal jump makes, clear of arcs and trunks; only then a hop straight above.
  - Every kept platform must be reachable with comfortable margins (`riseSafety` 0.85 of the jump height, `reachSafety` 0.8 of the reach) and must not sit in a recent hop's arc, measured with margins found in play: 40 px overshoot past the target's centre, 12 px above the peak.
  - Measured over 5 climbs with The Sprout Trail's default plan: 0 errors, the only warnings the wall gates ("test it by playing"), 7–13 wall gates, 6–17 skill, 10–21 momentum and 16–19 double-jump gates, 13–26 trunks; normal-hop rise 132 / 145 / 162 px (10th / median / 90th percentile); under 0.1 s per climb.
- Effects (`effectsConfig.ts`; looks per sheet in world.json `effects`):
  - Sizes at the widest pose: leaf ~43 px, mote ~30 px; landing puff ~104 px; walking puff ~57 px and slightly transparent; running plume ~124 px; momentum burst ~171 px at its fullest (~200 px in its last, wispy pose). The pet's body is 72 px wide.
  - Frame rates: 8 fps for the ambient loops, 13–18 fps for one-shots. The last pose fades out over 0.1–0.2 s, because several sheets end before their "disappear" frame.
  - Dust: a puff every 90 px walking, 70 px running, the first 30 px after starting to move. A landing raises dust only after at least 0.12 s in the air. Running dust starts at momentum 0.5 (`chainFrom`); with the 300 ms ramp, holding a direction reaches that within about 0.15 s, so walking puffs mostly show on short steps.
  - Ambient: at most 2 leaves and 2 motes at once; a leaf every 4–8 s at 90–140 px/s, a mote every 5–9 s at 60–100 px/s; none for the first 1.5 s of a run, none within 140 px of the pet. Only in the run (`ClimbScene`); dust also in the dev rooms.
  - Throw: away from the pet's centre at 420 px/s (leaf) or 340 px/s (mote), plus half the pet's velocity, capped at 900 px/s. Leaf gravity 520 px/s² and drag 2.2/s, so it falls at about 230 px/s once the throw is spent; mote lift −60 px/s² and drag 1.6/s.
- Logo (`OPENING.home.logo`, `ui/logo.ts`): drawn top-centre in the home image's cloud band at about 66% of the portrait-equivalent width, below the safe area; its lower edge touches the top of the tree's crown. The game draws at 720 game pixels across, so on a high-density phone the logo is as sharp as the rest of the game, not sharper.

Testing note: the in-app browser pane downscales emulated viewports larger than the pane, and its screenshots then show the canvas shrunk into a corner. Test large or landscape sizes with an emulated size that fits the pane.

Notes:
- `content.ts` bundles every image under `assets/` (`import.meta.glob`), so every build copies all 38 into `dist/` (~52 MB). A content path that names no file fails at startup and in `npm test`. In play, the game loads:
  - the two welcome images and the logo
  - the backgrounds and platforms a room uses
  - the 8 ambient and effect sheets
  - in the run, the three item images (baked to small textures and freed, `itemArt.ts`) and the world's store sheet (`StoreStall.ts`, the same)
  - both pets' sheets, because the pet-selection screen shows both pets
- Pet atlases are built at runtime when the pet-selection screen opens (`preparePetVisuals` in `petAtlas.ts`): about 0.4 s for both pets on a desktop dev machine. The run reuses them; opening a test room directly builds only the selected pet. Not yet measured on a phone. The source sheets are freed from GPU memory once the atlas exists (with the wallgrab and tricks frames: Boba atlas 1872 × 1765, Choco 1784 × 2037; under the 2048 px cap).
- The main JS chunk is ~1.2 MB (~320 KB gzipped), almost all Phaser.
- Ambient and effect sheets (2026-10-22): the run and the dev rooms load the 8 sheets (~5 MB of PNG) once. `prepareEffects` then cuts their 38 poses into one 2000 × 687 atlas, at twice their on-screen size, and frees the 2752 × 1536 sources. Retries reuse the atlas.
  - Every pose is a measured rectangle (world.json `effects`), never an equal-grid slice. A world may leave any effect out; the game then skips it.
  - Each sheet's poses sit in equal cells around one anchor, horizontally symmetric so `flipX` mirrors in place. Anchors: centre for ambient objects, bottom centre for dust, bottom right for the right-facing running plume.
- The logo is loaded during the splash (with the home background), cut to its visible box, and downscaled once to 2× its widest on-screen size (`ui/logo.ts`); the source is freed.
- `EffectPlayer` pools sprites per scene. Only one-shot effects fade out; the scene destroys the sprites on shutdown, so the player drops its references without touching them. Touching them threw and broke the retry once (found in testing, fixed).
- `PetEffects.update()` runs each frame after the physics step and before `pet.move()`: on the landing frame, `Pet.inMomentumJump` still says whether the air time began with a momentum jump. `Pet` also exposes `groundSpeedX` (relative to a mover), `facingDirection`, and `holdingWall` for it.
- Depths: backgrounds negative, the combo aura 0.5, platforms 1–2, ambient 3, dust and reactions 4, pet 5, HUD 100+.
- Visual sub-stages (`levels/stages.ts`, world.json `stages`; 2026-10-24, phase A of the high-floor progression): `stages.list` of `{ from, platform, background }` (#rrggbb tints; The Sprout Trail: every 100 floors from 1 to 901, then 1000, 1100 and 1200, `repeatFrom` 1000), `blendFloors` 20. `stageTints(n, stages)` gives both tints for floor n: the stage's own, blended (per channel) toward the next one over its last 20 floors; past one stage-length after the last, the stages from `repeatFrom` loop (1000 → 1100 → 1200 → 1000 …). `ClimbStream` tints each platform's art when it is built (standard and store art, leaves, movers; `TemporaryLeaf.setTint`, `MovingPlatform.setTint`) with its own floor's tint; mushrooms, stalls and trunks keep their colours. `BackgroundController.followTint` eases the five background images' tint toward the standing floor's at `tintEasePerSecond` 1.5 (snapped at a run's start). The first tints (2026-10-24) barely showed and were strengthened 60% (each channel's distance from white × 1.6); the test keeps every channel ≥ 0x96 so the art stays light. Seen in test-plays at #150 (warm), #350 (blossom), #550 (golden), #650 (lavender), #750 (icy). The schema checks the stages (rising `from`, the first 1, colour format).
- "Floors to best" bubble (`ui/BestBadge.ts`, `state/bestProgress.ts`, `RUN.bestBadge`, `RUN.copy.floorsToBest / bestTied / newBestBadge`; 2026-10-24, moved under the floor number the same day at the owner's request): `bestProgress(RunState.bestAtStart, RunState.platform)` → none / toGo n / tied / beaten. A screen-fixed container (depth 130) at x 20, its origin the tip of an arrow pointing up, placed at the floor number's text-box bottom − 4 px (`RunHud.floorNumberBottom`, set on every layout); under it a dark rounded box (alpha 0.82) with a HUD-font text (24 px) reading `n best`, `Best tied!` or `NEW BEST!` (gold, for 2 s after passing the record, then hidden). Redrawn only when the text changes; hidden while editing, the store or notes are open, or the run is over. The dev server's DEV buttons now start 200 px below the top, under the bubble. Checked: 400 best → 1 best → Best tied! → NEW BEST! → hidden after 2 s; game over hid it; the retry counted toward the newly saved record.
- Jump dust (`PET_DUST.jump`, 2026-10-23): `PetEffects.update()` (before `pet.move()`) reads last frame's `pet.events.jumped`: a `landing` puff at the take-off point (the body's bottom stepped back one frame) at ×0.7 size and ×0.85 alpha.
- Jump dust trail (`effects/DustTrail.ts`, `JUMP_TRAIL`; round 4, 2026-10-23, replacing round 3's pollen motes and round 2's coded stars): `ClimbScene.trailLook()` decides each frame (looks made once per stage): in the air and not on a wall, during a combo (≥ 2 floors) the stage's look, else on a momentum jump the plain look, else none. `DustTrail.update` drops a puff every 20 px of the feet's path (`body.bottom`), 10 px behind them (±8 px), from a pool of sprites (at most 30 live): the `walking` puff, 46 px against the sheet's widest pose, playing its own animation, flipped with the direction; from mid every 4th (max every 2nd) is the `landing` puff at 70 px. Each drifts 40 px/s back along the path plus 15 px/s up, shrinks to 55% and fades from 0.85 alpha (1 − t²) over 520 ms. In a combo the tint is the stage's colour mixed 45% toward white. No texture of its own: the world's effect atlas. Measured: 10 puffs live during a momentum jump.
- Combo extras (`COMBO_FEEDBACK.counter.floatSize`, `.finish`; 2026-10-23): every extending landing pops `+n` (40 px) at the pet's head in the stage's colour (`AbilityHud.pop`, now with a size); a combo of 10+ ending pops `COMBO n!` (72 px) at 42% of the screen height for about 1.3 s. The edge glow (gradient strips on the left, right and top in the stage's colour at mid and max) and its stage flash were removed on 2026-10-24 (owner: distracting).
- Landing impacts (owner, 2026-10-24; `LANDING_IMPACT`, `effects/LandingImpact.ts`): on every combo `extend` that gained floors (`ClimbScene.landingImpact`; `impactFor(floors)` picks the tier, 1–4, and adds per floor past 4, up to 8 more: +2 puffs, +25 px/s rise, +1 px and +10 ms shake, +2 px prompt). Dust: 10 / 14 / 18 / 24 walking-dust puffs (the world's effect atlas, pooled, at most 80 live, depth 4 behind the pet), 34 / 38 / 42 / 46 px, spread evenly along the landed platform's top (`ClimbStream.liveSurface`), each shot up at 160–300 / 260–440 / 360–560 / 460–700 px/s (±70 px/s sideways) under 1400 px/s², shrinking to 40% and fading over 650 ms, tinted white / #fff3d1 / #ffe8a8 / #ffd978; 0 / 1 / 2 / 3 sparkles (the mote's burst, 70 px) above the platform. Prompt (2+ floors): `RUN.copy.floorsSkipped` ("+7 FLOORS!") in the HUD font, 48 / 58 / 68 px (+2 per floor past 4), cream-gold for 2–3, gold from 4, 46 px above the pet's head and kept inside the world's width, punching from ×1.8 to 1 (220 ms, Back.Out), holding 450 ms, then rising 60 px and fading over 600 ms; it replaces the small `+n` float, which stays for 1-floor landings. Squash: `Pet.squashOnLanding(0.08 / 0.12 / 0.15 / 0.18, 180 ms)`: the sprite (origin at the feet) widens and shortens, easing back (k²). Shake: `CameraController.kick(3 / 6 / 9 / 12 px, 180 / 230 / 270 / 310 ms)`: the scroll rises by |sin(2.5πk)| · (1 − k)^1.3 of it (a dip, a smaller second dip, settling); `beginFrame()` (first thing in `update`) takes the last frame's offset out and `endFrame(delta)` (after the fall-out check) puts this frame's in, so the follow, the rise-only bounds and the fall-out line never see it, and HUD objects (scroll factor 0) don't move; a new shake only replaces a weaker remaining one. Measured in test-plays: a +6 skip shook 10.5 px, then 4.6 px, settled by 0.3 s; a +7 skip burst 30 dust puffs along #127 with "+7 FLOORS!" (seen in a frozen frame). The first version (8–22 puffs in a fan at the feet, a 1.5–5 px single dip) wasn't felt, owner, the same day.
- Floor counter (`RUN.floorCounterSize` 48, `RUN.floorMilestone`): `FLOOR` at 22 px over the number at 48 px, top left; every 100 floors `n FLOORS!` (84 px, gold) pops in at 34% of the screen height (260 ms), holds 1.3 s and fades over 400 ms, and the counter punches ×1.6 in gold. `ClimbScene.nextFloorMilestone` starts at the first hundred above the start floor. On the dev server the DEV buttons now start 110 px below the top, under the counter.
- The ultimate (owner, 2026-10-25; fast play until then, built 2026-10-24; `ULTIMATE` in `abilityConfig.ts`, `state/ultimate.ts`, `pets/ultimate.ts`, `pets/<id>/ultimate.ts`):
  - `UltimateMeter` (pure, unit-tested): `landing(floors)` (called in `ClimbScene.landingImpact`, so on every combo landing that gained floors, wind dashes included) adds `perComboLanding` 0 for a +1 landing, `perSkip` 1 from `skipFrom` 2 floors, or `perBigSkip` 10 instead from `bigSkipFrom` 5 (owner, 2026-10-27: "+2 floor skips to charge +1"; until then 2 per combo landing and 10 from +5; the +5 → 10 kept, confirmed by the owner the same day), only while charging, capped at `max` 75; `add(n)` for the store and the test helper; `room` is what is left to fill, 0 unless charging. Full → `ready` (an `ULTIMATE READY!` pop over the button). `start()` empties it → active for `activeMs` 5000, then `update` returns `exhausted` (`exhaustedMs` 3000, `moveScale` / `jumpScale` 0.75), then `recovered`. `fraction` (the charge while charging, the time left after) feeds the button's ring. Its clock runs in `ClimbScene.updateUltimate`, after the update's early return, so it pauses with the menu, store, notes and editing.
  - A pet's ultimate (`PetUltimateDef`: `id`, optional `load` for its art, `create(host)` → an `UltimateRun` with `start`, `tap`, `end`, `update`), made once per run (`ClimbScene.create`; null for a pet without one: no button, no store card). The `UltimateHost` it gets: the scene, the pet, its content, `skipTarget()`, `dashOnto(target)`, `setFastFollow(on)`. pet.json `ultimate` (`wind` | `rocket`) is the source of truth; `pets/index.ts` maps it (`ULTIMATES`) and warns if a behaviour module disagrees.
  - Input: `MoveIntent.ultimatePressed` (the ultimate button, latched at touchstart like JUMP; F, latched on keydown). Before `pet.move`: a press when ready starts it (`startUltimate`: the pop `RUN.copy.ultimate.start`, the run timer starts if it hadn't, `UltimateRun.start`). While active, an ultimate or JUMP press calls `UltimateRun.tap()`; JUMP and the skill are cleared, and the skill button is dimmed.
  - `skipTarget()`: `pickSkip(ULTIMATE.skipWeights, Math.random())` picks +1 to +4 (weights 55 / 25 / 13 / 7) above `floorBelowFeet()` (the highest floor at or below the feet, from the one last stood on up, so a boost in the air aims above where she flies), then `ClimbStream.dashTarget` (up to 12 floors above, the first built platform not collapsing, not gone, with its body enabled; a smaller skip when that isn't built yet).
  - Choco's wind (`pets/choco/ultimate.ts`, look `pets/choco/windFx.ts`, `WIND_FX`): start → camera `setFastFollow(true)` (lerp 0.35 instead of 0.12) and the wind form (`Pet.setWindForm`: alpha 0.6, tint `#c8efff`); each tap → `dashOnto(skipTarget())`: `Pet.dashTo(x, top)` resets the body on the platform (x clamped onto its span, on its collision top) and marks it grounded (no landing follows); `SkipEffects.setPath` lays the trail; the scene sets `standing`, `lastGround`, `lastGroundFloor`, clears the take-off and calls `combo.land(n, before)`. Look (drawn): per dash 5 wavy streaks fading from the tail over 360 ms and glow puffs at both ends; while active 3 white arcs circling him. Pacing (owner, 2026-10-27: 40+ floors against Boba's 20–30; `WIND.minIntervalMs` 300, temporary): a dash comes at most every 300 ms; a tap before that is kept (one) and fires from `update` when the time comes, so 5 s give at most 17 dashes, about 29 floors on average (skip mean 1.72). Checked (game dev server, headless, about 10 fps): 20 taps over 3.45 s of game time made 11–12 dashes, 13 floors. Checked (375 × 812, the game's dev server): with the meter filled, 5 taps took Choco #0 → #3 → #5 → #6 → #7 → #8, the combo following, the sprite at alpha 0.6; 5 s later exhausted (move and jump 0.75), 3 s later charging again from 0.
  - Boba's rocket (`pets/boba/ultimate.ts`, `ROCKET`): the art is pet.json `ultimateArt` (six equal boxes, the rocket's `top` and `nozzle`), baked once with `bakeFrames` (the body 110 px tall on screen, at 2×) and the source freed. Each tap: the boost speed tops out `clearPx` 40 above the aimed platform's top, √(2 g rise / 0.957) (the measured jump efficiency), at least `minSpeed` 700 px/s, through `Pet.rocketBoost(speed)` (vertical speed only, never slowing a faster rise; steering and braking as in a normal jump; not a jump, so no charge or chain). The sprite (depth 4.9, behind the pet) sits `backPx` 30 behind her centre with its nozzle `feetPx` 4 above her feet, tilted 0.025° per px/s sideways (18° at most); per boost frames 2 → 6 at 40 ms each, 6 held 120 ms, then 5 → 2 at 170 ms each; frame 2 between boosts in the air, 1 on the ground; it fades out over 300 ms when the 5 s end. Checked (375 × 812): the peak cleared the aimed platform's top by 40–44 px every time; with scripted steering towards the aimed platform 3 of 6 boosts landed on it (#0 → #1, #1 → #2, #2 → #4); the others fell back short of a platform two floors up that sat far to the side (a miss, as approved).
  - Exhausted: `Pet.setWeakness(move, jump)` scales the run speed, the jump velocity by √(height share) and the double jump the same way; `effects/DizzyStars.ts` (`DIZZY_FX`, every pet): 3 gold stars circling 24 px above the head and a 76 px gold bar above them draining for the 3 s.
  - Button (`TOUCH_LAYOUT.ultimateSize` 83): round, at the screen's edge on JUMP's side (28 px margin), its bottom `ultimateAboveShop` 18 px above the SHOP button's top (the scene passes the centre to `TouchControls.layout`), with the pet's icon (`ui/ultimateIcons.ts`: wind, three gusts with curls; rocket, a small rocket with a flame pointing up-right; drawn, white when ready or running, faint while charging). `setUltimateState({ phase, fraction })` redraws it only when its look changes and decides whether it shows: some charge, ready or active; it fades in over 200 ms, fades out over 550 ms when the ultimate ends, and takes no taps while hidden. Each gain of charge and turning ready punch its radius from ×1.35. The ring: gold filling while charging, full gold when ready, blue draining while active, grey while exhausted. While ready the HUD-font notice (`RUN.copy.ultimate.tap`: `TAP TO DASH` or `TAP TO BOOST`, 30 px, gold) sits beside it towards the middle, pulsing twice and fading out by 3 s, or at the tap that starts it.
- Boba's carrot (owner, 2026-10-25; replaced Nitro Pounce; `CARROT`, `pets/boba/skills.ts`, `pets/boba/carrot.ts`): the skill's `prepare` bakes pet.json `skillArt` once (at twice its on-screen size, the walkable stretch `surfaceWidth` 120 px) and frees the 2048 × 2048 source. `fire` adds a `CarrotPerch` through `SkillPet.addPerch`: a static one-way zone 120 px wide with its top at her feet (clamped inside the world), a collider with the pet, and the art placed so its measured walkable line (`walkableTop` 855) is on that top and its walkable stretch is centred under her, mirrored to face her way. It pops in from 60% over 160 ms, shakes 3 px for the last 450 ms of its `lifeMs` 2000 (run time: `Pet.move` ages perches by the frame's dt), then its zone and collider are destroyed and the art drops 70 px and fades over 450 ms. `Pet` keeps its perches; `perched` = grounded and on one (`restsOnBody`). The rules: a landing on a perch doesn't make the skill ready again (`skillUsedThisAir` stays set); the frame events mark `landed.perch` / `jumped.perch`, and `applyAbilities` then skips the charges, the combo and the take-off; the scene doesn't take the floor, tier or last ground from it, and `combo.update` treats it as the air (the window waits). Cost 5 mana (`MANA.costs.carrot`). Checked (375 × 812): a carrot placed at the apex of a jump from the ground held Boba 199 px up for 2.0 s, perched, the skill not ready, mana 100 → 95, the floor and combo unchanged; then it dropped and she landed, the skill ready again.
- Pawquake's crack (owner, 2026-10-25; `PAWQUAKE.crack`, `pets/choco/quakeCrack.ts`): with the paw burst, 7 jagged cracks 70–130 px long (5 segments, zigzag 14 px), leaning down, 60% of them branching from their middle, drawn as a lavender glow (×5 width, 0.3), a dark violet edge (×2.2) and a 5 px white core, growing over 110 ms, holding 140 ms, fading over 320 ms; a 150 px glow flash and 10 tumbling shards (cream, lavender, mint) flying 110 px. One Graphics and the glow image per stomp, destroyed at the end. Seen in a frozen frame: the cracks spread from Choco's feet in midair over the paw burst.
- Skip rewards (owner, 2026-10-24; `SKIP_REWARDS` in `abilityConfig.ts`, `state/skipRewards.ts`): in `ClimbScene.landingImpact`, `skipRewards(floors)` gives 1 treat from +4 floors gained and mana from +5 (3, plus 1 per floor past 5); the mana goes through `ManaPool.restore` (capped at the max, the counter redrawn) and pops `+n mana` 80 px left of the pet's head, the treat through `gainTreats` (saved, or the test-play copy) and pops `+1 treat` 80 px right. Checked in a test-play from #120 with mana at 50: +4 → 1 treat; +5 → 3 mana, 1 treat; +7 → 5 mana, 1 treat (mana 58).
- Skip trails and lightning (owner, 2026-10-24; `SKIP_FX`, `effects/SkipEffects.ts`): `SkipEffects.track(grounded, feet)` each frame records the flight path while airborne (a point every 22 px of travel, at most 60, cleared at take-off); `land(now, floors, feet, surface, view top)` from `ClimbScene.landingImpact`. The path plus the landing point lights up from the take-off to the landing over 220 ms (each point appears as the sweep reaches it), then fades: +2 → a walking-dust puff per point (46 px, #fff3d1, rising 30 px/s, 620 ms); +3 and up → flames, at each point an outer glow puff (78 px ± 25%, orange #ffa53a → #ff6a2a → #d8361e → #8a2a18) and a core (40 px, #fff1a0 → #ffc04a → #ff7a2a → #d8361e), the soft `hud-glow` image with normal blending (added, they washed out to white on the pale sky), rising 80 px/s, shrinking 55% over 600 ms (the core faster). +5 and up → lightning: 3 bolts of 9 jagged segments from 40 px above the view's top onto the platform at the feet, each drawn as a 22 px blue glow (#7fb8ff, 0.55), a 10 px navy edge (#2d3f9e) and a 5 px white core (the additive first version vanished on the pale sky), re-jagged every 70 ms for 300 ms, fading over 220 ms; a 200 px blue glow at the strike (0.75) and 4 mote sparkle bursts. Pooled sprites and two Graphics; all behind the pet (depth 4–4.5). Checked in a test-play: a fed arc at +3 drew an orange-red fire streak from #120 to #124; a real +5 landing on #125 struck 3 bolts with "+5 FLOORS!" and the pet in front; +2 lit 13 dust puffs, no lightning.
- Counter warnings (owner, 2026-10-24; `state/hudWarnings.ts`, `ui/WarnBubble.ts`, `RUN.warnings`, `RUN.copy.warnings`): each frame after `applyAbilities`, `HudWarnings.update(mana pays for the skill, or null without one; double jumps ready)` returns the warnings that just fired: `manaShort` ("Out of mana!") when mana stops paying (re-armed once it pays again), `doubleJumpsOut` ("No double jumps!") when the double jumps reach 0 after there was one (re-armed by the next one), `doubleJumpsLow` when they fall to 2 or fewer after reaching 5 (re-armed at 5). `ClimbScene.showWarning` points the bubble at the mana or double-jump counter (`AbilityHud.manaAnchor` / `doubleJumpAnchor`, 20 px above). The bubble: dark (0x3a2a1f at 0.93) with a 4 px amber edge (0xffb347), a HUD-font text (26 px, #fff1c9, up to 440 px wide, wrapped, centred), the arrow kept on its counter, popping in over 180 ms, 2.6 s on screen, fading over 250 ms; one at a time, up to 2 waiting, 250 ms apart. Shown in every run, test-plays included. Checked in a test-play (375 × 812, Choco): mana set to 3 → "Not enough mana! …" over the mana counter; double jumps 1 → 3 → 5 → 4 → 3 → 2 → "Only 2 double jumps left!", then 0 → "No double jumps left! …", both over the double-jump counter.
- Tutorial tips (`TipBubble`, `tipsStore.ts`, `RUN.tips`, `RUN.copy.tips`; 2026-10-23): `ClimbScene.offerTip(id, x, y)` shows a tip the first time on the device (never in practice: test-play or the random run), marking it seen at once (key `one-more-step:tips-seen`, value `{"v":1,"seen":[...]}`, unknown ids dropped). Triggers: `treat` on a pickup (pointing at the treat counter), `skill` when `skillUsable` and affordable (the skill button), `mana` at ≤ 50% mana (the mana counter), `charge` on a landing that earns a charge (the double-jump counter), `doubleJump` when JUMP turns green (JUMP), `shop` when SHOP shows, `combo` when a combo reaches the min stage (the combo counter). The bubble: 28 px dark text on cream, a green outline, up to 470 px wide, above its point in the lower half of the screen and below it otherwise, kept 16 px inside the edges with the arrow still on the point; pops in over 180 ms, stays 4.5 s, fades over 250 ms; a tap inside it dismisses it; up to 2 more wait, 400 ms apart. Checked in phone emulation: all seven saved as seen after showing; the queue held two and ignored a seen one.
- Pet size: `PET_SIZE.standingHeightOfViewport` 0.105 (was 0.12; Boba 11.6%, Choco 9.5% of 1280 with their sizeScale), atlas and sprite only.
- Combo aura (`effects/ComboAura.ts`, `COMBO_FEEDBACK.aura` in `effectsConfig.ts`; owner, 2026-10-23, presentation only):
  - Stage: `comboStage(floors, COMBO_FEEDBACK.stageFrom)` in `floorCombo.ts` (pure, unit-tested): `none` below 5 floors, `min` from 5, `mid` from 25, `max` from 50. The combo only grows until it ends, so the stage only rises during one.
  - Art: `game/content/game.json` `aura` (optional): per stage a sheet, six equal frame boxes centred on the rings, 10 fps; `ringHole` 220 source px. `loadAuraArt` queues the sheets in the run's preload (skipped once baked); `ComboAura.create` bakes each with `bakeFrames(..., edgeFade 0.14)` at `min(1, scale × 1.12 × 1.5)` of the source (2436 × 435 / 355 / 815 px, ~16 MB of GPU memory together), frees the sources, registers `aura:<stage>-loop`, and returns null when there is no aura content or a sheet failed to load (the run plays without it). A fresh bake replaces any animation left from an older texture.
  - Size: on screen a source pixel is `PET_BODY.height × holeOfBody (1) / ringHole`, so the hole is the body's height for every pet; per stage ×1 / ×1.08 / ×1.12 and alpha 0.6 / 0.72 / 0.75.
  - Three sprites per run (scene-owned, destroyed with the scene), at the pet body's centre every frame, playing only while visible. `update(stage, x, y, now, dt)` moves each stage's weight toward 1 (shown) or 0 over `transitionMs` 260 (`fadeOutMs` 320 when the combo ends); alpha = stage alpha × weight, scale grows from `enterScale` 0.8 with the weight; idle pulse ±3% (±5% at max) over 900 ms, computed from the clock; reaching max swells to ×1.2 and back over 380 ms. No tweens or listeners.
  - Measured in the browser (both pets): the aura stayed exactly on the body centre through a jump (46 airborne frames, 0 px off); the end of a combo hid it after 334 ms; three restarts in a row left 3 aura sprites, 86 scene objects and 51 textures each time.
- Combo counter (`RunHud`, `COMBO_FEEDBACK.counter`): the number at 76 px with a 20% outline in the stage's colour (`colors`: `#ffe7a3` cream-gold, `#7ff0c8` mint, `#ffc93c` sunny gold at max, round 3; max was coral `#ff9a52`), `COMBO` at 24 px above it, the window bar under it in the same colour. Every increase: scale ×1.25 → 1 over 160 ms (`Back.Out`) and a light halo (a copy of the number with a 26 px stroke behind it) fading from 0.75 over 220 ms. Reaching a stage: ×1.45 / 1.6 / 1.85 over 256 ms, the halo from 1 over 360 / 450 / 650 ms, and `RUN.copy.comboStage` (`NICE!`, `MOMENTUM!`, `SKY HIGH!` (was `ON FIRE!`)) rising in under the bar, gone after 900 ms. Plain increases during a stage's halo leave the halo alone and never shrink the punch. Only the number's own tweens are restarted, so overlapping animations can't pile up.
- Combo shake (`COMBO_FEEDBACK.counter.shake`, round 3): `RunHud.shakeCombo(px, ms)` moves the number (and its glow) sideways around its resting x with a counter tween, sin(t · 2π · 3) · px · (1 − t): 5 px over 220 ms on an increase, 8 / 10 / 14 px over 380 ms on reaching min / mid / max (plain increases during a stage's glow don't restart it); the finish shakes 10 px over 420 ms as it pops. A new shake stops the running one. Measured: the number's x went 30, 33, 27, 18, 11, 10, 15, 23 … back to 20 after reaching max. Edge glow at max: alpha 0.65 (was 0.8 in coral).
- Ambient throws (`AMBIENT.throw`): the touched object keeps its sprite.
  - `EffectPlayer.switchTo` swaps it to the reaction animation, then back to the falling loop for a leaf.
  - `AmbientLife` integrates its own velocity each frame: gravity, then exponential drag, then position. A leaf also spins with its sideways speed and, once coming down, sways and straightens.
  - It is removed once 120 px outside the view (sides included), or when a mote has faded.
  - No Arcade bodies are involved; the pet's movement is never affected (the only effect is mana, above).

## 4. Asset Paths

Preserve the current asset paths. The full list, with measurements, is in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md): `assets/logo.png`, `assets/pets/<pet>/`, `assets/welcome/`, and per world `assets/world/<world>/` with `background/`, `platform/`, `ambient/` and `effects/`.

Asset serving (**Confirmed**, 2026-10-21; content-driven since 2026-10-22):
- Vite serves the art directly from `assets/`; no copies are kept in the repository. Production builds emit hashed copies into `dist/` (build output, git-ignored).
- Which file plays which part is content (owner, 2026-10-22). JSON under `game/content/` names each asset by its path inside `assets/`, and `game/src/content/content.ts` resolves paths to URLs through one `import.meta.glob` of `assets/`.
- A path that matches no file fails loudly: at startup with the file and field, and in `npm test`. No asset path is hardcoded in `src/`.
- Texture keys are `asset:<path>`, so an image used by several pets or worlds loads once.
- An approved build step may generate downscaled or repacked derivatives of the art into a separate, generated output folder, never into `assets/`. Not implemented yet; add it when texture size or the `boba-walk` frame overlap requires it (see `ASSET_INVENTORY.md`).

## 5. Asset Inspection Requirements

Before implementing animation or collision, inspect all PNG/JPG files and record:
- Actual width and height.
- Alpha transparency for PNG files.
- Whether each image is a single sprite or a sprite sheet.
- Frame count, rows, columns, and per-frame dimensions if it is a sheet.
- Frame order and any spacing/margins.
- Visible-art bounds relative to the image canvas.
- Whether the artwork includes padding or shadows.

**Never assume the six-frame bouncy and temporary platform sheets are laid out horizontally or use equal-width frames until the actual files have been inspected.** The design intent is six frames for each, but the file layout must be verified. Do not slice single-image artwork into six frames simply because six are expected.

Create an asset inventory document or code-level constants after inspection. Keep filenames and paths aligned with the actual repository.

**Status:** inspection done in Milestone 0. Results are in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md); re-run with `python tools/asset_audit.py`.

## 6. Suggested Source Organization

The actual layout is listed in §3. It grew from the original suggestion (folders `config`, `scenes`, `state`, `entities`, `platforms`, `systems`, `levels`) plus `content`, `pets`, `effects`, `editor`, and `ui`. Keep the first implementation small; do not create abstractions that do not yet solve a real problem. Do not add a `MenuScene` until a menu design is approved.

## 7. Runtime Responsibilities

### Game scene
- Own the game world, physics world, collision groups, level objects, and camera.
- Create platforms from level data or explicit scene configuration.
- Keep background layers behind interactive objects.

### Pet entity
- Own movement state and visual animation state.
- Distinguish grounded, rising, falling, walking, and any approved special states.
- Use the same movement physics for Boba and Choco.
- Expose tunable movement values through configuration rather than scattering magic numbers.

### Input controller
- Normalize touch and keyboard input into a shared movement intent.
- Support simultaneous horizontal direction and jump.
- Handle pointer cancellation and release robustly so movement never remains stuck.
- Avoid coupling physics behavior directly to UI button components.

### Platform behaviors
- Keep platform visuals, collision, and behavior distinct.
- Standard platforms provide ordinary landing surfaces.
- Bouncy platforms trigger a configurable launch impulse on valid landing.
- Temporary platforms manage a timer and state transitions independently of sprite animation.
- Moving platforms follow configured paths and support a standing pet reliably.
- Wall-bounce surfaces are vertical collision surfaces and should not accidentally act like ordinary walkable platforms.

### Background controller
- Display the five background tiers in the defined order.
- Implement parallax and gradual transitions based on vertical progress.
- Never use decorative background pixels as collision geometry.

### Opening screens (splash and home)
- Splash, home, pet selection and world selection are separate scenes, so each transition can be changed in one place (`openingConfig.ts`).
- The splash scene renders only its image from `game/content/game.json`; it adds no pets, buttons, menus, or gameplay UI.
- The home scene renders its image and draws the logo (an image, `ui/logo.ts`) and the start prompt (Phaser text) as application UI. Never bake text into the image or composite it into a new image file.
- UI copy (start prompt, selection screens, run panel) lives in configuration (`openingConfig.ts`, `runConfig.ts`) so wording can change without code changes.

### Pet selection state and persistence
- Hold the selected pet (an id from `game/content/pets`) in one small module that every screen reads (`petSelectionStore.ts`); do not duplicate it in scene state.
- Persist it locally (e.g., `localStorage` under a single namespaced key, with a version field if the stored shape may grow). No backend is involved.
- On read, validate the stored value against the known pet IDs. Treat missing, invalid, or inaccessible storage (private mode, blocked storage, thrown exceptions) as "no previous selection" without crashing.
- The initial default for a first-time player is Choco (Confirmed 2026-10-22): `defaultPet` in `game/content/game.json`.
- The selected world works the same way (`worldSelectionStore.ts`, `worldSelectionStorage.ts`), validated against the known worlds and their unlock state; it falls back to `startWorld`.
- Whenever the selection interface opens, initialize it from the stored value.
- If the game is later packaged with Capacitor, re-verify that web storage persists as expected in the packaged app before relying on it; switch to a native preferences API only if testing shows it is needed.

### World Generator and climbs (Confirmed 2026-10-22; GAME_DESIGN §6; implemented 2026-10-22, Milestone 9c)
- **Pure logic, unit-tested:** `climb.ts`, `reach.ts`, and `generator.ts` have no Phaser or runtime-config imports, so `npm test` runs them directly.
  - They import each other with `.ts` extensions, which Node's type stripping needs; `tsconfig.json` sets `allowImportingTsExtensions`.
  - The game passes in physics values through `reachParamsFromConfig()`.
- **Climb data:** each platform is stored as `{ kind, left, right, h, mover?, mushroom? }`. That is the walkable surface and its height above the base (up = positive), not art positions.
  - `climbPlacements.ts` turns a surface into art and body placement, deriving leaf art width and position from the measured walkable fraction (`leafSurface()`, from world.json).
  - Mushroom size comes from `mushroomShape()`, trunk width from `wallCoreWidth()` (both from world.json).
- **Tiers are the world's** (world.json `tiers`, the last endless). `defaultPlan(tiers)`, `tierOf(plan, n, tiers)`, `progressForPlatform(plan, n, tiers)`, and `generateClimbPlatforms(plan, tiers, …)` take the list. Generated platforms follow the placement rules, shared by every world (world.json tiers no longer carry `generator` or `introWeights`; the schema rejects them).
- **Saving:** a Vite dev-server route, `POST /__climbs/save` (`vite.config.ts`), writes `game/content/worlds/<world>/climb/<world>-<type>-<id>.json`.
  - It accepts only lowercase names and only an existing world (one with a world.json), refuses an 11th climb of a type, never writes outside `game/content/worlds`, and writes one platform per line. `POST /__worlds/save` writes a world (2026-10-26, above).
- **World selection (2026-10-22):** `worldAccess(worlds, best)` in `worldOrder.ts` sorts by `order` and marks each world open or locked with what opens it (`unlockPlatform`, else `endlessStart(previous)`: the previous world's planned tier sizes + 1). A world is open only if the one before it is. `crossCheck` requires unique orders and `startWorld` first.
  - Selected world key: `one-more-step:selected-world`, value `{"v":1,"world":"<id>"}`. Kept in memory too, so it holds for the session if storage is blocked.
  - The world screen loads each world's first background (2752 × 1536 in The Sprout Trail, ~17 MB of GPU memory each). Fine for a few worlds; many worlds would want the approved downscaling step.
- **Worlds (2026-10-22):** `CLIMBS_PER_WORLD` (10) and `climbFileId(n)` (`climb01` …) live in `climb.ts`; the content test fails a world with more than 10 climbs.
  - `content.ts` keeps an active world: `currentWorld()` is what art, tiers, and effects read; `setActiveWorld(id)` changes it; `allWorlds()` lists them.
  - `ClimbScene.init` makes the climb's world active (a run: the selected world). The World Generator makes the world picked in its panel active (`editorModel.setWorld`); the draft remembers its world, and a draft of a removed world is dropped.
  - The effect atlas is built once per world (`effectAtlas.ts`, keyed by world id).
  - `climbLibrary.ts` loads every climb with `import.meta.glob` and updates in place on hot reload, so saving doesn't reload the editor.
- **Editor draft:** autosaved to `localStorage` (`one-more-step:editor-draft`), so test-play and reloads keep edits.
- **The process (2026-10-25, owner):** `evenPlan(tiers, total)` (`climb.ts`) splits the number of platforms into every world tier, the endless one included (the last takes the remainder), one `auto` range each; `storeEveryOf(plan, tiers, fallback)` is a tier's share for such a plan (it holds the endless tier), else the rules' 200. `editorModel.generateCount(total)` generates it all afresh (`generateClimbPlatforms(..., { storeEvery, reference: plan })`: the plan counts its own floors for the rules, and `PlatformGenerator`'s `storeEvery` puts a store on every multiple), with wallbounces, treats and pushers (`GeneratedClimb.pushers`). `generateRange(below, from, to, seed, rules, reach, storeEvery, walls)` (`generator.ts`) makes floors from..to carrying on from the platforms below; `editorModel.generateRange` puts them in place (a fresh random seed each time), drops the wallbounces, treats and pushers in the old range's height band, moves everything above by the new top's change, places treats for the range, and grows the last tier past the end. `ClimbScene`'s endless generator uses the climb's `storeEveryOf`. Everything is editable (`isEditable`, `isWallEditable`, `isTreatEditable` are true for anything that exists; a new platform goes in by height anywhere and its range grows); the problem list holds errors only (`recheck` filters them). Toolbox `TOOLS`: Standard, Mover (sideways), Temporary, Bounce, Wallbounce, Store, Treat; `typeNameOf(p)` gives the Type name. `RangeModal.ts`: the Range generate window (from, to; it opens on the next hundred after the end), in the panel's toolbox and the play editor's. Saved climbs may now plan the endless tier (the content test accepts any of the world's tiers). Checked (dev server, a copy of the draft): Generate 500 → five tiers of 100, stores on #100–#500, 0 errors, everything editable; Range generate #501–#600 → 600 platforms, the Peak to #600, a store on #600, 0 errors; #250–#270 regenerated kept the floors above joined (0 errors); the Type select switched a platform through all five types; a test-play past #600 had a store on #700. The draft was put back after.
- **Live edit (2026-10-24, owner: "I am like god here"):** the play editor has no Pause or Resume; an edit freezes physics only for the instant of the rebuild (`ClimbScene.setEditing`, which now streams around the pet before resuming). Scrolling or dragging empty space switches on `ClimbScene.setLooking(true)`: the camera is free (`CameraController.update` skips its rise-only bounds while free), the run carries on, the fall-out check is skipped, and `streamToView` builds around both the view and the pet (`stream.update` from the lower of the view's bottom and half a screen under the pet to the higher of the view's top and 0.6 screens over the pet), so scrolling up keeps building the climb (the endless part too). Back to pet calls `setLooking(false)`. Jump here: `ClimbScene.teleportTo(n)` puts the pet on platform n (on its built collision top), ends the combo, and makes the view follow. EDITOR / Esc call `ClimbScene.openEditor`, which the play editor points at an `EditorPanel` (no ☰ button, no first-time open) over the live preview: Go to # / problems → look at that floor, Play from → `scene.restart` with the edited climb, Schematic view → the World Generator view, the helpers → `ClimbScene.setCheats`; a new climb from the model (Generate, another saved climb) rebuilds the level, another world restarts the test-play. Wallbounces (the UI's name for trunks): the selected hand-placed one's top and bottom grab within 16 px (12 screen px in the view) and resize it, at least 150 px tall. The floor readout reads the camera's scroll directly. Checked (dev server, test-play from the start): 12 scrolls went up to #121–#130 with 135 platforms built, physics running and the run still on; Back to pet followed the pet again; EDITOR opened the menu over the running preview; Go to # 300 showed #296–#305; Jump here put the pet on #300, grounded; dragging a wallbounce's bottom end down rebuilt it taller (bottom 440 → 350) while the run carried on. The test edits were undone.
- **Menu modal, properties, resizing (2026-10-24, owner):** the canvas fills the window in the World Generator (the 360 px side-panel layout in `main.css` is gone). `EditorPanel` builds its sections inside a `Modal` (id `editor-panel`, z 30) opened by the `#editor-menu-button` ☰ (top left), and by itself the first time (`one-more-step:editor-menu-seen`); Go to # and the problem list close it before jumping. `PropertiesModal` (id `editor-props`, z 40) shows the selection's settings, re-renders on model changes, closes when the selection goes, and reports `edited` (a test-play reloads the level) and `closed` (a test-play resumes if it paused for it); Play from here only in the view. Double-click: two presses on the same target within 350 ms (`pointer.downTime`), in `EditorScene.onDown` and `PlayEditor.onDown`. Resizing: a selected editable platform's ends grab within 12 screen px in the view (16 px in a test-play); the dragged end snaps to 5 px, stays inside 0–720 and at least 60 px from the other; the view shows an ew-resize cursor over an end and draws cream handles with a green edge. Keys typed in a card are ignored by the view, and Backspace/Delete in a card's field never deletes the selection in a test-play. Checked (dev server): the menu as a modal over the full-width view; double-click on #5 opened its properties without moving it; Esc closed it; dragging #5's right end widened it (608 → 720, the world's edge); in a test-play from #5, double-click on #6 paused the run and opened its properties (no Play button), a width of 260 typed in the modal changed the draft and the live level, closing resumed play, and dragging #6's right end while playing narrowed it (336 → 285). The test edits were undone.
- **Panel (2026-10-24, owner):** the plan editor is gone (`renderPlan` shows Generate, Regenerate all and the hand-editable stretches); the panel and the play editor's bar use the run menu's look (cream #fff6e6 card with a #3f7a5a edge, ink #3f2a1a, rounded green buttons, brown #7a6a55 secondary ones, checkboxes drawn as ON/OFF pills). The play editor's floor readout: a 64 px HUD-font "FLOORS a-b" (the HUD font has no #) at 45% of the screen while scrolling or panning (`ClimbScene.floorsInView`), held 900 ms after the last scroll, then fading over 500 ms. Hide tools / Show tools folds the bar (key `one-more-step:play-editor-open`), keeping a Resume button while paused. Checked: the readout read "FLOORS 147-156" after a scroll from #150; hiding left one button, remembered after a reload; a scroll then added Resume, which resumed play.
- **Test-play pet (2026-10-26):** the Test-play section opens with a Pet row, a button per pet (`allPets()` by `order`, the selected one armed); a click calls `setSelectedPet` (saved under `one-more-step:selected-pet`, the World Builder's own address) and `PanelActions.petChanged`, which the play editor answers with `scene.restart` from `ClimbScene.standingFloor` with the edited climb and the helpers (the run's preload loads the new pet's sheets and ability art). Checked (World Builder dev server): Boba picked and saved; a test-play from #8 as Boba (CARROT, rocket); Choco picked in EDITOR → the test-play restarted on #8 as Choco (QUAKE, wind), the play editor attached.
- **Test-play helpers (2026-10-24):** the panel's Test-play section has four switches (key `one-more-step:editor-cheats`, `{ultimate, mana, doubleJumps, noCollapse}`; a saved `fastPlay` from before 2026-10-25 counts as `ultimate`); `noCollapse` skips `CollapseWave.step`, so nothing collapses (falling and fading platforms are untouched); `EditorScene.playFrom` passes them as `cheats`, and `ClimbScene.applyCheats()` (each running frame, after the pause early return and before input is gated, only with `playtest`) refills mana to the max, double-jump charges to the cap, and the ultimate's meter whenever it is charging (`UltimateMeter.add(room)`, popping ULTIMATE READY!). Checked 2026-10-25: a test-play from the World Builder started with the ultimate ready. Checked: QUAKE spent 5 mana and it was back at 100; two double jumps used and back at 25; fast play ready at the start and again right after its dizzy spell.
- **Test-play:** `ClimbScene` accepts `{ climb, startAt, playtest: true }`: it plays that climb from platform `startAt`, keeps it on retry, saves no best, and opens the World Builder's menu on Esc (`openEditor`, set by the play editor; nothing without one). The World Builder registers only `BuilderScene` and `ClimbScene`.
- **Start screen, world editor, live editor (2026-10-26, owner):** `BuilderScene` draws a DOM card (the editor cards' look) listing `allWorlds()`, each with `climbsFor(world, 'atlas' | 'endless')` as buttons, + New climb per type (disabled at 10), Edit world, + New world, and Continue (the draft). Opening a climb: `editorModel.setWorld` + `open` (or `newClimb(type)`, which generates 1000), then `ClimbScene` with `{ climb, startAt: 0, playtest: true, attach: attachPlayEditor, cheats }`. The play editor's bar starts with a gold **☰ MENU** (`ClimbScene.openEditor`), and the dev button reads ☰ MENU (Esc) on gold; the menu (`EditorPanel`) lost the toolbox and the error list and gained ◂ Worlds & climbs (start `BuilderScene`) and ✎ Edit world. Toolbox additions: Side anchor (`anchor`: snapped flush to the nearer edge by `anchorSpan`, the edge following a drag), Text (dragged by its box; properties: words, font, colour, size, angle, x, height), ⚡ Hazard ranges (`HazardRangeModal`: from / to rows per kind, `editorModel.setRanges`, the live climb reloaded). `WorldEditor` reads the raw world.json files (`import.meta.glob` of `game/content/worlds/*/world.json`; a new world copies the start world's with an empty unique name and the next order), renders every asset entry as an image `<select>` over `assetPaths()` (grouped by folder) plus its plain fields, measures on pick (`measure.ts`: frames by empty-column runs ≥ 8 px wide, keeping shared rows when the old frames shared them; `bbox` / `box`; `walkableTop` = the first row covering 60% of the box, `surfaceX` 8 px under it), and on save checks the unique name, a free name for a new world, a name, a free order with the start world lowest, then `validateWorld`, and POSTs to `/__worlds/save` (safe name, version 2, writes `game/content/worlds/<id>/world.json` indented with number lists on one line, which round-trips the existing file byte for byte; a new folder is reported to Vite's watcher so the content glob picks it up and the page reloads). Checked (World Builder dev server, 482 px pane): the start screen; Edit world opened The Sprout Trail; ↻ Measure gave 8 atlas frames, 6 bouncy and 6 bee frames, the side anchor's box `141, 529, 1945, 1475` and top 920, the standard platform's box and top 645 (647 in the audit); an unchanged save rewrote world.json identically; validation messages for a missing or taken unique name and a missing name; + New world "zz-test" saved, the page reloaded with it listed, + New atlas climb opened its live editor with 1000 platforms (the test world deleted after); in the live editor ☰ MENU, Hide/Show tools, the new toolbox, Hazard ranges (a chaser range added, made endless, removed: the live climb followed), a text placed and dragged (448, 535 → 300, 385) then deleted, ◂ Worlds & climbs back to the start screen.
- **Live editor and world editor, round 2 (owner, 2026-10-27):** the canvas dev buttons are gone from a test-play (`ClimbScene` adds none with `playtest`; Esc and R still work), and the toolbox row reads ☰ MENU, ↺ Restart (`ClimbScene.restartTestPlay`), Hide tools. Hide tools also puts the armed type down (`setTool(null)`). A click on empty space clears the selection (and drags to look around). Treats are picked (within 26 px of their centre, before platforms) and dragged like texts (`updateTreat`, snapped to 5 px). ⇄ Replace (with a platform selected) opens a row of the platform types: `editorModel.replaceType(index, type)` applies `typePatch` (shared with the properties' Type), keeping the height, centre and floor number (a side anchor still snaps to its edge). Generate draws a new seed every time (`generateCount(total, true)`; the same seed made the same floors, so it looked like nothing happened), closes the menu and puts the pet back on its floor number; the menu re-renders on open and on model changes (its seed and size were stale). Typing: while an input, textarea or select has focus, the game's `KeyboardManager` is disabled (checked on focus changes and every frame), so A W S D X F, Space and the R, P, S, N shortcuts reach the field (Phaser's key capture called `preventDefault` on unmodified presses only, which is why Shift + letter got through). World editor: Platforms come before Stages; every asset shows a preview (its first frame or measured box, or the whole image, on a checkerboard; stage backgrounds too); a stage's ✕ sits at its top right in grey; each stage has Platforms and Dangers chips (below). Checked (World Builder dev server, 1280 × 900): toolbar text; 0 canvas dev buttons; Standard armed → Hide tools → none armed; #1 replaced standard → temporary at h 140, x 328.5, the live level a leaf; an empty click → "Nothing selected"; a treat dragged 393, 3855 → 450, 3900; Generate changed the floors, closed the menu, the live stream matched; "awsdx AWSDX rfpn" typed in a text's field with the pet not moving, the keyboard back on after; Restart restarted the test-play with the toolbar.
- **Stage lists (owner, 2026-10-27; `shared/src/levels/stageAllow.ts`):** world.json stages may carry `platforms` (any of `moving`, `bouncy`, `temporary`, `wallbounce`, `falling`, `fading`) and `dangers` (`punisher`, `chaser`, `pusher-blocker`), validated (known names, each once); `normalizeWorld` puts them on the tier as `allow`. Missing = the usual rules (The Sprout Trail has none, so its climbs generate as before; the generator draws the same random numbers without lists). With a list, `typeStart(stage, kind, usualFrom)` is Infinity for a kind it leaves out, else its usual floor if that is at most the stage's last floor, else the stage's first (a danger that never comes by itself, the bees, also from the stage's first). `stageAt(plan, tiers)` gives a floor's `{ allow, from, to }` (past the plan: the endless stage, to Infinity); `generateClimbPlatforms` gives each range its tier's stage in the reference plan's numbering. `PlatformGenerator` (`stage` option): a kind opens at the latest `platformStart` of what it needs (`KIND_NEEDS`: a leaf `temporary`, movers `moving`, a mushroom `bouncy`, a mushroom on a mover both); falling and fading from their `platformStart`, at the chance of their own first floor when brought earlier; a wall-bounce gate's weight is 0 before `platformStart(…, 'wallbounce', 0)`; pushers from `typeStart(…, 'pusher-blocker', 1000)`. In the run, `dangerActive(stage, kind, floor, climbRanges, usualFrom)` decides the storm (usual from `STORM_CLOUD.from`) and the bees (usual: never): a climb's own ranges for that danger decide alone; `StormScheduler` and `ChaserScheduler` take it as `activeAt`, and the storm also only targets platforms where it is active. The world editor starts each stage's chips from the usual rules over the stage's default floors (`usualStart`: the unlocks, gates' `fromFloor`, the hazards' `from`, `STORM_CLOUD.from`, the pushers' `from`), shows the floor each starts at, and keeps a list in the file only while it differs from that. `tests/stageAllow.test.ts` (6 tests: no lists, validation, starts in and out of a stage, the schedulers' rule, empty lists, fading brought into stage 1, leaves only in stage 2, no pushers where left out).
- **Atlas and endless climbs (2026-10-26):** climbs carry `type` (`atlas` | `endless`, missing = endless), saved as `<world>-<type>-<id>.json` (`climbFileName`), up to 10 per type (the save route and the content test). World selection's ATLAS / ENDLESS start `ClimbScene` with `{ mode }`; ENDLESS is dimmed until `hasAtlas(world)`. An atlas run picks an atlas climb, has no endless generator, shows the atlas (sheet frame `display`, baked once at 360 px tall, drawn 96 px tall `hoverPx` 90 above the last platform, bobbing 10 px over 1.4 s, depth 4.7) and, when the pet comes within 70 px of it, ends the run (physics paused), marks it found (`one-more-step:atlases`, `{"v":1,"worlds":[...]}`; not in a test-play), plays `Pet.celebrate()` (the pet's extra atlas, `celebrate` once), flies the book to the pet, and after 1.6 s shows `AtlasFoundPanel` (OPEN / CLOSE). `AtlasBook` plays the `open` frames (12 fps), then the directory (Story, Characters as Coming soon; Platforms, Store, Interactive ambients, Dangers from `WorldContent.info`), pages shrinking their text to fit (×1, .88, .76, .66), and closes by playing them back; closing leaves for world selection (a test-play restarts). Records (best platform and line, badge, combo and time records) are kept only in endless runs (TEMPORARY). The pause menu adds OPEN ATLAS once found.
- **world.json version 2 (2026-10-26):** `validateWorld` checks the file's own shape (`checkWorldFile`: unique name, names, ambient and danger lists with their assets, stage indexes, platform keys from `WORLD_PLATFORM_KEYS`) and then `normalizeWorld` turns it into the earlier `WorldContent` (stages → tiers, `platform` → `platforms` plus `pusher` and `sideAnchor`, `falling`/`floating`/`effects` → effect roles, `punisher` → `storm`, `chaser`, `atlas`, `tints` → `stages`, names and descriptions → `info`), so the rest of the game reads what it did before. Only the first entry of each list plays (TEMPORARY).
- **Pet screens (2026-10-26):** pet.json sheets `selection` and `celebration` with animations `select` (loop, 6 fps) and `celebrate` (once, 9 fps), cut into a second atlas per pet (`<pet>-extra-atlas`, `extraFrameRefs`); `PetSelectScene` plays `select` (idle without one), since 2026-10-27 (owner) only on the selected card: the others hold the animation's first pose (`play` then `anims.pause()`), switching on each pick. Checked (game dev server): Choco playing and Boba still at selection-1; after picking Boba, Boba playing and Choco back on selection-1.
- **Atlas pictures (owner, 2026-10-27; `ui/atlasPreviews.ts`, `RUN.atlas.preview*`):** every entry of the Platforms, Store, Interactive ambients and Dangers pages has a picture left of its words: the world's own art (a platform's measured box, the mushroom's and leaf's first frame, the stall open, the side anchor, the item icons, the falling and floating first frames, the storm's, bee's first frame, the pusher arm). The first time a book opens, the sheets not in memory are loaded at runtime (`scene.load.start()`), each entry baked 160 px tall (`atlas-preview:<world>:<page>:<key>`) and the reloaded sheets freed; a page already showing redraws when they are ready. The ultimate's store card draws the pet's ultimate icon (`drawUltimateIcon`) on a green disc. Drawn in a 120 × 84 slot, the words wrapped beside it, shrinking with the page. Checked (game dev server, 375 × 812): all four pages with their pictures, nothing overflowing BACK.
- **World selection tiles (owner, 2026-10-27; `OPENING.worldSelect.modeTile`, temporary look):** the ATLAS and ENDLESS buttons became two 300 × 330 tiles side by side at the bottom (scaled to fit the width), rebuilt for the selected world: ATLAS the first stage's background with a pulsing glow and the atlas book bobbing (its `display` pose, or the last `open` pose once found), "Climb {n} floors to find the book" (the first atlas climb's length) or "Found! Play the intro again" with a gold or cream edge; ENDLESS the last stage's background with seven sparkles rising and ∞ and the best floor ("BEST 412", or "Climb forever"), or, before the atlas, greyed with a padlock drawn in code and "Find the atlas first" (a tap shakes it and pulses ATLAS). Every world's atlas sheet is baked on entering the screen (`prepareAtlasArt(scene, world)`, shared with the run's key). The world cards fill the space between the title and the tiles. Checked (game dev server, 375 × 812): both states, the locked nudge, and ENDLESS starting an endless run.
- **Chaser bees (2026-10-26; `CHASER`, `levels/chaser.ts`, `effects/ChaserBees.ts`):** `ChaserScheduler` runs only inside the climb's `chaser` ranges (`inRanges`): a bee every 3.5–7 s while fewer than 2 are live; `chaserSpeed` = 150 + 0.12 × floor px/s, at most 340. A bee spawns just off the view's top or side, steers toward the pet's body (turn 2.4 rad/s), lives 9 s, and stings within 26 px: `Pet.stun(1000)`, `ManaPool.drain(15)`, a yellow flicker and `STUNG! -15 mana`, then it flies off at 420 px/s. Art: world.json `chaser` (six frames, 14 fps), baked 200 px tall, drawn 70 px wide at depth 5.4, mirrored by direction. Checked (game dev server): a bee spawned in a range, stung, mana 100 → 85.
- **Storm ranges (2026-10-26):** `StormScheduler(timing, rng, ranges?)`: with ranges, it waits (retrying) while the floor stood on is outside them; without, from #800 as before. `reloadClimb` recreates both schedulers so edited ranges apply at once.
- **Side anchors (2026-10-26; `SIDE_ANCHOR`, `levels/sideAnchor.ts`):** a standard platform with `anchor: 'left' | 'right'`, drawn with world.json `platform.side-anchor` (`addSideAnchorArt`, flipped for the right) on the surface `anchorSpan` gives (the art's walkable stretch flush with the edge). Each landing rolls `spitFor`: ultimate 10% (an `UltimateOrb` 150 px above the platform, rising 90 px, lasting 5 s, caught within 40 px: `UltimateMeter.add(10)`, `+10 ultimate`), falling 30% or floating 25% (`AmbientLife.spawnAt`, 110 px beside the pet), else `nothing here` in the HUD font under the platform for 2 s, fading 0.4 s. Checked by forced rolls: each outcome showed.
- **Climb texts (2026-10-26; `ClimbTexts.ts`, `textFonts.ts`):** `texts: [{ text, x, h, size, angle, font, color }]`; Phaser Text at depth 1.6 (behind the platforms), redrawn once its font has loaded (`document.fonts`). Fonts load at startup in both apps.
- **Editor layout:** the game canvas keeps at least 320 px of width beside the 360 px panel (`game/src/styles/main.css`). On narrower windows the canvas shrank to about 15 px and WebGL failed with "Framebuffer status: Incomplete Attachment".
- **Checker rules from the full climb test (2026-10-22):** mushroom caps count in hop arcs; a leaf → mover pair is an error when the mover is out of reach anywhere on its path. The generator never puts a mover after a leaf or a mover.
- **Trunks in the way (2026-10-22):** `trunkConflicts()` in `reach.ts` warns when a trunk's solid body (`trunkBox()`) overlaps a reachable hop's swept box.
  - The box is `HopArc.span` (the corridor without the overshoot margin), from 4 px above the take-off up to `peakH + bodyHeight`.
  - Trunk geometry comes in through `ReachParams.trunkCorePerHeight` / `trunkTopInsetPerHeight` (`wallShape()` in `WallBounceSurface.ts`, from world.json), so `reach.ts` stays free of Phaser.
  - Hops already flagged as needing the wall bounce are skipped.
- **Gates in the checker (2026-10-23):** `checkClimb(climb, p, gates)` checks a hop onto a `gate` platform with that gate's reach (`climbReach()` in the editor) instead of the normal jump, and skips its arc and trunk checks; an unreachable gate is an error. A wall gate is a warning ("is a wall-bounce gate: test it by playing").
- **Generation speed:** about 0.1 s for a full 999-platform climb on a desktop dev machine.
- **Free editing in manual ranges (owner, 2026-10-22; `editorModel.ts`):**
  - Toolbox types: standard, leaf, mover ↔, mover ↕, mushroom, trunk. `addAt(tool, x, h)` finds the manual range whose height span holds h and inserts the platform in height order. `removePlatform` deletes (a range keeps at least one), and `settle` re-sorts a range by height after a move.
  - Each add or delete grows or shrinks its range and shifts every later range and tier (`shiftPlan`), then records the plan as generated, so Generate keeps the edited range.
  - Edits need the platforms to match the plan (generate first after a plan change).
- **Regenerating with edits:**
  - Each range's random stream is seeded by its position in the plan (`rangeSeed(seed, tierIndex, rangeIndex)`), not its numbers. A kept manual range is matched by tier and position (same size).
  - The kept range moves with the platform below it, and the editor moves trunks in that range's height band by the same amount (`onKept`), so ranges stay joined.
  - The generated range directly after an edited one is regenerated from its new start. This changes what Generate makes for every climb compared with before; saved climbs are unchanged until regenerated.
- **Numbers:** the schematic labels every platform in view from zoom 0.12 up (every 5th further out). Test-play tags every platform with its number (`ClimbStream` option `showNumbers`).
- **In-play editing (`PlayEditor.ts`):** `EditorScene.playFrom` passes `attach: attachPlayEditor` in the scene data, so the editor code never enters the game build. Since 2026-10-24 the toolbox, Delete, Pause (E) and Back to pet #N are always shown; the editor pauses the run by itself (`pausedBy`: `drag` for one drag, placement or delete, resumed straight after; `scroll` on a wheel turn, resumed by Back to pet; `held` by Pause (E)). Presses on the control buttons are left to play (`ClimbScene.touchHit`); empty-space panning works only while paused. Back to pet uses `ClimbScene.lookAtPet()` (the camera stays free) after Pause, or resumes after a scroll; its label follows `ClimbScene.standingFloor`. Checked (dev server, test-play from #8): dragging #11 with the run playing moved it in the draft and the live level and play carried on; a wheel scroll paused and moved the view 500 px, Back to pet returned it exactly and play resumed; after Pause (E), Back to pet kept it paused with the view on the pet; Leaf + a click in empty space placed #11 leaf while playing; the label went #8 → #9 when the pet landed on #9. The test edits were undone afterwards.
  - `ClimbScene.setEditing(true)` pauses physics and the run and frees the camera (`CameraController.setFree`).
  - The play editor works on `editorModel` (draft-saved) and calls `ClimbScene.reloadClimb(climb)` after each change. That rebuilds the stream around the paused pet; retries use the edited climb.
  - Resuming snaps the camera back to the pet and carries on.

### Run loop: game over, retry, and rewards (Confirmed 2026-10-21, endless 2026-10-22; GAME_DESIGN §2; implemented in `ClimbScene`, Milestones 9b and 9c)
- As built:
  - `ClimbScene` picks a random climb from `climbsFor(currentWorld().id)` (falling back to a freshly generated one if none is saved) and creates a `RunState`, a `RunHud`, and a rise-only `CameraController`.
  - World y = 3,000,000 − h, so heights of any size stay positive and the camera's bounds never need to move the world.
  - Rise-only mode pulls the camera bounds' bottom up to the view's bottom edge every frame.
  - `ClimbStream` keeps only platforms between 500 px below the view and 700 px above it (temporary, `STREAM`). About 20–27 platforms are live at a time. When fewer than 40 platforms remain unbuilt, it asks the scene's `generateEndless` for 50 more after the last 20 (`endlessChunk` in `generator.ts`): a `PlatformGenerator` made once per run with a random seed and the played pet's reach (the random run's own generator in `?random`), so the Peak's gates and trunks follow the placement rules. The stream keeps its own copy of the climb's trunks and adds the Peak's, so the saved climb is never changed.
  - Each frame the scene feeds the run the platform number stood on (`stream.standingNumber()`, mushroom tops included), ends it on fall-out, pauses physics, saves a new best, and arms a one-tap `scene.restart`.
  - Best platform key: `one-more-step:best-platform`, value `{"v":2,"worlds":{"<world id>":<int 1…10,000,000>}}` since 2026-10-22 (worlds). A version 1 value (`{"v":1,"platform":n}`) is read as `startWorld`'s best and rewritten as version 2 on the next save. The old `one-more-step:best-height` key is no longer read.
  - `ClimbScene.init` makes the selected world active (`getSelectedWorld()`); a test-play uses its climb's world. Retries (`scene.restart` with the same data) stay in that world.
  - Backgrounds: `progressForPlatform(plan, n, tiers)` maps platform numbers onto the tiers' blend points (see "Backgrounds" in §3).
- Temporary values and copy (`RUN` in `runConfig.ts`):
  - Fall-out at the screen's bottom edge (`fallOutMargin` 0), no downward allowance. A short drop onto a platform still on screen doesn't end the run.
  - The game-over panel appears 350 ms after the fall; taps are ignored for 300 ms after it appears, so a jump tap can't skip it.
  - The panel shows `GAME OVER`, `PLATFORM n`, `BEST n`, `NEW BEST!` when beaten, `TIME` and `LONGEST RUN`, `COMBO` and `BEST COMBO` (a new record in gold), `REACHED: <tier>`, `TREATS +n`, and `TAP TO RETRY` (Confirmed); the rest of the wording and the look are temporary.
  - Timer and combo (2026-10-23): `ClimbScene` sets `runStartedAt` on the first frame with a move or a jump press (null until then; the timer shows 0:00.0) and redraws the timer when its tenths change, before the store/edit early return so it keeps counting with the store open. The floor counter shows `RunState.platform`. `FloorCombo.land(floor, from)` runs on each landing (`floor` = the platform number, 0 on the starting ground, null on a trunk top; `from` = the floor last stood on), `update(dtMs, grounded)` every frame. `RUN.combo`: `windowMs` 1000, `showFrom` 2, `treatEvery` 50, `treats` 1 (`FloorCombo` reports `rewards` on each extending landing; the scene adds the treats with `gainTreats`). During a combo the scene passes `Pet.setComboTurn(comboTurnMultiplier(floors, COMBO_AIR_TURN))` each frame (0 with no combo): a mid-air turn keeps momentum and its chain (`updateMomentum` flips the direction instead of resetting), and reversing steers at that multiple of `airAcceleration`. `COMBO_AIR_TURN` (`petConfig.ts`): `startMultiplier` 1.5, rising evenly to `maxMultiplier` 3 at `maxAtFloors` 50, then capped (temporary). Records key `one-more-step:run-records`, value `{"v":1,"worlds":{"<id>":{"combo":n,"timeMs":n}}}`, folded in at game over (`recordRun`), never in test-play.
  - The best line is a dashed white line with a dark outline, labelled `BEST`, at the record platform's height from before the run.
  - A tier banner shows the tier's name near the top for about 1.9 s (250 ms fade in, 1.4 s hold, 250 ms fade out) the first time a run stands in a tier. The run's starting tier gets no banner.
- **Treats, skills, double jump (2026-10-23):**
  - `Pet.move()` records what happened in the frame (`pet.events`: a ground jump with its chain place, a landing with whether its air time began with a momentum jump, a skill). `ClimbScene.applyAbilities()` settles the landing first (`DoubleJumpCharges.landing(rose)`, rose = a different platform and higher than the take-off the scene recorded), then the jump (`groundJump()`, recording the take-off), takes the skill's mana if one fired, plays skill effects, and handles a midair JUMP (`charges.canUse(pet.airborneForAction)` → `pet.doubleJump()` → `charges.use`). It then updates JUMP's colour, the skill button, and the counter.
  - `pet.airborneForAction` is false on the ground, on the frame the pet leaves it (a coyote JUMP is a normal jump), on a wall, and on the frame of a mushroom or wall-bounce launch (`forcedAt`), so a double jump can't fire there.
  - Mana gate: before `pet.move()`, a skill press the pet could fire but mana can't pay for is cleared (`intent.skillPressed = false`) and the HUD flashes NO MANA, so the skill never fires and nothing is taken. Playground rooms have no mana: skills are free there.
  - Skills live in `Pet` (pet.json `skill`): on the skill input (`intent.skillPressed`) when `skillUsable` (`skillReady`: not used this air time; airborne for the whole frame; off walls; not on a launch frame; not during a wall bounce's push), the skill's own `fire` (its module, `pets/<id>/skills.ts`). `applyAbilities()` skips the double jump on a frame a skill fired.
  - `TreatField` keeps the run's treats (the climb's, plus Peak treats placed as chunks appear), draws those within 500 px below / 700 px above the view, and collects a treat when its circle touches the pet's body. Collected keys (`x,h`) are kept by the scene, so rebuilding the level while editing a test-play doesn't bring them back.
  - Treat balance key: `one-more-step:treats`, value `{"v":1,"total":<int>}`, saved on every pickup (`addTreats`), also kept in memory for the session. Not saved in test-play.
  - Climb files gain an optional `treats` list (`{x, h, hand?}`), written one per line by the save route. `hand` marks a hand-placed treat, which Generate keeps.
  - Treat art: `game/content/game.json` `items.treat` (six measured frames of `assets/item/treats.png`), baked to 96 px cells and played as `item:treat-spin`, each treat starting at its own point.
- **Store platforms (2026-10-23):**
  - Climb platforms may carry `store: true` (a plain standard platform). Since 2026-10-24 (owner) `PlatformGenerator.generate` places a store (`store()`: 220–240 px wide, plain, an easy hop) on every floor divisible by `PLACEMENT.rules.stores.everyFloors` (200), in auto ranges, manual drafts, the Peak (`endlessChunk`) and the random run alike; the tier-opening stores and `markTierStores()` are gone. A store takes a breather's place on every 200th floor. Kept hand-made ranges are left as they are. Checked: 5 generated climbs and the random run have stores at exactly #200, #400, #600, #800, the Peak at #1000 (unit tests). The save route writes the flag like any field.
  - `ClimbStream` stands a `StoreStall` on each store platform it builds (only when the world has `platforms.store` and `store`), `storeUnderPet()` gives the store the grounded pet stands on, and `setOpenStore(n)` opens that stall and closes the rest each frame.
  - `ClimbScene` shows SHOP while `storeUnderPet()` isn't null. Opening pauses physics and returns from `update()` after `controls.update()`, like editing, so presses made meanwhile are read and dropped. `buy()` checks `buyItem()`, takes the treats (`spendTreats`, or the test-play copy `playtestTreats`), then restores mana or charges (capacity: the current tier's `doubleJump.capacity` × 5).
  - World Generator: a Store tool (a 220 px store platform in a manual range), a Store box on a selected standard platform, and a hut drawn on store platforms in the schematic.
- **Run state:** a small module owns this run's platform number, the furthest tier, and the run status (running / over). It reads physics and level data only, never sprites, and scenes don't keep their own copies.
- **Camera:** in run mode it only rises. Its lowest edge is the fall-out line: when the pet's body drops entirely below it, the run ends. The check runs in game logic, not in the camera or the art.
- **Game over:** an overlay (or small scene) appears within 1 s with the platform number, best, tier, and `TAP TO RETRY`. Copy lives in configuration, like the home screen's.
- **Retry:** rebuild the gameplay scene from level data (e.g. `scene.restart`), so leaves, movers and mushrooms all start fresh. No asset reloads: textures and pet atlases stay cached, which keeps the retry under a second.
- **Best platform:** stored like the selected pet, under one namespaced `localStorage` key with a version field, validated on read. Missing, invalid or blocked storage means "no record" and never a crash. The best line and the game-over screen both read it from this one module.
- **Tier banners:** shown when run state first records a new furthest tier, using the tier names from the world's world.json. They are purely visual and never affect physics or input.
- **Completion:** none; the run is endless (2026-10-22).
- Keep tuning values (fall-out margin, banner timing, game-over delay) in configuration.

## 8. Physics and Collision

Use Phaser's supported 2D physics approach suitable for a simple platformer. If Arcade Physics is selected, verify its behavior for the chosen collision and moving-platform needs; do not assume it handles every platformer interaction automatically.

Requirements:
- Configure gravity, world bounds, collision categories/groups, and body sizes explicitly.
- Align the pet's collision body to the visible character, not necessarily the full transparent sprite canvas.
- Keep platform collision tops aligned with the visible walkable surfaces.
- Avoid treating the entire transparent canvas of an image as solid.
- Use overlap/collision callbacks for special landing effects, with guards against repeated triggers.
- Make all major movement and platform timing values configurable.
- Test edge cases: landing on platform edges, brushing a wall, leaving a platform, simultaneous direction+jump input, and rapid repeated collisions.

Jump assists: coyote time is on (Confirmed 2026-10-21); the jump buffer is built but off until approved (Recommended). Both are switches in `JUMP_ASSIST` and the tuning panel.

## 9. Bouncy Platform Implementation

Asset: `assets/world/the-sprout-trail/platform/platform-bouncy.png`

Expected design intent: six frames showing rest → compression → deeper compression → maximum squash → rebound → restored pose.

Implementation guidance:
1. Inspect the image and confirm the actual sprite-sheet layout.
2. Register the verified frames as an animation.
3. Detect a valid top landing rather than any arbitrary overlap.
4. Trigger the animation and apply the stronger upward launch impulse.
5. Prevent retriggering during the same contact.
6. Restore the resting visual state after the animation.
7. Keep bounce strength, animation frame rate, and any optional horizontal impulse configurable.
8. Ensure the collision surface stays predictable while the visual sprite deforms.

The animation should not be responsible for applying multiple physics impulses unless that timing is an explicit, tested design decision. Prefer one controlled bounce event per valid landing.

## 10. Temporary Leaf Implementation

Asset: `assets/world/the-sprout-trail/platform/platform-temporary.png`

Expected design intent: six frames showing a stable leaf, initial bend, warning shake, intense shake, collapse, and disappearing pose.

Use a separate state machine for gameplay behavior. Suggested states:

- `AVAILABLE`: leaf can support the pet.
- `BENDING`: landing has triggered the timer and initial deformation.
- `WARNING_SHAKE`: visibly warns the player that the platform is about to collapse.
- `COLLAPSING`: plays the collapse animation.
- `GONE`: platform no longer renders and cannot collide.

If respawn is approved later, add explicit respawn states rather than assuming it.

Implementation requirements:
- Start the timer on landing, not on scene creation.
- Use configurable timing values for bend, warning shake, collapse, and collision disable.
- Provide a clear warning period that is readable on a phone.
- Disable collision at the intended point in the collapse sequence; avoid invisible platforms that still support the player.
- Avoid a pet being stranded by disabling collision while it is still standing without a deliberate design for that transition.
- Ensure animation state and platform state cannot become inconsistent.
- Verify the actual sprite frame layout before registration.
- Decide whether the platform disappears permanently or respawns before implementing either behavior.

## 11. Moving Platforms

Asset: `assets/world/the-sprout-trail/platform/platform-moving.png`

- Movement must be implemented in game logic.
- Support configurable horizontal or vertical paths.
- Configure path limits, speed, direction, and optional pauses.
- Test that the pet can stand on and move with the platform without jitter or slipping.
- Reuse the same artwork for stationary and moving instances when appropriate.

## 12. Pet Animation

Each pet has `idle`, `walk`, `midair`, `wallgrab`, and `tricks` sheets. Their measured layouts are in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md), and the game reads them from the pet's `pet.json`.

Animation selection should reflect actual gameplay state:
- Idle when not moving and grounded.
- Walk when moving horizontally and grounded.
- Midair while jumping or falling, subject to the available frames.
- Tricks on momentum jumps (approved 2026-10-22): frames 1–5 while rising, `air` anchor like midair.

Avoid rapid animation flicker when the pet switches between grounded and airborne states. Use stable state transitions and tune animation speed based on the real frame layout.

Implementation (Milestone 2):
- **Frames:** cut from explicit source rectangles (the pet.json `sheets`, read by `petSheets.ts`), never grid-sliced. A frame that overlaps a neighbour's rectangle keeps its largest blob plus any interior blobs; blobs touching the cut edge (intrusions from the neighbour) are cleared.
- **Alignment:** frames are packed into one canvas atlas per pet, in equal cells around a shared foot anchor, so every frame uses the same origin and swapping frames cannot shift the pet.
  - Ground sheets (idle, walk) anchor on the sheet's lowest frame bottom, which keeps authored hops and bobs.
  - Midair frames are centred where the standing pose's centre would be.
  - Cells are horizontally symmetric, so `flipX` mirrors in place for leftward movement (all art faces right).
- **Resolution:** the atlas is drawn at 2× on-screen size (capped at 2048 px per side) and the sprite is scaled by 0.5.
- **Physics separation:** the pet's body is an invisible zone with a fixed 72 × 116 Arcade body shared by every pet. The sprite is positioned on the body's bottom-centre each frame. Animation state comes from `selectPetAnimState(grounded, vx, vy)`; a jump counts as airborne on the frame it starts.

## 13. Responsive Canvas and Touch Input

- Design for portrait mobile first (**Confirmed**, 2026-10-21), even though the world backgrounds are landscape; how backgrounds map to the portrait view is decided with the camera.
- Keep the game canvas responsive to viewport changes and device pixel ratio.
- Preserve aspect ratio or use a deliberate scaling strategy so important gameplay remains visible.
- Keep touch controls reachable and large enough for reliable use.
- Ensure the controls do not cover the next landing surface or pet.
- Support simultaneous movement and jump inputs.
- Test touch release, pointer cancellation, rapid taps, and switching between buttons.
- Provide keyboard controls for desktop development if practical.

The logical resolution and scaling mode are Open; temporary: 720 × 1280 with `EXPAND` (§3).

Full-screen opening artwork (`welcome-splash.jpg`, `welcome-home.jpg`):
- Scale to cover the viewport while preserving aspect ratio; never stretch. Accept edge cropping on unusual aspect ratios, but check that the climbing route stays visible.
- Position the home-screen logo and start prompt relative to the image's empty interface space (measured during the asset audit; see [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md)) and inside device safe areas, so they do not cover the tree's platform route.
- Test on several portrait aspect ratios (e.g., tall modern phones and older 16:9 devices).

## 14. Performance and Reliability

- Load assets once through the scene/preload system.
- Avoid unnecessary per-frame object creation.
- Reuse platform and background instances where appropriate.
- Keep parallax layers and decorative elements lightweight.
- Clean up timers, listeners, and scene-owned objects when a scene shuts down.
- Test on a representative mobile browser early rather than waiting until the end.
- Avoid adding backend services: this MVP does not currently require accounts, networking, or cloud persistence.

## 15. PWA and Native Packaging

First target a working browser build. Add PWA behavior when the core gameplay and asset loading are stable. Consider Capacitor only when there is a clear need for app-store distribution or native APIs.

Before packaging:
- Verify asset paths in the production build.
- Verify portrait/landscape handling and safe areas.
- Test touch behavior on actual mobile devices.
- Check performance, loading time, and memory use.
- Confirm offline requirements and caching behavior.
- Avoid assuming browser and packaged-app behavior are identical.

## 16. Testing Strategy

Minimum tests/manual checks:
- Project installs, runs locally, and builds successfully.
- All assets load without missing-file errors.
- Every pet can be selected and uses the same physics; its signature skill (pet.json) applies and the shared treat balance and double-jump rules are unchanged by switching.
- Treats: pickup updates the balance at once, it survives reloads and retries, and one treat can't be collected twice in a run.
- Double jump: start charges and capacity from config, 5 charges per double jump, only in the air, a qualifying chain earns a charge, a chain that used a double jump earns nothing, the cap holds (unit tests cover the rules).
- Idle, walking, and midair animations switch correctly.
- Pet can walk, jump, land, and fall predictably.
- Standard platforms have reliable collision.
- Bouncy platforms trigger exactly one controlled bounce per valid landing.
- Temporary leaves bend, warn, collapse, and stop colliding at the correct time.
- Moving platforms carry the pet reliably.
- Wall-bounce surfaces produce the intended response without repeated accidental triggers.
- Background tiers transition in the correct order.
- Touch controls handle simultaneous input and cancellation.
- The game remains readable and responsive on mobile.
- Splash and home backgrounds scale without distortion; the title and start prompt are application-rendered, readable, and inside safe areas.
- The start interaction leads to the approved next screen.
- The selected pet is restored after a reload and pre-selected when the selection interface opens.
- Missing, invalid, or unavailable storage falls back safely (unit-test the pet-selection, world-selection and best-platform storage).
- Worlds: with two or more, world selection appears after pet selection; locked worlds can't be picked; the choice survives a reload; a run plays the selected world.
- Run loop:
  - A fall below the screen ends the run every time, and only then.
  - Retry takes one tap and under ~1 s, and rebuilds every platform.
  - The best platform (per world) survives a reload, and bad storage falls back safely.
  - Each tier banner shows once per run.
  - Past the climb's last platform the run continues into the generated endless tier.

## 17. Technical Decisions to Record

Record these in the repository documentation once agreed:
- Final engine and physics system.
- Logical canvas size, orientation, and scaling strategy.
- Movement values and jump rules.
- Wall-bounce behavior and tuning.
- Bouncy-platform impulse and timing.
- Temporary-leaf timer, warning duration, collision timing, and respawn policy.
- Moving-platform path configuration.
- Sprite-sheet frame layouts and animation rates.
- Background transition thresholds and parallax rates.
- Browser support and packaging plan.
- Splash-to-home transition and timing. *(Recorded 2026-10-21: ~2.5 s or a tap, then a 400 ms fade.)*
- Rendering approach for the home-screen title and start prompt and font choice. *(Recorded: the title is the logo image; the prompt is Phaser text in a temporary system font.)*
- Pet-selection placement in the scene flow and the initial default pet. *(Recorded 2026-10-22: its own scene between home and the run; default Choco.)*
- Local storage key and format for the selected pet. *(Recorded 2026-10-22: `one-more-step:selected-pet`, value `{"v":1,"pet":"<pet id>"}`.)*
- World selection (2026-10-22). *(Recorded: its own scene after pet selection, skipped with one world until 2026-10-24, always shown since; selected world key `one-more-step:selected-world`, value `{"v":1,"world":"<id>"}`; unlock order from world.json `order`.)*
- Run loop (Confirmed 2026-10-21): camera only rises during a run; fall off the screen = game over; one-tap retry rebuilds the level; best saved locally; tier banners. Revised 2026-10-22: endless, scored by platform number, no completion. *(Recorded: best platform key `one-more-step:best-platform`, value `{"v":2,"worlds":{"<id>":n}}` (was `{"v":1,"platform":n}`); fall-out at the screen's bottom edge; score = highest platform number stood on.)*

## 18. Claude Code Instructions

1. Read `GAME_DESIGN.md`, `TECH_STACK.md`, and `DEVELOPMENT_PLAN.md`.
2. Inspect the existing repository and tooling before modifying anything.
3. Inspect the actual assets; do not infer frame dimensions from filenames or the design brief.
4. Report the current project structure and any blockers before replacing or restructuring existing code.
5. If the engine has not been selected, present the Phaser 3 recommendation and its trade-offs before scaffolding.
6. Preserve existing art assets and filenames.
7. Implement the smallest playable loop first.
8. Keep collision and gameplay state separate from decorative sprite animation.
9. Build and test after each milestone.
10. Do not silently add unapproved mechanics or change the chosen technology.