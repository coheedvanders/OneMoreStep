# DEVELOPMENT_PLAN — archive

The full text of `DEVELOPMENT_PLAN.md` before it was summarised on 2026-10-29, kept word for word: the history behind the summary (owner quotes, earlier versions, rationale, research, verification evidence and measurements). Later superseded text is appended at the end under dated headings. Read only when asked to look back, or when the summary does not say enough.

---

# ONE MORE STEP — Development Plan

## How to Use This Plan

Track work in small, verifiable milestones. Do not start later mechanics until the current milestone meets its acceptance criteria. Update the checkboxes and record important implementation decisions as work progresses.

This plan holds the milestones, how each item was verified, and the dated decision log. What the game is lives in `GAME_DESIGN.md`; how it is built and the temporary values in use live in `TECH_STACK.md`; art measurements live in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md) (re-runnable with `tools/asset_audit.py`).

Checkboxes record verified work only; a plan or code draft is not completion. Verification notes are kept as written at the time, so older ones may name files, values, or behaviour that changed later (for example the best *height*, the sample route as START's destination, or `DEFAULT_PET`); the decision log and the other docs say what is current.

Status on 2026-10-22: Milestones 0–10 are built, with their owner playtests and tuning still open (the unticked items). Nothing has been tested on a real phone yet (Milestone 11).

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
- [x] Decide whether standard platforms are solid from below or can be jumped through from underneath. *(Decided 2026-10-21: one-way, jump-through; GAME_DESIGN §7.1.)*
- [x] Implement one-way standard platforms. *(Only the top face collides. Verified: jumping up through a platform lands on it; an airborne pet passes through a platform's side; walking under platforms never bumps; standing on one holds at a constant height.)*
- [x] Create a small test route with short gaps. *(Dev playground room 5 "Little Gap route":*
  - *10 platforms climbing a zig-zag (right, left, right), 75 px up per hop, with 50–100 px gaps.*
  - *Completed 6/6 runs (3 per pet) with scripted player-like input, every hop landing on its intended platform, about 8 s to the goal.)*

Validation of the one-way decision (2026-10-21, room 5):
- **Chaining jumps:** the route runs as one continuous chain of hops.
- **Landings:** with one-way platforms the pet lands on any platform its feet rise above. A first layout with rows 150 px apart made normal hops skip whole rows (too easy). Fixed by layout (GAME_DESIGN §6 rule), not by making platforms solid.
- **Recovering from mistakes:** walking off a platform lands on the previous one in the route, so a slip costs one step. From the floor, the pet can jump straight up through the first platform.
- **Motivation and fun:** need human playtests.
- [ ] Tune initial movement values through repeated playtests.
  - *First round (2026-10-21): the owner found movement slow; run 260 → 400 px/s, jump 820 → 1040 px/s, gravity 2000 → 2600 px/s².*
  - *Air braking: normal jumps slow down when no direction is held (needed for precise short hops); launches keep momentum.*
  - *A dev tuning panel (Tune button, dev builds) now allows live tuning. Waiting on owner playtests.*
- [x] Evaluate optional coyote time and jump buffering only after basic movement works.
  - *Implemented as two separate switches in `JUMP_ASSIST`, both in the tuning panel. Coyote time is ON (owner, 2026-10-21); the jump buffer is OFF.*
  - *Verified with assist on: a jump 63 ms after walking off an edge works (fails with assist off); a jump pressed 82 ms before landing fires on landing (lost with assist off). Presses outside the 100 ms / 120 ms windows are ignored either way, and there is no double jump.*
  - *Recommendation for the buffer: turn it on too. Awaiting owner approval.*

Verified for both pets (dev playground, mobile viewport):
- Standing still 3 s gives 180 frames at an identical height, grounded and idle.
- Five jumps in place all peak at 199 px.
- A 4 px foothold on an edge lands; missing by 2 px falls.
- Jumping into a platform corner from below never ends inside a platform and never teleports.
- Wall bounce, mushroom, and riding still work after the movement changes.

**Acceptance criteria**
- The pet can walk, jump, fall, and land reliably.
- Standard platforms support standing and jumping without jitter.
- Collision does not incorrectly include large transparent margins.
- The basic “walk, jump the little gap, land, continue” loop is playable.

## Milestone 4 — Camera and Background Progression

- [x] Choose the initial camera-follow behavior. *(Confirmed 2026-10-21: vertical-only smooth follow with the pet in the lower part of the screen, no sideways scrolling. Tuning values are in `CAMERA` in `src/game/systems/CameraController.ts`: pet ~62% down, dead zone 10%.)*
- [x] Add the five backgrounds in the required order. *(`BackgroundController`; Starting → Lower → Mid → Higher → Peak.)*
- [x] Implement background parallax where appropriate. *(Vertical drift: each tier sinks slowly as the pet climbs; images drawn 12% larger than cover to allow it.)*
- [x] Implement gradual tier transitions.
  - *Revised 2026-10-21 per owner decision: tiers follow the pet's world-space level progress with the configurable ranges 0 / 15 / 35 / 55 / 80%.*
  - *Blends start 6% before each boundary; 3% hysteresis; eased.*
- [x] Verify the owner's tier-progression rules in the game (tall climb room):
  - *Tiers are fully shown within their ranges and blend over 6% before each boundary.*
  - *A jump in place left progress unchanged. Stepping down one or two platforms near the 15% boundary kept the Lower tier (hysteresis); a four-platform drop followed down.*
  - *Changing the screen size from 1559 to 1280 px tall didn't change progress.*
  - *Real climb: 26/26 hops, with a largest visible change of 1.7% per frame.*
- [x] Keep background art separate from collision and gameplay objects. *(Screen-fixed images, no physics bodies.)*
- [x] Verify the peak background contains only clouds and decorative vines, without trees or ground. *(Milestone 0 audit, by eye; ASSET_INVENTORY.md.)*

Verified in dev playground room 6 "Tall climb" (a world 6400 px tall, 78 platforms, mobile viewport):
- **Full climb (Boba):** 77/77 hops landed on target. The next platform was on screen before every jump.
- **Choco:** 24 hops mid-climb with no misses, next platform visible 24/24.
- **Framing:** with the camera free to move, the pet stayed 56–68% down the screen (target 62%).
- **Backgrounds:** tiers appeared in order: starting → starting+lower → lower → lower+mid → mid → mid+higher → higher → higher+peak → peak.
- **Smoothness:** the largest visible change was 0.6% per 2.4 px of camera travel, so there are no hard cuts.
- **Performance:** 60 fps in the dev pane.
- **Short rooms (one screen tall):** the camera stays fixed with the floor at the bottom, showing the Starting background.

**Acceptance criteria**
- The camera keeps the pet and next landing area readable.
- Background progression follows Starting → Lower → Mid → Higher → Peak.
- Transitions are not abrupt or visually confusing.
- Decorative backgrounds never create collisions.

## Milestone 5 — Wall Bounce

Started early as a prototype at the owner's request (2026-10-21), ahead of Milestones 3–4. Behaviour values are temporary defaults (GAME_DESIGN §7.5).

- [x] Inspect `platform-wallbounce.png` and define its collision boundary. *(Front face = straight edge, source x 1572; back face = the bulging edge's median, x 1141; collision = solid body between them, top at source y ≈ 176. Revised 2026-10-21 when both sides and the top were confirmed.)*
- [x] Implement a vertical wall-bounce surface. *(`WallBounceSurface`, `WallBounce`.)*
- [x] Decide and document the valid contact direction and input behavior. *(Input decided 2026-10-21: hold, slide down gradually, press JUMP to bounce. Both sides of a trunk are grabbable, confirmed 2026-10-21. Verified for both pets in room 8 "Trunk sides": each face grabs, the sprite faces the trunk, and JUMP bounces away from the held face.)*
- [x] Implement the confirmed hold → gradual slide → JUMP-to-bounce behaviour. *(Verified for both pets: ~250 ms hold, slide capped at 220 px/s, JUMP bounces during the hold or the slide; pushing away lets go; landing lets go.)*
- [x] Configure bounce strength and any cooldown. *(`WALL_BOUNCE` in `petConfig.ts`: hold 250 ms, slide 600 px/s² up to 220 px/s, away 420 px/s, up 980 px/s, 250 ms cooldown, 180 ms input lock; temporary values.)*
- [x] Prevent repeated triggers from one continuous contact. *(Verified: one grab per contact; no second grab of the same wall before landing; no grab while grounded.)*
- [x] Test wall bounce with gaps and upward routes. *(Dev playground room 7 "Wall route", two screens tall with camera follow:*
  - *A 300 px-high ledge, too high for a normal jump, is reached by jumping at a wall, grabbing, and JUMPing off.*
  - *A shaft between two facing trunks 220 px apart is climbed by bouncing back and forth: 5 grabs, ~176 px gained per bounce, ending on an exit ledge.*
  - *4/4 runs (2 per pet) gave identical results. The camera kept the pet 55–74% down the screen; 60 fps.)*
- [x] Decide what landing on top of a wall-bounce trunk does. *(Confirmed 2026-10-21: the pet can stand on it. Verified for both pets in room 8: climbing two steps and jumping onto the top lands there, standing still for 90 frames at a constant height; walking off the edge drops to the floor without a grab. Room 7 still completes for both pets.)*

**Acceptance criteria**
- Wall bounce redirects the pet predictably.
- The wall is not accidentally treated as a standard walkable platform.
- One contact cannot generate uncontrolled repeated bounces.
- The behavior works with both pets.

## Milestone 6 — Bouncy Mushroom Platform

Asset: `assets/world/the-sprout-trail/platform/platform-bouncy.png`

Started early as a prototype at the owner's request (2026-10-21), in the dev playground's "Bouncy mushroom" room. Values are temporary (GAME_DESIGN §7.2).

- [x] Verify whether the actual image contains six frames and identify the exact frame layout. *(Six frames, one row, all standing on y 971; ASSET_INVENTORY.md.)*
- [x] Register the resting, compression, deep compression, maximum squash, rebound, and restored poses according to the actual artwork.
- [x] Implement a valid top-landing trigger. *(Pet resting on the flat collision top.)*
- [x] Add a configurable stronger upward impulse. *(`MUSHROOM.launchVelocity` 1500 px/s; measured peak 389 px above the cap vs 199 px for a normal jump.)*
- [ ] Decide whether horizontal impulse is needed; leave it out unless approved. *(Left out.)*
- [x] Prevent multiple bounce triggers during one landing. *(Verified: one launch per landing, both pets.)*
- [x] Return to the resting pose after the animation. *(Ends on frame 6, which is the resting pose.)*
- [ ] Tune bounce force and animation timing.

**Acceptance criteria**
- The mushroom is visually distinct from a standard platform.
- A valid landing triggers one bounce.
- The pet is launched higher than with an ordinary jump.
- The animation plays in the intended sequence and returns to idle.
- Collision remains predictable during deformation.

## Milestone 7 — Temporary Leaf Platform

Asset: `assets/world/the-sprout-trail/platform/platform-temporary.png`

Started early as a prototype at the owner's request (2026-10-21), in the dev playground's "Temporary leaf" room. Values are temporary (GAME_DESIGN §7.4).

- [x] Verify the actual sprite-sheet frame count and layout. *(Six frames in the documented order; ASSET_INVENTORY.md.)*
- [x] Configure the resting pose.
- [x] Implement a landing-triggered timer. *(Verified: standing beside a leaf doesn't trigger it; the timer keeps running after the pet leaves.)*
- [x] Implement initial bending. *(Frame 2, 0.25 s.)*
- [x] Implement a readable warning shake. *(Frames 3 ↔ 4 alternating, 0.75 s.)*
- [x] Implement a more intense shake before collapse. *(Frame 4 in the alternation; there is no separate faster stage yet.)*
- [x] Play the collapse and disappearing animation. *(Frames 5 → 6 → hidden.)*
- [x] Disable collision at the intended point in the sequence. *(Temporary: at collapse start, ~1 s after landing; verified the pet starts falling on the next frame.)*
- [ ] Decide whether the leaf respawns; do not implement respawn without approval. *(No respawn; dev "reset room" only.)*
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

Started early as a prototype at the owner's request (2026-10-21), in the dev playground's "Moving platforms" room. Values are temporary (GAME_DESIGN §7.3).

- [x] Inspect `platform-moving.png`. *(Single image; walkable top y 532–534; ASSET_INVENTORY.md.)*
- [x] Implement configurable horizontal and/or vertical movement.
- [x] Define path range, speed, and optional pauses. *(Per-instance axis and range; 120 px/s, 0.5 s pauses, temporary.)*
- [x] Ensure a standing pet is carried or supported reliably. *(Verified for both pets over full paths and turnarounds: always grounded, idle, feet gap 0, constant offset.)*
- [x] Test jumping on and off at different points in the path. *(Jumping off and landing back on the horizontal mover, and from the vertical mover's top onto a ledge, work. Only a few points tested.)*

**Acceptance criteria**
- Movement is controlled by game logic, not baked into the image.
- The pet does not jitter, slide unexpectedly, or detach during ordinary standing.
- Movement parameters can be tuned per platform instance.

## Milestone 9 — Level Assembly and Game Feel

- [x] Build a short representative route using all approved platform types. *(Dev playground room 9 "Sample route", 2026-10-21: a world 4400 px tall, 15 ledges, 1 mushroom, 3 leaves, 2 movers, 3 trunks; ~3,700 px of climb from the floor to the goal. A dev test room, not final level design.)*
- [x] Ensure every gap is possible with the current movement rules. *(Scripted player-like runs, keyboard input only, mobile viewport: Boba and Choco each completed the whole route, every hop landing on its intended platform. Choco's full run took 24.6 s. Mushroom launch measured 389 px above the cap, 52 px short of the ledge above it, so a launch can't skip a step.)*
- [x] Introduce special mechanics progressively. *(One new platform type per section, each followed by standard hops: standard → mushroom → leaves → horizontal mover → vertical mover → wall gap → trunk shaft → goal. Background tiers run Starting → Peak over the climb.)*
- [ ] Tune platform spacing, bounce strength, wall-bounce behavior, and temporary-leaf warning time.
- [x] Decide fall recovery, checkpoints, and completion behavior before implementing them. *(Confirmed 2026-10-21, GAME_DESIGN §2 Core loop: falling off the bottom of the screen ends the run, there are no checkpoints within a run, and reaching the Vinebound Peak completes World 1. Implementation is Milestone 9b.)*
- [x] Check that backgrounds and platform art maintain consistent visual hierarchy. *(2026-10-22, room 9, mobile viewport, no debug overlays; screenshots at 0%, 30%, 45%, 74% and 96% of the climb.*
  - *Platforms (dark soil under a mint top), trunks and the mushroom read clearly on all five tiers.*
  - *Weakest spot: mint leaves over the High Canopy's green treetops. Still readable, because the background is hazy and the leaves have darker edges; worth a look in phone playtests.*
  - *The white BEST line nearly vanished on the pale cloud tiers, so it now has a dark outline (`RunHud.addBestLine`).)*

**Acceptance criteria**
- The route is completable and communicates the intended climbing progression.
- No special platform requires undocumented behavior.
- Failure and recovery behavior is consistent with the finalized design.
- Difficulty increases gradually rather than introducing multiple new mechanics at once.

## Milestone 9b — Run Loop: Game Over, Retry, and Rewards

Confirmed 2026-10-21 (GAME_DESIGN §2 Core loop). Implemented 2026-10-22 in run mode, which the room data switches on; room 9 "Sample route" uses it. Verified in a 375 × 812 mobile viewport with scripted input. Open details use labelled temporary defaults (GAME_DESIGN §2, "Implementation").

- [x] During a run, the camera only goes up and never scrolls back down. Dev test rooms may keep the follow-both-ways camera. *(`CameraController` rise-only mode. Verified: the camera never moved down during falls or the whole climb, and a non-run room (tall climb) still follows down.)*
- [x] Falling below the bottom of the screen ends the run (game over). *(Verified: the run ended 267 ms after the pet stepped off a ledge with nothing below on screen. Short drops onto platforms still in view don't end it. The floor stays as the starting ground; once it is off screen, a fall ends the run before reaching it.)*
- [x] Run state lives in its own module, separate from scenes and sprites: this run's height, the furthest tier, and running / over / complete. *(`src/game/state/runState.ts`, unit-tested.)*
- [x] The game-over screen appears within 1 s and shows the height, the best height, and the furthest tier, with `TAP TO RETRY`. *(About 0.63 s after leaving the ledge: 267 ms falling plus a 350 ms delay.)*
- [x] Instant retry: one tap rebuilds the level (leaves, movers, mushrooms) and starts at the base, with no loading or extra screens. *(Verified: a tap gave a new run at the base in 166 ms, with physics running and all leaves `available`.)*
- [x] A best-height line is drawn across the world at the record. *(Verified at the previous record's height, after a retry and after a reload.)*
- [x] The first time a run reaches each tier, a banner shows the tier's name. *(Full climb: Lower Canopy, High Canopy, Cloudline, Vinebound Peak, once each, in order.)*
- [x] The best height is saved locally with a safe fallback: missing, invalid, or blocked storage means no record and no crash. Unit-test the read/validate logic. *(Replaced in Milestone 9c by `bestPlatformStore.ts`, tested the same way. Originally `bestHeightStore.ts`. `npm test` covers missing, 12 invalid values, and throwing storage. In the game: survived a reload, and a corrupted value started a clean run with no errors.)*
- [x] Reaching the Vinebound Peak completes World 1. *(Superseded 2026-10-22: the run is endless and completion was removed in Milestone 9c. Standing on the top platform shows `WORLD 1 COMPLETE` with height, best, and tier. Verified with Choco: 36 m, saved. The completion screen's final content and what follows are Open; temporarily it offers the same one-tap new run.)*
- [ ] Playtest the run loop on a real phone, including how the game-over and banner timings feel.

**Acceptance criteria**
- A fall off the bottom ends the run every time, and only then.
- Getting from game over back to playing takes one tap and under about 1 s.
- Height and best height are correct, the best survives a reload, and bad storage never crashes the game.
- Each tier's banner shows once per run.
- Nothing beyond the current run is lost.
- No unapproved screens, menus, ads, or popups are added.

## Milestone 9c — Climbs and the World Generator

Confirmed 2026-10-22 (GAME_DESIGN §2 revision, §6 "Climbs", §8):
- The run is endless, the score is the platform number, and tiers go by platform number.
- A world has several climbs, picked at random each run.
- The owner builds climbs in a dev-only World Generator with manual and auto ranges per tier. The Peak is generated during play.
- Trunks are manual only, and climbs are saved as repo files.

World Generator (implemented 2026-10-22):
- [x] Climb format and plan (`src/game/levels/climb.ts`): numbered platforms by walkable surface and height above the base; tiers and ranges with validation. *(Unit-tested.)*
- [x] Jump model and checker (`reach.ts`): reachability from the real movement values, with mushroom launches, movers at their path ends, and hop arcs that could catch the pet. *(Unit-tested. The model gives 199 px and 389 px peaks, matching the game's measurements. Arc margins were widened twice after test-play landings: 40 px overshoot, 12 px above the peak.)*
- [x] Generator (`generator.ts`): seeded, one random stream per range; tier rules; a systematic search when random tries fail. *(Unit-tested: full 999-platform climbs for several seeds have 0 errors, stay inside the world, keep climbing, and use only each tier's types. Across 8 seeds: 0 errors, about 8 warnings per climb.)*
- [x] Editor screen (`?editor`, dev server): plan per tier, Generate / Regenerate all, schematic view with tier bands, range strips, numbers, and problem outlines; problem list; go to #. *(Verified in the browser.)*
- [x] Manual editing: drag, arrow-key nudge, type, width, mushroom, mover path, trunks; auto ranges are locked. *(Verified: dragging #5 updated it, snapped it, re-checked it ("#4 → #5 is too high"), and saved the draft.)*
- [x] Test-play from any platform and back. *(Verified: "Play from #20" spawned the pet on #20 and Esc returned to the editor with edits intact. Simulated input landed every hop from #21 to #100 on a freshly generated climb.)*
- [x] Save to the repo. *(Verified: `src/game/levels/world1/climb-01.json`, 999 platforms, one per line. The editor's climb list updated without a page reload.)*
- [x] Checker warns when a trunk is in a hop's way (2026-10-22). *(Unit tests:*
  - *the trunk from the 2k run's first attempt is flagged;*
  - *a trunk starting level with its start ledge is clear;*
  - *the played-through wall section raises no trunk warnings;*
  - *a trunk beside a hop but below its take-off is clear.*
  - *On the 2k test climb it flags two real hazards: #27 → #28 and #658 → #659, where a jump from under the copied gap trunk would hit it.*
  - *In the World Generator, a trunk hung over #10 listed four warnings in the problem list; removing it brought `climb-01` back to 0 errors and 12 warnings, unchanged from before the rule.)*

Game (implemented 2026-10-22, `ClimbScene`):
- [x] The run plays a saved climb picked at random, instead of the sample route. *(Verified: START and TAP TO RETRY both opened `climb-01`. Only one climb is saved, so the random pick among several is not yet exercised.)*
- [x] Platforms are built as the pet climbs and removed below the screen (rolling window), so long climbs stay light. *(Verified: 16–27 platforms live at any time across 1,100 platforms; 60 fps throughout in the dev pane.)*
- [x] The endless Peak (1000+) is generated during the run. *(Verified: 200 Peak platforms generated in four chunks of 50 during a climb to #1100, each ahead of the pet, with every hop landed.)*
- [x] Tiers and banners go by platform number; the score and best are platform numbers (best-height storage moves to a best-platform value). *(Verified: banners once each, at the first platform of each tier: Lower Canopy, High Canopy, Cloudline, Vinebound Peak. The game-over panel shows `PLATFORM 697`, `BEST 697`, `NEW BEST!`, `REACHED: The Cloudline`. `bestPlatformStore.ts` is unit-tested like the old store.)*
- [ ] Make the owner's climbs. *(`climb01` (was `climb-01`) is a generated test climb, regenerated 2026-10-22 with the fixed generator: 999 platforms, 0 errors, 12 warnings. Regenerated again 2026-10-23 with the placement rules (Milestone 9m): 999 platforms, 60 gates, 23 trunks, 0 errors, 13 warnings (the wall gates). Replace or delete it. A world takes 10 climbs.)*

Full climb test (2026-10-22, `climb-01`, Choco, 375 × 812 viewport, real flow from the splash, scripted keyboard input that runs and chains momentum jumps from the first platform):
- **First attempt** (before the fixes below) ended at #635, waiting on a leaf for a mover. It also found jumps from below stopping dead under solid mushrooms. Both were fixed: mushrooms are jump-through, and the generator never puts a mover after a leaf or a mover.
- **Run 1** (fixed climb): 1 → 697, every hop landed. 60 fps, 17–27 live platforms. Momentum jumps were about 55% of all jumps, chains of up to ×1.75. Skips: 88 of one platform, 2 of two, 1 of three. It ended at #697: the script let go of the direction mid-air while the mover it aimed for slid away. A player steers there, so the script was changed to keep steering toward movers.
- **#601 → #1100** (from the editor's test-play): every hop landed. 435 hops, 207 momentum jumps (chains up to ×1.78), 46 mushroom launches. Skips: 60 of one platform, 2 of two. 200 Peak platforms generated; at most 24 live platforms; 60 fps.
- **Run 2** (continuous from the base): 1 → 792 in 826 s, every hop landed. It stalled at #792 → #793 (mover → leaf), where the leaf is in reach only near one end of the mover's path. Two script faults caused it, not the level: the script waited for a gap the path never reaches, and it took fast chained momentum jumps (×1.57 and up, faster than 1300 px/s) for mushroom launches. Both are fixed in the script.
- **Not done that day:** one unbroken run from the base past #1000 with the final script. The browser pane then dropped to 1–3 fps for every page, even a bare WebGL loop, while the GPU sat idle (7% use), so the run was stopped. Together, the runs covered every platform from 1 to 1100. *(Done later the same day: see the mechanics run below.)*

Full mechanics run to #2050 (2026-10-22, owner request; Choco, 375 × 812 view, scripted input with momentum jumps throughout):
- **The climb.** The generator never makes trunks, vertical movers or mushrooms on movers, and `climb-01` has none, so the run used an in-memory test climb, not saved to the repo. It is `climb-01` with hand-made sections spliced in, everything above them shifted up so every original hop is unchanged, and kept 999 long:
  - two wall sections (#30–33, #661–664): a gap trunk bounced off to reach a high ledge, then a shaft climbed between two trunks;
  - two mover sections (#47–53, #680–686): a horizontal mover across a gap too wide to jump, a vertical mover lift, and a mushroom on a moving platform.
  - Checker: 0 errors, 21 warnings (the expected "needs the wall bounce" notes plus a few arc ones).
- **Result:** one unbroken run from the base to #2050 in 32.7 min. The run was still going at the end, 60 fps throughout, at most 27 live platforms. 1,150 Peak platforms were generated, 50 at a time. Banners appeared once each, in order: Lower Canopy, High Canopy, Cloudline, Vinebound Peak.
- **Landed on:** 1,075 standard, 185 mushroom hosts, 362 leaves, 196 horizontal movers, 2 vertical movers, 1 mushroom-topped mover.
- **Launches:** 257 mushroom launches (185 planned, 72 from landing on a cap mid-hop), 2 of them from a cap riding a mover.
- **Wall bounce:** 12 grabs and 12 bounces, 4 of 4 trunk hops landed. The pet also stood on a trunk top.
- **Momentum:** 869 momentum jumps (55% of jumps), 296 chained, best ×1.72. The 2× cap is only verified in room 1; the script rarely chains three full-speed jumps.
- **Skips:** 220 of one platform, 3 of two, and 1 of three, the three most likely a mushroom launch.
- **Effects:** 1,395 landing puffs, 689 momentum bursts, 698 walking puffs, 10 running plumes. 103 leaves and 3 motes were thrown by the pet. At most 4 ambient objects were on screen at once.
- **Script trouble, not game faults:**
  - At #663 the script lost track for 13 tries after the second shaft before carrying on. Most likely the pet was on the right trunk's top, which the script doesn't handle from a standing start.
  - The bot's air steering was fixed so it no longer steers away from a trunk it is about to grab: pushing away on contact let go instead of bouncing.
- **Found in the first attempt (fixed in the test climb):** the copied gap trunk reached 200 px below its start ledge and hung over #658, so the jump from #658 hit its solid underside and the run ended. The checker doesn't model trunks as obstacles, so a trunk like that passes the editor's checks. See "Open and recommended decisions".
- **Not covered:** Boba (this run was Choco only; Boba was covered by the shorter checks), a real phone.

**Acceptance criteria**
- Every auto range the generator produces has no reachability errors.
- Manual ranges can be arranged freely, and every problem is shown.
- Any climb can be test-played from any platform and back without losing edits.
- Saved climbs load in the game, and each run picks one at random.
- Runs continue past 999 into an endless generated Peak.

## Milestone 9d — Momentum Jump

Owner request, 2026-10-22, inspired by Icy Tower (GAME_DESIGN §5). Behaviour Confirmed; values temporary (`MOMENTUM`).

- [x] Speed ramps from walking (400 px/s) to running (600 px/s) while holding one direction on the ground. *(Measured: 404 → 600 px/s over about 0.82 s, momentum rising evenly.)*
- [x] Higher jump with momentum, up to +50% at full run; no momentum = the normal jump. *(Measured for both pets: 199 px standing, 252 px at half momentum, 301 px at full.)*
- [x] Chaining: momentum carries through the air and survives a landing for about 0.2 s. *(Verified: momentum stayed at 100% through a landing, and the next jump was a tricks jump again.)*
- [x] Resets: stopping, turning around, running into something. *(Verified: stop → 0 within 0.3 s; turn → 0 at once; the world's edge → 0.)*
- [x] A wall bounce keeps the momentum from the grab (owner, 2026-10-22); letting go without bouncing loses it. *(Verified for both pets in room 8: 0.4 at the grab, while hanging, after the bounce, and on landing; the next jump rose 240 px vs 199. Pushing away → 0. Room 7 still completes for both pets.)*
- [x] Tricks flip on jumps at 80%+ momentum: tricks frames 1–5 while rising, then the fall frame. *(Verified for both pets: frames 1 → 5 in order, then fall, then walk on landing. Half-momentum jumps keep the midair frames. Checked Choco mid-flip on screen.)*
- [x] Tuning sliders for all momentum values in the Tune panel; momentum % in the `?debug` readout.
- [x] Chain multiplier (owner, 2026-10-22): chained momentum jumps rise higher, capped at 2× the normal jump, so a chain can skip about two platforms. *(Room 1, full momentum: 301, 353, 389, 389 px for ×1.5, ×1.75, ×2, ×2; all flipped; a slow re-jump restarted at ×1.5. The `?debug` readout shows the multiplier and chain.)*
- [x] Ramp shortened from 800 ms to 300 ms (temporary). *(In the first full climb test, momentum rarely built up between turns: best jump ×1.19 over 635 platforms. At 300 ms most early jumps were momentum jumps.)*
- [x] Mushroom launches brake like normal jumps (temporary). *(At momentum speed a launch drifted past the platform above.)*
- [ ] Owner playtest of the feel: speeds, ramp time, boost, chain boost, cap, chain window, keep window, tricks threshold.

**Acceptance criteria**
- A jump with no momentum is unchanged, so every generated climb stays reachable.
- Running builds speed, and speed raises the jump smoothly.
- Quick chained jumps keep momentum; stopping or turning loses it.
- The tricks flip plays only on near-full-momentum jumps and never affects physics.

## Milestone 9e — Logo, Ambient Objects, and Effects

Owner request, 2026-10-22 (GAME_DESIGN §8 "Ambient objects and effects", §10.2 logo). Behaviour Confirmed; sizes, rates and timings temporary (`effectsConfig.ts`, `OPENING.home.logo`).

- [x] Audit the new art (logo, 4 ambient sheets, 4 effect sheets, prompts, style guide) and record it. *(ASSET_INVENTORY.md "Logo" and "Ambient and effects"; discrepancies 12–16: most sheets have fewer than six poses, and `walking.png` is a near-copy of `landing.png`.)*
- [x] Register the files and their roles in one place. *(Then `assets.ts` URLs and `effectSheets.ts` roles, frames, anchors, loops; since Milestone 9f all of it lives in `content/worlds/the-sprout-trail/world.json`.)*
- [x] Slice every sheet from measured rectangles, not equal cells. *(Atlas 2000 × 687 with all 38 poses, checked by eye on the page; sources freed after building.)*
- [x] Home screen shows the logo, not text. *(375 × 812, 360 × 640 and 3:4: top centre in the cloud band, transparent, aspect kept, sharp; no console errors.)*
- [x] Falling leaves and rising motes spawn now and then, vary, stay clear of the pet, and despawn off screen. *(Run, mobile view: leaves moved down and motes up across 12 s. The first caps of 3 each put six on screen at once, so they were cut to 2 each with longer gaps.)*
- [x] Touching the pet swaps the object for its reaction at that spot, played once, then cleaned up. *(Verified with Boba: a leaf on the head → `fallingCollide`, a mote at the feet → `floatingCollide`. A mote 1 px outside its touch radius didn't trigger.)*
- [x] Ambient objects stay decorative: no bodies, no gameplay effect. They freeze on game over and are rebuilt each run.
- [x] A touched object is thrown instead of vanishing (owner, 2026-10-22). *(Choco, mobile view:*
  - *A leaf jumped into from below flew up at 692 px/s, topped out after about 0.7 s, and tumbled down at about 230 px/s until off screen, switching from reaction frames to the falling loop.*
  - *A leaf run into at 600 px/s went off at 630 px/s right, about 320 px, spinning to about 155°, then straightened while falling.*
  - *A mote run into went 614 px/s right and slightly up, burst over about 180 px, faded, and was removed.)*
- [x] Landing dust, and the multiplier burst instead (never both) when the jump was a momentum jump. *(Choco and Boba: a standing jump → `landing`, a ×1.5 momentum jump → `landingMultiplier` only.)*
- [x] Walking puffs vs directional running plumes, mirrored when running left. *(Both pets, logged and seen frozen on screen. A short step → one walking puff behind the feet; holding a direction → running plumes every 70 px, `flipX` when moving left.)*
- [x] No dust while standing, airborne, holding a wall, or riding a mover without walking. *(Room 4: 3 s standing on a moving mover → none. Room 8: 57 frames holding the trunk → none; sliding down to land → one landing puff.)*
- [x] Retry and cleanup. *(Three game-over → retry rounds: 56 scene objects and 30 textures each time, no growth, ~20 ms to restart. Testing found that cleanup touched sprites the scene had already destroyed, which threw and broke the retry; fixed.)*
- [x] Performance. *(60 fps in the dev pane while running, jumping and landing with ambient objects live.)*
- [ ] Owner review of the look and timing on a phone: sizes, frame rates, dust spacing, spawn rates, logo size and position.
- [ ] Owner answer: a distinct walking sheet, and complete versions of the short sheets?

**Acceptance criteria**
- The logo appears correctly on the home screen.
- Ambient objects animate naturally and react visually to the pet, with no gameplay effect.
- Walking and running dust are clearly different, and running dust follows the direction.
- Normal and momentum landings have distinct impact levels.
- Every sheet animates from its measured frames, for both pets, with no regressions.

## Milestone 9f — Content-Driven Worlds, Pets, and Opening Screens

Owner request, 2026-10-22: worlds and pets are dynamic, their assets and configuration come from JSON, no asset is hardcoded, and the splash and home screens come from configuration too. Confirmed choices: a `content/` folder, all art-specific data in JSON, a tier list per world, and free editing in manual ranges only (GAME_DESIGN "Content files").

- [x] Content files and loader. *(`content/game.json`, `content/pets/{boba,choco}/pet.json`, `content/worlds/the-sprout-trail/world.json`; `src/game/content/schema.ts` validates them and `content.ts` resolves asset paths. `src/game/assets.ts` is deleted, and no asset path is hardcoded in `src/`.)*
- [x] Opening screens from game.json. *(Splash, home, logo with its visible box and anchors, and the pet-selection background. Checked in a 375 × 812 view: splash, home with logo, pet selection.)*
- [x] Pets from pet.json. *(Sheets, frame boxes, anchors, animations, and size scale; pet ids are folder names; the default pet comes from game.json.*
  - *A temporary third pet folder appeared on the selection screen with no code change, laid out as a second row.*
  - *That check found and fixed a bug: pets sharing image files lost their sources before every atlas was built.*
  - *The folder was removed afterwards.)*
- [x] World from world.json. *(Tiers: names on banners and the game-over panel, backgrounds and their starts, plan defaults, generator rules, manual-draft weights; the last tier is endless. Also platform art measurements and effect sheets with their looks.*
  - *The run loaded `climb-01`, all five backgrounds, all five platform images, and all eight effects from it.*
  - *Room 9 rendered trunks, leaves, and movers from it.)*
- [x] Climbs belong to their world. *(`climb-01` moved to `content/worlds/the-sprout-trail/climbs/` with world id `the-sprout-trail`; the editor saves there, and only for an existing world.)*
- [x] Content tests. *(`tests/content.test.ts`: every file validates; ids match folders; the start world and default pet exist; every named asset exists; every frame box fits its PNG; saved climbs use their world's tiers and fill their plans; broken files are rejected with the field named. 46/46 tests pass.)*
- [x] No editor code in the production build. *(The bundle contains no play-editor or World Generator strings.)*

## Milestone 9g — World Generator Toolbox and In-Play Editing

Owner request, 2026-10-22: organise platforms during test-play, a toolbox of platform types to add freely, and platform numbers shown.

- [x] Toolbox in the World Generator. *(Platform, Leaf, Mover ↔, Mover ↕, Mushroom, Trunk. A click inside a manual range places one. Verified: a leaf added between #5 and #6 became #6, the range grew to 1–21, every later range and tier shifted by one, with 1000 platforms and no errors. A click in an auto range is refused with a message.)*
- [x] Delete, and renumbering by height. *(Delete key or button. Moving the added leaf above #8 renumbered it to #8 with the selection following it; deleting it restored the original plan exactly.)*
- [x] Regenerating keeps edits. *(Ranges are seeded by their place in the plan and kept ranges move with the platform below them. Unit test: after adding a platform, the next manual range stays joined and later auto ranges keep their shape, with 0 errors.)*
- [x] Platform numbers. *(Every platform in the editor view from zoom 0.12 up; a number tag on every platform during test-play.)*
- [x] Editing during test-play. *(Play from #8, E: physics paused and the pet frozen. Leaf tool and a click added a leaf as #10, rebuilt in place with its tag; dragging #12 moved it by +30 sideways and +40 up; Delete removed the leaf. E resumed (the pet walked 141 px). Esc returned to the editor with the moved platform kept.)*
- [x] No Edit mode (owner, 2026-10-24): the toolbox always shown in test-play; drags and placements pause the run only while they happen; the wheel scrolls (pausing); Back to pet #N; Pause (E) kept for panning further away. *(Dev server, test-play from #8, real mouse drag, wheel and clicks: as listed in TECH_STACK; test edits undone, the draft back to 1 error and 9 warnings, its own #1 → #2 error.)*
- [x] Owner's round (2026-10-24): the floors in view shown while scrolling; Hide/Show tools (remembered, Resume kept while paused); the plan editor removed (Generate does the job); a store every 200 floors (replacing one per tier); the World Generator panel and play editor restyled like the run menu. *(Stores: unit tests for generated climbs, the random run and the Peak, 123 pass. In the browser (dev server): the restyled panel with Generate / Regenerate all and the hand-editable stretches listed; "FLOORS 147-156" after a scroll from #150; hiding the tools left one button, remembered after a reload; a scroll added Resume, which resumed play. `climb01` still has its old stores (#101, #301, #601) until it is regenerated.)*
- [x] The World Generator's menu as a modal (☰), a properties modal on double-click (view and test-play; it replaced the Selected section), and resizing a platform by dragging its ends (view and test-play; owner, the same day). *(Dev server, real mouse double-clicks, drags, Esc and clicks: as listed in TECH_STACK; the test edits undone, the draft back to 1000 platforms, 0 errors, 10 warnings.)*
- [x] Live edit (owner, the same day): EDITOR opens the menu over the live preview (no leaving it), scrolling builds the climb as the view goes up and never pauses, no Pause/Resume, Jump here, trunks named wallbounces in the editor and resizable by their top and bottom. *(Dev server, test-play: as listed in TECH_STACK; the test edits undone.)*
- [ ] Not verified: scrolling far down below the pet in a test-play (platforms already removed below the view aren't rebuilt until the level is rebuilt by an edit); a very long scroll builds every platform in between (hundreds), heavy on a phone (the editor is a desktop tool).
- [x] The World Generator's process (owner, 2026-10-25): a number of platforms → five even tiers (the Vinebound Peak the last fifth, endless after), a store on every multiple of a tier's share, everything editable, errors only, the toolbox named by type with one Mover, Range generate that can extend the climb. *(`tests/worldGenerator.test.ts`, 3 tests: the even plan and its remainder, the endless tier in the plan, background progress across it, store spacing (old plans keep 200); Generate 1000 and 500 with stores on every multiple and no errors; Range generate in the middle (its store kept) and past the end (#1001–1100, then #1200 a store), no errors. 126 tests pass. In the browser as listed in TECH_STACK.)*
- [ ] `climb01` was made with the old plan (manual/auto ranges, stores at #101, #301, #601): Generate it afresh with the new process when ready.
- [ ] Owner trial of the toolbox and in-play editing on their own climbs.

## Milestone 9h — Multiple Worlds

Owner, 2026-10-22: more worlds will follow The Sprout Trail, each with 10 climbs picked at random per run. A world starts with the owner's art, then the audit, then its world.json (GAME_DESIGN §1, "Worlds").

- [x] Layout `content/worlds/<id>/world.json` + `climb/climb01.json` … `climb10.json`. *(`climbs/climb-01.json` moved to `climb/climb01.json`. The editor, the run, and the save route all use the new folder; a run opened `climb01` from it.)*
- [x] 10 climbs per world. *(With a temporary second world holding 10 climbs: New climb was disabled, the save route refused an 11th with "already has 10 climbs", and the content test checks the count.)*
- [x] World list in the World Generator. *(A temporary copy of world.json as `zz-test-world` appeared in the list with no code change. Picking it opened a new `climb01`; Generate and Save wrote `content/worlds/zz-test-world/climb/climb01.json`; test-play ran with that world active and Esc returned to it. Switching back to The Sprout Trail made it active again. A run from the splash still played The Sprout Trail. After removing the test world, the editor dropped the draft that named it and opened The Sprout Trail.)*
- [x] Effects built once per world, so switching worlds doesn't reuse another world's atlas.
- [x] World-selection screen (owner, 2026-10-22): after pet selection, skipped with one world. *(375 × 812, real flow from the splash, with a temporary second world (order 2):*
  - *With a best of 697 saved in the old version 1 format, The Sprout Trail showed `BEST 697` and the second world was greyed with "Reach platform 1000 in The Sprout Trail". Tapping it changed nothing.*
  - *With a best of 1000 it opened; selecting it and pressing START ran that world (its own first background, and a generated climb since it has none saved).*
  - *After a reload the screen opened with it pre-selected. With the best dropped to 10, the saved choice was locked again and the screen fell back to The Sprout Trail.*
  - *With the test world removed, pet selection's START went straight to the run on `climb01`, with the BEST line at The Sprout Trail's record.)*
- [x] Unlock in order, best per world, selected world remembered. *(`tests/worlds.test.ts`: order, default and overridden unlock platforms, a world opens only after the one before it, content checks for duplicate orders and a start world not first; selected-world storage round-trip, invalid values, blocked storage. `tests/bestPlatformStore.test.ts`: per-world bests, version 1 migration, invalid entries dropped. 52/52 tests pass.)*
- [ ] Not done: retry after a game over in a second world (the code restarts with the same data, so it stays in that world, but this wasn't played); a real phone.
- [ ] The second world's art (owner).

## Milestone 9i — Treats, Signature Skills, and the Earned Double Jump

Revised the same day (owner, 2026-10-23): there is no NITRO button. "Nitro charges" named the charging of the double jump: JUMP in midair is the double jump, every 5 charges make one, no pet starts with one, JUMP turns green while it is allowed, a counter sits by the treat counter, and Boba's Pounce moved to a skill button left of JUMP. The checks of the revision are listed after the first ones below; items 5, 9–11, 16, 18 and 19 describe the first version.

Owner request, 2026-10-23 (GAME_DESIGN §2 "Treats", §3 "Signature skills", §5 "The earned double jump"). Owner's choices that day: a sequence earns a charge when its second chained momentum jump lands; Nitro Pounce is JUMP in midair, once per air time; Paw Bounce triggers on momentum landings and is chain-neutral; treats use a temporary drawn placeholder. Values temporary (`abilityConfig.ts`, world.json tier `nitro`).

Verified 2026-10-23 in a 375 × 812 view of the real run, with keyboard input scripted in the page, plus unit tests (`tests/abilities.test.ts`, 10 tests):
- [x] 1. A treat collected → HUD 1, and `one-more-step:treats` saved as `{"v":1,"total":1}` at once.
- [x] 2. After a reload the HUD still showed 1.
- [x] 3. A fall → game over (panel: `TREATS +1`) → retry: the balance stayed 1, the run's count went back to 0.
- [x] 4. Walking back over the collected treat's spot left the count at 1.
- [x] 5. Boba: JUMP in the air pounced (vy −900 px/s, vx 520 px/s toward the held direction); Nitro charges unchanged.
- [x] 6. Boba: a ground JUMP was a normal jump; a second JUMP in the same air time did nothing; the Pounce was ready again after landing.
- [x] 7. Choco: Paw Bounce on both momentum landings of a chain, not on the rebound's own landing.
- [x] 8. Choco: the rebound's landing earned nothing; the JUMP pressed during the rebound fired on landing as chain 1 (chain-neutral). Testing found a coyote jump firing out of the rebound; fixed.
- [x] 9. Switching to Boba kept the balance and applied `nitroPounce`; a new run started at 2 charges.
- [x] 10. A run starts with 2 charges, capacity 5 in the Starting Tree.
- [x] 11. One Nitro press in the air: 1 → 0, vy −1040 px/s.
- [x] 12. A clean two-jump momentum chain: 2 → 3.
- [x] 13. Landing after spending didn't refill.
- [x] 14. A chain with a charge spent in its first jump: its qualifying landing earned nothing (stayed 2). Unit tests also cover two spends and a spend in the second jump.
- [x] 15. The next clean chain cleared the flag and earned +1.
- [x] 16. At 5 of 5 a qualifying chain showed NITRO MAX and stayed at 5; a lower later capacity keeps what is held (unit test).
- [x] 17. Capacity by tier read from world.json: 5, 5, 4, 3, 3.
- [x] 18. The NITRO button: dimmed on the ground, lit with the count in the air, count updated on the frame of use.
- [x] 19. The Nitro key on the ground did nothing; with no charges a press did nothing and the count never went below 0.
- [x] World Generator: Treat tool adds hand-placed treats in manual ranges only (an auto-range click is refused); Generate keeps them and redoes generated ones (the same count twice in a row); Save writes treats one per line with `hand`. Testing found Generate duplicating generated bonus treats that floated into a manual band; fixed with the `hand` flag.
- [x] Test-play: a treat collected counted for the run but not for the saved balance.
- [x] `climb01` got 122 generated treats in its auto ranges (platforms unchanged).
Revision checked 2026-10-23 (375 × 812 view, scripted keyboard input; unit tests rewritten for the new rules, 10 tests):
- [x] Both pets start with 0 charges; the counter shows 0 with five empty dots. No NITRO button.
- [x] Boba: a midair JUMP with no double jump ready did nothing; POUNCE (skill button left of JUMP) lit in the air, fired once (vy −900 px/s), dimmed after use, and did nothing on the ground.
- [x] 5 charges showed as 1 double jump; JUMP stayed normal on the ground and turned green in the air; a midair JUMP double-jumped (vy −1040 px/s) and spent all 5 charges, and the colour went back.
- [x] A clean two-jump chain earned 1 charge (one dot). A chain that used a double jump earned nothing (6 → 1, flagged); the next clean chain earned again.
- [x] Choco: no skill button. JUMP during his Paw Bounce with no double jump ready waited and fired on landing as the chained jump; with one ready JUMP was green during the bounce and the press double-jumped, with nothing left queued.
- [ ] Not verified: the double jump being blocked on the frame of a mushroom or wall-bounce launch (guarded in code, not exercised); the dev server's DEV buttons overlap the top counters (not in builds).
- [ ] Not verified: Boba and Choco on a phone; whether the skills feel balanced; the in-play editor's Treat tool by click (same model call as the World Generator, not clicked through); treat art (none exists).
- [ ] Owner playtest of the values.

Pawquake replaces Paw Bounce (owner, 2026-10-23): Choco's skill is now active, a vertical burst on the skill button (`QUAKE`). Items 7, 8 and the Paw Bounce checks above describe the removed skill. Checked 2026-10-23 (375 × 812 view, scripted keyboard input):
- [x] Choco has a QUAKE button left of JUMP, dimmed on the ground; pressing it on the ground did nothing.
- [x] In the air it fired once: vy −1150 px/s, vx unchanged (511 → 511 px/s while running right); one burst at the feet, gone within 600 ms; the button dimmed. A second press in the same air time, and the key held down through a whole jump, did nothing.
- [x] JUMP and QUAKE on the same frame with a double jump ready: only Pawquake fired, the 5 charges stayed; a later JUMP double-jumped.
- [x] A momentum chain that used only Pawquake still earned its charge (0 → 1); a chain that also used a double jump earned nothing (flagged).
- [x] After game over a press did nothing (no skill, no burst).
- [x] Trunk (room 8): holding the trunk kept QUAKE dimmed and a press did nothing; on the wall-bounce frame only the bounce happened; after the 180 ms push Pawquake fired.
- [x] Mushroom (room 2): Pawquake pressed one frame after a launch kept the faster launch speed (−1400 px/s) instead of slowing it. (Found while testing: Pawquake first set its speed outright; it now never slows a faster rise.)
- [x] Moving platform (room 4): a press while riding did nothing; after jumping off it fired straight up, and Choco landed back to idle.
- [x] Leaf (room 3): fired after jumping off a shaking leaf; the leaf still collapsed on its own schedule (gone 1.3 s after landing).
- [x] Boba: POUNCE unchanged (vx 520, vy −900 px/s, once per air time), no paw burst.
- [ ] Not verified: Pawquake on the exact frame of a mushroom or wall-bounce launch (guarded in code; a press one frame later was checked); a real phone; balance between the two skills.
- [ ] Pawquake art (owner): the burst sheet and a stomp pose (ASSET_INVENTORY.md, "Assets needed").

Charge earning made easier (owner, 2026-10-23, after "not counting correctly / not earning"): charges started at 0 as designed, but the white dots read as five already earned, and the chain rule (a second momentum jump within 0.3 s of landing, no turning) almost never happened in normal play; a single charge also gave no feedback. A scripted climb that re-jumps instantly earned 15 charges in 100 platforms (22 qualifying chains), so the counting itself worked.
- [x] Charge chain separate from the jump-height chain: a 700 ms window after each landing, and turning doesn't break it. *(Unit tests: exactly at the window counts, 1 ms late starts a new chain, a 450 ms gap with a turn counts; a non-momentum jump breaks the chain. In the run: momentum jump right, land, turn and run left 220 ms (momentum 0.72), jump 233 ms after landing → +1 charge.)*
- [x] Empty dots are hollow rings, earned ones filled green; every charge pops +1. *(Seen in a 375 × 812 view with 2 of 5 earned; the turning chain above popped "+1".)*
- [ ] Owner check on a phone: is earning now frequent enough? *(Superseded by Milestone 9j: charges now come from landing higher.)*

## Milestone 9j — Momentum Landing, Mana, and the Store Platform

Owner request, 2026-10-23 ("Gameplay Refinement"; GAME_DESIGN §3 "Mana", §5 "The earned double jump", §6, §7.6): charges come from landing higher instead of chains; skills cost mana; store platforms sell refills for treats, one opening every new tier (owner: "store platform appears every after new floor tier"); the owner's item art in `assets/item` for the HUD, treats and store. Values temporary (`abilityConfig.ts` `MANA`, `DOUBLE_JUMP.minRise`; world.json `store`; `STORE_STALL`).

Unit tests (`tests/abilities.test.ts`, `tests/content.test.ts`; 64 pass):
- [x] Charges: 5 per double jump; a jump from the ground that lands higher earns 1; same or lower, or a landing with no ground jump, earns nothing; one landing per jump; a sequence with a double jump earns `spent` and the flag clears at the next ground jump; the cap holds, a lower capacity keeps what is held, the store refill stops at the cap.
- [x] Mana: spend once if affordable, nothing taken otherwise, restore clipped to the max, start clamped.
- [x] Store: offer (restore, affordable, full), buy takes the price once, refuses when full or too poor (balances unchanged).
- [x] Generated climbs (3 seeds): stores exactly at #101, #301, #601, plain standard, no treats on them; a kept opener that isn't plain is left alone. Saved climbs: store platforms must be plain (content test). Item and store boxes fit their images.

In the browser (375 × 812 view of the real run, Boba, scripted keyboard input and canvas taps):
- [x] HUD shows the treat, double-jump and mana art with counts; dots and the mana bar under them.
- [x] Recharge: six hops up #1 → #6 gave 1, 2 … 6 charges; a jump in place on #6 gave nothing; hops down (#9 → #8, #7 → #6) gave nothing; a hop with a double jump (7 → 2 charges) landed higher and earned nothing; the next clean higher hop earned again.
- [x] Mana: four Pounces took 100 → 75 → 50 → 25 → 0. At 0 a press did nothing (still ready, no lift), the button stayed dimmed, the counter flashed red with NO MANA. With 25 mana the button lit in the air.
- [x] Store platform #101: the stall stood on the platform, opened and lit while Boba stood there, and closed after he left. SHOP showed only while grounded on it; Down in the air and Down off the store did nothing.
- [x] Store panel (SHOP tap): "Sprout Trail Shop", treats 40, mana 100/100, double jumps 0 with 2/15 charges; mana refill FULL. A double tap on BUY bought once (40 → 25 treats, 2 → 7 charges, saved at once); again 25 → 10, 7 → 12; then 10 treats: price red, BUY grey, nothing taken; the card showed +3 charges (capped). With mana at 70 the mana refill took 10 treats and restored +30 (to 100).
- [x] Revised the same day (owner: "15 treats = 1 double jump", not a charge refill): the item's `amount` counts whole double jumps (1). *(Unit test: 2 charges → 7 → 12, the charges towards the next one kept; full at 3 of 3; at 13 charges one more fits and the extra is dropped. In the run as Choco on #101: 1 charge, 39 treats → BUY → 1 double jump + the same dot, 24 treats, saved → BUY → 2 double jumps, 9 treats; then BUY grey and the price red. The card reads "Double jump, +1 double jump". Pawquake took 10 mana at the owner's new cost.)*
- [x] Pause and resume: physics paused while open; closing with JUMP held through the close didn't jump (grounded, vy 0 for 20 frames); Down opens and closes.
- [x] Peak: from #997, the first generated Peak platform (#1000) was a store, with SHOP.
- [x] World Generator: Store tool in the toolbox; #101 drawn with a hut; its Store box unchecked and checked again changed the draft (`store` removed, then back); Play from #101 opened the store, and a purchase took 15 from the test-play copy (40 → 25) while the saved balance stayed 40.
- [x] `climb01`: #101, #301, #601 marked as stores and widened from 143/135/131 px to 220 px (centred), so the stall stands taller than the pet; the checker still reports 0 errors and the same 12 warnings.
- [x] Counters moved over their buttons (owner, 2026-10-23: looking up to the top before pressing was confusing): double jumps and charge dots just above JUMP, mana and its bar just above the skill button, treats still at the top centre; SHOP moved up so it clears them. *(375 × 812 and 360 × 640 views, Choco: rows centred over QUAKE and JUMP, the −5 mana pop rose from the mana counter, SHOP above both counters on #101.)*
- [x] Ambient objects restore mana (owner, 2026-10-23): +3 per falling leaf or floating mote touched. *(375 × 812 view, Choco, a spawned leaf and mote moved onto the pet: 50 → 53 → 56, each thrown once; at 99 a leaf gave +1 (capped at 100) and a mote at 100 gave nothing; `+3 mana` / `+1 mana` popped where they were hit.)*
- [ ] Not verified: Choco's Pawquake cost (35) in the browser (same code path, unit-level only); a retry after buying (the run rebuilds mana and charges from config, so purchases last one run, by design); a real phone; the SHOP tap while another finger holds a direction.
- [ ] Owner review: prices and amounts, mana values, stall size next to the pet, panel look, and discrepancy 17 (how the store sheet is used).

## Milestone 9k — Run Timer, Floor Counter, and Floor Combo

Owner request, 2026-10-23 (GAME_DESIGN §2 "Run timer, floor counter and floor combo"). Owner's choices: the combo counts floors climbed; after each qualifying landing 1 s on the ground to take off again (the clock stops in the air); the timer keeps running in the store; best combo and longest run saved per world.

- [x] Combo rules and records. *(`tests/runRecords.test.ts`, 5 tests: #12 → #15 → #19 is 7; same, lower, no floor, or not above the last combo floor ends it; exactly at the window holds, 1 ms past ends it, air time doesn't count and the bar holds; records per world keep the best of each, invalid values dropped, blocked storage; time format m:ss.t and h:mm:ss.t. 70 tests pass.)*
- [x] In the run (375 × 812, Choco, scripted input): hops from the starting ground to #1 … #6 built the combo 1 → 6 (shown from 2 with a draining bar); standing past 1 s ended it and flashed "6!". FLOOR 6 at the top left, the timer at the top right counting (0:15.1 at that point).
- [x] Game over: TIME 0:14.4 and COMBO 6 in gold (first records), LONGEST RUN 0:14.4, BEST COMBO 6, saved as `{"combo":6,"timeMs":14484}` for The Sprout Trail. Retry reset the timer, floor and combo.
- [ ] Not verified: a second run not beating the records (no gold); the timer during a store visit (counts by design, not watched); a real phone. The dev server's Tune button covers the timer (dev only).
- [ ] Owner review: combo window and threshold, look and wording, whether the combo should reward anything.

Refinements (owner, 2026-10-23):
- [x] The timer starts at the first move or jump. *(Idle 1.5 s: 0:00.0; a tap right then 0.5 s: 0:00.5.)*
- [x] One double-jump cap for the run: 25 double jumps (125 charges) in every tier; the per-tier world.json `doubleJump` removed. *(The rules returned capacity 25 → 125 charges.)*
- [x] 1 treat per 50 combo floors. *(Unit test: none up to 49, 1 at 50, 2 for a landing from 51 to 160, a new combo counts from 0. In the run: a combo reaching 52 added 1 treat to the saved balance (125 → 126) and the run's count, with a `+1 treat` pop beside the combo.)*
- [x] Ambient mana by kind: a leaf +3, a mote +2. *(A spawned leaf and mote moved onto the pet: +3, +2.)*
- [x] Faster mid-air turn during a combo, keeping momentum. *(Starting ground, full momentum, jump, then left 6 frames later: without a combo 21 frames to reach −300 px/s and momentum reset to 0; with a combo 12 frames and momentum kept at 1.)*
- [ ] Not verified: a real combo of 50 floors in play (the reward path was driven directly); the turn feel on a phone.
- [x] Progressive combo turn (owner, 2026-10-23): the boost rises with the combo to a cap. *(Unit test: 0 with no combo, 2.25 at 25 floors, 3 at 50 and at 500. In the run, momentum jump right then left 6 frames in, frames to reach −300 px/s: no combo 21 (momentum reset); combo 1 → 16, 25 → 13, 50 → 11, 200 → 11 (capped), momentum kept every time.)*

## Milestone 9l — Random Run (dev room)

Owner request, 2026-10-23: a debug room where every platform is randomly generated, endless, to test whether a purely random run is fun before placement rules exist. Owner's choice: full random, but nothing unreachable, counting the reach a double jump and the skills give.

- [x] Random generator with assisted reach. *(`tests/randomRun.test.ts`, 3 tests: the assisted rise is a normal jump + a double jump + the skill; three random climbs of 999 have every hop reachable with help, more than 50 needing it, every kind present, stores at #101, #301, #601; the same seed gives the same climb; 200 more endless platforms stay reachable. 75 tests pass.)*
- [x] `?random` opens it from pet selection. *(375 × 812, Choco: the run opened on a random climb with leaves, movers both ways, mushrooms on platforms and on movers from the first platforms; the first 100 were 22 standard, 18 mushroom, 17 leaf, 16 sideways and 12 up-and-down movers, 15 mushroom-on-mover. Game over and retry gave a new seed; best platform, run records and treats in storage were unchanged.)*
- [ ] Not verified: playing it through by hand; how often a hop needs a double jump the player doesn't have yet (about a quarter of hops need one; charges come 1 per higher landing, 5 per double jump, so runs may stall: `RANDOM_RUN.help.doubleJumps` 0 counts only the skill). The DEV button overlaps the floor counter on the dev server.
- [ ] Owner playtest: is pure random fun? *(Owner, the same day: too far and always punishing, so skills and double jumps became a tax; reworked below.)*

Playable rework (owner, 2026-10-23: platforms needing help must be placed strategically, with room for combos, after Icy Tower and Doodle Jump; plan approved):
- [x] Easy backbone, gates after a wide runway, a ramp every 100 floors, breathers every 50, types unlocked by height. *(`tests/randomRun.test.ts`, 4 tests, for Boba's and Choco's reach over 3 seeds: every non-gate hop is a normal jump (over 85% of hops); each gate is reachable with its help and not without; a 220 px+ plain runway before every gate; none before floor 20; gates more than 3 apart; double-jump gates at least 8 apart; breathers every 50; stores at the tiers; only standard platforms before #30; leaves, up-and-down movers and mushrooms on movers later; same seed, same climb; 300 endless platforms stay playable. 76 tests pass.)*
- [x] In the run (375 × 812, Choco, scripted input): the first 36 floors were all normal hops, often skipping a floor, and built a 36-floor combo; the double-jump gate at #37 (516 px up) was made with a jump, a double jump and Pawquake (4 → 3 double jumps, mana 100 → 95).
- [ ] Not verified: momentum and skill gates by hand; a whole run; a phone. Normal hops often skip a floor (floors 60–130 px apart under a 199 px jump), which makes combos easy; the rise band is the knob.
- [x] Notes and report (owner, 2026-10-23). *(375 × 812, Choco, random run: floor numbers on the platforms; N and the Notes button paused the run and opened the panel prefilled with `#10 `; typing "#11 #12 too far, hard to read" with real keystrokes didn't move the pet or restart the run (r, d, space typed); Save listed the note; Copy report wrote the clipboard. The report parsed as JSON with the notes, seed, rules, gates and floors (e.g. #22, a double-jump gate, rise 456 px, gap 128 px). Trimmed to the reached floors + 40 and named floors: 5 KB at the start of a run, instead of 110 KB for all 999.)*
- [ ] Not verified: Copy last run after a retry; the panel on a phone keyboard.
- [x] Spacing fixes from the owner's first report (seed 988122761, Choco, floor 183, 15 notes; 2026-10-23): (1) floors zig-zag instead of hugging the left wall (11 of the first 19 did); (2) a floor overlapping the one below is at least 140 px higher (the "too tight" pairs rose 82–105 px while overlapping), normal rise now 110–160 px; (3) no floor above a store (#102 hid behind #101's stall); (4) the next floor is spaced from a vertical mover's peak and clear of a sideways mover's sweep (#156 peaked 16 px under #157; #165 rose through #166). *(Unit test over 3 climbs, the owner's seed included: every overlapping pair 140 px+ apart, nothing above a store, under 30% of floors at a wall, under 10% short sideways steps, the first 20 floors spread across the screen. 78 tests pass. In the run, Choco, normal jumps from a standstill: 29 of 29 landed on the next floor.)*
- [x] Wall-bounce gates (owner, 2026-10-23: added to the random run, replacing the hand-placed-only rule there). *(Unit tests over 6 climbs: at least 10 wall gates each, one trunk per wall gate, the trunk 30–70 px beside the runway and taller than the target, the target on the runway's side and out of a normal jump's reach, no normal hop running into a trunk. In the run, Choco, #52 (225 px above its runway, trunk on the left): jumping at the trunk from right beside it grabbed low and the bounce fell back to the runway; with a run-up of 140–220 px the grab came 209–226 px up and the bounce peaked ~400 px, landing on #52 in 3 of 3 tries. The report lists the trunks.)*
- [ ] Not verified: a wall gate without a run-up in normal play (the bounce from a low grab falls short; `targetRise` is the knob); trunks in the endless part (same generator list, not played).
- [x] Wall-bounce layouts reworked from the owner's second report (seed 141993504, floor 645; "the log beside #260 #261 is pointless", "#315 #316 unplayable": the trunks stood 39–51 px from the runway, so a jump grabbed them too low, or a momentum jump skipped them) into the owner's rule: a trunk in a wide gap, a trunk on the side for parkour, two facing trunks for ninja-like play. *(Unit tests over 6 climbs: all three layouts in every climb; gap and side trunks 80–180 px out, side trunks against the edge, gap trunks with 80+ px beyond; targets out of normal and momentum reach; shafts 200–230 px wide with the target two bounces up or more. 78 tests pass. In the run, Choco, scripted: side #192 (gap 116, 273 px up) and gap #404 (gap 130, 277 px up), run to the edge, jump, grab, bounce: 6 of 6 landed; 2-bounce shafts #277, #321, #405 (500 px up): 6 of 6 landed after 2 grabs; a 3-bounce shaft #527 (650 px up): 2 of 2 after 3 grabs.)*
- [ ] Owner playtest of the three layouts.
- [ ] Owner playtest of the rework. *(Owner, the same day: platforms too tight, so normal jumps skipped floors and the floor count was unfair; fixed below.)*
- [x] A normal jump never skips a floor: each platform is lifted clear of the last few normal hops' arcs (the generator's arc rules), gates and fallback hops included. *(Unit test over 2 climbs: no higher platform in any normal hop's arc. In the run, Choco, standing still before each jump so it was a normal one: 40 of 40 hops landed on exactly the next floor. With instant re-jumps that kept momentum, 8 of 24 hops skipped one floor, as momentum jumps are meant to. Normal-hop rise now 93 / 120 / 150 px at the 10th / 50th / 90th percentile.)*

## Milestone 9m — Placement Rules for Every Generated Climb

Owner request, 2026-10-23: use the random run's placement rules for the World Generator's auto ranges and the endless Peak. Owner's choices (the recommended A–D): (A) types unlock by floor as in the random run, retiring world.json's per-tier weights; (B) saved climbs size skill and double-jump gates for the weakest skill (Boba's Pounce), the Peak fits the pet played; (C) auto ranges generate trunks for wall gates, replacing "trunks in saved climbs are hand-placed only"; (D) regenerate `climb01` with its seed. Values temporary (`PLACEMENT` in `placementConfig.ts`).

- [x] One generator. *(`randomRun.ts` → `placement.ts` (`PlatformGenerator`), `randomRunConfig.ts` → `placementConfig.ts` (`PLACEMENT`); `generator.ts` now fills plans with it, per range; the old tier-rules generator is gone; world.json tiers lose `generator` and `introWeights`, and the schema rejects them.)*
- [x] Gates and generated trunks in climb files. *(Platforms carry `gate`, trunks `generated`. The checker checks a gate hop with its help; a wall gate is a warning. Generate redoes generated trunks, keeps hand-placed ones and keeps new floors clear of them; the editor locks generated trunks and shows a platform's gate.)*
- [x] Rules found while testing, now in the placement rules (the random run gets them too): no two mushrooms in a row and no mover after a leaf or a mover; after a mushroom the next floor is a short step from the cap toward the side with more room (seed 42 put #797 where the launch arc left no room, an unreachable hop); floors stay out from under trunks by a jump plus the body's height (a runway under a hand trunk trapped every jump); a search-based fallback instead of a hop straight above; gate targets keep clear of trunks.
- [x] Unit tests (`tests/generator.test.ts`, rewritten; `tests/placement.test.ts`; 79 pass). *(Five full climbs: 0 errors with Boba's and with Choco's reach, every kind of gate, trunks marked generated. Inside the world and climbing. Only standard platforms before #30, no up-and-down mover before #150, no mushroom on a mover before #250, stores at each tier, no gates in manual drafts. Kind rules. Same seed, same climb; kept manual edits. Floors clear of a hand-placed trunk. Four Peak chunks after a climb: the store first, gates, 0 errors. After adding a manual platform, the next manual range stays joined and the later tiers keep their shape.)*
- [x] In the browser (375 × 812 pane, dev server). *(World Generator: Regenerate all on `climb01` gave 999 platforms, 23 trunks, 0 errors, 13 warnings, all "wall-bounce gate: test it by playing"; #80 showed "Gate: needs the wall bounce"; a generated trunk showed as locked, and moving or deleting it did nothing; Save wrote the file (60 gates, stores 225–239 px). Test-play from #79 as Choco: run to the runway's edge, jump, grab 210 px up, bounce, landed on #80 (peak 387 px). Test-play from #995: 350 Peak platforms, the store first, 24 gates, 20 Peak trunks, 0 checker errors. A normal run from the splash: `climb01`, the Peak with its store and gates, the saved climb's 23 trunks untouched (26 in the run with the Peak's). `?random`: still works, its Peak trunks added once. No console errors.)*
- [ ] Not verified: momentum, skill and double-jump gates of a saved climb played by hand (the same generator as the random run's, where they were played); Boba on a wall gate of `climb01`; a real phone.
- [ ] Owner playtest of a normal run on the new `climb01`.

## Milestone 9n — Combo Aura and Counter Feedback

Owner request, 2026-10-23 ("Combo Feedback and Aura Progression Enhancement"; plan approved with the recommended defaults): a three-stage aura behind the pet from the owner's art (`assets/aura/aura-min|mid|max.png`, the owner's correction of the paths in the request) and a punchier combo counter. Presentation only: combo rules, physics, charges, mana and treats unchanged. Values temporary (`COMBO_FEEDBACK` in `effectsConfig.ts`, labels in `RUN.copy.comboStage`).

- [x] Audit the aura sheets. *(Three 2752 × 1536 RGBA sheets, six poses each in a loop; ring centres ~457 px apart, hole ~220 px; `aura-max`'s poses overlap and pose 6 reaches the edge: ASSET_INVENTORY "Combo aura", discrepancy 18. Measured with a Node PNG decoder: Python isn't installed.)*
- [x] Content and checks. *(`content/game.json` `aura` (optional) with measured boxes; the schema validates it; `npm test` checks the boxes fit.)*
- [x] Stage mapping. *(`comboStage()` in `floorCombo.ts`, unit-tested: none below 5, min from 5, mid from 25, max from 50; driven by a real `FloorCombo` it went none → min → mid → max once each and back to none when the combo ended. 80 tests pass.)*
- [x] The aura in the run (375 × 812 pane, test-play from #2, the combo driven by timed landings). *(Choco and Boba: min at 8 floors, mid from 25, max from 50, each centred on the body (0 px off) and behind the pet; mid's crossfade hid min within the transition; max swelled once (scale 0.41 → 0.62 → back). Through a jump: 46 airborne frames, 0 px off. A combo's end faded it out, hidden after 334 ms. Three restarts: 3 aura sprites, 86 scene objects, 51 textures each time. With `aura` removed from the game content the run played on with no aura; a re-baked sheet played normally (a test that first found a stale animation after a texture was removed; fixed: a fresh bake replaces the animation). Baked textures 2436 px wide, 355–815 px tall; the 2752 × 1536 sources freed.)*
- [x] First look, then changed: in front of the platforms (depth 3.5), max's flames (~280 px above and below the pet) covered the platforms around it, so the aura now sits behind the platforms (depth 0.5), max is a little smaller and fainter (×1.12, alpha 0.75) and its swell smaller (×1.2). Fast follow-up increases cut a stage's glow short, so plain increases now leave it running.
- [x] The counter. *(The number at 76 px in the stage's colour (gold, mint at 25, coral-gold at 50), `COMBO` smaller above it; each increase punched it to ×1.25 and back with a halo; reaching each stage showed `NICE!`, `MOMENTUM!`, `ON FIRE!` once, fading out; at max the label was larger and the punch the strongest.)*
- [ ] Not verified: a long real combo played by hand (the stages were driven by calling the combo's own landing logic; the HUD and aura read the same value the game always used); the look on a phone, other screen sizes, the Canvas renderer.
- [ ] Owner review: stage thresholds, aura size and opacity, layering behind the platforms, colours and label wording, and discrepancy 18 (separated `aura-max` poses).

## Milestone 9o — Playtest Feedback, Round 1

The first phone playtest (the owner's wife, iPhone, Safari on the dev server, 2026-10-23) gave six notes; the owner approved the recommended fix for each.

- [x] The screen "hangs" and buttons don't press (iPhone Safari). *(Reproduced in the pane's phone emulation with synthetic touch events: a held RIGHT, a focus loss, and its release never delivered → every later tap ignored for the rest of the run; a lost release without a focus change → the pet ran on with no finger down; three lost releases → JUMP refused (slots full). Fixed in `InputController`: pointers missing from the browser's `touches` list are reset, a focus loss resets every touch, 5 touch slots. After the fix, in the same emulation: taps after the lost release jumped (twice); the pet stopped at the next touch; four lost releases, then JUMP worked with nothing left stuck; holding LEFT while tapping JUMP kept LEFT held through the jump.)*
- [x] Smaller pet. *(10.5% of the screen's height instead of 12%, visual only (Boba 11.6%, Choco 9.5%); the collision body and every reach unchanged. Seen in a 375 × 812 run.)*
- [x] Tutorial. *(Seven one-time tips during play, saved per device (`tipsStore.ts`, unit-tested: round trip, unknown ids dropped, invalid and blocked storage). In a normal run in phone emulation with no tips saved: the first jump showed "Tap QUAKE in the air for a boost. It costs 5 mana." over the QUAKE button and saved it; a landing higher showed the charge tip; the combo tip at 5 floors under the counter; the double-jump tip over JUMP pushed in from the edge with its arrow on the button; shop, treat and mana tips placed and queued (two waiting, a seen one ignored); all seven saved as seen. Not in test-play or the random run.)*
- [x] Jump dust. *(A take-off puff on every jump; a momentum jump at full speed left the take-off puff, four shrinking trail puffs, then the momentum landing burst.)*
- [x] More exciting combo. *("+1" floats on each combo landing; the edge glow, first too faint at 0.32 / 0.5 alpha and 90 px on the pale sky, now 0.55 / 0.8 and 130 px, clearly coral at max on the left, right and top; a camera shake on reaching each stage; `COMBO 20!` popped in the centre when a 20-floor combo ended.)*
- [x] Every 100 floors. *(Standing on #100: `100 FLOORS!` popped in at the centre, the counter showed a big 100 and punched, the next banner set for 200. The floor counter is now `FLOOR` over a 48 px number; the dev server's DEV buttons moved below it.)*
- [ ] Not verified: on a real iPhone (the freeze fix most of all: the emulation drove Chrome's touch events, not Safari's); a real 100th floor reached by playing (#100 was set directly); the tips in a full first run by hand.
- [ ] Owner playtest of round 1 on the phone, ideally with the production preview (`npm run build`, then `npx vite preview --host`). *(Round 2 below: the hang persisted at the HUD moments.)*

## Milestone 9p — Playtest Feedback, Round 2

The owner's second iPhone test (2026-10-23): "the dust trail must be like the Icy Tower", and button taps still hang at these events: the floor banner, the combo, the combo ending, the tutorial tips, and the combo shake. Plan approved with the recommendations.

- [x] Why: measured every one of those events uploading textures to the GPU (Phaser Text redraws: up to 7 uploads and 274 KB per event, ~11 a second for the timer), slow on iPhone Safari; and buttons read once per frame, so a tap inside a stalled frame was lost.
- [x] Taps latched at touchstart. *(A tap that began and ended between two frames jumped; a held press jumped once.)*
- [x] No GPU uploads during play: the HUD font, a tinted glow image, pooled pop-ups. *(Each event above now 0 uploads, a second of play with the timer 0.)*
- [x] No camera shake: reaching a combo stage flashes the edges instead.
- [x] Star trail like Icy Tower's. *(A momentum jump: 7 stars live behind Choco, mint, cream and gold; at max combo 6 stars in 6 different rainbow hues; the take-off puff kept; round 1's puff trail removed.)*
- [x] Found while testing: the mana counter could stay red after NO MANA (a mana gain during the flash cancelled it before it restored the colour). *(Now red during the flash, back to normal as soon as a leaf refilled it.)*
- [ ] Not verified: on the iPhone (the uploads were counted in Chrome; whether every hitch is gone there needs the phone, with the production preview).
- [ ] Owner playtest of round 2. *(Round 3 below: the trail and the max colour.)*

## Milestone 9q — Playtest Feedback, Round 3

The owner (2026-10-23): Icy Tower was only a reference: the trail should be in ONE MORE STEP's own style; the 50+ combo's red edge glow read as danger ("am I dying?"); and add some shake to the combo to make it satisfying. Plan approved.

- [x] Jump trail in the game's art: the world's pollen motes and their four-point twinkle (effect atlas frames), the coded stars removed. *(A momentum jump: 11 motes live in a golden-green stream along the arc with a twinkle near the pet, after the first size (26 px, every 24 px) read as dots and was raised to 40 px every 18 px; at max, twinkles every other mote, tinted gold; 0 GPU uploads.)*
- [x] Max colour: sunny gold instead of coral, everywhere (number, bar, edge glow at 0.65, finish, trail tint); min cream-gold, mid mint; `ON FIRE!` → `SKY HIGH!`. *(Seen at a 55 combo: warm golden edges, a gold 55, SKY HIGH!.)*
- [x] Combo shake: the number shakes sideways on each increase, harder on each stage, and the finish shakes as it pops; the camera never moves. *(The number's x swung 30 → 33 → 27 → 18 → 11 → … and settled at 20.)*
- [ ] Not verified: on the iPhone.
- [ ] Owner playtest of round 3.
- [x] Round 4 (the owner, the same day): "keep the dust trail, don't use the floater". The trail is the world's dust puffs again, now along the whole jump (momentum jumps and jumps during a combo), gently tinted by the combo stage, bigger landing puffs mixed in from mid. *(A momentum jump: 10 puffs live in a trail from the take-off to the pet.)* Also: `PROJECT_OVERVIEW.md`, a snapshot of the whole game for outside review.

## Milestone 9r — High-Floor Progression

Owner's spec, 2026-10-24 ("High-Floor Progression, Punishment System, Wall Pushers, and Last-Best Progress Indicator"), audited first; the owner accepted all ten recommendations (GAME_DESIGN "High-floor progression"). Built in phases, each tested and committed before the next.

Phase A — visual sub-stages and the "floors to best" badge:
- [x] Art audit of the two new sheets. *(`ambient/punisher.png`: six cleanly separated poses of a still storm cloud with changing lightning, as prompted. `platform/platform-pusher-blocker.png`: the arm only; the wall base is missing (discrepancy 19) and the style has outlines (discrepancy 20). ASSET_INVENTORY "High-floor hazards".)*
- [x] Sub-stages every 100 floors as content (world.json `stages`), platform and background tints blended over 20 floors, looping in the Peak. *(`tests/stages.test.ts`, 4 tests: a stage about every 100 floors including every tier boundary; tints hold, then blend gradually (no step bigger than 1/20); the Peak keeps cycling; tints stay light; no stages, no tint. Seen at #150, #350, #550, #650, #750; strengthened once after the first tints barely showed.)*
- [x] The badge. *(`tests/bestProgress.test.ts`, 3 tests: 650 − 400 = 250, 649 → 1, tie, passing; no previous best → nothing; the target captured at the run start never moves during a record run; the next run counts toward the new record. In the run: as listed in TECH_STACK.)*
- [ ] Not verified: on the iPhone; the stage blend watched across a boundary in play (unit-tested, seen per stage).
- [x] The badge moved (owner, the same day): a bubble under the floor number, its arrow pointing up at it, reading "{floors left} best". *(400 best → 1 best → Best tied! → NEW BEST! → hidden; fixed to the screen; the DEV buttons moved below it.)*

Phase B — falling and fading platforms (with the level rules and checker), 2026-10-24:
- [x] Rules and timing, pure. *(`tests/hazards.test.ts`, 6 tests: curves; no falling before #100, the warning 1.2 s at #100, 0.6 s at #1000 and after; falling solid while ready or shaking, not once it drops; no fading before #500, exactly 10% at #500, configurable; fading solid exactly while fully there (2.4 s of 3.6 s), the flicker alternating, a 0.18 ghost while gone, different start points for neighbours; behaviours only on plain standard platforms.)*
- [x] Generator and checker. *(`tests/generator.test.ts`: over generated climbs, behaviours only on plain floors, falling from #100, fading from #500, never a fading platform after a time-limited one, never a mover after one, the fading share near #500 between 5% and 20%; below #100 a climb is identical with the hazards switched off. The checker reports a behaviour on a platform that isn't plain, a fading platform after a time-limited one, and a mover after a falling or fading one. 97 tests pass.)*
- [x] In the run (375 × 812, Choco, editor test-play of the regenerated `climb01`). *(Falling #103: landed at 142 ms, shook ±2.5 px (then 4 px, after the look check) for 1,198 ms, collision off on the frame the drop began, the art fell and faded over 0.6 s, and the pet dropped to #101. Fading #545: solid only at alpha 1 or the 0.5 flicker, never during a fade; the pet standing on it fell through to #543 when it faded; back 1.2 s later. On screen the ghost reads as a faint outline and the cracks show; the first tint and cracks barely showed at phone scale, so both were strengthened.)*
- [x] World Generator: falling platforms drawn dusty with cracks and fading ones pale with a dashed top in the schematic; a Behaviour choice (none / falling / fading) for a selected plain standard platform in a manual range, cleared if the platform stops being plain. `climb01` regenerated and saved: 67 falling, 30 fading, 0 errors, 9 warnings (the wall-bounce gate notes).
- [ ] Not verified: on the iPhone; a falling or fading platform reached by real play rather than placing the pet; the editor schematic markers by eye (the pane shrank the editor too far to judge); the Behaviour choice clicked through.
- [ ] Owner playtest: warning and fade times, how often they appear, whether the stand-in look reads.
- [x] The collapse wave from #300 (owner, the same day, after Icy Castle: platforms below the pet fall one after another, a quick shake then the drop, faster with height, only on screen). *(`tests/collapse.test.ts`, 4 tests: about 1.4 / 2.2 / 2.5 a second at #300 / #1000 / #2000, holding after; nothing before the pet passes #300; one at a time in order, waiting for each to fall, never the platform stood on; off-screen and gone platforms passed over; a run starting above #300 starts there. 101 tests pass. In test-plays (375 × 812, Choco): from #296 with a hop every 0.9 s, #300–#305 collapsed right after the pet left each, about 0.73 s apart, store #301 included and #296–#299 untouched; a frame frozen mid-drop showed #307 falling and fading with its tag; at #1000 with a hop every 0.5 s, each shook 150 ms and dropped at 1,800 px/s² right behind the pet; a teleport that jumped the camera passed over a platform below the screen, which found that a store's stall still reaching into view should count as on screen (fixed); the pet fell through a dropped platform; no console errors.)*
- [x] Overlapping dominoes, no fade (owner, the same day). *(Each starts 180 ms after the one before at #300 (110 at #1000, 80 at #2000), inside its shake; unit test checks the overlap at #300, #650, #1000 and #2000. In a test-play: three quick hops from #299 to #305 set off #300–#304 120–185 ms apart, two dropping while the next two still shook, all at full colour; 2 s later all five were destroyed off screen, the pet's #305 and #306 left; no console errors.)*
- [x] Forgiving from #300, faster with the floor (owner, the same day: the drop at #300 was too fast). *(A 0.4 s shake, then a drop that starts at 30 px/s and speeds up at 250 px/s², one platform every 0.3 s; at #1000 a 0.2 s shake, 900 px/s², every 0.15 s; at #2000 1800 px/s², every 0.09 s. Unit test: shake, gravity and pace ramp with the floor, and each starts before the last has fallen 100 px. Measured in test-plays: #300 sank 10 px in the first 0.2 s of its drop, 100 px by 0.6 s, and was destroyed 2.1 s after it began; #1000 sank 180 px by 0.6 s and was gone at 1.6 s. 101 tests pass.)*
- [x] Much slower (owner, the same day). *(#300: a 0.6 s shake, then 15 px/s speeding up at 60 px/s², one platform every 0.7 s; #1000: 0.3 s, 350 px/s², every 0.3 s; #2000: 0.2 s, 900 px/s², every 0.15 s. Measured in test-plays: #300 sank 16 px in the first 0.4 s of its drop, 93 px by 1.4 s, and was destroyed 4.3 s after it began; #1000 was destroyed 2.2 s after it began. 101 tests pass.)*
- [ ] Not verified: the wave in real play by hand, on the iPhone, a mover or mushroom-on-mover collapsing (same code path as the others, not watched).
Phase C — the storm cloud and its traps, 2026-10-24:
- [x] Rules, pure. *(`tests/storm.test.ts`, 5 tests: targets only plain platforms with a take-off the pet can wait on (not a store, gate, mushroom platform, mover, leaf or behaviour; take-off not a leaf, falling or fading platform; a store take-off is fine); nothing before #800, then a wait, a warning of 1.5 s, a strike, a trap that wears off after 5 s; the target 2–6 floors ahead and eligible, otherwise a retry 2 s later; a trap springs once, only on its platform and only after the strike; both kinds by their weights; lightning takes 20 mana, never below 0. 106 tests pass.)*
- [x] The cloud's art as content. *(world.json `storm` with six equal boxes; the schema checks it; the content test checks the boxes fit.)*
- [x] In the run (375 × 812, Choco, editor test-plays from #818 and #826, the wait shortened by hand). *(The cloud came over #820 with its charge loop and faded in; at first 200 px up it sat level with #821, so it was lowered to 115 px and rain now falls from it onto the platform it marks. It struck 1.5 s later and faded out; #820 turned dark with blue sparks and `HOLD`. Landing caught the pet for 1,496 ms, a JUMP pressed meanwhile did nothing, then the tint cleared and the trap was gone. Lightning on #828: mana 100 → 80, a 997 ms freeze, momentum kept at full during it and at release, the combo kept with its window paused. Found while testing: the label's HUD font wasn't baked yet when the cloud was built, which stopped the run from starting (fixed: the cloud bakes it).)*
- [ ] Not verified: a storm reached in a real climb by hand (the waits were shortened), the iPhone, a trap on a platform the collapse wave or a retry removes mid-storm (cancel path, not exercised), the Hold's feel.
- [ ] Owner playtest: waits, warning, trap length, Hold and freeze times, mana loss, the look (rain, tints, labels).
Phase D — the wall pushers, 2026-10-24:
- [x] Rules, pure. *(`tests/pushers.test.ts`, 3 tests: the cycle (in, out over 0.5 s easing out, 1.2 s out, back over 0.5 s, again) and the sweep from either wall; a pusher only on a plain platform near a wall, with a take-off to wait on, no other platform in its band and no trunk by it, mirrored from the right wall; over 3 random climbs plus 800 Peak floors each: none before #1000, 15 or more after, at least 5 floors apart, plain targets, take-offs to wait on, never a gate's runway, the arm past the target's far edge and clear of both neighbours' standing room, and the first 999 floors identical with pushers switched off. 109 tests pass.)*
- [x] Art as content. *(world.json `pusher.arm` with its measured box; an optional `pusher.base`; the schema checks it and the content test checks the box fits.)*
- [x] In the run (375 × 812, Choco, editor test-play from #995). *(The first Peak pusher guarded #1036 from the left wall, reaching 228 px. The arm slid out of the drawn stone base over the platform at body height, its head just past the far edge. The pet landed with the arm in and stood safely for 2.2 s; then the arm came out, pushed it at 380 px/s away from the wall, and it went off the far edge 0.27 s later and fell. No console errors.)*
- [ ] Not verified: a pusher reached in a real climb by hand, a pusher from the right wall seen in play (mirrored by the same code; unit-tested), the iPhone.
- [ ] The base art (owner; ASSET_INVENTORY "Assets needed"). Owner playtest: the cycle, push speed and how often they come.

## Milestone 9s — Collapse Reaches You, Store Stay, Landing Impacts

Owner, 2026-10-24: the platform stood on not falling was a bug; a store waits while you shop, up to a limit; satisfying landing impacts by floors gained (1, 2, 3, 4+) with a subtle screen shake; the combo's colour overlay removed. Owner's choices: a short shrinking grace on your platform, 6 s on a store (shopping not counted), the edge glow and flashes removed (the aura stays), and a pet squash with the impacts (no hit-stop).

- [x] The chain reaches your platform. *(`tests/collapse.test.ts`, 5 tests: the platform stood on waits its grace (800 ms at #300, 300 at #2000, between for others), then goes; a store waits while stood on until 6 s, and goes at once once left. In a test-play (375 × 812, Choco): landed on #300 at 0.1 s, it started shaking at 0.87 s, dropped at 1.5 s and the pet fell through; on store #301 nothing shook for 6.0 s, then it went.)*
- [x] Edge glow and flashes removed (`RunHud`, `COMBO_FEEDBACK.edge / .edgeFlash` gone).
- [x] Landing impacts. *(In a test-play, one combo landing on #121, #123, #126, #130 (gains 1, 2, 3, 4): dust 6 / 9 / 12 / 16 bits, squash 1.06 / 1.09 / 1.12 / 1.15, thump peaks 1.5 / 2.1 / 2.9 / 4.5 px (sampled per frame; set 1.5 / 2.5 / 3.5 / 5). The first sprinkle stayed bunched behind the pet (~25 screen px), so it now has more, bigger, faster bits: ±120 px sideways and up to 100 px up after 0.2 s, golden at 4+ with a sparkle, seen in a frozen frame. 110 tests pass.)*
- [x] Impacts made much bigger (owner, the same day: "+7 and it doesn't feel satisfying"; wanted dust scattered vertically on the platform, a felt shake, and a prompt with the floors skipped). *(Dust now bursts straight up along the whole platform, 10–24 puffs plus 2 per floor past 4; the shake bounces (3 / 6 / 9 / 12 px, growing past 4 to 20 px at +12); "+n FLOORS!" pops above the pet for skips of 2+. In test-plays: +6 shook 10.5 px then 4.6 px, settled by 0.3 s; +7 burst 30 puffs along #127 with "+7 FLOORS!" in gold. 110 tests pass.)*
- [ ] Not verified: the thump and sprinkle in motion on the iPhone (the thump moves the whole world, which once read as a stutter there), a store visit with the shop panel open past 6 s (paused by design, not watched).
- [ ] Owner playtest: grace and stay, impact strength per tier, thump size.

## Milestone 9t — Counter Warnings

Owner, 2026-10-24: a bubble when mana is no longer enough, when the double jumps run out, and when they fall to 2 or fewer after reaching 5.

- [x] Rules. *(`tests/hudWarnings.test.ts`, 4 tests: mana warns once when it stops paying for the skill and again only after paying again, never for a pet without a skill; no "out" warning when a run starts with none, "out" when they run out after having one, again after earning more; "fewer" only after reaching 5, once at 2 or fewer, re-armed at 5, and running out still warns; two at once both come, mana first. 114 tests pass.)*
- [x] The bubble, in the HUD font (no texture made while playing), dark with an amber edge so it reads differently from the tips. *(In a test-play (375 × 812, Choco): mana 3 → the mana warning over the mana counter; double jumps 1 → 3 → 5 → 4 → 3 → 2 → "Only 2 double jumps left!" (queued behind the mana bubble), then 0 → "No double jumps left!", over the double-jump counter.)*
- [ ] Not verified: on the iPhone; in real play rather than set values.
- [ ] Owner review: the wording, the thresholds (5 and 2), and the look.
- [x] Wording (owner, the same day): "Out of mana!" and "No double jumps!"; the mana counter's failed-press flash reads OUT OF MANA.

## Milestone 9u — Skip Trails and Lightning

Owner, 2026-10-24: a +2 landing leaves a dust trail and a +3 a flaming trail that fades, at the landing on that platform, as part of its impact; a +5 adds a lightning impact. Flames and lightning drawn in code.

- [x] Built (`SkipEffects`): the flight path is recorded and lights up from the take-off to the landing. *(In a test-play (375 × 812, Choco): +2 → 13 dust puffs along the path, no lightning; +3 (a fed arc) → an orange-red flame streak from #120 to #124, after a first, additive version washed out to pale yellow on the sky; a real +5 landing on #125 → 3 jagged bolts onto the platform with a glow and sparkles, after the first bolts (additive) vanished on the sky and the strike glow hid the pet (now behind it); no console errors. 114 tests pass.)*
- [ ] Not verified: a real +3 jump's own path in play (recording works, 20+ points per jump, but my forced test jumps landed short); the iPhone.
- [ ] Owner review of the drawn flames and lightning; the art to replace them.
- [x] Skip rewards (owner, the same day): a landing that gains +4 floors earns 1 treat; from +5 also 3 mana and 1 more per floor past 5. *(`tests/skipRewards.test.ts`: nothing up to +3, a treat at +4, 3 / 4 / 5 mana at +5 / +6 / +7, one treat per landing. In a test-play from #120 with mana at 50: +4 → 1 treat; +5 → 3 mana and 1 treat; +7 → 5 mana and 1 treat, the pops beside the pet. 118 tests pass.)*

## Milestone 9v — Standable Collapse and Fast Play

Owner, 2026-10-24: a sinking platform (#300+) must still hold the pet (the collision was lost on the drop); sideways movers didn't seem to collapse; and fast play: +5 skips charge it, the lightning button above the skill button starts it, 5 s of tapping straight onto the next platform (this world: the pet becomes wind), then 3 s exhausted with a dizzy icon and loader, jumps and movement 25% weaker. Owner's choices: 3 skips to fill, one tap = the next platform, no protection while exhausted, drawn stand-ins for the art.

- [x] Collapsing platforms stay standable. *(In a test-play: #304 sank 143 px with Choco grounded on it, feet gap 0, still counted as standing on 304; a jump off it worked; mover #314's body and art sank together with the pet riding.)*
- [ ] Sideways movers not collapsing: not reproduced (#314 collapsed with the wave). The bodies now move with the art, which would also cover a body left behind; the floor where it was seen is needed if it happens again.
- [x] Fast play rules. *(`tests/fastPlay.test.ts`, 2 tests: +4 doesn't charge, three +5s make it ready, no charging while ready, active or exhausted; 5 s active, then 3 s at 0.75 move and jump, then charging from 0.)*
- [x] In a test-play (375 × 812, Choco). *(`landingImpact` +4 → no charge, +5 and +7 → 2 of 3, the button showing two gold arcs; a third → `ready`. Synthetic touch taps on the lightning button every 110 ms: 14 taps → #51 … #64, the combo 1 … 14, the pet holding ~57% down the screen; leaves #57 and #58 kept the combo after a fix (the first version put the pet on the leaf's drawn top, and its settling a frame later ended the combo). The wind look: streaks, puffs, the swirl, the pale see-through pet, the blue draining button, `FAST PLAY!`. Exhausted: `DIZZY!`, stars and a draining bar over the head, jump peak 149 px vs 199 and first-step speed 308 vs 411 px/s, normal again after the 3 s. The menu froze its clock (4900 ms left before and after 1 s open). SHOP on store #101 sits clear above the button. No new console errors.)*
- [ ] Not verified: fast play charged and played by hand in a real climb; on the iPhone (tap speed, the camera keeping up); a dash onto a mover or a mushroom platform, or from a collapsing platform (same code path, not watched). Mouse clicks on the touch buttons are read once per frame, so a very quick desktop click can be missed (as for every button; touch and F are latched).
- [ ] Owner review: charge rule and count, the 5 s and 3 s, the 25%, the wind and dizzy look, and the art to replace them.
- [x] Revisions (owner, the same day): the lightning button 20% smaller at mid-screen on JUMP's side, level with the combo, shown only from the first charge, gold with FAST PLAY READY! and TAP TO DASH (gone at the first tap), staying for the 5 s and fading out after; a fast play charge in the store for 25 treats (only while charging); a Controls switch for left- or right-handed play that also moves the combo. *(`tests/fastPlay.test.ts`, 4 tests: store charges only while charging, the third makes it ready; the store item takes 25 treats, adds a charge, leaves double jumps alone, and is FULL with no room. `tests/settingsStore.test.ts`: left-handed saved and restored, off by default. 122 tests pass. In test-plays (375 × 812, Choco) as listed in TECH_STACK: hidden at 0, shown at 1 at the right edge on the combo's line, ready with the label, tap → dashes and the label gone, faded out ~0.5 s after the 5 s; left-handed mirrored the row, the button and the combo, and back; the store card bought two charges to ready, then FULL. No console errors.)*
- [x] The lightning button moved down to just above SHOP's height, still at the edge on JUMP's side (owner, the same day: easier to reach with the thumb already on JUMP). *(375 × 812: its bottom 18 px above SHOP's top, above the counters over JUMP; right edge, and the left edge with left-handed controls.)*
- [x] TAP TO DASH shows for 3 s only (owner, the same day: a notice that it is ready; fast play can be kept for later). *(Pulsed twice and faded out by 3.1 s; the button stayed gold and ready, and a tap 7 s later started fast play.)*
- [ ] Not verified: the new layout on the iPhone (the button's reach from JUMP, left-handed play by hand).
- [x] Test-play helpers in the World Generator (owner, the same day): unlimited fast play, mana and double jumps, remembered switches, test-plays only. *(Ticked by real clicks, saved as `{"fastPlay":true,"mana":true,"doubleJumps":true}`; in a test-play from #100 (375 × 812, Choco): QUAKE spent 5 mana and it was full again, 2 double jumps used and back at 25, fast play ready at the start and ready again after its dizzy spell.)*
- [x] Random dash skips (owner, the same day): each fast play dash goes up 1, or by chance 2, 3 or 4 floors (4 at most; temporary odds 55 / 25 / 13 / 7 %), with the skip's impact, trail along the dash and rewards. *(`tests/fastPlay.test.ts`: the weights pick 1–4 in those shares, never more than 4. In a test-play from #120: 29 dashes → #163 (+1 ×19, +2 ×8, +4 ×2), the combo 42; a forced +4 showed "+4 FLOORS!", a treat and a flame trail along the dash. 123 tests pass.)*
- [x] A No collapse wave (#300+) switch beside them (owner, the same day). *(In a test-play from #305 with it on: 3.5 s standing on #305, nothing collapsing; switched off mid-run, the wave started (1 platform collapsing). Falling and fading platforms are not affected.)*

## Milestone 9w — Two Apps, Shared Code and an API

Owner, 2026-10-25: reorganize into two apps and an API (the World Builder must not ship inside the game, to keep the game small), shared code for both, and per-world and per-pet code folders to keep behaviour from tangling. Owner's choices: npm workspaces; gameplay stays in game/ and the World Builder imports it; an empty TypeScript API scaffold; the worlds' and pets' code under game/src.

- [x] Moved with `git mv` (history kept): 119 files; every relative import recomputed from its old and new place (112 sources, 22 tests). `game/` (the game, with `game/content/`), `world-builder/` (the editor, with its own `index.html`, `main.ts` and `vite.config.ts`, the save route into `game/content/worlds`, port 5174), `shared/` (content schema, world order, the level logic, the placement rules), `api/` (a Node `http` scaffold, `GET /health`). `assets/` untouched.
- [x] Pets' and worlds' own code: `game/src/pets/{boba,choco}/behavior.ts` and `skills.ts` (Nitro Pounce and Pawquake out of `Pet.ts`, each with its physics and its look; `pets/index.ts` keeps pet.json's `skill` as the source of truth, and a content-only pet still plays); `game/src/worlds/the-sprout-trail/world.ts` (its fast play look, the wind, moved there; `worlds/index.ts` gives a content-only world the default).
- [x] Checks. *(`npm run typecheck` passes for all four packages; `npm test` 126 pass; `npm run build` (the game) and `npm run build:builder` both build, and the game's bundle contains no World Generator code. The game (its own dev server, 375 × 812): splash → home → pet → world → a run on a saved climb; as Choco, Pawquake from his module (rise −1150, no sideways push, 5 mana); fast play with The Sprout Trail's wind look from its module; as Boba, Nitro Pounce from his module (−900 up, 556 sideways with right held); no console errors. The World Builder (its own dev server): the World Generator with the saved climbs, its save route answering (an empty body refused as "not a climb"), the game's server without it (404); the live builder test-played #5 with the toolbox, and EDITOR opened the menu over the running preview. The API: `GET /health` 200, other paths 404.)*
- [ ] An unsaved World Generator draft is kept by the browser per address: one made on the old `localhost:5173/?editor` stays with that address, while the World Builder runs on 5174. To bring it over, start the World Builder once on 5173 (`npx vite world-builder --port 5173`) and save it.

## Milestone 9x — Skills and Ultimates per Pet

Owner, 2026-10-25: fast play becomes a chargeable ultimate (each combo landing +2, configurable; full at 75; a +5 skip +10; the store +25), each pet with its own: Choco's the current wind (a wind icon), Boba's a rocket (`boba-ultimate-rocket.png`; each tap boosts her up to skip floors like Choco's random skips, she steers, the flame plays 2 → 6 then back to 2; a rocket icon). Boba's skill becomes the carrot (`boba-skill-carrot.png`: a platform placed under her in midair, 2 s, not breaking the combo); Choco's Pawquake gets a mid-air cracking impact. Owner's choices: +2 per combo landing and +10 instead of it for a +5 skip; 5 s, then 3 s exhausted, as before; the carrot costs 5 mana, once per real landing; a boost aims to clear the platform and she steers (it can miss).

- [x] Art audit. *(Both measured with the Node PNG decoder: the carrot one 2048 × 2048 image whose top slopes 56 px down to the tip (discrepancy 21); the rocket six cleanly separated poses with the nozzle at the same height in all, pose 1 without flame (ASSET_INVENTORY "Boba's skill and ultimate"; discrepancy 22, how the rocket attaches).)*
- [x] Code layout: `pets/<id>/ultimate.ts` beside `skills.ts`; `PetBehavior` is `{ skill, ultimate }`; pet.json `ultimate`, `skillArt`, `ultimateArt` (schema-checked; `npm test` checks the boxes fit); fast play's wind moved from the world's folder to Choco's (`pets/choco/windFx.ts`), the dizzy stars to `effects/DizzyStars.ts` (every pet); `state/fastPlay.ts` → `state/ultimate.ts` (`UltimateMeter`); the store item `fastPlay` → `ultimate` (25 treats, +25); the World Builder's switch "Unlimited ultimate".
- [x] Rules, pure. *(`tests/ultimate.test.ts`, 7 tests: the owner's values; +2 a combo landing, +10 instead from +5, nothing for 0 floors; full at 75 and never past it, no charging while ready; 5 s, then 3 s exhausted at 0.75, then charging again from 0; `room` only while charging and a purchase past full fills it; the store card +25 for 25 treats, cut short at full, FULL unless charging; the 1–4 skip odds. 128 tests pass.)*
- [x] In the game (its dev server, 375 × 812, the real flow from the splash). *(Boba: CARROT on the skill button; a carrot at the apex held her 199 px up for 2.0 s, perched, the skill not ready, mana 100 → 95, floor and combo unchanged, then it dropped and she landed with the skill ready again; seen under her feet, the tip her way (a first version drew it at a quarter of its size: the baked art was scaled twice; fixed). Rocket: ROCKET! and the carrot rocket on her back with its flame (first hidden behind her body: moved 30 px back); each boost topped out 40–44 px above the aimed platform; with scripted steering 3 of 6 landed on it. Choco: QUAKE cracked the air at his feet (jagged white-and-violet cracks over the paw burst, rise −803 px/s a frame later, 5 mana); the wind: five taps #0 → #3 → #5 → #6 → #7 → #8 with the combo following, dizzy and 25% weaker after 5 s, charging again from 0 after 8 s; the meter held 2 from one combo landing. Store on #101: the ultimate card with the wind icon, meter 30 → 55 for 25 treats, refused with 5 left. No console errors. The World Builder: a test-play with "Unlimited ultimate" started ready. `npm run build` and `npm run build:builder` build.)*
- [ ] Not verified: on the iPhone; the rocket played by hand (how often a boost lands with real steering; whether she needs more sideways help); a skip of +5 adding 10 in real play (unit-tested, landings drove +2); the carrot under a falling, fading or collapsing platform, or on a mover's path (not exercised); the playground rooms' skills after the change (same code path).
- [ ] Owner review: the meter's values, the carrot's size and 2 s, the rocket's look on her back and its boost, the crack, the icons.
- [x] Change pet in the World Builder's menu (owner, 2026-10-26): a Pet row in the Test-play section; picked during a test-play, it restarts there with the new pet. *(World Builder dev server: Boba picked by a real click, armed and saved; a test-play from #8 as Boba with CARROT and the rocket; Choco picked in EDITOR over the live preview → restarted on #8 as Choco with QUAKE and the wind, the play editor still attached.)*

## Milestone 9y — Worlds in the Repo, Atlas and Endless Climbs, New Hazards

Owner, 2026-10-26: the World Builder loses its schematic view (the live editor does its job) and gets a clearer button to its menu, without the toolbox or the error list; worlds are dynamic and stored in the repo, made or changed in the editor by picking their assets, in the owner's world.json structure; climbs named `<world>-<type>-<climb>.json`; select or create a world first, then atlas or endless climbs; new toolbox items: text (five fonts), side anchor, storm (punisher) range, chaser range. Owner's answers the same day: the chaser stings (stun and mana loss); the side anchor may shake loose a leaf, a mote or an ultimate charge (+10 at 10%, configurable), else "nothing here"; endless climbs are hand-made then random from #1000; the atlas book (found at the top of the atlas climb with the pet's celebration, OPEN / CLOSE, a directory of the world's words, Open atlas in the menu, frames 1 → 6 to open and back to close, frame 1 bobbing on display); the pet selection screen plays the `-selection` sheets.

- [x] Art audit. *(atlas, bee, side anchor, both pets' celebration and selection sheets measured with the Node PNG decoder: ASSET_INVENTORY "Atlas, chaser, side anchor, pet selection and celebration"; discrepancies 23–25: one atlas sheet for the three named, the bee flies level, slight overlaps in the pet sheets.)*
- [x] world.json version 2 in the owner's structure, normalised for the game; climbs renamed (`git mv`): `climb01` → `the-sprout-trail-atlas-climb01.json`, `climb02` → `the-sprout-trail-endless-climb01.json`. *(`tests/content.test.ts`: every file validates; broken v2 files are rejected (a wrong platform key, a duplicate stage index, a missing collide asset); file names follow `climbFileName`, at most 10 per type; the new boxes fit.)*
- [x] Atlas and endless. *(Game dev server, 375 × 812: world selection with ATLAS and a dimmed ENDLESS ("Find the atlas first"); the atlas run with the book bobbing over #999; stepping up to it played Choco's celebration, saved the atlas, and showed "You obtained The Sprout Trail Atlas!"; OPEN played the opening and the directory; the Platforms and Dangers pages fit; opened from the run's menu, BACK, then CLOSE played the closing and the menu came back; ENDLESS then opened an endless run with the Peak generated and OPEN ATLAS in its menu. `tests/atlasStore.test.ts`.)*
- [x] Pet selection plays the `-selection` sheets. *(Both pets, seen on the screen.)*
- [x] Chaser bees, storm ranges, side anchors, texts. *(`tests/chaser.test.ts`: ranges, chaser timing and speed by floor, storm only in its ranges, the side anchor's outcomes in their shares. In test-plays: a bee came in a chaser range and stung (STUNG! −15 mana, 100 → 85, the pet tinted); the side anchor drawn from the left edge, forced rolls giving nothing (the text under it), a leaf, a mote, and the ultimate orb (+10, caught above the head after a fix: it first spawned inside the pet); a text drawn in Chewy at an angle; after a range edit the bees came (a fix: `reloadClimb` now recreates the schedulers).)*
- [x] World Builder: start screen, world editor, live editor only. *(World Builder dev server: as listed in TECH_STACK ("Start screen, world editor, live editor"). `tests/measure.test.ts` (frames, shared rows, a platform's walkable top under tufts). 138 tests pass; `npm run build` and `npm run build:builder` build; the game's bundle has no World Builder code.)*
- [ ] Not verified: on the iPhone; the chaser and side anchor in a real climb by hand (forced rolls and a short range were used); a world made from new art end to end (the test world was a copy); the world editor's stage add/remove and a save that the validator rejects (rejection shown only for the name checks); the first CLOSE tap right after BACK once did nothing (the second worked); CLOSE on the found panel leading back to world selection (coded, not clicked through).
- [ ] Owner: the atlas's Story and Characters pages, its look; the words I wrote for platforms, ambients, dangers and store items; whether records should count in atlas climbs; `bouncy` (missing from the owner's platform list, kept); the bee's speed and sting; the side anchor's chances.

## Milestone 9z — Playtest Feedback, Round 4: World Builder and Game

Owner, 2026-10-27. Live editor: a Replace button for the selected platform (keeping its place); Generate didn't regenerate the floors; previews of the picked assets in the world editor; one menu button only (the one in the toolbox) with the dev restart beside it; Hide tools puts down the armed tool; letters typed in a text field were swallowed by the game's keys (Shift + letter got through); a click on empty space deselects; treats movable; the world editor's platforms before its stages, each stage with the platforms and dangers that can be generated there, and its remove button grey at the top right. Game: pictures on the atlas pages; Choco's ultimate reached 40+ floors and Boba's 20–30 ("what is a balanced reach?"); the wall grab's animation lagged; a mushroom on a falling platform stopped bouncing; the ultimate charges +1 per +2 skip; a landing should reduce momentum (a jump right after landing skipped two floors); one double jump per air time (several only for testing); only the selected pet animates on pet selection; a more creative ATLAS / ENDLESS on world selection.

- [x] Live editor. *(World Builder dev server, 1280 × 900, scripted in Chromium: the toolbar's first row ☰ MENU, ↺ Restart, Hide tools and no dev buttons over the preview; Standard armed, Hide tools → none armed; #1 replaced standard → temporary at the same h 140 and x 328.5, rebuilt live as a leaf; a click on empty space → "Nothing selected"; a treat dragged 393, 3855 → 450, 3900; Generate changed the floors (new seed), closed the menu, the live level matching; "awsdx AWSDX rfpn" typed into a text's field whole with the pet not moving, the game's keyboard back on after; Restart restarted the test-play with its toolbar.)*
- [x] World editor. *(Sections World > Platforms > Stages > …; previews on every asset and stage background (checked on screen for the stage and the mushroom); stage chips toggled (stage 1 without the leaf, stage 2 without the storm) and shown off; the ✕ 8 px from a stage's top right, grey #a69a8a.)*
- [x] Stage lists in the content and the generator. *(`tests/stageAllow.test.ts`, 5 tests: no lists = everything (the saved world); lists normalised onto the tiers, wrong names, repeats and non-lists rejected with their field; `allowAt` by floor and past the plan; a climb with every list empty has only standard floors and stores and no trunks, without lists every type comes, leaves only in stage 2 stay in stage 2; the random run and the Peak with no pushers where the endless stage leaves them out.)* The storm's and bees' checks in the run are code-read only (not played with a list set).
- [x] Atlas pictures. *(Game dev server, 375 × 812: the Platforms, Store, Interactive ambients and Dangers pages each with their pictures, fitting above BACK; the ultimate card with the wind icon.)*
- [x] Ultimate charging and the wind's pacing. *(`tests/ultimate.test.ts`: +1 nothing, +2 to +4 one, +5 ten, filling at 75; in the game, Choco's ultimate with 20 taps over 3.45 s of game time: 13 floors (11–12 dashes, one every 0.3 s), where every tap used to dash.)* Not measured: a full 5 s by hand on a phone, Boba's reach after the change (unchanged code).
- [x] Landing cut. *(Choco dropped at full momentum onto the ground: 0.4 once grounded.)* Not verified by hand: how chaining feels now.
- [x] One double jump per air time. *(With charges: the first midair press used one, the next two were refused; in a test-play with unlimited double jumps, three in one air time.)*
- [x] Mushroom on a sinking platform. *(Test-play from #85: #93's collapse started and dropped it; the pet dropped on its cap was launched at −1500 px/s. Before, its collider was switched off on the drop.)*
- [x] Wall grab at 30 fps (pet.json, both pets). Not checked on a phone.
- [x] Pet selection animates only the selected pet. *(Choco playing, Boba still on selection-1; after picking Boba, the other way round.)*
- [x] World selection tiles. *(Both states seen: the atlas tile with the closed book, "Climb 999 floors to find the book", the endless tile grey with a padlock; found: the open book and "Found!", ∞ with sparkles and BEST 412; tapping ENDLESS started an endless run.)*
- [x] Checks. *(`npm run build` (typecheck of all four packages and the game) and `npm run build:builder` pass; `npm test` 143 pass; the game's bundle has no World Builder code.)*
- [ ] Not verified: any of it on the iPhone; the game ran at about 10 fps in headless Chromium, so the timings were read from game time, not felt.
- [ ] Owner: the tiles' look and wording; the 40% landing cut after playtests.

Owner's answers the same day: the +5 → 10 stays and the slower meter is fine; "analyse whether 30+ floors per ultimate is balanced"; for wall-bounce landings "search the best approach and do it"; a type turned on in a stage comes earlier.

- [x] Ultimate reach analysis (GAME_DESIGN §3 "Balance"): about 30 floors is the top of the balanced range, more is not; the aim stays 25–30 for both pets. A hard 30-floor limit is offered, not built.
- [x] Wall-bounce landings keep their momentum, the chain starting afresh (Icy Tower's wall bouncing as the source of speed; momentum kept through a skilled move). *(Game dev server, read on the landing frame: plain landing 0.4, wall-bounce landing 1.0 with chain 0.)* Not felt by hand.
- [x] Stage lists bring a type turned on into the stage (from its usual floor when inside the stage, else the stage's first); a climb's own hazard ranges decide their danger alone; the world editor's chips start from the usual rules and show each start floor. *(`tests/stageAllow.test.ts`, 6 tests, below in TECH_STACK; the world editor's chips checked on screen.)*
- [ ] Not verified: a run with a stage list that brings the storm or bees early (scheduler rule unit-tested only).

Owner, round 4b (same day): the stage lists as plain lists (+, a dropdown per entry, ✕), no floor numbers; only the listed platforms are generated in auto generation, the live editor can still add any; loading screens with the real-time status on every screen; Generate didn't update the platforms and needs a prompt when done.

- [x] Stage lists as plain lists, only the listed generated; The Sprout Trail's lists written out. *(World Builder: the five stages' lists as written; in stage 1 a danger added (Storm cloud), a platform removed, one changed to Fading. `tests/stageAllow.test.ts`: the saved lists generate the same climbs as the usual rules (default and even 1000 plans, two seeds each), the storm only from #800, no bees. 145 tests pass.)* A first try brought up-and-down movers and mushrooms on movers into stage 1 (their own unlocks are #150 and #250); each variant now keeps its own start when the type already comes in the stage.
- [x] Loading screens. *(Game dev server with images delayed at random: the splash's and the run's screens with the bar, counts and file name; none left after loading.)* Not checked: the World Builder's (same code, its ClimbScene) and on the iPhone.
- [x] Generate: a busy card while it works, a fresh test-play on the new climb, a completion prompt. *(World Builder dev server: the card 237 ms, the toast, the new floors in the data, the stream and the drawn platforms.)* I could not reproduce "the platforms don't update" before the change (the floors changed here too); the 2 s with no sign of anything happening is the likely reason, and the fresh restart makes the preview certain.

## Milestone 9z2 — A Satisfying Game-Over Screen

Owner, 2026-10-27: first a matrix (BEST | CURRENT for PLATFORM, TIME, COMBO with NEW BEST tags), then the same day: "it looks like entering an accounting system; make it satisfying; a new best gets an animation that makes the player want to beat their highest more; only the current platform and time; more engaging words than tap to retry; research the best approach, based on our art style".

- [x] Research and design (GAME_DESIGN §2: retry-inviting screens, near misses, tallying scores, clean confetti bursts) and the screen (`ui/GameOverPanel.ts`): floor count-up and time only, NICE CLIMB! / SO CLOSE! / FIRST CLIMB!, how many floors would have beaten the best, ONE MORE STEP! to play again; a new best with a gold count, a stamped NEW BEST! ribbon, pastel confetti, treats, sun rays and the pet's celebration. *(Game dev server, 375 × 812, screenshots of the three states; a tap after the guard started a new run. `npm run build`, `npm test` pass.)*
- [ ] Not verified: on the iPhone (the frame rate during the burst; headless Chromium ran the animations slowly); felt by players.
- [ ] Owner: the look, the words, the near-miss threshold (10 floors or 10%), the 1.5 s before a new best's retry tap; the combo record and treats are no longer on the screen.

## Milestone 9z3 — The Atlas's Manga Story

Owner, 2026-10-27: a world editor property for the atlas's manga story, opened by the atlas's Story button; The Sprout Trail's is https://onemorestep-adventurereader.pages.dev/adventures/1.

- [x] world.json `atlas.story` (validated https address), the world editor field, The Sprout Trail's address saved, the Story button opening it in an in-game reader (`ui/StoryReader.ts`) with CLOSE, Esc and a new-tab link. *(Game dev server: the reader framed the address; Esc closed only the reader. World Builder: the field showed it; an http address was refused on Save. `tests/content.test.ts`; 146 tests pass; both builds pass.)*
- [ ] Not verified: the story page itself inside the frame (the reader's host is blocked from the sandbox, so whether it allows framing is unknown; the new-tab link covers a refusal), on the iPhone.

## Milestone 9z4 — Generate by Each Climb's Stage Table

Owner, 2026-10-27: Generate first laid a climb out by the world's stage sizes; the owner then: "the number of platforms must be defined per climb": a `stage | floors` table and "store every [x] floors" with Generate in the climb's menu; Generate did nothing when clicked; remove Floors and the hand-made intro from the world editor's stages ("what's that?"); every floor comes from the auto generation engine, adjusted and tested by hand in the live editor; prompt when done, refresh the preview, nothing saved to the repo until Save to repo.

- [x] The stage table and store spacing per climb (`planFromFloors`, `climb.storeEvery`), every floor generated, the editor's own confirm box, the prompt and a fresh preview, unsaved state until Save to repo; Floors and intro gone from the world editor and world.json. *(World Builder dev server with the browser's confirm forced to Cancel: a 200-floor climb by the table, stores on every 50th, the preview restarted, the repo's climbs untouched; `tests/worldGenerator.test.ts`; 148 tests pass; both builds pass.)*
- [ ] Not verified: the owner's own browser (the confirm box being the cause of "nothing happened" is my inference: in this sandbox Generate always ran).
- [ ] Owner: the default 200 floors per stage for a new climb, a run without a saved climb and the random run; the next world's default unlock kept at platform 1000.

## Milestone 9z5 — Live Editor: Edges, Measuring, Jump Log

Owner, 2026-10-27: "during the edit I need to see the left and right edge … I can drag a platform outside the playable area. Add a shift to select multiple platforms and display their distance (max 2 selection) … also during the live preview add the max distance reached per jump from the floor I started as a log I can see on the screen."

- [x] The playable area's edges drawn with the outside shaded; drags and resizes kept inside (platforms, treats, texts, wallbounces; a new wallbounce placed inside). *(World Builder dev server, 1280 × 900: lines at both edges, outside about 30% darker; a platform dragged far right stopped at [589, 720], far left at [0, 131].)*
- [x] Shift + click a second platform: gap sideways, rise and centre distance in the toolbox and drawn in the view; Shift isn't the skill key in the live editor. *(Same check: "#1 → #2: 71 px apart sideways, 120 px up, 275 px centre to centre", ↔ 71 and ↕ 120 labels, the Shift key disabled while held; 148 tests pass; both builds pass.)*
- [x] The jump log: per jump from the ground, from which floor to which, how high and how far across from the take-off, the momentum multiplier, the best so far; toggled with 📏 Jump log. *(Same check: "#0 → #2 (+2): up 142, across 369 ×1.50" and three "#2 → #2" hops logged.)*
- [ ] Not verified: the owner's own browser; a touch screen (Shift + click needs a keyboard); the card's position on a narrow window (it sits under the FLOOR readout and can meet the toolbox below about 700 px wide).

## Milestone 9z6 — Live Editor: Bounce Object, Ctrl-Held Pair, Following the Pet

Owner, 2026-10-28: "the bounce platform must be an independent object that can be placed on top of a platform"; "while 2 platforms are selected (via shift) and then I press ctrl, it should hold or keep the selection while I adjust the platforms and realtime update the distance text"; "sometimes the camera is being left out, and the pet is not being followed during the live edit".

- [x] Bounce placed on a platform (standard or mover), picked, dragged along or onto another platform, deleted on its own; no longer a platform type. *(World Builder dev server: placed on #3 at 29%, moved to #4, deleted with the platform kept; the notice on empty space; 148 tests pass; both builds pass.)*
- [x] Ctrl (⌘) held keeps the measured pair while either platform or its ends are dragged; the numbers update during the drag and survive a renumbering. *(Same check: 71 → 104 px sideways mid-drag; "#1 → #3" after moving #2 above #3.)*
- [x] The view keeps following the pet: a plain click on empty space no longer looks around; a jump while looking around follows the pet again. *(Same check: `isLooking` false after a click, true after a drag, false after a jump.)*
- [ ] Not verified: the owner's own browser; ⌘ on a Mac; whether every "camera left behind" the owner saw came from the click on empty space (the cause I found and fixed; Go to #, the wheel and Back to pet unchanged).

## Milestone 9z7 — Floor Gaps per Stage, Bounce Size, Treats per Stage

Owner, 2026-10-28: "platform floors generation gap logic: distance of alternate platform number (0–2, 1–3 …) must be min 280, max 293 normal; 300–460 requires double jump; 400–500 requires skills; in the stage setup from the world editor add a toggle for the floor gaps (normal) (double jump) (skill)"; then: the distance is "the vertical gap … displayed from the shift when selecting two platforms", "Normal + occasional", momentum and wall-bounce gates "keep both". Also "make the bounce platform size resizeable from the preview" and "in the climb menu beside the stages add a column for treats … the number of treats to be generated per stage".

- [x] Floor gaps: normal 280–293 px from #n to #n+2 on the backbone, double-jump 300–460 and skill 400–500 gaps now and then, momentum and wall gates kept; three toggles per stage in the world editor (world.json `gaps`). *(Measured over three seeds: 93.6–95.1% of backbone floors in the band, every double-jump and skill gap in its band; the game's Peak past #999 in the browser; `tests/placement.test.ts`, `tests/stageAllow.test.ts`.)*
- [x] A bounce resized by its side handles in the live preview (and Bounce width in its properties); the game draws it at that size and the reach checker uses it. *(Browser: 69 → 188 px, the game's sprite 188 px wide; `tests/reach.test.ts`.)*
- [x] A Treats column in the climb menu's stage table; Generate places exactly that many per stage. *(Browser: 10 and 25 treats in a 60 + 40-floor climb; `tests/worldGenerator.test.ts`; 152 tests pass; both builds pass.)*
- [ ] Not verified: the owner's own browser; playing the new gaps by hand (only measured); the saved climbs, which keep their floors until Generate is pressed for them.
- [ ] Owner: Normal off keeps the older spacing (my choice); double-jump and skill gaps no longer have to be beyond full momentum or the skill (the bands overlap those reaches); a single full-momentum jump only just skips a normal gap.
- [x] The combinations as toggles of their own: normal + double jump 345–475, normal + skill 310–510, normal + double jump + skill 420–715 px (owner, 2026-10-28). *(All six on, four seeds per pet: every gap in its band and reachable with its help; the world editor's six toggles in the browser; 153 tests pass; both builds pass.)*
- [ ] Owner: the combinations are off in The Sprout Trail until turned on; the tops of Normal + skill (above ~470–490) and of all three (above ~670–690) are past the pets' comfortable reach, so they aren't made.
- [x] Shift + click measures a wallbounce too (by its trunk across and its bottom), either end, Ctrl-drag included (owner, 2026-10-28). *(Browser: #78 → Wallbounce 1 (bottom) 281 px sideways, 128 px up; reverse order; Ctrl drag 281 → 341.)*

## Milestone 9z8 — Wallbounces on a Side, Their Generation, Side Anchors on Trunks

Owner, 2026-10-28: generate wallbounces with a launch platform (85–245 px up, 217–352 px across to the trunk) and a receiver (290–405 px up, 211–311 px out from the trunk), a mix of approach jumps (normal, skill, combinations), a random size; "wallbounce must always be anchored to the side … the face must be auto"; "randomize the burying"; "make the side anchor platform anchorable to wall bounce too"; a bounce on side anchors "by hand or auto generated"; "the placement of the wallbounce is at random but must always have a launch platform and a receiver platform".

- [x] Generated wall gates: a trunk on a side, random height (the world's Generated size) and bury, the launch platform and receiver at the owner's gaps, a mix of approaches by the jump model. *(Four seeds: 68 gates, every gap in its band; a 300-floor Generate in the browser; `tests/placement.test.ts`, `tests/wallAnchor.test.ts`; 157 tests pass; both builds pass.)*
- [x] Hand-placed wallbounces always on a side, face automatic, bury by dragging across, side and bury kept when resized; properties side / Buried % / Size. *(Browser: right edge, dragged to the left side, resized.)*
- [x] Side anchors grow from a wallbounce's face at their height and follow it; a bounce can stand on a side anchor (by hand). *(Browser: anchor 112 on a face at 43, moved with it to 164; bounce placed on it.)*
- [x] The world's Generated size for wallbounces (world editor, world.json `generatedHeight`). *(Browser: the row read 320–560; validation test.)*
- [ ] Not verified: playing the new wall gates (the bounce onto the receiver is the owner's measurement, not modelled); the owner's own browser.
- [x] Generated side anchors, some with a bounce (owner, 2026-10-28: "yes"): from #40 (bounces from #120), flush with an edge, a stage list type of their own. *(Three seeds: 65–81 per 999 floors, 16–24 with a bounce; a 300-floor Generate in the browser, #120 drawn with its bounce; `tests/placement.test.ts`; 158 tests pass; both builds pass.)*

## Milestone 9z9 — Cast Names

Owner, 2026-10-28: "during the casting of skill and double jump add a fading text of their skill and 'double jump!' to where it was casted".

- [x] "Double jump!" and the skill's name ("Pawquake!", "Carrot!") rise and fade where they were cast, inside the playable width. *(Game dev server, both pets: the texts over the pet at the cast; 158 tests pass; both builds pass.)*
- [ ] Not verified: a phone; how it reads at full speed during play.
- [x] The world editor and the other cards scroll both ways by keys (Space and Up were the game's), stay in their card, pan by touch, fit phones (owner, 2026-10-28: "cannot scroll back down"). *(Browser: Space and Up scroll now; the game's keys come back when the card closes. Touch not checkable here.)*
- [x] Every stage gets a wall-bounce gate (the endless one at least every 150 floors); two trunks never face each other at the same height (owner, 2026-10-28). *(Five seeds and a 300-floor Generate: every stage ≥ 1, no pairs; `tests/wallAnchor.test.ts`; 159 tests pass; both builds pass.)*
- [ ] Owner: the saved climbs still hold the old trunks (atlas climb 1: 9 facing pairs; endless climb 1: 12) until Generate is pressed for them.
- [x] The world editor's stage lists offer every type in every dropdown ("(listed)" ones disabled), named by type with the art's name (owner, 2026-10-28: "it should list all the platforms"). *(Browser: six rows, seven options each.)*

## Milestone 9z10 — Placed Dangers, Wallbounces per Stage

Owner, 2026-10-28: "change the behavior of the dangers into something like a platform that can be manually placed", with four triggers (time visible, passed through, platform touched, collision), "placed at any side of the platform", "once triggered only will play its animation to strike or chase", "include them as well in the generation as randomly placed", and "generate a wallbounce more frequently per stage both sides". Answers: all three dangers; "it depends on the behavior of the danger … the knocker/pusher repeats its action"; the automatic storm and bees: "Replace them"; how many wallbounces: "Set per climb".

- [x] Climb format: `dangers` (kind, platform, side, trigger), replacing `pushers` and the storm and bee ranges; trigger checks, spots, the pusher's arm by its platform, renumbering. *(`tests/dangers.test.ts`; 161 tests pass; both builds pass.)*
- [x] The run: dangers wait idle by their platforms and fire on their trigger: the storm warns and strikes once, the bees chase once, the pusher cycles for good; the storm's timer, the bee spawner and the ranges are gone. *(World Builder test-play: storm trap on #3 about 2 s after showing (Time visible 1 s); collision bees chased on standing on #2; passed and touched fired on landing on #5; the pusher's arm at x 620, 106, hidden, 23 over its cycles; a bee flew from x 648 toward the pet. `tests/storm.test.ts`.)*
- [x] The live editor: Storm, Bees, Pusher in the toolbox, placed by clicking a platform on the side nearer the click, selected, dragged to another platform or side, deleted; properties set the side and trigger (seconds for Time visible). Hazard ranges removed. *(Browser: storm above #3, bees right of #4, pusher left of #5; triggers set on four dangers.)*
- [x] Generated: pushers as before, storm clouds and bees by plain platforms at random, by the stage lists, with a random side and trigger; Generate keeps hand-placed dangers. *(Seeds 1 / 77 / 2026: 4 / 1 / 2 storms in #800–999; the Peak made 6 dangers in the browser; `tests/stageAllow.test.ts`.)*
- [x] Wallbounces per stage: a Wallbounces column in the Generate table, exactly that many wall-bounce gates per stage, evenly spread, alternating left and right. *(Browser: 6 in #1–150 at 20, 40, 64, 89, 114, 139, L R L R L R; 4 in #151–300, L R L R; `tests/dangers.test.ts`.)*
- [ ] Not verified: playing the dangers by hand for feel (the chances, spots and trigger weights); a phone; the owner's own browser.
- [ ] Owner: the saved climbs (atlas climb 1, endless climb 1) have no dangers and keep their old wall gates until Generate is pressed for them.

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
- [x] Implement selected-pet persistence in local storage behind a small storage module: read on startup, write on selection, ignore missing/invalid/unavailable storage without crashing. *(2026-10-22: `petSelectionStorage.ts` (key `one-more-step:selected-pet`, value `{"v":1,"pet":"boba"|"choco"}`), used by `petSelectionStore.ts`.*
  - *Startup order: the `?pet=` dev flag (not saved), then the saved choice, then the first-time default (Choco, Confirmed 2026-10-22; Boba was a temporary dev default until then).*
  - *`npm test`: 5 tests covering round trips, missing values, 11 invalid values, and throwing storage.*
  - *In the game: choosing Choco with the dev toggle saved it and a reload restored Choco. `?pet=boba` left the saved choice alone, and an invalid saved pet fell back to the default with the run starting normally.)*
- [x] Ensure any pet-selection interface opens with the stored pet already selected. *(Verified 2026-10-22: after choosing Choco and reloading, the selection screen opened with Choco selected and START ready. The same held for Boba on a 360 × 640 viewport.)*
- [x] Verify both background images scale to portrait mobile viewports without distortion, and that the title and prompt stay readable and inside safe areas. *(Checked in emulated 375×812, 360×640 and 3:4 viewports. Safe-area insets are applied in code but not yet tested on a real notched phone; see Milestone 11.)*

### 10b — Requires confirmed design decisions
- [x] Implement the approved splash duration, skip behavior, and transition to the home screen. *(~2.5 s or tap, then 400 ms fade; a tap during the fade can't also start the game.)*
- [x] Implement the approved start interaction (wording, tap target, destination). *(`TAP TO START`, tap anywhere, leading to the pet-selection screen (Confirmed 2026-10-22). Pet selection's START opened the sample route at the time; since Milestone 9c it opens the run on a saved climb.)*
- [x] Implement the player-facing pet-selection interface in its approved placement. *(`PetSelectScene`, its own screen between home and the run, Confirmed 2026-10-22. Verified in a 375 × 812 viewport:*
  - *Superseded the same day by the confirmed default: a first-time player now sees Choco selected with START ready.*
  - *Tapping Choco selected it and saved it at once; START then appeared.*
  - *START opened the run as Choco, reusing the atlases built on the selection screen.*
  - *Switching to Boba and starting played as Boba.)*
- [x] Apply the approved initial default pet for first-time players. *(Choco, Confirmed 2026-10-22: then `DEFAULT_PET` in `petConfig.ts`, since Milestone 9f `defaultPet` in `content/game.json`.*
  - *Verified with empty storage: the selection screen opened with Choco selected and START ready, and START played Choco and saved it.*
  - *With Boba saved, the screen opened with Boba selected.)*
- [x] Replace the Milestone 2 development-only pet toggle with the real selection flow. *(Removed the dev pet button and P key, 2026-10-22. The `?pet=` URL flag stays for opening a test room directly.)*

**Acceptance criteria**
- The splash shows only its artwork: no pets, characters, buttons, menus, or gameplay UI are added by the application.
- The home background is shown without baked-in text; the title and start prompt are application-rendered and can be changed without touching the image.
- Starting from the home screen reaches gameplay through the approved flow.
- Selecting Boba or Choco changes only visuals; physics and abilities are identical.
- After reloading the game, the previously selected pet is restored and pre-selected when the selection interface opens.
- Missing or corrupted stored data falls back safely without breaking the start flow.
- No unapproved menu screens or features were added.

## Milestone 10c — Start Flow and the Run's Menu

Owner, 2026-10-24: complete the game flow (splash, which preloads the home screen; home → start → pet → world → game) and add a menu in the run: home, change pet, warp world (change world), restart, sound on/off, shake on/off, tips messages on/off (the mana and double-jump bubbles), floors to best on/off; the menu freezes the game and the timer. World selection shows the best floor per world. Owner's choices: always show world selection, with a "Coming soon" card for the next world; add the sound switch now; leaving a run keeps its records like a game over; the switches are saved on the device.

- [x] Splash preloads the home screen's image and logo (already in place: it waits for them before fading).
- [x] World selection always shown; each card shows BEST FLOOR n or No best yet; a greyed "Coming soon" card. *(375 × 812, dev build: The Sprout Trail with BEST FLOOR 400 above the coming-soon card.)*
- [x] The menu. *(Pause button top right, the timer moved left of it. Opening froze the timer at 1.567 s for 2.5 s with physics paused and the pet still; resuming carried on from 1.567 s. Switches tapped off (Sound, Floors to best): saved as `{"v":1,"sound":false,…,"bestBadge":false}`, sound muted, bubble hidden. WARP WORLD → world selection; HOME → the home screen, and with the stored best lowered to 2 and combo to 1, leaving at floor 3 saved best 3 and combo 3 (originals restored after); RESTART → a fresh, unpaused run; CHANGE PET → pet selection; a test-play's menu showed only RESUME and RESTART.)*
- [x] Settings store. *(`tests/settingsStore.test.ts`, 3 tests: round trip; missing or odd switches stay on; foreign values and blocked storage fall back to all on. 117 tests pass.)*
- [ ] Not verified: on the iPhone (the pause button's reach under the notch, the panel's size on small screens); the Sound switch with real sounds (none exist yet).
- [ ] Owner review: the menu's look and wording.

## Milestone 11 — Mobile Usability and Build Quality

Started 2026-10-24 with the checks the browser pane can run; everything on a real phone is left for the owner's playtests, using [`PHONE_TEST_CHECKLIST.md`](PHONE_TEST_CHECKLIST.md).

- [ ] Test on a real mobile browser. *(The checklist is ready.)*
- [ ] Check portrait/landscape behavior and scaling. *(Emulated in the pane, production build: 320 × 568, 375 × 812 and 430 × 932 portrait and 768 × 1024 tablet all lay out correctly (HUD in the corners, controls along the bottom, counters above the buttons, the 720 px world centred on wider screens). Landscape (844 × 390) works but the game shrinks to about 30%: the buttons are ~39 px across, under the usual 44 px. Open: show "turn your phone upright" in landscape? Not on a phone yet.)*
- [ ] Check touch target sizes and safe areas. *(Portrait at 375 px wide: buttons ~67 px, JUMP ~87 × 67, above 44 px. The page uses `viewport-fit=cover` and the game reads `env(safe-area-inset-*)`; the notch and home bar need the phone.)*
- [ ] Test rapid taps, held inputs, interrupted touches, and simultaneous direction/jump. *(Done in emulation in playtest rounds 1–2; the phone is in the checklist.)*
- [x] Verify all assets load in a production build. *(`npm run build` → 54 MB in `dist/`, all 40 images of `assets/` copied. Served with `vite preview` in a 375 × 812 view, first-time storage: splash → home → pet selection (Choco preselected) → Boba → START → the run; 89 requests, every one 200, all 40 images loaded.)*
- [ ] Test the full flow on a phone: splash → home screen → start → (pet selection, per approved placement) → gameplay, including reload with a remembered pet. *(Done in the production build in the pane: a reload kept Boba (`{"v":1,"pet":"boba"}`) and preselected him. On a phone: the checklist.)*
- [ ] Check performance during background transitions and multiple platform animations. *(Pane, desktop GPU: the production run at the start held 60 fps (worst frame 17.2 ms); from #1000 in a test-play, 10 skip landings in 6 s (+3 and +5: dust and flame trails, lightning, impacts, shakes) with the collapse wave chasing: median 16.7 ms, 99th percentile 16.8 ms, one 50 ms frame (likely a first-time sprite pool or a Peak chunk). The phone is what matters.)*
- [x] Resolve console errors and missing assets. *(None: the production run logged only Phaser's banner.)*
- [x] Document how to run and build the project. *(README.md (install, dev, build, preview, the PowerShell `npx` note, the phone checklist) and TECH_STACK.md §3.)*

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

### Early decisions (2026-10-21)

Most of these are implemented; later rows below revise some of them.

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
| Asset inventory of 20 files is complete (2026-10-21) | Confirmed; the owner later added the two `-wallgrab` sheets (22 files) |
| Wallgrab sheets are shown while the pet holds a wall, mirrored for a wall on the left (2026-10-21) | Confirmed |
| Vite serves art directly from `assets/`, no repository copies (2026-10-21) | Confirmed |
| A build step may generate downscaled/repacked derivatives into a separate generated folder, never `assets/` (2026-10-21) | Confirmed |
| Splash shows ~2.5 s or until a tap, then fades to the home screen (2026-10-21) | Confirmed |
| Home screen shows the title and `TAP TO START`; title in the top cloud band of the empty interface space (2026-10-21) | Confirmed |
| Tap anywhere on the home screen starts; leads to the test scene until gameplay exists (2026-10-21) | Confirmed; destination revised 2026-10-22: the pet-selection screen |
| Standard platforms are one-way: pass through from below, land from above, no side blocking (2026-10-21) | Confirmed |
| Moving and temporary platforms are one-way too; the bouncy mushroom stays solid (2026-10-21) | Confirmed; revised 2026-10-22 (owner): the mushroom is jump-through too, because a solid one bumped the head of jumps from below |
| Wall-bounce surface stays solid; jump-through applies to platforms only (2026-10-21) | Confirmed |
| Camera: vertical smooth follow, pet in the lower part of the screen, no sideways scrolling (2026-10-21) | Confirmed; revised the same day: during a run it only goes up |
| Run loop: falling off the bottom of the screen ends the run; game-over screen (height, best, tier) and one-tap retry from the base; best-height line; tier banners; best height saved locally; reaching the Peak completes World 1 (2026-10-21) | Confirmed; revised 2026-10-22: endless (no completion), scored by platform number, best kept per world |
| No temporary-leaf respawn during a run; every run rebuilds the level (2026-10-21) | Confirmed |
| Bouncy mushrooms only appear on top of standard or moving platforms, scaled down to the host (2026-10-21) | Confirmed; temporary scale = half the host width |
| Small coyote-time grace period is on (2026-10-21; 100 ms, duration is tuning) | Confirmed |
| Midair sheets serve both jumping and falling: rise / apex / fall chosen from vertical velocity and grounded state; landing returns to idle/walk; bouncy launches stay in midair (2026-10-21) | Confirmed |
| Overlapping sprite frames are handled with explicit frame metadata and frame extraction, not by editing art (2026-10-21) | Confirmed |
| Pet standing height ≈ 12% of viewport height (range 10–15%), aspect preserved, both pets comparable; one shared logical collision size (2026-10-21) | Confirmed |

### Later decisions and open items

| Decision | Status |
|---|---|
| Start interaction destination: the pet-selection screen (2026-10-22) | Confirmed |
| Title and start-prompt typography and animation | Open; temporary: bold rounded system font, outline, no animation |
| Exact start-prompt placement | Open; temporary: bottom centre over foreground grass |
| Complete menu structure | The run's menu Confirmed 2026-10-24 (owner): resume, restart, change pet, warp world, home, and saved switches for sound, shake, tips messages and floors to best; it freezes the game and the timer; leaving keeps the run's records. Implemented (Milestone 10c). Anything beyond it: Open |
| Pet-selection placement: its own screen between the home screen and the run (2026-10-22) | Confirmed |
| Pet-selection screen wording, look, background | Open; temporary: `CHOOSE YOUR PET`, two cards, `START`, home background under a shade (`OPENING.petSelect`) |
| Initial default pet for first-time players: Choco; after that, the player's last pick (2026-10-22) | Confirmed |
| Logical resolution and scaling | Open; temporary: 720 × 1280 with EXPAND |
| Camera framing values (pet position, smoothing, dead zone) | Tuning; temporary: pet ~62% down, lerp 0.12, dead zone 10% |
| Movement, gravity, and jump values | Tune in playtesting (temporary defaults in `petConfig.ts`) |
| Wall-bounce input: hold onto the wall, slide down gradually, press JUMP to bounce (2026-10-21) | Confirmed |
| Wallgrab grab frames: 1 → 4 play from contact, then 4 holds while hanging and sliding (2026-10-21) | Confirmed |
| Wallgrab push-off and frame rate | Open; temporary: 5 → 6 once after a bounce, 12 fps |
| Both sides of a wall-bounce trunk can be grabbed (2026-10-21) | Confirmed |
| Wall-bounce hold/slide timing, strength, and cooldown | Tuning; values in `WALL_BOUNCE` |
| The pet can stand on top of a wall-bounce trunk (2026-10-21) | Confirmed |
| Airborne momentum with no direction held | Open; temporary: normal jumps brake (`airBrake`), launches keep momentum |
| Jump buffering | Recommended (evaluated, works); OFF until approved |
| Mushroom bounce strength and horizontal impulse | Open; prototype 1500 px/s, no horizontal impulse |
| Temporary-leaf timer and warning duration | Open; prototype 0.25 s bend + 0.75 s shake |
| Temporary-leaf collision-disable timing | Open; prototype at collapse start |
| Run time as a second score; starting a run from a reached tier | Recommended; awaiting approval (hold the tier start until playtesting asks for it). Run time confirmed 2026-10-23 (next row) |
| Run timer, floor counter and floor combo: timer counts the whole run (store included), floor counter at the top, combo = floors climbed over landings higher than the take-off and the last combo floor, 1 s on the ground to continue (clock stops in the air); best combo and longest run saved per world (2026-10-23) | Confirmed (owner); implemented (Milestone 9k); window, threshold and look temporary |
| Random run dev room (`?random`): every platform random, all kinds equally likely, every hop reachable counting a double jump and the pet's skill, stores per tier, nothing saved (2026-10-23) | Confirmed (owner); implemented (Milestone 9l). Reworked the same day (owner: too punishing; next row) |
| Random run, playable (after Icy Tower and Doodle Jump): easy normal-jump backbone with room for combos; occasional gates needing momentum, the skill, or rarely a double jump, each after a wide runway, never back to back, none early, double-jump gates only once one could be earned; ramp every 100 floors; breathers every 50; types unlocked by height (2026-10-23) | Confirmed (owner); implemented (Milestone 9l); all rates and sizes temporary (`RANDOM_RUN`) |
| Refinements (2026-10-23): the timer starts at the first move or jump; one double-jump cap of 25 for the whole run (replaces per-tier caps); 1 treat per 50 combo floors; ambient mana +3 leaf / +2 mote; during a combo a mid-air turn is faster and keeps momentum | Confirmed (owner); implemented. Revised the same day: the turn boost grows with the combo to a max (temporary 1.5× → 3× at 50 floors) |
| High-floor progression (2026-10-24): sub-stage tints every 100 floors; a "floors to best" badge; falling platforms from #100 (warning 1.2 → 0.6 s, crack-and-dust look until art); a collapse wave from #300 (platforms below the pet fall like overlapping dominoes, a quick shake then a drop that starts gentle at #300 and speeds up, at full colour, destroyed off screen, faster with height, only on screen, never the platform stood on; added the same day); fading platforms from #500 (10%, fade even when stood on); a recurring storm cloud from #800 (targets 2+ floors ahead, visible trap that wears off in ~5 s, Hold 1.5 s / Lightning −20 mana and 1 s freeze, both pause the combo window); wall pushers from #1000 (arm art, base to come, top not standable); built in phases A–D | Confirmed (owner); phases A–D implemented (Milestone 9r), the pusher base still a drawn stand-in; values temporary |
| Skills and ultimates per pet (2026-10-25): fast play becomes a chargeable ultimate, one meter for every pet (75; +2 per combo landing, +10 instead for a +5 skip, +25 from the store for 25 treats), still 5 s then 3 s exhausted; Choco's ultimate the wind (a wind icon), Boba's a rocket (each tap boosts towards a platform 1–4 floors up; she steers, it can miss; a rocket icon); Boba's skill the carrot (a platform under her in midair for 2 s, not breaking the combo, 5 mana, once per real landing) instead of Nitro Pounce; Pawquake cracks the air | Confirmed (owner); implemented (Milestone 9x); values and drawn looks temporary |
| Fast play (2026-10-24): +5 skips charge it (3 to fill; also 25 treats a charge in the store, only while charging); the lightning button, at the edge on JUMP's side just above SHOP's height (at first mid-screen level with the combo) and shown only from the first charge, starts 5 s in which every tap carries the pet onto the next platform (The Sprout Trail: as wind); then 3 s exhausted, dizzy, 25% weaker jumps and movement, no protection. Also: collapsing platforms stay standable while they sink | Confirmed (owner); implemented (Milestone 9v); values and drawn look temporary |
| Worlds in the repo, atlas and endless climbs (2026-10-26): world.json in the owner's structure (version 2), made and changed in the World Builder's world editor by picking assets (measured on pick); climbs `<world>-<type>-<climb>.json`, up to 10 per type; the start screen picks a world then a climb; the schematic view removed, a gold ☰ MENU in the live editor, the menu without toolbox or errors; toolbox Text (five fonts), Side anchor, Hazard ranges (storm and chaser); the atlas book at the top of atlas climbs (celebration, OPEN / CLOSE, directory, Open atlas in the menu), endless climbs opened by it (hand-made, then random from #1000); chaser bees (sting: 1 s stun, −15 mana, faster with the floor); side anchors (leaf / mote / +10 ultimate at 10%, else "nothing here"); pet selection plays the `-selection` sheets | Confirmed (owner); implemented (Milestone 9y). Temporary (mine): records only in endless climbs; `bouncy` kept; the next world still opens at the Peak; only the first ambient and danger entries play; values and looks |
| CLAUDE.md no longer imports GAME_DESIGN, TECH_STACK and DEVELOPMENT_PLAN with `@` lines (about 405 KB loaded every session); a "Where things are written" list points to their sections instead, to be read when a task touches them (2026-10-27) | Confirmed (owner); implemented |
| Store platforms every 200 floors (2026-10-24), replacing one opening each tier; the World Generator's plan editor removed | Confirmed (owner); implemented. Revised 2026-10-25 (next row) |
| Two apps and an API (2026-10-25): npm workspaces with game/ (published), world-builder/ (the World Generator and live builder, never published; it writes game/content), shared/ (engine-free code for both), api/ (a prepared scaffold); assets/ untouched; each world's and pet's own code in game/src/worlds/<id>/ and game/src/pets/<id>/ | Confirmed (owner); implemented (Milestone 9w) |
| The World Generator's process (2026-10-25): a number of platforms split evenly into the five tiers (the Peak the last fifth, endless after), a store on every multiple of a tier's share, everything editable (no manual/auto lock), errors only, the toolbox named Standard, Mover, Temporary, Bounce, Wallbounce, Store, Treat, and Range generate (past the end the climb grows, the tiers stay) | Confirmed (owner); implemented |
| Left-handed controls (2026-10-24): a menu switch, saved; mirrors the control row with its counters, the lightning button and the combo | Confirmed (owner); implemented (Milestone 9v) |
| Skip rewards (2026-10-24): a combo landing that gains +4 floors earns 1 treat; +5 or more also restores 3 mana plus 1 per floor past 5 | Confirmed (owner); implemented; values the owner's, temporary |
| Skip trails and lightning (2026-10-24): a combo landing that gains +2 lights its flight path with dust, +3 or more with flames, and +5 or more adds lightning striking the platform; drawn in code until there is art | Confirmed (owner); implemented (Milestone 9u); values and look temporary |
| Counter warnings (2026-10-24): a bubble when mana no longer pays for the skill, when the double jumps run out, and when they fall to 2 or fewer after reaching 5; each re-arms only once the player is back above it | Confirmed (owner); implemented (Milestone 9t); wording, thresholds and look temporary |
| Collapse reaches you (2026-10-24): the chain also takes the platform you stand on after a short grace (0.8 s at #300 → 0.3 s by #2000); a store waits while you stand on it, up to 6 s of standing (shopping not counted), then goes; combo landing impacts by floors gained (1, 2, 3, 4+: dust sprinkle, pet squash, a tiny world-only thump); the combo's edge glow and flashes removed | Confirmed (owner); implemented (Milestone 9s); values temporary |
| Playtest round 3 (2026-10-23): the jump trail in the world's own art (pollen motes and their twinkle); sunny gold instead of coral at max combo, `SKY HIGH!`; the combo number and finish shake (never the camera) | Confirmed (owner); implemented (Milestone 9q); values temporary |
| Playtest round 2 (2026-10-23): taps latched at touchstart; changing HUD text in a bitmap font baked once (no GPU uploads during play); edge flash instead of the camera shake; an Icy Tower-like star trail on momentum and combo jumps | Confirmed (owner); implemented (Milestone 9p); values temporary |
| Playtest round 1 (2026-10-23): lost touch releases fixed; pet 10.5% of the screen (visual only); one-time tutorial tips during play, saved per device; take-off dust and a momentum jump trail; combo "+n" floats, edge glow, stage shake, big finish; a banner every 100 floors and a bigger floor counter | Confirmed (owner); implemented (Milestone 9o); values and wording temporary |
| Combo aura and counter feedback: three aura stages behind the pet (owner's art in `assets/aura`) at 5 / 25 / 50 floors, crossfades, idle pulse, max swell, fade on combo end; the counter's number in the stage's colour, a punch and glow per increase, a stronger punch and a short label per stage (2026-10-23) | Confirmed (owner); implemented (Milestone 9n); thresholds, look and wording temporary (`COMBO_FEEDBACK`) |
| Run-loop details: camera downward allowance, game-over and banner design | Open. Temporary: no downward allowance, fall-out at the screen's bottom edge, panel and banner in the home screen's temporary typography (`RUN` in `runConfig.ts`). (What counts as the score was decided 2026-10-22: the highest platform number stood on.) |
| Run length and difficulty: how long a typical run should last and where a typical player falls; decides climb and tier sizes and the world-unlock platform | Open; not yet playtested (assessment, 2026-10-22: about 16 min of play without a fall to reach #1000) |
| Pet selection's START opens the run in playground room 9 until the real level exists (2026-10-22) | Superseded the same day: START opens the run on a saved climb (`ClimbScene`) |
| Moving-platform paths and speed | Open; prototype 120 px/s, 0.5 s pauses |
| Fall recovery and checkpoints | Confirmed: a fall ends the run; no checkpoints within a run |
| The run is endless: no World 1 completion; the score is the platform number; tiers by platform number (Starting 1–100, Lower 101–300, Mid 301–600, High 601–999, Peak 1000+) (2026-10-22) | Confirmed; replaces completion at the Peak, metres, and percentage tiers |
| Climbs: a world has several hand-made climbs of 999 platforms, made in a dev World Generator with manual/auto ranges per tier; the Peak is generated during play (2026-10-22) | Confirmed |
| Each run picks a climb at random (2026-10-22) | Confirmed |
| Wall-bounce trunks are placed in manual ranges only (2026-10-22) | Revised 2026-10-23 (owner): the random run generates wall-bounce gates; then auto ranges and the Peak too (next row) |
| Placement rules for every generated climb (2026-10-23): the random run's rules fill auto ranges (with gates and trunks), manual drafts (backbone only) and the Peak; types unlock by floor (world.json tier weights retired); saved climbs' gates sized for the weakest skill, the Peak for the pet played; `climb01` regenerated | Confirmed (owner); implemented (Milestone 9m); values temporary (`PLACEMENT`) |
| Climbs are saved as JSON files in the repo through the dev server (2026-10-22) | Confirmed; since 2026-10-22 in `content/worlds/<world>/climb/climbNN.json` |
| More worlds will be added; each world is `content/worlds/<id>/world.json` plus `climb/climb01.json` … `climb10.json`: 10 climbs, one picked at random per run; a world starts with the owner's art, then the audit, then world.json (2026-10-22) | Confirmed; implemented (Milestone 9h) |
| World selection: its own screen after pet selection, skipped with one world; worlds unlock in order once the previous world's best reaches its Peak (world.json `order`, optional `unlockPlatform`); name + first background + best per card; choice remembered (2026-10-22) | Confirmed; implemented (Milestone 9h) |
| Worlds, pets, and opening screens are content: JSON in `content/` names assets by path and carries all art-specific data; no asset hardcoded in code (2026-10-22) | Confirmed; Implemented |
| Each world defines its own tier list in world.json, the last one endless (2026-10-22) | Confirmed; Implemented |
| World Generator toolbox and in-play editing; free add, move, and delete in manual ranges only (2026-10-22) | Confirmed; Implemented |
| Treats: collectible currency, collected on touch, saved balance per device, placed in the World Generator; no shop, accounts, or purchases (2026-10-23) | Confirmed; implemented (Milestone 9i). Revised the same day: they buy store refills (below); art delivered (`assets/item/treats.png`) |
| Signature skills: Boba Nitro Pounce (active: the skill button left of JUMP in midair, once per air time; was JUMP in midair until revised the same day), Choco Pawquake (active: a vertical burst on the same button, once per air time; replaced the passive Paw Bounce the same day); pets otherwise share physics (2026-10-23) | Confirmed; implemented; values temporary. Replaces "pets differ visually only" |
| Earned double jump: no free double jump; JUMP in midair uses one; 5 charges per double jump; a charge is earned when a momentum chain's second jump lands (charge chain: 700 ms window, turning allowed, revised the same day), never by a chain that used one; capacity and reward per tier; JUMP green while allowed; counter by the treat counter (2026-10-23; replaces the same day's separate NITRO button) | Confirmed; implemented; values temporary (start 0 charges; caps 3/3/2/1/1 double jumps; reward 1). Earning revised the same day (next row) |
| Momentum landing: a jump from the ground that lands on a different, higher platform (world heights) earns the tier's reward; a sequence with a double jump earns nothing, flag reset at the next ground jump (2026-10-23; replaces the charge chain) | Confirmed; implemented (Milestone 9j); minimum rise 8 px temporary |
| Mana: one pool for the active skills, a cost per skill, taken once per activation, nothing taken when short, no regeneration over time, refilled at stores (and, since the same day, +3 per ambient leaf or mote touched); HUD counter and bar, NO MANA flash (2026-10-23) | Confirmed; implemented (Milestone 9j); values temporary (max 100, start 100 per run, Pounce 5, Pawquake 5) |
| HUD placement: double jumps above JUMP, mana above the skill button, treats at the top centre (2026-10-23) | Confirmed (owner); implemented; look temporary |
| Store platform: a standard platform with a shop stall; SHOP while grounded on it, opened only on a tap (or Down/S); the run pauses; mana refills and whole double jumps (15 treats = 1 double jump, owner) for treats, capped, one purchase per tap; one opens every new tier including the Peak; World Generator tool (2026-10-23) | Confirmed; implemented (Milestone 9j); prices, amounts, stall size and panel look temporary |
| Store purchases capped by capacity still cost the full price | Temporary; Open (owner's call) |
| World selection always shown, even with one world, with each world's best floor and a "Coming soon" card (owner, 2026-10-24) | Confirmed; implemented (Milestone 10c) |
| World-selection screen wording, look, background | Open; temporary: `CHOOSE YOUR WORLD`, cards, `START`, home background under a shade (`OPENING.worldSelect`) |
| Recommended plan: each tier starts with a short manual stretch (1–20, 101–115, 301–315, 601–620), the rest auto | Recommended; owner-editable in the World Generator |
| Level completion behavior | Superseded 2026-10-22: the run is endless (was: reaching the Vinebound Peak completes World 1) |
| `tricks` animation purpose: the flip played on momentum jumps (2026-10-22) | Confirmed |
| Momentum jump: walk → run builds speed, faster run = higher jump (up to +50%), quick re-jump keeps speed, tricks at 80%+ momentum (2026-10-22) | Confirmed; values tuning (`MOMENTUM`) |
| Momentum chain multiplier: chained momentum jumps multiply the jump, capped at 2× height, so a chain skips at most about two platforms (2026-10-22) | Confirmed; boost per jump, chain window and threshold are tuning (`MOMENTUM`) |
| Momentum ramp time | Tuning; temporary 300 ms (was 800 ms) |
| Mushroom launches with no direction held | Open; temporary: brake like normal jumps (wall bounces keep momentum) |
| Home-screen title is the supplied logo (`assets/logo.png`), not text (2026-10-22) | Confirmed; size and position temporary |
| Ambient leaves and motes with touch reactions, decorative only; landing / momentum-landing / walking / running dust (2026-10-22) | Confirmed; tuning temporary (`effectsConfig.ts`). Revised 2026-10-23 (owner): touching one restores mana (+3, temporary) |
| Running dust starts at momentum ≥ 50% (the momentum-jump line); the momentum burst plays when the air time began with a momentum jump | Temporary (reuses existing rules, no new ones) |
| No mover right after a leaf or a mover in generated ranges; checker error for a leaf → mover that is out of reach anywhere on its path (2026-10-22) | Implemented (generator rule, found in the full climb test) |
| Checker: warn when a trunk's solid body sits in a hop's way (the pet's head or side hits it), since trunks are hand-placed (found in the 2k mechanics run; owner approved 2026-10-22) | Implemented (`trunkConflicts` in `reach.ts`; unit-tested; shown in the World Generator) |
| Running dust: in real climbs it almost never shows (10 plumes vs 698 walking puffs in 2,050 platforms), because hops leave little ground running between them. Possible answers: keep as is, lower the running line, or puff at a running take-off | Open; owner's call |
| No Icy Tower-style rebound off the world's edges; the trunk wall bounce (grab, press JUMP) is the game's wall mechanic (2026-10-22) | Confirmed |
| A wall bounce keeps the momentum the pet had when it grabbed the trunk; letting go without bouncing loses it (2026-10-22) | Confirmed |
| Sprite-sheet frame layout | Measured: see [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md) |
| Playtest round 4 (2026-10-27): live editor Replace, Restart in the toolbox (no menu button over the preview), Hide tools unarms, empty click deselects, treats draggable, Generate makes a new layout; world editor previews, platforms before stages, per-stage platform and danger lists, grey stage ✕ top right; atlas pictures; ultimate +1 per skip of +2 (not per landing); Choco's dashes paced against Boba's rocket; the wall grab faster; a mushroom keeps launching on a sinking platform; a landing cuts momentum; one double jump per air time (several only in test-plays); only the selected pet animates; ATLAS / ENDLESS as picture tiles | Confirmed (owner); implemented (Milestone 9z). Owner's answers the same day: +5 skips still +10 and the slower meter confirmed; wall-bounce landings keep their momentum (chain reset; my choice after research, as asked); a type turned on in a stage comes from its usual floor inside the stage, else the stage's start. Recommended: 25–30 floors per ultimate (30+ not balanced; analysis in GAME_DESIGN §3). Temporary (mine): 0.3 s between dashes; 40% of the momentum kept; several double jumps tied to the unlimited double jumps helper; values and looks |
| Round 4b (2026-10-27): stage lists as plain lists (+, dropdown, ✕), only the listed generated in auto generation, any added by hand in the live editor; loading screens with the real-time status on every screen; Generate with a busy card, a fresh preview and a completion prompt | Confirmed (owner); implemented (Milestone 9z). Temporary (mine): the loading screen's and prompt's look and wording; a listed type keeps its usual start when it already comes in the stage |
| Game-over screen (owner, 2026-10-27; the matrix of the same day withdrawn): only the floor and time, a floor count-up, a near-miss line, ONE MORE STEP! instead of TAP TO RETRY, and a new-best celebration (gold count, NEW BEST! ribbon, pastel confetti, treats, sun rays, the pet's celebration) in the game's art style | Confirmed (owner); implemented (Milestone 9z2). Look, words and timing temporary (`RUN.gameOver`, `RUN.copy.over`) |
| The atlas's Story opens the world's manga (world.json `atlas.story`, set in the world editor), read inside the game with a new-tab link (owner, 2026-10-27) | Confirmed (owner); implemented (Milestone 9z3). Reading it in a frame in the game, and the reader's look, are mine (temporary) |
| Each climb sets its floors per stage (a stage | floors table) and its store spacing in the World Generator; every floor generated (no hand-made intro); stages in the world editor lose Floors and intro; Generate asks in the editor's own box, prompts when done and refreshes the preview; the repo is written only by Save to repo (owner, 2026-10-27; replaces the typed count split evenly, 2026-10-25, and the world's stage sizes of the same day) | Confirmed (owner); implemented (Milestone 9z4). Defaults (mine): 200 floors per stage, a store every 200; the next world unlocks at 1000 |
| The live editor shows the playable area's edges and keeps drags inside them, measures between two platforms with Shift + click, and logs each jump's rise and reach (owner, 2026-10-27) | Confirmed (owner); implemented (Milestone 9z5). The look, the card's place, 8 lines, Shift no longer the skill key in the live editor, and the log on by default are mine (temporary) |
| The bounce (mushroom) is an object of its own in the live editor, put on a platform; Ctrl keeps a measured pair while adjusting with live numbers; the view keeps following the pet (owner, 2026-10-28) | Confirmed (owner); implemented (Milestone 9z6). The climb format is unchanged; Bounce leaving the Type list, the 8 px pan start, and a jump bringing the view back are mine (temporary) |
| Floor gaps from #n to #n+2 (normal 280–293, double jump 300–460, skill 400–500 px, vertical), toggled per stage; normal backbone with occasional double-jump and skill gaps; momentum and wall gates kept; bounce size set in the live preview; treats per stage in the Generate table (owner, 2026-10-28) | Confirmed (owner); implemented (Milestone 9z7). Normal off = the older spacing, the gap requirement (more than a normal jump, within the help), bounce limits 40–400 px, and a stage's treats one per platform at most are mine (temporary) |
| Combination gaps as toggles of their own: normal + double jump 345–475, normal + skill 310–510, normal + double jump + skill 420–715 px (owner, 2026-10-28) | Confirmed (owner); implemented (Milestone 9z7). Picked at random among those on at the gates' rate, off by default (a stage without a list has the first three) are mine (temporary) |
| Shift + click measures wallbounces too, by their trunk across and their bottom (owner, 2026-10-28) | Confirmed (owner); implemented (Milestone 9z7) |
| Wallbounces always on a side (face automatic, randomly buried, random size within the world's Generated size); generated with a launch platform (85–245 up, 217–352 across) and a receiver (290–405 up, 211–311 out) and a mix of approach jumps; side anchors grow from a trunk's face; bounces on side anchors (owner, 2026-10-28) | Confirmed (owner); implemented (Milestone 9z8), replacing the three layouts of 2026-10-23. Bury 0–50% generated / 0–80% by hand, 320–560 px, the approach mix (equal among normal and the stage's help gaps) and the trunk-reach model are mine (temporary). Open: generated side anchors |
| The generator places side anchors, some with a bounce (owner, 2026-10-28) | Confirmed (owner); implemented (Milestone 9z8). From #40 / bounces from #120, weights 0.5 / 0.25, never falling, fading or a pusher's platform, edge only (not from trunks) are mine (temporary) |
| A cast's name where it was cast: "Double jump!" and the skill's name (owner, 2026-10-28) | Confirmed (owner); implemented (Milestone 9z9). Colours, size, 1.2 s hold-then-fade and the names' wording ("Pawquake!", "Carrot!") are mine (temporary) |
| Every stage generates a wall-bounce gate; no gate-like pair of facing trunks; the editor's cards scroll both ways (owner, 2026-10-28) | Confirmed (owner); implemented (Milestone 9z9). Owed from a stage's middle, every 150 floors in the endless stage, 150 px apart, and the game's keys off while a card is open are mine (temporary) |
| Dangers placed by platforms with a trigger (time visible, passed through, platform touched, collision) and a side; storm and bees act once, the pusher repeats; generated at random; the storm's timer, bee spawner and Hazard ranges replaced; a Wallbounces count per stage, both sides (owner, 2026-10-28) | Confirmed (owner); implemented (Milestone 9z10). Idle spots and hit boxes, generator chances (storm 6%, bees 5%, 6 floors apart), trigger weights and 1–3 s, a new danger's Platform touched, the idle looks, the Wallbounces default (one per 50 floors, at least 2), the even spread and left-first order are mine (temporary) |
| Sprite-sheet frame rates | Open |
| Background tiers follow world-space level progress; initial ranges 0–15–35–55–80–100%, blend before boundary, hysteresis (2026-10-21) | Confirmed (ranges are tuning values) |
| Background blend length, hysteresis, easing, parallax amount | Tuning; temporary: blend 6%, hysteresis 3%, ease 3/s, 12% drift |

## Superseded 2026-10-30: Falling start / Falling stop request (built as Milestone 9z12)

DEVELOPMENT_PLAN.md "Still open", before Milestone 9z12:

- Requested 2026-10-30, not built yet (each its own session): **Falling start / Falling stop** World Builder lines (assumed to start and pause the collapse wave; to confirm) and **smart difficulty generation** (gap, widths, leaves, fading, bees, storms rising with floor × stage, light in atlas, full in endless; the "from" gap to confirm).

## Superseded 2026-10-30: smart platform floors

The plan's text before Milestone 9z13:

- Still open: "Requested 2026-10-30, not built yet (each its own session): **Falling start / Falling stop** World Builder lines (assumed to start and pause the collapse wave; to confirm) and **smart difficulty generation** (gap, widths, leaves, fading, bees, storms rising with floor × stage, light in atlas, full in endless; the "from" gap to confirm)."
- Log, placement rules: "comfortable backbone (a normal jump never skips a floor), occasional gates after a runway, ramp every 100, breather every 50, types unlock by floor, stores (2026-10-23)"
- Log, 9z10: "Spots, chances (6%/5%, 6 apart), trigger weights,"
- Log, 9z7: "Floor gaps #n → #n+2 per stage: normal 280–293, double jump 300–460, …"

## Superseded 2026-10-30: the normal gap's easy end (280–293)

- Milestone 9z13: "Normal gap 280–293 → 315–330, widths 130–240 → 90–160: generated endless climbs over three seeds have a median gap of 290 → 311 px and a median width of 178 → 146 px (#1–200 → #601–800)."
- Log, smart floors: "widens the normal gap to 315–330, narrows platforms"; log, floor gaps: "normal 280–293 (growing to 315–330 with the floor since 9z13)"

## Superseded 2026-10-31: playtest round 6 (Milestone 9z14)

- Status: "Status (2026-10-30): Milestones 0–10c (with 9b–9z13) are built."
- Log, 9z12: ""Platforms starting falling. . ." when passing a start, nothing at a stop (2026-10-30)".
- Log, 9z11: "combo window at half speed in the air; sleeping z's on idle dangers; same wall re-grabbable; 1 s wall rest gives back the double jump ("Rested"); …" and "metres (100 px), 1 s hold: mine (temporary)".
- Log, 9z10: "Dangers placed by platforms with a trigger (time visible, passed through, platform touched, collision) and a side; …" and "default Platform touched".

## Superseded 2026-11-04: pictures assigned by the API

Work brief for Parts 2 and 2b: `docs/api-handover-2026-11-04.md`.
- [x] No photos: upload routes and S3 pictures gone; each player has a `profilePictureRef`, assigned automatically from an allowed list and returned in place of a picture link. New guests got `choco` or `pawquake`; profile and leaderboard carry the ref.
- [ ] Choosing a picture from the available ones. Waiting: the API at `351b929` has no route for it and ignores `profilePictureRef` in requests. Several pictures per character (`choco-1`, `choco-2`) work in `game.json`, by unit test.
- [ ] Not verified: on the Android app or a phone (the native copy only by unit test); a real 429 or a truly offline device; the final picture names on the API (`choco-1`, `boba-1`, `baggus-1`, `coral-1`, `espi-1`, `joji-1` are not set there yet, and until they are every API name falls back; only the old `choco` came from the API, the others were drawn directly or by a stood-in ref).
- Log: each player is assigned a character picture, kept as `profilePictureRef`, nothing in S3, then can choose from the available ones; game implemented against dev (9z28 Part 2), the chooser waiting on an API route.

## Superseded 2026-11-04: picture chooser and prod, before API c1ce478

- [ ] Choosing a picture from the available ones. Waiting: a new API route to change the picture (owner, 2026-11-04), requested from the API session; the API takes one only at registration (`0d6a6ee`). Several pictures per character (`choco-1`, `choco-2`) work in `game.json`, by unit test.
- [ ] Prod deployed and smoke-tested with these changes. The owner reports prod live (2026-11-04) and chose no smoke test; nothing here has called it, so its API commit, and whether it allows the Android app's origin, are unchecked.
- [ ] Not verified: the game on a phone beyond starting (installed on an SM-A566B on dev, home screen shown); the native copy only by unit test; `deviceType` `Android` from the app itself (dev accepted the value from a script); a real 429 or a truly offline device.

## Superseded 2026-11-04: the Android upgrade, before it was done

- [ ] Android: Capacitor 8 and `@capacitor-community/admob` 8, API 36; needs JDK 21 and Android SDK 36 on this PC (now JDK 17, SDK 34). The whole game and every ad placement rechecked on the phone.

## Superseded 2026-11-14: custom climbs, the entry fee and Phase 3 notes

Decision log, Custom climbs (2026-11-12): entries removed from the game (no creator share), one free entry a day,

Decision log, Custom climbs Phase 3: ... no leaderboard button on a custom climb's game over until Phase 4: mine (temporary).

Milestone 9z37: Not committed.

## Superseded 2026-11-14: private climb boards

Milestone 9z38: - [ ] Open: the API's board route doesn't check access, so a private climb's board is readable by anyone with its id (not shown in the game without access).

## Superseded 2026-12-11: no treat trading (docs/CUSTOM_CLIMBS_PLAN.md)

| **Treat trading left out of the first version.** Later, if at all: QR only (in person), with a daily cap, never by username | Agreed |
- QR treat gifts between players in person, with a daily cap.

## Superseded 2026-12-11: home screen round 2

behind a 3-second hold | Confirmed

Sizes, wording and the 3 seconds: mine (temporary)

## Superseded 2026-12-11: home screen round 3

a warp after PLAY | Confirmed

## Superseded 2026-12-11: retry and climb-pick videos

- [ ] Before real ads: **Open**, no consent form with every request child-tagged. No lawyer will be used (owner, 2026-11-04). **Recommended**, not decided: leave the EU, UK and Switzerland out of the first release in Play Console, and check AdMob's dashboard for privacy warnings.
| Custom climbs Phase 3 (2026-11-13): a CUSTOM CHALLENGE tile (three in a row, locked until the atlas is found) opening its own screen: back, CREATE (the maker), a card per own climb with its state and clears, a video sometimes on picking one; own climbs only until Phase 4; floors and treats per stage, GENERATE / AGAIN / REGENERATE FLOORS; test-play from any floor; 3 drafts on the device; custom treats count with a lower cap; phrases and touch edits later | Confirmed (owner); implemented (9z37); API on dev. Cap 25 + 1 per floor, the default draft, the panel's look and words: mine (temporary). |
| Ads (2026-11-03): daily gift, banners on world selection, Profile, pause, game over and atlas, an occasional video before a retry and after picking a climb type; no ad buys an advantage (GAME_DESIGN §13b) | Confirmed (owner asked to build them); implemented with test ads (9z25). AdMob, limits and amounts: mine (temporary). The owner's units in test mode on their phone: Confirmed (owner, 2026-12-11). Real ads, policy, children's rules, consent and testing Open. |
| Ads (2026-11-03): daily gift, banners on world selection, Profile, pause, game over and atlas, an occasional video as a run ends (owner, 2026-12-11; was before a retry and after picking a climb type); no ad buys an advantage (GAME_DESIGN §13b) | Confirmed (owner asked to build them); implemented with test ads (9z25). AdMob, limits and amounts: mine (temporary). The owner's units in test mode on their phone: Confirmed (owner, 2026-12-11). Real ads, policy, children's rules, consent and testing Open. |
- [ ] Not seen with the owner's units: a video playing, the daily gift (its video wasn't requested), the other banner places.

## Superseded 2026-12-11: the owner’s review of public custom climbs

| Custom climbs Phase 2b (2026-11-12): the owner's review in the admin app (approve lists, reject goes back to private), lists new and most cleared, name search, favourites (20), the 30-day rule with any run bringing a climb back | Confirmed (owner); implemented (9z36), not deployed. Page sizes 20 (at most 50) and the admin tab's wording: mine. |

## Superseded 2026-12-11: game-over banner checks

- [ ] Not seen: a video after a real fall or from TRY IT; the game-over banner (asked for each time, Google returned no ad, error 3, as it once did for the top banner too).
- [ ] The game-over banner's gap to VIEW LEADERBOARD, seen on the phone. Test ads stay on.

## Superseded 2026-12-12: version code of the first production release

- First production release (2026-12-12): version name stays 1.0; the "Initial launch" note also covers Challenge, help, the recovery code and sending treats. `versionCode` 3 | Confirmed (owner); implemented (wording mine, temporary)
