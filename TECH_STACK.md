# ONE MORE STEP — Technical Stack and Architecture

How the game is built now: tools, layout, systems, and the temporary values in use. What is decided: [`GAME_DESIGN.md`](GAME_DESIGN.md). Milestones and decision log: [`DEVELOPMENT_PLAN.md`](DEVELOPMENT_PLAN.md). History (earlier designs, verification evidence, measurements, the full file-by-file notes): [`docs/archive/TECH_STACK.md`](docs/archive/TECH_STACK.md). The config files are the source of truth for values; this file names them and gives the main numbers.

## 1. Purpose

A mobile-first 2D side-view platformer. **Engine (Confirmed, 2026-10-21): Phaser 3 + TypeScript + Vite**, pinned to Phaser 3 (not 4). Don't switch or mix engines without a new decision.

## 2. Engine Recommendation

### Confirmed: Phaser 3 + TypeScript + Vite

Phaser gives scenes, input, cameras, animation, loading and Arcade physics; TypeScript keeps it maintainable; Vite serves and builds. The web build runs in desktop and mobile browsers; a PWA, then Capacitor, can come later. The gameplay loop stays inside Phaser (no Vue for gameplay).

### Alternative: Godot

Only worth reconsidering for an integrated editor workflow; never mix the two.

## 3. Proposed Toolchain

npm, Git, project-local dependencies only (no global installs). Pinned exactly: `phaser` 3.90.0, `vite` 8.3.4, `typescript` 7.0.2, `@types/node` 22.20.5 (API only), `@fontsource/{fredoka,baloo-2,nunito,sniglet,chewy}` 5.3.0. Node `^20.19.0 || >=22.12.0`.

### Current run/build state

npm workspaces (owner, 2026-10-25):

