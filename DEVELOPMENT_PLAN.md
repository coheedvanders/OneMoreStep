# ONE MORE STEP — Development Plan

## How to Use This Plan

Track work in small, verifiable milestones. Do not start later mechanics until the current milestone meets its acceptance criteria. Update the checkboxes and record important implementation decisions as work progresses.

The current asset inventory includes pet sprites, two welcome/home-screen backgrounds, five world background images, and five platform images. Measured dimensions, alpha bounds, sprite-sheet layouts, and discrepancies are recorded in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md) (Milestone 0 audit, re-runnable with `tools/asset_audit.py`).

No milestone below has been implemented. Checkboxes record verified work only; a plan or code draft is not completion.

## Milestone 0 — Repository and Asset Audit

- [x] Read `GAME_DESIGN.md` and `TECH_STACK.md`.
- [x] Inspect the existing repository, package files, scripts, and source structure. *(No `package.json`, lockfile, or source code; see TECH_STACK.md §3 "Current run/build state".)*
- [x] Confirm whether a game engine has already been chosen or scaffolded. *(Neither: no engine is chosen or scaffolded.)*
- [x] Inspect every asset file's dimensions and transparency.
- [x] Inspect `welcome-splash.jpg` and `welcome-home.jpg`: record dimensions, aspect ratio, and where the empty interface space sits in `welcome-home.jpg`.
- [x] Verify the splash contains no pets, characters, buttons, menus, or gameplay UI, and the home-screen background contains no text, logo, characters, buttons, or UI. Report any mismatch rather than editing the art. *(Home: clean. Splash: no pets/characters/UI, but it has a baked-in title logo; reported as a discrepancy.)*
- [x] Determine which pet/platform images are sprite sheets and which are single images.
- [x] For sprite sheets, verify frame count, layout, spacing, and frame order.
- [x] Confirm how assets are served by the current project. *(Not served: there is no build tooling or dev server yet.)*
- [x] Record findings and any mismatches between expected and actual artwork. *(See [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md), "Discrepancies and questions".)*

**Acceptance criteria**
- No existing project code or art has been overwritten.
- The current project structure and run/build commands are documented.
- The actual sprite-sheet layouts are known before animations are configured.
- Any missing, malformed, or unexpected assets are listed explicitly.

## Milestone 1 — Confirm Engine and Minimal Project Setup

Engine: Phaser 3 + TypeScript + Vite (**Confirmed** 2026-10-21).

- [x] Confirm the engine choice before engine-specific scaffolding.
- [x] Verify Node.js/npm if using the Phaser route. *(Node.js v22.13.1, npm 10.9.2.)*
- [x] Install project-local dependencies only as needed. *(phaser 3.90.0, vite 8.3.4, typescript 7.0.2, pinned exactly; `npm audit`: 0 vulnerabilities.)*
- [x] Configure the development server and production build.
- [x] Add the smallest possible game entry point and initial scene. *(`src/main.ts`, `TestScene`.)*
- [x] Load one background and one test sprite. *(`background-starting.jpg`, `platform-standard.png`.)*
- [x] Verify local run and production build. *(Dev server and `npm run preview` checked in a 375×812 mobile viewport: renders, WebGL, no console errors, all asset requests 200.)*

**Acceptance criteria**
- The game launches locally without console errors.
- A basic scene renders correctly.
- Existing assets and documentation remain intact.
- Setup instructions are documented.

## Milestone 2 — Pet Rendering and Input

- [x] Add a minimal, development-only way to choose Boba or Choco (e.g., a config value or debug toggle). The player-facing selection UI and its placement belong to Milestone 10; do not build a final menu here. *(`?pet=boba|choco` URL flag; on the dev server also a "DEV pet" toggle and the P key. Temporary dev default: Boba, not a decision.)*
- [x] Route the active pet through a single source of truth (one selected-pet value) so the later selection UI and persistence can plug in without changing the gameplay scene. *(`src/game/state/petSelectionStore.ts`.)*
- [x] Load the selected pet's real assets. *(Production loads only the selected pet's idle/walk/midair sheets.)*
- [x] Verify idle, walk, and midair asset layouts. *(Frames inspected per sheet; explicit rectangles in `src/game/pets/petSheets.ts`; frame choices in `petAnimations.ts`.)*
- [x] Add centralized keyboard input for desktop testing. *(`InputController`: Left/Right or A/D, Space/Up/W.)*
- [x] Add mobile left, right, and jump controls.
- [x] Support holding direction and jump together. *(Verified with simultaneous injected touches: vx stays −260 through the jump.)*
- [x] Handle pointer release/cancellation to prevent stuck movement. *(Verified: release away from a button, sliding off a button, `touchcancel`, and page blur with a finger still down all stop movement.)*

Animation and sizing (decisions recorded 2026-10-21; verified in the running game, dev playground, both pets):
- [x] Idle/walk on the ground, rise/apex/fall in the air, chosen only from the body's grounded state and vertical velocity. Jump switches to rise on the same frame; landing returns to idle/walk; walking off a ledge goes apex → fall without a rise.
- [x] Boba's overlapping walk frames are cut from explicit rectangles with neighbour pixels removed; no cropping or bleed; all frames share one foot anchor.
- [x] Both pets at comparable, readable sizes (Boba 13.2%, Choco 10.8% of the 1280 logical height; tuning range 10–15%).
- [x] Animation never changes physics: both pets use the same 72 × 116 body and reach the same 161 px jump peak (at the original movement values).

**Acceptance criteria**
- Both pets can be displayed.
- Both pets use the same movement behavior.
- Controls respond consistently to press, hold, release, and simultaneous input.
- No animation layout assumptions remain unverified.

## Milestone 3 — Core Movement and Standard Platform

Baseline versions of the first five items were needed to test Milestone 2 animations and are verified in the dev playground. Their values are untuned temporary defaults (`src/game/config/petConfig.ts`).

- [x] Implement gravity and horizontal movement.
- [x] Implement jump initiation and air control.
- [x] Implement grounded-state detection.
- [x] Load `platform-standard.png`.
- [x] Implement collision aligned with the visible walkable top. *(Measured y 647 of the source; separate collision rectangle, not the image bounds.)*
- [ ] Decide whether standard platforms are solid from below or can be jumped through from underneath (currently solid; a ledge lower than the body height blocks walking under it).
- [ ] Create a small test route with short gaps.
- [ ] Tune initial movement values through repeated playtests. *(First round, 2026-10-21: owner found movement slow; run 260 → 400 px/s, jump 820 → 1040 px/s, gravity 2000 → 2600 px/s², and airborne momentum kept when no direction is held. More playtesting needed.)*
- [ ] Evaluate optional coyote time and jump buffering only after basic movement works.

**Acceptance criteria**
- The pet can walk, jump, fall, and land reliably.
- Standard platforms support standing and jumping without jitter.
- Collision does not incorrectly include large transparent margins.
- The basic “walk, jump the little gap, land, continue” loop is playable.

## Milestone 4 — Camera and Background Progression

- [ ] Choose the initial camera-follow behavior.
- [ ] Add the five backgrounds in the required order.
- [ ] Implement background parallax where appropriate.
- [ ] Implement gradual tier transitions.
- [ ] Keep background art separate from collision and gameplay objects.
- [ ] Verify the peak background contains only clouds and decorative vines, without trees or ground.

**Acceptance criteria**
- The camera keeps the pet and next landing area readable.
- Background progression follows Starting → Lower → Mid → Higher → Peak.
- Transitions are not abrupt or visually confusing.
- Decorative backgrounds never create collisions.

## Milestone 5 — Wall Bounce

Started early as a prototype at the owner's request (2026-10-21), ahead of Milestones 3–4. Behaviour values are temporary defaults (GAME_DESIGN §7.5).

- [x] Inspect `platform-wallbounce.png` and define its collision boundary. *(Bounce face = straight edge, source x 1572; collision = solid core from x 1202 to the face; top not walkable.)*
- [x] Implement a vertical wall-bounce surface. *(`WallBounceSurface`, `WallBounce`.)*
- [ ] Decide and document the valid contact direction and input behavior. *(Input decided 2026-10-21: hold, slide down gradually, press JUMP to bounce. Contact side is still a temporary default: the straight face only.)*
- [x] Implement the confirmed hold → gradual slide → JUMP-to-bounce behaviour. *(Verified for both pets: ~250 ms hold, slide capped at 220 px/s, JUMP bounces during the hold or the slide; pushing away lets go; landing lets go.)*
- [x] Configure bounce strength and any cooldown. *(`WALL_BOUNCE` in `petConfig.ts`: hold 250 ms, slide 600 px/s² up to 220 px/s, away 420 px/s, up 980 px/s, 250 ms cooldown, 180 ms input lock; temporary values.)*
- [x] Prevent repeated triggers from one continuous contact. *(Verified: one grab per contact; no second grab of the same wall before landing; no grab while grounded.)*
- [ ] Test wall bounce with gaps and upward routes. *(Partly: in the playground, floor → wall → JUMP → ledge 1 works for both pets. No real gap route yet.)*