| Folder | What it is |
|---|---|
| `assets/` | The art, untouched; both apps read it from here. |
| `game/` | The game, the only published app: `src/` and `content/` (the JSON the World Builder writes). |
| `world-builder/` | The World Builder (start screen, world editor, live editor), never published; imports game code; writes `game/content/worlds/…` through its dev server. The game never imports it. |
| `shared/` | Engine-free code both use (no Phaser, no Vite): `src/content/` (schema, world order), `src/levels/` (climb format, reach/checker, generator, placement, treats, stages, stage lists, collapse, hazards, storm, pushers, dangers, wall anchors, side anchors, chaser), `src/config/` (`placementConfig.ts`, `dangerConfig.ts`), `src/services/` (the API's generated clients: never edit, every API build overwrites them). |
| `api/` | A Node `http` scaffold (`GET /health`, port 5180). The deployed backend is separate; its generated clients are in `shared/src/services/`. |
| `tests/` | Unit tests for all packages. |

Packages import each other by relative paths with `.ts` extensions (Node's type stripping runs them directly; `allowImportingTsExtensions`). Files under test avoid TS-only runtime syntax (enums, parameter properties).

| Command | What it does |
|---|---|
| `npm install` | Install pinned dependencies. |
| `npm run dev` / `dev:game` | The game at `http://localhost:5173` (network: `npx vite game --host`). |
| `npm run dev:builder` | The World Builder at `http://localhost:5174` (network: `npx vite world-builder --host`). |
| `npm run dev:api` | The API scaffold at `:5180`. |
| `npm run typecheck` | `tsc --noEmit` for shared, game, world-builder, api. |
| `npm run build` | Typecheck all, then the game's production build into **`game/dist/`** (git-ignored). Cloudflare Pages: build command `npm run build`, output `game/dist`, root = repo root, no framework preset. |
| `npm run build:builder` | Build the World Builder into `world-builder/dist/` (a check only). |
| `npm run preview` | Serve the built game at `:4173`. |
| `npm test` | Unit tests (`node --experimental-strip-types --test "tests/**/*.test.ts"`). |
| `python tools/asset_audit.py` | Read-only asset audit (Pillow; `tools/requirements.txt`). |

Source map (find files by folder; `graphify` or a search covers the rest):
- `game/src/main.ts` (Phaser.Game), `loading.ts` (load errors, loading screens), `styles/main.css`.
- `game/src/config/`: `gameConfig` (resolution), `sceneKeys`, `openingConfig` (`OPENING`), `petConfig` (`PET_SIZE`, `PET_BODY`, `MOVEMENT`, `JUMP_ASSIST`, `MOMENTUM`, `WALL_BOUNCE`), `platformConfig` (`ONE_WAY`, `MUSHROOM`, `LEAF`, `MOVER`, `FALLING_PLATFORM`, `FADING_PLATFORM`, `COLLAPSE_WAVE`, `PUSHER`, `STORM_CLOUD`, `CHASER`, `SIDE_ANCHOR`, `STORE_STALL`), `abilityConfig` (`DOUBLE_JUMP`, `MANA`, `ULTIMATE`, `CARROT`, `ROCKET`, `PAWQUAKE`, `TREATS`, `SKIP_REWARDS`), `effectsConfig` (`PET_DUST`, `AMBIENT`, `JUMP_TRAIL`, `COMBO_FEEDBACK`, `LANDING_IMPACT`, `SKIP_FX`, `WIND_FX`, `DIZZY_FX`, `SLEEP_ZS`), `runConfig` (`RUN`: run loop, HUD, copy), `apiConfig` (`ONLINE`), `devFlags`.
- `game/src/online/`: `online` (the game's door to the API), `onlineSync`, `apiCall`, `guestStore`, `runQueue`, `picture`, `identity`, `countries` (see §7 "Online").
- `game/src/content/content.ts`: loads and validates content; the only path → URL / texture-key resolver (`asset:<path>`); active world (`currentWorld`, `setActiveWorld`, `allWorlds`).
- `game/src/scenes/`: `SplashScene`, `HomeScene`, `PetSelectScene`, `WorldSelectScene`, `ClimbScene` (the run, also the World Builder's test-play), `PlaygroundScene` + `playgroundRooms` (dev rooms).
- `game/src/entities/`: `Pet` (invisible physics zone + sprite), `petAnimState`.
- `game/src/platforms/`: `StandardPlatform`, `BouncyMushroom`, `MovingPlatform`, `TemporaryLeaf`, `WallBounceSurface`, `BehaviorPlatforms` (falling/fading), `WallPusher`, `StoreStall`, `contact`, `platformArt`.
- `game/src/levels/`: `ClimbStream` (builds platforms near the view, streams the Peak), `DangerField`, `TreatField`, `ClimbTexts`, `climbLibrary` (every saved climb), `climbPlacements` (surface → art/body), `reachConfig` (jump model inputs from config).
- `game/src/systems/`: `InputController`, `CameraController`, `BackgroundController`, `WallBounce`, `PetEffects`, `AmbientLife`.
- `game/src/effects/`: `EffectPlayer`, `effectAtlas`, `effectSheets`, `ComboAura`, `LandingImpact`, `SkipEffects`, `DustTrail`, `DizzyStars`, `SleepZs`, `StormCloud`, `ChaserBees`, `UltimateOrb`, `pawBurst`.
- `game/src/ui/`: `TouchControls`, `RunHud`, `AbilityHud`, `GameOverPanel`, `PauseMenu`, `StorePanel`, `AtlasBook`, `atlasPreviews`, `StoryReader`, `BestBadge`, `TipBubble`, `WarnBubble`, `TuningPanel`, `RunNotesPanel`, `hudFont`, `bakeFrames`, `itemArt`, `logo`, `coverImage`, `safeArea`, `textFonts`, `ultimateIcons`, `menuButton`, `OnlineButtons`, `OnlinePanel`, `ProfilePanel`, `LeaderboardPanel`.
- `game/src/state/`: one module per piece of state (stores with versioned `localStorage` and safe fallback; pure rule modules unit-tested): `runState`, `floorCombo`, `doubleJumpCharges`, `manaPool`, `ultimate`, `store`, `skipRewards`, `hudWarnings`, `bestProgress`, and the stores below.
- `game/src/pets/`: `index` (registry by pet.json `skill`/`ultimate`), `skills`, `ultimate` (interfaces), `petSheets`, `petAnimations`, `petAtlas`, `petIds`; `<id>/behavior.ts`, `skills.ts`, `ultimate.ts` (Boba: `carrot.ts`; Choco: `windFx.ts`, `quakeCrack.ts`).
- `game/src/worlds/`: `index` (WorldBehavior registry), `<id>/world.ts`.
- `world-builder/src/`: `main.ts` (registers `BuilderScene` and `ClimbScene`), `editor/`: `BuilderScene` (start screen), `WorldEditor`, `measure`, `EditorPanel` (menu), `editorModel` (state, draft, save), `PlayEditor` (live editing), `PropertiesModal`, `RangeModal`, `JumpLog`, `editorDom`, `testCheats`. `vite.config.ts` has the save routes.

Development URL switches: `?debug` (bodies, state readout), `?pet=boba|choco` (session only), `?room=1`–`9` (dev rooms), `?dev` (dev buttons in a production build), `?random` (START opens the random run). On the dev server: next room (N), reset room (R), Tune (live sliders for `MOVEMENT`, `JUMP_ASSIST`, `MOMENTUM`), Notes (N) and Copy report in runs.

Local storage keys (all versioned JSON, validated, missing/invalid/blocked storage falls back without crashing, kept in memory for the session): `one-more-step:selected-pet` `{"v":1,"pet"}`, `:selected-world` `{"v":1,"world"}`, `:best-platform` `{"v":2,"worlds":{id:n}}` (v1 read as the start world's), `:run-records`, `:treats` `{"v":1,"total"}`, `:tips-seen`, `:settings`, `:atlases`, `:device` `{"v":1,"id"}`, `:guest` `{"v":1,"userId","pendingUsername","unusable"}`, `:run-queue` `{"v":1,"runs"}`; World Builder: `:editor-draft`, `:editor-cheats`, `:play-editor-open`, `:play-editor-jump-log`.

Environment (Vite, no URLs in code): `VITE_GUEST_API_URL`, `VITE_OPERATION_API_URL`, stage included. Local: copy `game/.env.example` to `game/.env` (git-ignored). Cloudflare Pages: set both in the project's settings. Without them the online features are off. Dev allows only `http(s)://localhost:5173` and `https://onemorestep-dev.pages.dev`, so use `npm run dev` on 5173 (launch config `game-api`); a phone over LAN and `npm run preview` look offline.

### Temporary defaults

Values in use while their decisions are Open (GAME_DESIGN §14). Not decisions; change them in the named config.

- **Screen:** logical 720 × 1280 portrait, `Phaser.Scale.EXPAND` (the 720 × 1280 area always visible, the canvas grows one way); scenes lay out from `scale.width/height` and `fitCamera` on resize.
- **Flow:** Splash → Home → PetSelect → WorldSelect (always) → ClimbScene (`OPENING.*.destination`).
- **Camera** (`CAMERA`): vertical only; in a run rise-only (bounds' bottom pulled up to the view each frame; the fall-out line is the screen's bottom); pet at 62% down, lerp 0.12, dead zone 10%; bounds one screen wide. Dev rooms follow both ways.
- **Backgrounds** (`BACKGROUND`): progress 0→1 with each tier starting at world.json `backgroundStart` (The Sprout Trail 0, 0.15, 0.35, 0.55, 0.8); `progressForPlatform(plan, n, tiers)` maps the platform stood on (endless blend over its first 100); blend `blendBefore` 0.06 (smoothstep), hysteresis `dropTolerance` 0.03, ease 3/s, parallax drift with 12% extra size; images cover the screen. All five 2752 × 1536 images load (~85 MB GPU) until the approved downscaling step exists.
- **Pet** (`petConfig.ts`): size 10.5% of the viewport (visual only); shared body 72 × 116; gravity 2600, run 400, air accel 2600, air brake 2600, jump 1040 px/s (peak 199 px; jump efficiency 199 of 208 px), max fall 1400. Coyote 100 ms ON; jump buffer 120 ms OFF. Apex band |vy| < 160; idle/walk/rise 6 / 14–16 / 14 fps.
- **Momentum** (`MOMENTUM`): run 600 px/s, ramp 300 ms, jump boost +50%, keep window 200 ms, tricks from 0.8; `landingKeep` 0.4 (a landing's cut; a wall-bounce landing skips it via `bounceCarry` and resets the chain); chain: a jump at momentum ≥ `chainFrom` 0.5 within `chainWindowMs` 300 of a momentum landing adds 1; height × = min(2, 1 + m × (0.5 + 0.25 × chain)); velocity × √multiplier. Walls store momentum while held and `launch()` restores it.
- **One-way** (`ONE_WAY`): standard, moving, temporary, mushroom keep only the top face; Arcade separates only when the feet cross the top within a frame. Walls stay solid.
- **Platforms as built** (`platformConfig.ts`):
  - Mushroom: launch straight up at 1500 px/s (~389 px above the cap), no sideways; frames 1→6 at 24 fps; flat collision top under the dome; 200 ms cooldown; cap = 0.5 × host width unless `mushroom.width`; repositioned every frame on a mover.
  - Leaf: bend 250 ms → shake (frames 3/4 at 110 ms) 750 ms → collapse 2 × 150 ms; collision off when the collapse starts (~1 s); timer runs on if the pet leaves.
  - Movers: 120 px/s, 500 ms pause at ends; riding via `GroundSupport` each frame (pet grounded, matches the mover's vertical speed, walks relative; >300 px/s faster upward = jumped off).
  - Falling (`FALLING_PLATFORM`): warning 1.2 s at #100 → 0.6 s at #1000; 4 px / 22 Hz shake; then collision off, drop at 2400 px/s², fade 0.6 s; look: dusty tint `0xc9b49c` × stage tint and drawn cracks.
  - Fading (`FADING_PLATFORM`): 3.6 s cycle: in 250 ms, solid 2.4 s (flicker the last 0.5 s), out 250 ms, gone; phase `(n × 7919) mod 3600`.
  - How often (`PLACEMENT.rules.hazards`, rising with the difficulty): falling from #100 at 8% → 25% at full difficulty (endless: ~16% at #500, 25% at #1000+); fading from #500 at 10% → 22% (endless #1000+). Atlas climbs stay near the first values (falling < 10% at #442).
  - Smart floors' hard ends (`PLACEMENT.rules.difficulty.hard`): widths 90–160, older-spacing rises 134–184; leaf weight `full` 2; storm 12%, bees 10% (`DANGERS.generate`); bees in endless climbs from #800. Effect: Peak pushers ~10 per 600 floors with the arm at its own length (6–17 over 40 seeds; ~13 with the old reach, ~19 before smart floors).
  - Collapse wave (`COLLAPSE_WAVE`, `levels/collapse.ts`): from #300, or by the climb's `fallLines` (`levels/fallLines.ts`: `fallStretches`, `waveTakes`; with any line no automatic start, the endless random floors keep it; `CollapseWave(timing, startFloor, falls)` passes over platforms `falls` rejects, `rewind(1)` after an edit moves the lines); up to and including the platform stood on after `standGraceMs` (800 → 300 ms by #2000) or a store's `storeStayMs` 6000; on screen only; pace and sink by floor (see GAME_DESIGN §8). `CollapseWave.step` runs after the camera, so it pauses with the store, notes and edits. Passing a start line: `RUN.fallNotice` (36 px, 30% down, 1.5 s hold) with `RUN.copy.fallStart`.
  - Wall bounce (`WALL_BOUNCE`): hang 250 ms (gravity off), slide accel 600 px/s² to 220 px/s; JUMP launches 420 px/s away, 980 up (~177 px), 180 ms input lock, 250 ms cooldown; contact tolerance 3 px; the same wall can be grabbed again after the cooldown (`sameWallNeedsReset` false since 2026-10-30); `restMs` 600 (owner, 2026-10-31): held that long, a used double jump comes back once per grab (`WallBounce.grabId`, `heldMs`; "Rested"). Two faces (front at source x 1572, back x 1141) and a standable top (y ≈ 176); `grab` 30 fps, `wallJump` 12 fps; wallgrab frames use a `wall` anchor.
  - Store: generated 220–240 px wide (`STORE_WIDTH`); stall 0.85 × width (150–210 px), baked 400 px tall.
  - Wall pusher (`PUSHER`, `PLACEMENT.rules.pushers`, `levels/pushers.ts`): arm out 500 ms (ease out), hold 1200, back 500, wait 1.5–2.5 s; drawn 84 px tall (the band) at depth 4.6, hidden in the wall; fully out exactly its own length (`pusherArmLength`: the arm art's box scaled to the band, 364 px for The Sprout Trail; `pusherRulesFor` puts it in `armLength`, 340 without art), so its tail stays in the wall; push ≥ 380 px/s away with 160 ms steering lock (`Pet.shove`). Base stand-in: 44 px stone block (`0x8d8576`/`0x5b5246`), 34 px taller than the arm. Placement: `pusherFor` (plain static target near a wall, take-off not time-limited, the far edge + 12 px within the arm's length, band 16–100 px above the top clear, with the arm fully out, of standing room and trunks), chance 0.3, ≥ 5 floors apart, from #1000.
  - Storm (`STORM_CLOUD`, `levels/storm.ts`, `effects/StormCloud.ts`): warn 1.5 s, trap 5 s, Hold 1.5 s / Lightning −20 mana + 1 s freeze (1 : 1); cloud drawn 220 px wide, centre 115 px above the platform, baked 300 px tall, `charge` poses 1–4 looping, `strike` 5–6 at 8 fps; rain 6 streaks at 520 px/s; warned platform breathes toward `0x9aa1ba`, trap tint `0x6f7690` with crackle every 110 ms.
  - Bees (`CHASER`): `chaserSpeed` 150 + 0.12/floor px/s (max 340), turn 2.4 rad/s, 9 s life, sting within 26 px (1 s stun keeping momentum, −15 mana, `blink` 4 fades to 0.25 alpha, `pausesCombo` false), flee 420 px/s; drawn 70 px wide. Outrun (`outrun`): a chasing bee seen on screen and then wholly off it (70 px box) gives +2 mana, +2 charges. Idle cloud and bee: `SleepZs` (`SLEEP_ZS`: a z every 520 ms, 18/26 px, rising 56 px over 1.7 s), driven by `DangerField.update`.
  - Side anchor (`SIDE_ANCHOR`, `levels/sideAnchor.ts`): chances leaf 0.3, mote 0.25, ultimate 0.1 (+10 charge, orb 150 px above).
- **Double jump** (`DOUBLE_JUMP`): start 0 charges, 5 per double jump, cap 25, reward 1 charge for a landing ≥ `minRise` 8 px higher on a different platform. `pet.airborneForAction` is false on the ground, the take-off frame, walls and launch frames.
- **Skills:** Pawquake (`PAWQUAKE`): upward speed ≥ 1150 px/s (~230 px), burst and crack drawn in code. Carrot (`CARROT`): a 120 px one-way perch at her feet for 2 s, then shake and drop; art baked from pet.json `skillArt`.
- **Mana** (`MANA`): max 100, start 100, carrot 5, Pawquake 5; +3 leaf, +2 mote.
- **Ultimate** (`ULTIMATE`, `state/ultimate.ts`): meter 75; +1 per skip of +2–4, +10 from +5; 5 s active, 3 s exhausted at 0.75 speed/height; skip odds 55/25/13/7; Choco's dashes ≥ 0.3 s apart (camera lerp 0.35 while active); Boba's boost (`ROCKET`) tops out 40 px above the aimed top, ≥ 700 px/s. Button 83 px, 18 px above SHOP.
- **Treats** (`TREATS`, `levels/treats.ts`): drawn 40 px, picked up within 24 px; chance placement per standard/leaf platform 15% route (48 px above) and 4% bonus (needs 1.4 normal jumps); per-stage counts from the Generate table (`placeTreatCount`).
- **Store** (world.json `store`): mana 10 → +50, double jump 15 → +1, ultimate 25 → +25.
- **Effects** (`effectsConfig.ts`; looks per sheet in world.json `effects`): ambient max 2 leaves + 2 motes, a leaf every 4–8 s (90–140 px/s), a mote every 5–9 s (60–100 px/s), none in the first 1.5 s or within 140 px of the pet; throws 420/340 px/s + half the pet's velocity (≤ 900). Dust every 90 px walking / 70 running; running from momentum 0.5; landing dust after ≥ 0.12 s airborne. Combo aura stages 5/25/50, alpha 0.6/0.72/0.75; combo counter 76 px. Landing impacts in four tiers plus per floor past 4 (dust 10–24 puffs, world dip 3–12 px, 20 at +12).
- **Input:** `TOUCH_LAYOUT` (`ui/TouchControls.ts`): JUMP 168 × 128, skill 128, 28 px margin, 12 px hit slop, up to 5 touches; skill button 32 px left of JUMP. `<` `>` (`TOUCH_LAYOUT.move`, 2026-10-31): 16 mm tall via `moveButtonSize` (`ui/touchSize.ts`: mm × `cssPxPerMm` 6 (temporary) × `scale.displayScale`), as wide as the row leaves after JUMP, the skill button and two hit slops (146 px at 720), never under 128; bottom-aligned with JUMP. `InputController` tracks real touches from window touch events (Safari can lose `touchend`), resets stale pointers each frame, and latches JUMP/skill/ultimate presses at touchstart so a tap inside one slow frame counts. Keyboard: Left/Right or A/D, Space/Up/W jump, X or Shift skill, F ultimate, Down/S store, P (or Esc outside a test-play) menu.
- **Skip chains** (`SKIP_CHAIN`, `config/skipChainConfig.ts`): rewards in priority order, each `{ id, enabled, text, color, trigger, intensity }` with optional `durationMs`, `holdMs`, `particles`, `sound` over the globals; triggers `chain { skip, count }` or `transition { afterSkip, afterCount, min, max? }`. `resolveSkipChain` (`state/skipChain.ts`) drops disabled or broken rewards and falls back on bad numbers; `SkipChain.landing(n, floors)` is fed from `ClimbScene.landingImpact` with a rising landing number (repeats ignored), `reset()` on combo end and during the ultimate. Timing 180 pop / 250 shake / 450 hold / 350 float-fade ms ÷ `speed`; 5 levels (peak 1.15 → 1.32, shake 3 → 13 px, sparkles 2 → 12, burst 40/56 px at 4–5, rays at 5) × `intensityMultiplier`; text 56 px at top + 150, ≤ 90% wide, depth 131; `reducedMotion` 'system' (`prefers-reduced-motion`); `soundKeys` empty (no audio). `effects/SkipChainBanner.ts` runs it all from one counter tween.
- **HUD font** (`ui/hudFont.ts`): a bitmap font baked once (Phaser Text redraws uploaded textures and stalled the iPhone); HUD pops use it.
- **Logo/home:** logo top centre at ~66% of the portrait width in the cloud band; prompt in a system font with outline.
- **Depths:** backgrounds < 0, aura 0.5, platforms 1–2, ambient 3, dust 4, pet 5, HUD 100+.
- **Loading:** `content.ts` bundles every image under `assets/` (`import.meta.glob`, ~52 MB in `dist/`); runtime atlases per pet (built on pet selection, ~0.4 s desktop), per world for effects; sources freed after baking. Main JS ~1.6 MB (~440 KB gzip), mostly Phaser.

## 4. Asset Paths

Preserve all paths (`assets/logo.png`, `assets/pets/<pet>/`, `assets/welcome/`, `assets/item/`, `assets/aura/`, `assets/world/<world>/{background,platform,ambient,effects}/`); full list in `ASSET_INVENTORY.md`. (**Confirmed**) Vite serves art straight from `assets/`, no copies in the repo; builds emit hashed copies. Content JSON names each asset by path; `content.ts` resolves it; an unknown path fails at startup and in `npm test`. An approved build step may write downscaled derivatives to a separate output folder (not built yet).

## 5. Asset Inspection Requirements

Inspect every image before use (size, alpha, single vs sheet, frames, order, margins, visible bounds); never assume layouts. Done in Milestone 0; results in `ASSET_INVENTORY.md`; re-run `python tools/asset_audit.py` after any asset change.

## 6. Suggested Source Organization

The real layout is §3. Keep it small; no abstraction without a real problem; no `MenuScene` without an approved menu design.

## 7. Runtime Responsibilities

- **Game scene:** owns the world, physics, colliders, level objects, camera; platforms from level data; backgrounds behind.
- **Pet:** movement and animation state; one physics for every pet; values from config. Sprite follows the body's bottom centre; animation from `selectPetAnimState(grounded, vx, vy)`.
- **Input:** one `MoveIntent` from touch and keyboard; simultaneous direction + jump; release/cancel never sticks; physics never coupled to buttons.
- **Platforms:** visuals, collision and behaviour separate; leaf and fading/falling state machines independent of sprites.
- **Backgrounds:** five tiers in order, parallax, blends by platform number; never collision.
- **Opening screens:** separate scenes; images from `game.json`; logo and prompt drawn by the app; copy in `openingConfig.ts` / `runConfig.ts`.
- **Selection state:** `petSelectionStore` (one module, validated against known pets; default `game.json` `defaultPet` Choco) and `worldSelectionStore` (validated against worlds and their unlock state; falls back to `startWorld`). Re-check storage if packaged with Capacitor.

### World Generator and climbs (Confirmed 2026-10-22; GAME_DESIGN §6)

- **Climb format** (`shared/src/levels/climb.ts`): `Climb { version 1, world, id, name, type ('atlas'|'endless'; missing = endless), seed, plan: TierPlan[] (ranges per tier, with optional `treats` and `walls` counts), platforms, walls, treats?, dangers?, texts?, fallLines?, storeEvery? }`. A platform is its walkable surface `{ kind, left, right, h (up from the base), mover?, mushroom? {at, width?}, gate?, store?, behavior?, anchor? }`; walls `{ …, generated?, anywhere? }` with side and bury (`wallAnchor.ts`; `anywhere` (2026-10-31): standing free, `freeWallAt` centres its body at an x inside the world, face toward the wider side; `wallCentre`); treats `{ x, h, hand? }`; texts `{ text, x, h, size, angle, font, color }`; fallLines `{ kind: 'start'|'stop', h }` (owner, 2026-10-30; from the bottom up start, stop, start…, checked by `fallLineProblems`); dangers below. Files: `<world>-<type>-climbNN.json`, ≤ 10 per type (`CLIMBS_PER_WORLD`).
- **World content:** world.json v2 is validated (`checkWorldFile`) and normalised (`normalizeWorld` in `schema.ts`) into `WorldContent` (stages → tiers with `allow` lists and gaps, platform art, `pusher`, `sideAnchor`, effects, `storm`, `chaser`, `atlas`, info). Only the first entry of each ambient/danger list plays.
- **Generator** (`generator.ts`, `placement.ts` `PlatformGenerator`, rules `PLACEMENT.rules` in `placementConfig.ts`, the same for every world): `generateClimbPlatforms(plan, tiers, seed, rules, reach, …)` → `{ platforms, walls, dangers }`; each range its own seeded stream (`rangeSeed`); floors counted for the rules by the tier's default start; `generateRange` (Range generate), `endlessChunk` (the Peak, 50 at a time), `randomClimb` (the random run). Reach: `climbReach()` for saved climbs (the weakest pet's skill), `placementReach(skill)` for the Peak and random run; margins `riseSafety` 0.85, `reachSafety` 0.8, arcs with 40 px overshoot and 12 px above the peak. Fallback searches for a plain reachable floor.
  - **Smart floors** (`levels/difficulty.ts`, `PLACEMENT.rules.difficulty`): `difficultyAt(floor, type)` = scale[type] × min(1, floor / `fullAt` 1000), scale atlas 0.3 / endless 1; `PlatformGenerator` option `type` (default endless; `GenerateOptions.type`, `generateRange(…, type)`; the editor passes `climbTypeOf(climb)`, the game's fallback climb its type, the Peak and random run endless). `easeBand(easy, hard, d)` for the normal gap (`gaps.normal` → `hard.normalGap` 315–330), the older spacing's rise (`backbone.rise` → `hard.rise` 134–184, capped at 199 × 0.85 − 4 px) and widths (`backbone.width` → `hard.width` 90–160, ≥ `backbone.minWidth` 90). `risingChance([start, full], d, dFrom)` for unlock weights with `full` (leaf 1 → 2), `hazards` (falling 0.08 → 0.25, fading 0.1 → 0.22) and `DANGERS.generate` (storm 0.06 → 0.12, bees 0.05 → 0.1), from the kind's first floor (a stage list's start included) to full difficulty.
  - Backbone: rise 110–160 px per hop, or the **normal gap band** 240–255 px at difficulty 0 (`gaps.normal`, temporary; was 280–293), growing with the difficulty from #n to #n+2 (`normalBand`) where the stage has `normal`; help gaps `PLACEMENT.rules.gaps` (doubleJump 300–460, skill 400–500, normalDoubleJump 345–475, normalSkill 310–510, normalDoubleJumpSkill 420–715) as gates.
  - Gates from #20, 1 in 12 eligible hops, ≥ 3 hops apart, a 240 px runway; kinds momentum / skill / doubleJump / wall; marked `gate` and checked with their reach.
  - Wall gates: `planWall` / `wallGate` / `receiver` — trunk against a side, height in world.json wallbounce `generatedHeight` [320, 560], bury 0–50%, launch and receiver gaps per GAME_DESIGN §6, approach mix by `reachesTrunk`. `wallOwed(floor)`: with a stage count N, the k-th due at a random floor in 15–85% of its slice `from + (k + jitter) × len / N` (`wall.slotJitter`), side from `wallSide` (the route, unless `maxSameSide` 2 in a row or one side `maxSideLead` 2 ahead in the stage forces the other; a forced side never falls back); else from a stage's middle, endless every 150. `trunkFits` rejects facing trunks within 150 px.
  - Types unlock by floor (`typeUsualStart`): leaves 30, sideways movers 60, mushrooms 90, up-and-down movers 150, mushrooms on movers 250, side anchors 40 (weight 0.5) / with bounce 120 (0.25), wall gates 20, falling 100, fading 500, pushers 1000; storm 800 (`DANGERS.generate`); bees never unless listed, except in endless climbs from `endlessFrom` 800.
  - **Stage lists** (`stageAllow.ts`): `typeStart(stage, kind, usualFrom, list)` — Infinity if left out; the usual floor if it falls by the stage's end; else the stage's first floor. `gapAllowed(stage, gap)` (default normal, double-jump, skill). `stageAt(plan, tiers)` gives each floor's stage (with `walls`).
  - Stores on every multiple of `storeEvery` (`storeEveryOf`, default 200).
  - Generated side anchors flush with an edge (`sideAnchorGap` from the world's art, 0.492 for The Sprout Trail).
- **Dangers** (`levels/dangers.ts`, `DANGERS` in `dangerConfig.ts`): `ClimbDanger` = `PlatformDanger { kind: 'punisher'|'chaser', platform (1-based), side: 'above'|'left'|'right'|'anywhere', x?, h? (its centre, with 'anywhere' only; 2026-10-31), trigger, generated? }` | `PusherDanger { kind: 'pusher-blocker', h (the arm's centre), side: 'left'|'right', trigger, generated? }` (2026-10-31; `trigger`: {on:'visible',seconds}|{on:'passed'}|{on:'touched'}|{on:'collision'}; `upgradeDangers` turns a pusher saved with `platform` into `h` = that platform's top + 58 on load, in `climbLibrary` and the editor's draft) (replaced `pushers` and the storm/bee ranges, which older files may still carry; nothing reads them). `dangerSpot`/`dangerBox` (storm 150 above or 70 beside / 90 up, box 120 × 70; bees 85 / 45 / 55, 60 × 50; pusher at the wall x 22 or 698, 44 × 118; 30 px from the sides), `pusherArm` (reach = the arm's length), `pusherSweeps`, `triggerFires` (a pusher: passed = feet above its base's top, touched = standing on a platform its arm sweeps, collision = touching its base), `pickTrigger`, `renumberDangers` (pushers untouched); `sidesFor` (the generator's, never 'anywhere'), `placeableSidesFor` (the editor's), `anywhereAt` (kept inside the playable width); `DangerField.stream` builds an anywhere danger by its own height. Generator `maybeDangers`: a pusher where `pusherFor` fits and its chance rolls, else on a `canTarget` platform a storm (6% → 12%) or bees (5% → 10%; in endless climbs unlisted from #800) by `risingChance`, ≥ 6 floors apart, random side, trigger by weights (`DANGERS.triggers`; pushers visible only), seconds 1–3; a pusher at its target's top + 58. The editor's new dangers start on `DANGERS.placedTrigger` (pusher visible 2 s, clouds and bees touched).
- **Run side** (`ClimbScene`, `ClimbStream`): world y = 3,000,000 − h. `ClimbStream` keeps platforms from 500 px below to 700 px above the view (`STREAM`) and asks for 50 more Peak floors when fewer than 40 remain. `DangerField` streams idle danger visuals (200 below to 400 above, by the platform; a pusher by its height), checks triggers each frame (`updateDangers` before `updateStorm`), and fires: storm → `StormScheduler.trigger(n)` (warn → strike → trap → expire), bees → `ChaserBees.spawnAt`, pusher → `WallPusher.start(clock)` (repeats; its fired clock is kept across respawns). `TreatField` draws and collects treats (collected keys kept across edit rebuilds). `passFallLines` (before the wave's step) tracks the highest the feet have been (`fallTopH`, from the start platform) and shows `RunHud.showNotice` for the highest line passed (`noticePassed`: a start `RUN.copy.fallStart`, a stop `RUN.copy.fallStop`), not with the no-collapse helper.
- **Checker** (`reach.ts`): `checkClimb(climb, params, gates)` reports unreachable hops (errors only are listed); gates checked with their reach; wall gates and trunks aren't modelled (tested by playing). `trunkConflicts`/`trunkBox` and mushroom caps count in hop arcs. Trunk geometry comes from world.json (`wallShape()`), keeping `reach.ts` Phaser-free.
- **Saving:** dev-server routes in `world-builder/vite.config.ts`: `POST /__climbs/save` (lowercase names, `fallLines` in order, existing world only, ≤ 10 per type, inside `game/content/worlds`, one platform per line) and `POST /__worlds/save` (writes world.json in the house format, byte-identical round-trip; a new folder is announced to the watcher). `climbLibrary` hot-reloads climbs without reloading the editor. The draft autosaves to `one-more-step:editor-draft`.
- **World Builder internals:**
  - `BuilderScene` (DOM card) → `editorModel.setWorld` + `open` / `newClimb(type)` → `ClimbScene` with `{ climb, startAt, playtest: true, attach: attachPlayEditor, cheats }` (the editor never enters the game build). A test-play keeps its climb on retry, saves no best, Esc opens the menu.
  - `editorModel`: the draft; `Selection` types (platform, wall, treat, text, bounce, danger, fallLine); `addAt`, `removePlatform`, `settle` (re-sort by height; `renumber(map)` moves selections, mushrooms, dangers); `generate()` (keeps hand-placed walls, treats and dangers), `generateClimb`, `generateRange`; `GenerateSetup` per stage (floors, treats, walls; `setupOf`, `defaultTreats` 0.19/floor, `defaultWalls` max(2, round(floors/50)), `DEFAULT_STAGE_FLOORS` 200); `placeDanger` / `updateDanger` / `removeDanger`; `bounceHostProblem`; falling lines kept sorted by height: `placeFallLine` / `updateFallLine` / `removeFallLine` (a start takes its stop), `fallLinesProblem` refuses a broken order, `hasFallStart` (greys Falling stop).
  - `PlayEditor`: toolbox (`TOOLS`), hit-testing (dangers first, then bounces, then platforms, falling lines last, ±14 px), `drawFallLines` (dashed, labels at the left), drags clamped to the 720 px area, edges drawn at depth 7, Shift-pair measurement (platforms or wallbounce trunks; Ctrl keeps the pair), `dangerHostAt` / `dangerSideAt`, looking around after an 8 px drag (`ClimbScene.setLooking`), `syncKeyboard` (game keys off while typing or while a `.editor-card.modal.open` exists).
  - `ClimbScene.reloadClimb(climb)` rebuilds the level around the pet after each edit (physics frozen only for the instant); `restartTestPlay`; `setEditing`.
  - `WorldEditor`: reads world.json files via `import.meta.glob`; asset `<select>`s over `assetPaths()`; `measure.ts` (frames by empty-column runs ≥ 8 px, `bbox`, walkable top = first row covering 60% of the box, `surfaceX` 8 px below); stage lists (`kindList`, "(listed)" disabled; `usualStart` from `typeUsualStart` and `DANGERS.generate`); gap toggles; validation before saving.
  - `EditorPanel`: the menu modal (Generate table `Stage | Floors | Treats | Wallbounces`, store spacing, Go to #, Play from, test-play pet and helpers `testCheats`: unlimited ultimate/mana/double jumps, no collapse); `RangeModal`; `PropertiesModal` (platform, wall, treat, text, bounce, danger with trigger and seconds, falling line height).
  - Generation speed ~0.1 s per 999 floors.

### Online (Confirmed 2026-11-02; GAME_DESIGN §2 "Online")

- **Start:** `game/src/main.ts` calls `startOnline()`; the World Builder has its own main, so it stays off there. `ClimbScene` calls `reportRun` from `findAtlas`, `endRun` and `menuAction` (`reportEndlessRun`, once per run), never when `practice`.
- **`OnlineSync`:** registers, then sends the queue oldest first, one at a time, `sendGapMs` apart. `kick()` on load, run end and the tab becoming visible; the `online` event also skips a backoff, not a 429's wait. Backoff 30 s doubling to 15 min, +25% jitter (`ONLINE.retry`).
- **Errors (`apiCall.ts`):** the generated clients throw only the parsed body, losing status and headers, and a SyntaxError on non-JSON. `callApi` gives each call its own `http` object (the clients' constructor argument) that notes them. 400 drops the run; `DEVICE_MISMATCH` or a 404 sets `unusable` (`noteGuestFailure` for the panels' calls too; `getRun`'s 404 doesn't); a gateway 403 without `errorCode` counts as temporary. A 429's `Retry-After` is honoured; API Gateway's own throttling sends no CORS headers and looks like a network failure, so the backoff stays for that.
- **API behaviour (2026-11-02):** `registerGuest` is safe to retry: a known device gets its guest back with a 201, its name and country ignored (seen on dev: not for a device last registered before that API change, which got a new user), so the returned `userId` is stored and a 409 only means another device has that name; `countryCode` may be null, empty or absent. `SubmitRunDTO.worldId` is required: `QueuedRun.worldId` is saved with the run, and stored runs without one read as `ONLINE.runs.legacyWorld`. `getAtlas`/`getEndless` take `(worldId, pageSize)`. An atlas run's `"floor":null` (`SubmitRunDTO.toJSON` always writes it) is accepted. A repeated `runId` gives the same 202.
- **Pictures (`picture.ts`):** `profilePictureKey` is the same for every upload, so the poll compares key + `dateTimeModified`; 8 looks 4 s apart (`ONLINE.picture`), then "try another". The link expires after an hour, so never keep it. `OnlineButtons` loads it with `Image.crossOrigin = 'anonymous'` and bakes a 144 px circle into the texture `online-profile-picture`, kept for the session; the panels use plain `<img>`, falling back to the name's first letter.
- **Panels:** DOM cards (`OnlinePanel`: head, tabs, a scrolling body, in the story reader's way), since Phaser has no text input, file picker or scrolling list. API text goes in by `textContent` only. The body's `touch-action`/`user-select` are off for the game, so the panel turns them back on for its inputs and list. `WorldSelectScene` holds one panel at a time and closes it on shutdown. A leaderboard tab loads once per opening.
- **Tests:** Node's type stripping can't load the generated clients (`<any>` casts), so `tests/online.test.ts` uses a fake client copying how they answer; `window.__online` (dev server only) drives the real ones in a browser. A hidden Browser pane stops the game loop: show it before driving scenes.

### Run loop: game over, retry, and rewards (Confirmed 2026-10-21, endless 2026-10-22; GAME_DESIGN §2)

- `ClimbScene` picks a random climb of the selected type from `climbsFor(world)` (or generates one), creates `RunState`, `RunHud`, the rise-only camera. Each frame: the platform stood on (`stream.standingNumber()`), fall-out (body entirely below the view's bottom, `fallOutMargin` 0) ends the run, physics pauses, a new best is saved, a one-tap `scene.restart` is armed (no asset reloads, < 1 s).
- `RUN` (`runConfig.ts`): game-over panel 350 ms after the fall, taps ignored 300 ms; `GameOverPanel` (600 × 560 card, depth 300; the play-again pill `RUN.gameOver.pill` 460 × 104, its 52 px label shrunk by `fitWidth` (`ui/hudFont.ts`) to 34 px from each end, as are the headline, the time, the found card's OPEN / CLOSE (`RUN.atlas.found.button`) and the ribbon's words (2026-10-31); count-up, NEW BEST ribbon, confetti, treats and rays from `ui/celebration.ts` (`Celebration`, shared with the atlas found card), celebrate loop; retry tap held ~1.5 s for a new best); tier banner ~1.9 s, not for the starting tier; best line dashed white with `BEST`; floor counter 48 px, 100-floor banner 84 px gold; timer from the first move (`runStartedAt`), skipped while the menu is open; combo via `FloorCombo.land`, `bounce` (each wall bounce, seen by `WallBounce.bounceCount`, adds `RUN.combo.wallBounce` 1; 2026-10-31) and `update(dt, grounded)` (window 1000 ms, `airRate` 0.1 in the air since 2026-10-31; a stun pauses it only when `Pet.comboPaused`). Jump meter (`RUN.jumpMeter`): `RunHud.setJumpMeter`, 30 px, 44 px above the COMBO label, 100 px = 1 m, held 1 s after landing. Big jump (`RUN.jumpReward`, `bigJump` in `state/skipRewards.ts`): a landing on a numbered platform ≥ 7 m above the take-off gives 2 charges and 1 mana (`giveManaAndCharges`, shared with the outrun bee), `BIG JUMP!`.
- Abilities: `Pet.move()` records `pet.events` (ground jump, landing, skill); `ClimbScene.applyAbilities()` settles the landing (charges), the jump, the double jump (skipped on a skill frame), cast pops (`castPop`: 24 px, `rise` 0, 1.2 s; also "Rested"). A skill mana can't pay for is cleared before `pet.move()` and flashes NO MANA. Dev rooms have free skills.
- Store: `storeUnderPet()` shows SHOP; opening pauses physics; `buy()` checks `buyItem()`, spends treats (or the test-play copy), restores.
- Menu (`PauseMenu`, `settingsStore`): pauses physics, `closeMenu` shifts `runStartedAt` and ignores presses 150 ms. Switches: sound, shake, warnings, floors to best, left-handed (`TouchControls.layout(..., { leftHanded })`, `RunHud.setComboSide`).
- Tips (`TipBubble`, `tipsStore`), warnings (`hudWarnings`, `WarnBubble`), best badge (`bestProgress`, `BestBadge`), skip rewards (`skipRewards`), landing impacts (`LandingImpact`, `impactFor`), skip trails (`SkipEffects`), aura (`ComboAura`, `comboStage`) run from `ClimbScene`.
- Tier banners and backgrounds read world.json names and `progressForPlatform`; purely visual.
- Atlas runs end at the book (`AtlasBook`; the found card `AtlasFoundPanel`: 600 × 600, `RUN.atlas.found`, the moment through `Celebration`, settled when shown again after the book); found atlases in `atlasStore`; ENDLESS needs `hasAtlas(world)`.

## 8. Physics and Collision

Arcade physics; gravity, bounds, colliders and body sizes set explicitly. The pet's body is a fixed 72 × 116 zone for every pet, not the sprite canvas. Platform tops align with measured walkable surfaces (never the full image). Landing effects use guarded callbacks (no repeats). Edge cases to test: platform edges, brushing walls, leaving platforms, direction + jump together, rapid collisions. Coyote time on; jump buffer built but off (`JUMP_ASSIST`).

## 9. Bouncy Platform Implementation

Verified six-frame sheet; trigger on a valid top landing only; one launch per landing; the animation never applies impulses; resting state restored; strength, frame rate and any horizontal impulse configurable; collision stays flat while the art squashes.

## 10. Temporary Leaf Implementation

State machine `AVAILABLE → BENDING → WARNING_SHAKE → COLLAPSING → GONE`, separate from the animation; timer starts on landing; configurable bend/warning/collapse/collision-off; a readable warning; collision off at the intended point; no respawn in a run (add explicit states if ever approved).

## 11. Moving Platforms

Paths in game logic (horizontal or vertical, limits, speed, pauses); the pet rides without jitter (`GroundSupport`); same art static or moving.

## 12. Pet Animation

Frames are cut from explicit pet.json rectangles (never grid-sliced; overlapping neighbours' blobs cleared), packed into one atlas per pet at 2× (≤ 2048 px) around a shared foot anchor (ground sheets on the lowest frame bottom, midair centred, symmetric cells so `flipX` mirrors in place); a second atlas for `-selection`/`-celebration`. States: idle, walk, rise, apex, fall, grab, wallJump, trick (tricks 1–5 while rising at momentum ≥ 0.8). No flicker between grounded and airborne.

## 13. Responsive Canvas and Touch Input

Portrait first (**Confirmed**). Responsive to resize and DPR; logical resolution Open (temporary 720 × 1280 EXPAND). Controls reachable, big, not covering the pet or the next landing; simultaneous inputs; robust release/cancel; keyboard for development. Opening art covers the screen (never stretched); logo and prompt placed in the measured empty space inside safe areas; test several aspect ratios. (The in-app browser pane shrinks emulated viewports bigger than the pane; test with sizes that fit.)

## 14. Performance and Reliability

Load once; no per-frame allocation; reuse instances; light parallax; clean up on shutdown; bake big sheets small and free the sources; avoid Phaser Text churn in the HUD (bitmap font); test on a real phone early; no request blocks gameplay (§7 "Online").

## 15. PWA and Native Packaging

A working browser build first; PWA once gameplay and loading are stable; Capacitor only with a clear need. Before packaging: asset paths in the build, orientation and safe areas, real-device touch, performance and memory, offline caching; don't assume browser = packaged app.

## 16. Testing Strategy

`npm test` covers the pure modules: content files (fields, assets exist, frame boxes fit), storage fallbacks (pet, world, best, treats, tips, settings, records, atlases), the climb format and checker, generator and placement rules (gaps, gates, wall gates, side anchors, stage lists, dangers, treats), combo, charges, mana, store, ultimate, skip rewards, warnings, storm, pushers, collapse, falling lines, stages, measuring, the move buttons' size in mm, the online modules (ids, stores, run limits, queue, sync, errors, picture). Manual/browser checks: install, run, build; assets load; both pets share physics and keep their skills; animations switch; platforms behave (one bounce per landing, leaves warn then go, movers carry, walls don't double-trigger); tiers in order; touch release and simultaneous input; readability on a phone; opening art and prompt; selections restored after reload; world locking; the run loop (fall = game over only then, one-tap retry < 1 s, best survives reloads, one banner per tier, the endless tier continues). For World Builder changes also run `npm run dev:builder`. Playwright + Chromium are available in the cloud container for headless checks (a fast `dblclick` doesn't register there: use two clicks 120 ms apart).

## 17. Technical Decisions to Record

Recorded: engine Phaser 3 + TS + Vite; splash ~2.5 s or tap, 400 ms fade; logo is an image, prompt Phaser text; pet selection its own scene, default Choco, key `one-more-step:selected-pet`; world selection its own scene after pets (always shown), key `one-more-step:selected-world`, unlock by `order`; run loop (rise-only camera, fall = game over, one-tap retry, endless, scored by platform, best key `one-more-step:best-platform` v2). Still to record once agreed: canvas size and scaling, movement and wall-bounce values, mushroom impulse, leaf timings, mover paths, frame rates, background thresholds, browser support and packaging.

## 18. Claude Code Instructions

Read the sections a task touches in the three docs (the archive only when asked to look back). Inspect the repo, tooling and assets first; never infer frame layouts from names; preserve assets; smallest playable step first; keep collision and state apart from animation; build and test after each step.