**Acceptance criteria**
- Wall bounce redirects the pet predictably.
- The wall is not accidentally treated as a standard walkable platform.
- One contact cannot generate uncontrolled repeated bounces.
- The behavior works with both pets.

## Milestone 6 — Bouncy Mushroom Platform

Asset: `assets/world/the-sprout-trail/platform/platform-bouncy.png`

- [ ] Verify whether the actual image contains six frames and identify the exact frame layout.
- [ ] Register the resting, compression, deep compression, maximum squash, rebound, and restored poses according to the actual artwork.
- [ ] Implement a valid top-landing trigger.
- [ ] Add a configurable stronger upward impulse.
- [ ] Decide whether horizontal impulse is needed; leave it out unless approved.
- [ ] Prevent multiple bounce triggers during one landing.
- [ ] Return to the resting pose after the animation.
- [ ] Tune bounce force and animation timing.

**Acceptance criteria**
- The mushroom is visually distinct from a standard platform.
- A valid landing triggers one bounce.
- The pet is launched higher than with an ordinary jump.
- The animation plays in the intended sequence and returns to idle.
- Collision remains predictable during deformation.

## Milestone 7 — Temporary Leaf Platform

Asset: `assets/world/the-sprout-trail/platform/platform-temporary.png`

- [ ] Verify the actual sprite-sheet frame count and layout.
- [ ] Configure the resting pose.
- [ ] Implement a landing-triggered timer.
- [ ] Implement initial bending.
- [ ] Implement a readable warning shake.
- [ ] Implement a more intense shake before collapse.
- [ ] Play the collapse and disappearing animation.
- [ ] Disable collision at the intended point in the sequence.
- [ ] Decide whether the leaf respawns; do not implement respawn without approval.
- [ ] Tune all timings on a mobile-sized viewport.

**Acceptance criteria**
- The leaf is stable before the pet lands.
- The timer starts on landing, not when the level loads.
- Bending and shaking communicate imminent collapse.
- The player has a readable warning window to jump away.
- Once gone, the leaf cannot support the pet invisibly.
- Animation state and collision/timer state remain synchronized.

Suggested state flow:

`AVAILABLE → BENDING → WARNING_SHAKE → COLLAPSING → GONE`

If respawn is later approved, document its delay and add an explicit return-to-available transition.

## Milestone 8 — Moving Platforms

- [ ] Inspect `platform-moving.png`.
- [ ] Implement configurable horizontal and/or vertical movement.
- [ ] Define path range, speed, and optional pauses.
- [ ] Ensure a standing pet is carried or supported reliably.
- [ ] Test jumping on and off at different points in the path.

**Acceptance criteria**
- Movement is controlled by game logic, not baked into the image.
- The pet does not jitter, slide unexpectedly, or detach during ordinary standing.
- Movement parameters can be tuned per platform instance.

## Milestone 9 — Level Assembly and Game Feel

- [ ] Build a short representative route using all approved platform types.
- [ ] Ensure every gap is possible with the current movement rules.
- [ ] Introduce special mechanics progressively.
- [ ] Tune platform spacing, bounce strength, wall-bounce behavior, and temporary-leaf warning time.
- [ ] Decide fall recovery, checkpoints, and completion behavior before implementing them.
- [ ] Check that backgrounds and platform art maintain consistent visual hierarchy.

**Acceptance criteria**
- The route is completable and communicates the intended climbing progression.
- No special platform requires undocumented behavior.
- Failure and recovery behavior is consistent with the finalized design.
- Difficulty increases gradually rather than introducing multiple new mechanics at once.

## Milestone 10 — Opening Experience and Pet Selection

Assets: `assets/welcome/welcome-splash.jpg`, `assets/welcome/welcome-home.jpg`

**Dependencies**
- Milestone 0: welcome-image dimensions and empty interface space recorded.
- Milestone 1: scene/navigation setup exists.
- Milestone 2: single selected-pet value exists and both pets render.
- Design decisions required before the corresponding task (see Open Decisions Log): splash duration/skip/transition; start-interaction wording, tap target, and destination; pet-selection placement; initial default pet; title/prompt typography.

Parts that do **not** depend on open decisions can be built first (10a); the rest waits for confirmation (10b).

### 10a — Can start once Milestones 0–2 are complete
- [x] Add a splash screen that displays `welcome-splash.jpg` full-screen with no overlaid UI. *(`SplashScene`.)*
- [x] Add a home screen that displays `welcome-home.jpg` full-screen. *(`HomeScene`.)*
- [x] Render the `ONE MORE STEP` title and the start prompt as application UI above the home background, placed in the image's empty interface space. Keep the copy in one configurable place. *(`src/game/config/openingConfig.ts`; typography temporary.)*
- [x] Keep each screen independent so the splash → home transition and the start destination can be changed without rework. *(Separate scenes; timing, fade and destination live in `openingConfig.ts`.)*
- [ ] Implement selected-pet persistence in local storage behind a small storage module: read on startup, write on selection, ignore missing/invalid/unavailable storage without crashing.
- [ ] Ensure any pet-selection interface opens with the stored pet already selected.
- [x] Verify both background images scale to portrait mobile viewports without distortion, and that the title and prompt stay readable and inside safe areas. *(Checked in emulated 375×812, 360×640 and 3:4 viewports. Safe-area insets are applied in code but not yet tested on a real notched phone; see Milestone 11.)*

### 10b — Requires confirmed design decisions
- [x] Implement the approved splash duration, skip behavior, and transition to the home screen. *(~2.5 s or tap, then 400 ms fade; a tap during the fade can't also start the game.)*
- [ ] Implement the approved start interaction (wording, tap target, destination). *(Wording `TAP TO START` and tap-anywhere done; the destination is the temporary test scene until gameplay and pet-selection placement exist.)*
- [ ] Implement the player-facing pet-selection interface in its approved placement (menu or start flow).
- [ ] Apply the approved initial default pet for first-time players. Until it is decided, use a clearly documented temporary development value and do not present it as a design decision.
- [ ] Replace the Milestone 2 development-only pet toggle with the real selection flow.

**Acceptance criteria**
- The splash shows only its artwork: no pets, characters, buttons, menus, or gameplay UI are added by the application.
- The home background is shown without baked-in text; the title and start prompt are application-rendered and can be changed without touching the image.
- Starting from the home screen reaches gameplay through the approved flow.
- Selecting Boba or Choco changes only visuals; physics and abilities are identical.
- After reloading the game, the previously selected pet is restored and pre-selected when the selection interface opens.
- Missing or corrupted stored data falls back safely without breaking the start flow.
- No unapproved menu screens or features were added.

## Milestone 11 — Mobile Usability and Build Quality

- [ ] Test on a real mobile browser.
- [ ] Check portrait/landscape behavior and scaling.
- [ ] Check touch target sizes and safe areas.
- [ ] Test rapid taps, held inputs, interrupted touches, and simultaneous direction/jump.
- [ ] Verify all assets load in a production build.
- [ ] Test the full flow on a phone: splash → home screen → start → (pet selection, per approved placement) → gameplay, including reload with a remembered pet.
- [ ] Check performance during background transitions and multiple platform animations.
- [ ] Resolve console errors and missing assets.
- [ ] Document how to run and build the project.

**Acceptance criteria**
- Controls are usable on a phone.
- The game remains readable at small screen sizes.
- Production asset paths work.
- No critical console errors or game-breaking collision issues remain.

## Milestone 12 — PWA and Optional Native Packaging

Do not prioritize packaging before the core gameplay loop is stable.

- [ ] Decide whether installable PWA behavior is needed.
- [ ] Configure manifest, icons, and caching if approved.
- [ ] Define offline expectations.
- [ ] Evaluate Capacitor only if app-store distribution or native APIs justify it.
- [ ] Test packaged builds independently from browser builds.

**Acceptance criteria**
- The release target is explicit.
- Asset loading and touch controls work in the chosen delivery mode.
- Any offline and platform-specific behavior is tested rather than assumed.

## Ongoing Definition of Done

A task is complete only when:
- Its intended behavior is implemented.
- Relevant edge cases are tested.
- Assets and frame layouts are verified.
- No unrelated existing functionality was broken.
- Build/runtime errors are resolved.
- Important tunable values and decisions are documented.
- The corresponding checklist item is updated.

## Open Decisions Log

Record decisions here as they are made. Status values: **Confirmed**, **Recommended**, **Open**, **Implemented** (verified in code only).

### Confirmed decisions (not yet implemented)

| Decision | Status |
|---|---|
| Splash (`welcome-splash.jpg`) introduces the game's identity and vertical climbing; contains no pets, characters, buttons, menus, or gameplay UI | Confirmed |
| Home screen (`welcome-home.jpg`) is the entry point after the splash; background contains no text, logo, characters, buttons, or UI | Confirmed |
| Title `ONE MORE STEP` and a start prompt are rendered by the application over the home background | Confirmed |
| Pet selection (Boba or Choco) exists somewhere in the menu or start flow | Confirmed |
| Pets differ visually only; same physics and abilities | Confirmed |
| Previously selected pet is remembered and pre-selected whenever selection opens again | Confirmed |
| Engine: Phaser 3 + TypeScript + Vite (2026-10-21) | Confirmed |
| Portrait-first target, despite landscape world backgrounds (2026-10-21) | Confirmed |
| Splash title logo baked into `welcome-splash.jpg` is accepted as-is (2026-10-21) | Confirmed |
| Asset inventory of 20 files is complete (2026-10-21) | Confirmed |
| Vite serves art directly from `assets/`, no repository copies (2026-10-21) | Confirmed |
| A build step may generate downscaled/repacked derivatives into a separate generated folder, never `assets/` (2026-10-21) | Confirmed |
| Splash shows ~2.5 s or until a tap, then fades to the home screen (2026-10-21) | Confirmed |
| Home screen shows the title and `TAP TO START`; title in the top cloud band of the empty interface space (2026-10-21) | Confirmed |
| Tap anywhere on the home screen starts; leads to the test scene until gameplay exists (2026-10-21) | Confirmed |
| Midair sheets serve both jumping and falling: rise / apex / fall chosen from vertical velocity and grounded state; landing returns to idle/walk; bouncy launches stay in midair (2026-10-21) | Confirmed |
| Overlapping sprite frames are handled with explicit frame metadata and frame extraction, not by editing art (2026-10-21) | Confirmed |
| Pet standing height ≈ 12% of viewport height (range 10–15%), aspect preserved, both pets comparable; one shared logical collision size (2026-10-21) | Confirmed |

### Open and recommended decisions

| Decision | Status |
|---|---|
| Start interaction final destination (gameplay, pet selection, or menu) | Open; temporary: development test scene |
| Title and start-prompt typography and animation | Open; temporary: bold rounded system font, outline, no animation |
| Exact start-prompt placement | Open; temporary: bottom centre over foreground grass |
| Complete menu structure | Open — do not invent |
| Pet-selection placement (menu vs. start flow) | Open |
| Initial default pet for first-time players | Open — do not assume |
| Camera behavior and logical resolution | Open |
| Movement, gravity, and jump values | Tune in playtesting (temporary defaults in `petConfig.ts`) |
| Standard platforms solid from below vs. jump-through | Open (currently solid) |
| Wall-bounce input: hold onto the wall, slide down gradually, press JUMP to bounce (2026-10-21) | Confirmed |
| Wall-bounce contact side, hold/slide timing, strength, and cooldown | Open; temporary defaults in `WALL_BOUNCE` |
| Airborne momentum with no direction held | Open; temporary: momentum kept |
| Mushroom bounce strength and horizontal impulse | Open |
| Temporary-leaf timer and warning duration | Open |
| Temporary-leaf collision-disable timing | Open |
| Temporary-leaf respawn behavior | Open |
| Moving-platform paths and speed | Open |
| Fall recovery and checkpoints | Open |
| Level completion behavior | Open |
| `tricks` animation purpose | Open |
| Sprite-sheet frame layout | Measured: see [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md) |
| Sprite-sheet frame rates | Open |
| Background thresholds and parallax speed | Open |