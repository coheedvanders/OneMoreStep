# ONE MORE STEP — Game Design

## 1. Game Overview

**Working title:** ONE MORE STEP  
**Genre:** Casual 2D platformer with side-to-side traversal and upward progression  
**World 1:** The Sprout Trail

ONE MORE STEP is a friendly, compact platforming adventure in which the player guides a small pet across short gaps and platforms while gradually climbing through a magical forest toward the clouds. The core traversal pattern is **Pattern A — The Little Gap**: walk a short distance, jump across a gap, land safely, and continue along a route that gradually rises.

The game should feel approachable and readable on a mobile screen. The challenge should come from timing, platform spacing, special surfaces, and route planning—not visually confusing scenery.

### Decision status labels

This document uses these labels where status matters:
- **Confirmed:** explicitly agreed requirement.
- **Recommended:** proposed solution awaiting approval.
- **Open:** unresolved decision. Do not implement a guess; use a reversible default only when a milestone is blocked, and document it.
- **Implemented:** verified in the codebase. Nothing in this document is marked implemented yet.

### Content files: worlds, pets, opening screens (**Confirmed**, owner, 2026-10-22)

The game's worlds, pets, and opening screens are described by JSON files under `content/`, not by code:
- `content/game.json`: the start world (first in the world order, always open, selected for a first-time player), the default pet, and the splash, home and logo images (with the logo's visible box and where the logo and prompt sit on the home image).
- `content/pets/<id>/pet.json`: a pet's name, selection order, visual size, sheets with their measured frame boxes and anchors, and which frames play in each animation state.
- `content/worlds/<id>/world.json`: a world's tiers (name, background, background start, default platform count, hand-made intro, generator rules; the last tier is endless), its platform art measurements, and its effect sheets.
- `content/worlds/<id>/climb/climb01.json` … `climb10.json`: the world's climbs, saved by the World Generator.

Every asset is named by its path inside `assets/`. Adding a pet or a world means adding a folder and its JSON, with no code changes; the tests reject a file with a wrong field, a missing asset, or a frame box outside its image.

The player picks a world on the world-selection screen (§10.3), shown once there are two or more worlds. Behaviour (physics, mechanics, timers) stays in code and is shared by every world and pet.

### Worlds (**Confirmed**, owner, 2026-10-22)

The owner will add more worlds; The Sprout Trail is the first. Each world is one folder:

```text
content/worlds/the-sprout-trail/
├── world.json
└── climb/
    ├── climb01.json
    ├── climb02.json
    └── …  up to climb10.json
```

- Each world has 10 climbs. Every run picks one of them at random.
- The World Generator works on one world at a time, chosen from a list of every world folder. It numbers new climbs `climb01` to `climb10` and won't make or save an 11th.

Adding a world, in the order used for World 1:
1. The owner makes the art under `assets/world/<world-id>/` (backgrounds per tier, the five platform images, effect sheets).
2. Run the audit (`python tools/asset_audit.py`) and record the measurements in `ASSET_INVENTORY.md`: sizes, frame boxes, walkable tops, discrepancies.
3. Write `content/worlds/<world-id>/world.json` from those measurements: tiers, platform art, effects. `npm test` checks it, including that every asset exists and every frame box fits its image.
4. In the World Generator, pick the world and build its 10 climbs.

World selection and unlocking (**Confirmed**, owner, 2026-10-22):
- A world-selection screen sits after pet selection: Home → Pet selection → World selection → run. With only one world in `content/` it is skipped, and pet selection's START opens the run as before.
- Worlds unlock in order, set by each world.json's `order`. The first (`game.json` `startWorld`, which must have the lowest order) is always open.
- Each later world opens once the world before it is open and the player's best there reaches that world's Peak: the first platform of its endless tier (The Sprout Trail: 1000, from its tiers' default sizes). A world.json can set `unlockPlatform` to ask for a different platform.
- Best scores are kept per world. The best saved before worlds existed counts as The Sprout Trail's.
- The selected world is remembered locally like the pet and pre-selected next time. A saved world that no longer exists, or is locked again, falls back to the start world.
- Retries stay in the same world.

## 2. Core Experience

- Walk short horizontal distances between platforms.
- Jump over gaps and land on the next ledge.
- Progress through a route that climbs upward while also moving horizontally.
- Use designated wall-bounce surfaces to redirect upward or across gaps.
- Bounce higher or farther from mushroom platforms.
- Cross temporary leaf platforms before their warning shake and collapse.
- Encounter moving platforms whose movement is controlled by game logic.
- Enjoy a cute, premium toy-like visual style with soft pastel colors and rounded shapes.

### Core loop: runs, game over, and rewards (**Confirmed**, 2026-10-21)

The owner approved this model after research into how climbing games and their developers handle failure (summary at the end of this section).

**Revised 2026-10-22 (Confirmed): the run is endless.** These points replace the matching ones below:
- World 1 has no completion. Past platform 999 the climb continues forever in the Vinebound Peak, which is generated randomly during each run.
- The score is the **platform number** reached ("Platform 237", "Best 412"), not metres. A mushroom launch that skips platforms counts the platform landed on.
- Background tiers follow the platform number (§8), not a percentage of the level.
- Each world has several hand-made climbs (§6, "Climbs"); every run, retries included, picks one at random.
- Implemented 2026-10-22 (Milestone 9c): the run plays a saved climb picked at random, continues into a generated Peak past the last platform, and scores and tiers by platform number. See "Implementation" below.

The run:
- One run is one climb of World 1, starting from the base of the tree.
- During a run the camera only goes up (§6). Falling below the bottom of the screen ends the run: game over.
- Platforms that scroll off the bottom are out of reach for the rest of the run, because the camera never comes back down. They don't need to vanish visibly.
- Every run rebuilds the level, so temporary leaves never need to respawn during a run (§7.4).

Game over and retry:
- The game-over screen appears in under a second. It shows this run's height, the best height, and the furthest background tier reached (e.g. "The Cloudline").
- One tap on `TAP TO RETRY` starts a new run from the base straight away. No loading, ads, popups, or extra screens come in between.
- Nothing is lost beyond the current run.

Rewards:
- The main reward is beating your best height.
- A best-height line is drawn across the world at your record, so you can see how close a run gets.
- Reaching a new background tier during a run shows a banner with the tier's name. The tiers (§8) are the milestones.
- The best height is saved locally, with the same safe fallback rules as the selected pet (§3). This is an approved exception to §13.

Completion (superseded 2026-10-22, see the revision above):
- ~~World 1 is a fixed climb with a top. Reaching the Vinebound Peak completes it.~~ The run is endless.

**Recommended** (proposed, not approved):
- Run time as a second score for replays.
- Starting a run from a tier already reached, as in Leap Day or The Incident. Hold this back until playtesting shows full restarts are too harsh for World 1's length.

**Open** (details to settle at implementation):
- Whether the camera needs a small downward allowance, and exactly where the fall-out line is. Temporary default: no downward scrolling; the fall-out line is the screen's bottom edge.
- ~~What counts as "height"~~: decided 2026-10-22, the score is the highest platform number stood on.
- Game-over screen layout, wording, and typography; tier banner look and timing.
- ~~What the completion screen shows, and what happens after it.~~ No completion: the run is endless (2026-10-22).
- Whether the game-over screen offers anything besides retry (e.g. home or pet change). No menu features are approved.

Implementation (Milestones 9b and 9c, 2026-10-22; the **temporary** defaults are not decisions):
- The run is its own scene. Pet selection's START opens it, and it plays one of the saved World 1 climbs at random.
- Only the platforms near the view exist at any moment (about 20–27): they are built just above the screen and removed once well below it. Past the climb's last platform, the Peak is generated 50 platforms at a time, with a new random seed each run.
- The score is the highest platform number stood on, so a jump or a missed launch doesn't count, and a momentum jump or launch that skips platforms counts the one landed on.
- The fall-out line is the screen's bottom edge, with no downward camera allowance (temporary). A short drop onto a platform still on screen doesn't end the run.
- Game over appears about 0.35 s after the fall; taps are ignored for 0.3 s after it appears, so a jump tap can't skip it (temporary).
- The panel shows `GAME OVER`, `PLATFORM n`, `BEST n`, `NEW BEST!` when beaten, the furthest tier, and `TAP TO RETRY`. The wording other than `TAP TO RETRY`, and the look, are temporary.
- The best line is a dashed white line labelled `BEST` at the record platform's height from before the run.
- Tier banners show the tier's name near the top of the screen for about 1.9 s, the first time the run stands in a tier (by platform number). The run's starting tier gets no banner.
- There is no completion (the run is endless).
- The best platform is saved locally under `one-more-step:best-platform`, one per world since 2026-10-22. The old best height in metres is not carried over: the two scores don't convert.
- Values and copy are in `src/game/config/runConfig.ts` (`RUN`).

Research basis:
- **Genre classics:** in Icy Tower and Doodle Jump, falling off the bottom ends the run, and the score is height. Players come back for "one more metre" and to beat records, helped by score markers in the world.
- **Instant, fair retry:** design writing stresses a one-press restart and failure the player clearly caused. Losing progress, or long screens between tries, drives players away.
- **Harsh vs soft:** a study of respawn rules found harsher deaths raise frustration and that different player types prefer different rules.
- **Fall-all-the-way games:** these (Jump King) split players, which suits a niche rather than a cute casual game.
- **Hybrids:** Leap Day, The Incident and Rung Runner add checkpoints or height-based starts when full restarts are too long.

## 3. Playable Pets

Two playable pets are in scope. They share the same gameplay physics, abilities, collision behavior, and level access. Differences are visual and animation-only unless explicitly decided in a later design revision.

### Choco
- A chocolate-brown dachshund.
- Tan muzzle, eyebrows, chest, and paws.
- Long body, short legs, and floppy ears.

### Boba
- A cream-colored bunny.
- Pink inner ears.
- Rounded, friendly proportions.

### Pet assets

Each pet is a content file, `content/pets/<id>/pet.json` (see "Content files"). Boba and Choco are the two in play; another pet needs only its art and a pet.json, and the selection screen lays out every pet two per row (checked 2026-10-22 with a temporary third pet).

```text
assets/pets/
├── boba/
│   ├── boba-idle.png
│   ├── boba-midair.png
│   ├── boba-tricks.png
│   ├── boba-walk.png
│   └── boba-wallgrab.png
└── choco/
    ├── choco-idle.png
    ├── choco-midair.png
    ├── choco-tricks.png
    ├── choco-walk.png
    └── choco-wallgrab.png
```

Important implementation rules:
- Inspect each image before using it. Determine whether it is a sprite sheet, its frame dimensions, layout, transparency, and intended frame order.
- Do not assume a particular number of rows or columns.
- Use idle when stationary, walk when moving along a surface, and midair when airborne, according to the actual artwork.
- Use wallgrab while holding a wall-bounce surface (owner instruction, 2026-10-21). The art faces right, with the wall on the pet's right; mirror it when the wall is on the left.
- The `tricks` sheets are the flip played on momentum jumps (owner, 2026-10-22; §5). They have no other gameplay effect.
- Flip or orient artwork only as appropriate to its actual layout and the game’s side-view movement.

### Pet animation states (**Confirmed**, 2026-10-21)

- The `midair` sheets are used for both jumping and falling.
- Take-off: switch from idle/walk to the midair animation as soon as the jump begins.
- Ascending: play the rising part of the midair animation while the pet moves upward.
- Apex: use the frame that best reads as floating or weightless, where one exists.
- Descending: play the falling part while the pet moves downward.
- Landing: return to idle or walk once the pet is grounded.
- Bouncy-platform launches keep the pet in the midair animation.
- Animation is chosen from the physics body's vertical velocity and grounded state, never from the animation frame, and never affects movement or collision.
- Sprite sheets with overlapping or irregular frames use explicit frame metadata, without cropping or editing the art.

Frame assignments per sheet are recorded in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md) and `src/game/pets/petAnimations.ts`.

### Pet on-screen size (**Confirmed**, 2026-10-21)

- Starting target: standing height about 12% of the viewport height; tuning range about 10–15%.
- Each pet keeps its original aspect ratio; neither is stretched to match the other.
- Boba and Choco should look comparable in size even though their source images differ.
- Idle, walk, and midair keep a consistent scale and ground position where practical.
- Physics and collision use one consistent logical size for both pets, not derived from image dimensions; the visible feet meet the platform surface.
- Validate in the gameplay scene: large enough to recognise on a phone, small enough to see the landing platform and next jump.

### Pet selection and persistence

**Confirmed:**
- The player chooses between Boba and Choco.
- Pet selection must be available somewhere in the menu or start flow.
- The choice is purely visual; it does not change physics, abilities, collision, or level access.
- The game remembers the player's previously selected pet. (Implemented 2026-10-22: the choice is saved locally and restored on the next visit. Only the dev pet toggle can change it until the selection interface exists.)
- Whenever the pet-selection interface opens again, the previously selected pet is already selected by default.

**Open:**
- ~~Which pet is the initial default for a player who has never made a selection.~~ **Confirmed** (2026-10-22): Choco. After that, the game keeps whatever the player last picked.

**Confirmed** (2026-10-22): pet selection is its own screen between the home screen and the run (§10.3).

## 4. Controls

Mobile touch controls:
- Left (`<`) and right (`>`) directional controls in the lower-left area.
- Jump control (`JUMP`) in the lower-right area.
- Support holding a direction while jumping.
- Releasing a control must stop its corresponding input cleanly. Prevent stuck movement if a pointer is released outside a button or touch is interrupted.

Keyboard input may be supported for desktop development and testing. The exact keys can be selected during implementation; use a conventional, documented mapping and keep input handling centralized.

Controls should be large enough for mobile use without obscuring the pet or the next landing area.

## 5. Movement and Traversal

The core movement system includes:
- Horizontal movement.
- Jump initiation.
- Gravity and falling.
- Air control.
- Platform landing and grounded-state detection.
- Collision with level boundaries and designated walls.
- What happens after a fall: falling below the bottom of the screen ends the run (Confirmed; §2 Core loop).
- Wall bounce on designated wall-bounce surfaces.
- Special platform behaviors described below.

Recommended feel improvements such as jump buffering and coyote time may be prototyped and evaluated, but are not yet mandatory requirements. Movement values—including run speed, jump velocity, gravity, air control, and wall-bounce strength—must be tuned through playtesting rather than guessed as final values.

Milestone 3 status (2026-10-21):
- Coyote time is **on** (the owner asked for a small grace period; 100 ms, duration is tuning).
- Jump buffering (120 ms) is prototyped and verified to work, but stays off until approved.
- Air braking (temporary): in a normal jump, letting go of the direction slows the pet so short hops can land precisely. Wall-bounce launches keep their momentum. Mushroom launches brake like normal jumps since 2026-10-22 (temporary): at momentum speeds a launch otherwise drifted far past the platform above.
- Movement values are tunable live in the dev build's tuning panel for playtesting.

### Momentum jump (**Confirmed**, 2026-10-22; inspired by Icy Tower)

The owner asked for speed to build up and turn into higher jumps.
- Holding a direction on the ground ramps the pet from walking (today's 400 px/s) to running (600 px/s) over about 0.3 s. (Temporary: it was 0.8 s, but in the full climb test platforms turn every 2–3 hops and momentum rarely built up; the best jump was ×1.19.)
- A faster run jumps higher: up to +50% at full speed (about 300 px instead of 199 px). A jump with no momentum is exactly the normal jump, so every climb the World Generator makes stays reachable without momentum.
- Momentum carries through the air. After landing it survives for a moment (about 0.2 s), so jumping again right away keeps it: chained jumps keep their speed.
- Stopping, turning around (on the ground or in the air), or running into something resets it to walking.
- Wall bounce (**Confirmed**, owner, 2026-10-22): momentum is kept while holding a trunk, and a bounce carries it, now heading away from the wall, so the next jump after landing stays boosted. Letting go any other way (pushing away, or sliding down to land) loses it.
- Jumps taken at 80% momentum or more play the `tricks` flip during the rise (frames 1–5: leap, tuck, spin, upside down, reaching to land), then the normal fall frame. Ordinary jumps and mushroom launches keep the midair frames.
- Momentum jumps can rise past the next platform and land higher, skipping platforms. As in Icy Tower, that is the reward: the score is the platform landed on.
- Chain multiplier (**Confirmed**, owner, 2026-10-22): momentum jumps in a row multiply the jump further, up to a cap of 2× the normal jump height. The idea is that a momentum jump can skip at least one platform, and a chain at most about two. A jump counts as a momentum jump at 50% momentum or more, and it continues the chain when taken within 0.3 s of landing (temporary values). At full momentum the height goes 1.5× → 1.75× → 2× (cap). Height multiplier = min(2, 1 + momentum × (0.5 + 0.25 × jumps chained before this one)).
- Values are tuning, in `MOMENTUM` in `src/game/config/petConfig.ts` and live in the tuning panel: run speed, ramp time, jump boost, chain boost, the cap, the chain window, how long it survives a landing, tricks threshold.

Chain multiplier verified 2026-10-22 (room 1, full momentum, Choco): rises of 301, 353, 389 and 389 px for ×1.5, ×1.75, ×2 and ×2 (normal 199 px); all four flipped. A slow re-jump started a new chain at ×1.5.

Implemented 2026-10-22. Measured in the game, both pets:
- **Standing jump:** 199 px, unchanged.
- **Half momentum:** 252 px, no flip.
- **Full momentum:** 301 px, tricks frames 1 → 5, then fall.
- **Ramp:** 404 → 600 px/s over about 0.82 s.
- **Chaining:** full momentum kept through a landing, and the next jump flipped again.
- **Resets:** stopping (within 0.3 s), turning around, and running into the world's edge all reset it.
- **Wall bounce:** momentum 0.4 at the grab stayed 0.4 while hanging, after the bounce, and on landing, for both pets (3/3 runs for Choco). The next jump rose 240 px (expected 238, normal 199). Pushing away without bouncing reset it to 0. The room 7 wall route still completes for both pets.

Noticed while testing: building full speed takes about 400 px of running one way, most of the 720 px world, while climbs zig-zag between platforms about 150 px wide. Full momentum therefore mostly comes from several hops in the same direction. Icy Tower keeps speed by bouncing off the side walls. **Decided** (owner, 2026-10-22): no edge rebound. The game's own wall mechanic, grabbing a trunk and pressing JUMP (§7.5), plays that role.

## 6. Core Level Pattern — The Little Gap

### Climbs and the World Generator (**Confirmed**, 2026-10-22)

A world is played as a **climb**: one full layout of numbered platforms.
- Platforms 1–999 are made in the World Generator, a development screen.
- Platforms 1000 and up (the Peak) are generated randomly during each run.
- A world has 10 climbs (Confirmed, owner, 2026-10-22). Every run picks one at random.

In the World Generator (dev server, `?editor`):
- For each tier (Starting, Lower, Mid, High) the owner sets platform ranges and marks each one **manual** or **auto**.
- **Generate** fills the plan. Auto ranges come from the generator, which only places reachable jumps. Manual ranges start with a draft the owner then arranges: move, change type, add mushrooms, set mover paths, add trunks.
- Regenerating keeps manual ranges whose size hasn't changed; a kept range moves with the platform below it so it stays joined. The generated ranges keep their shape when only numbers shift.
- A checker runs on every platform, manual ones included. It flags:
  - unreachable jumps (errors);
  - platforms sitting where a hop could land on them by accident (warnings);
  - trunks standing in a hop's way (warnings; trunks are solid, so the pet's head or side hits them).
- **Play from #N** test-plays the climb with the selected pet from any platform. Esc returns to the editor with the edits intact.
- **Save** writes the climb into the repo (`content/worlds/<world>/climb/climbNN.json`), so it is versioned and ships with the game. A world takes at most 10.
- A world list at the top picks which world's climbs are edited and test-played.
- Toolbox (owner, 2026-10-22): standard platform, leaf, sideways mover, up-and-down mover, mushroom platform, and trunk can be added freely inside manual ranges: pick a type, click where it goes.
  - Selected platforms and trunks can be deleted (a range keeps at least one platform).
  - Numbers follow height inside a manual range, so adding, deleting, or moving a platform renumbers it, and every later number shifts. Auto ranges stay generated and locked (Confirmed: free editing in manual ranges only).
- Platform numbers show on every platform: in the editor view (every 5th when zoomed far out) and on the platforms themselves during test-play.
- Editing while playing (owner, 2026-10-22): during a test-play, E (or Edit) freezes the run.
  - Drag platforms and trunks, add from the same toolbox, delete, and pan the view; the level rebuilds in place.
  - E (or Resume) carries on playing from where the pet stands. Esc returns to the editor with every edit kept.
- Wall-bounce trunks are placed by hand in manual ranges only (Confirmed). The checker can't model wall bounces; it warns next to trunks, and they are tested by playing.

Recommended plan (owner-editable; **Recommended**, the numbers are the owner's to change):

| Tier | Platforms | Manual | Auto | Introduces |
|---|---|---|---|---|
| Starting | 1–100 | 1–20 | 21–100 | standard only |
| Lower | 101–300 | 101–115 | 116–300 | mushroom |
| Mid | 301–600 | 301–315 | 316–600 | leaves |
| High | 601–999 | 601–620 | 621–999 | movers, trunks |
| Peak | 1000+ | — | endless, random each run | everything mixed |

The generator and checker model the normal jump (no momentum), so every climb can be climbed at walking speed. Momentum jumps (§5) go higher and farther, and may skip platforms on purpose; the checker doesn't flag that.

Rules added after the full climb test (2026-10-22):
- Mushrooms are jump-through (§7.2), and their caps count as surfaces a hop's arc can catch, so the generator keeps them out of hop arcs like any platform.
- No mover right after a leaf or another mover. The pet would have to wait for the mover to come into reach, and a leaf collapses about 1 s after landing (the test run ended this way at #635). The checker also reports an error for a leaf followed by a mover that is out of reach anywhere along its path, for manual ranges.
- Trunks in the way (owner, 2026-10-22; implemented the same day): the checker warns when a trunk's solid body overlaps the space a reachable hop sweeps.
  - Across: from the take-off's centre to the target's, plus half a body.
  - Up: from just above the take-off surface to the head at the peak.
  - Found in the 2k mechanics test: a hand-placed trunk hanging over a platform stopped the jump from it dead, and the editor's checks didn't notice.
  - The box is deliberately cautious. It flags a trunk a straight jump from any part of the take-off could reach, even when the usual hop direction would miss it.

Generator rules (temporary tuning, `DEFAULT_TIER_RULES` in `src/game/levels/generator.ts`):
- Each tier adds its platform type: mushrooms from Lower, leaves from Mid, movers from High.
- Rises grow slowly: 70–110 px per hop in Starting, up to 100–150 px in the Peak.
- The route zig-zags across the 720 px world.
- After a mushroom, the launch target and the next platforms head toward the side with more room, so they clear the launch's tall arc.
- Every kept platform must pass two checks. It must be reachable with comfortable margins: 85% of the jump height and 80% of the reach. And it must not sit in a recent hop's arc, measured with the margins found in play: a 40 px overshoot past the target's centre and 12 px above the peak.

Implemented 2026-10-22: the World Generator, generator, checker, test-play, and saving. Verified in a test-play: a freshly generated climb, played from #20 with simulated input, landed every hop from #21 to #100.

The primary level pattern is a sequence of short horizontal traversals connected by jumps. Platforms gradually rise through the world, producing a compact side-scrolling adventure that winds upward around a giant magical tree.

Level layout principles:
- Keep the next landing surface visually readable.
- Use gaps that are possible to clear with the current movement capabilities.
- Introduce one new traversal challenge at a time.
- Avoid requiring precise jumps before the controls are tuned.
- Use background changes to communicate climbing progress without relying on background artwork for collision.
- Special platforms must be visually distinguishable from standard platforms.
- Because standard, moving, and temporary platforms are one-way (§7), a jump lands on any of them the pet's feet rise above. Keep platforms out of the space one jump height above a hop's path, unless landing there is intended. Otherwise hops skip ahead and the climb becomes easier than designed. (Found while building the Milestone 3 test route.)

Milestone 9 sample route (2026-10-21, dev playground room 9; a test room, not final level design):
- One new platform type per section, with standard hops between: mushroom, leaves, a horizontal mover across a gap too wide to jump, a vertical mover, a wall-bounce gap, then the two-trunk shaft to the goal.
- Platforms use three lanes and climb 110 px per hop. The lanes keep two platforms in the same column at least 220 px apart, which satisfies the one-way rule above.
- Not implemented yet: the run loop (§2 Core loop). Until it is, the room's floor catches a fall.
- Found while building it: with leaves that don't respawn and a floor that catches falls, a fall below the leaf section left the route impossible without a room reset. This led to the run-loop decision: a fall ends the run, and each run rebuilds the level.

Level dimensions remain open. Decided in §2 Core loop: the camera only rises during a run, a fall off the bottom of the screen ends the run, there are no checkpoints within a run, and reaching the Vinebound Peak completes World 1.

Camera (**Confirmed**, 2026-10-21): vertical smooth follow, with the pet in the lower part of the screen so the platforms above stay visible, and no sideways scrolling.
- Revised the same day with the run loop (§2): during a run the camera only goes up. It follows the pet upward and never scrolls back down, so falling below the bottom edge ends the run. Implemented in run mode (2026-10-22). The other dev test rooms still follow the pet both ways.
- Tuning values (temporary): the pet sits about 62% of the way down the screen; a small dead zone keeps little hops from moving the view.

## 7. Platform Types

All platform images are visual assets. Collision geometry, motion, timers, and gameplay effects must be implemented separately in game logic. Do not derive collision from background artwork.

### 7.1 Standard platform

**Asset:** `assets/world/the-sprout-trail/platform/platform-standard.png`

Purpose: Primary walkable, standable, and jump-off surface.

Visual identity:
- Mint-green grass top.
- Cocoa-brown rounded soil underneath.
- Clear, stable upper surface.

Behavior:
- Static by default.
- Supports landing, standing, walking, and jumping.
- Use a simple, reliable collision surface aligned with the visible top. Do not assume the entire transparent image rectangle should be solid.

Collision (**Confirmed**, 2026-10-21): one-way, jump-through.
- From below: the pet passes through while jumping upward.
- From above: the pet lands on the platform and can stand on it.
- From the sides: standard platforms do not block horizontal movement.

Rationale: challenge should come from platform placement, jump distance, timing, and special platforms, not from unexpectedly hitting the underside of a platform. Jumps should feel responsive, and mistakes should be fair and recoverable.

Validate this through play: can players chain jumps naturally, understand landings, recover from mistakes, and stay motivated to keep climbing? If the game feels too easy, adjust platform spacing, jump reachability, and special-platform placement before considering making standard platforms solid from below.

Platform roles stay distinct:
- Standard: predictable, reliable landing surface.
- Bouncy: launches the pet higher for exciting vertical progress.
- Moving: adds timing and positioning challenges.
- Temporary: light urgency without being excessively punishing.
- Wall-bounce: a special vertical movement mechanic; its sides are for grabbing, not walking (its top can be stood on).

### 7.2 Bouncy mushroom platform

**Asset:** `assets/world/the-sprout-trail/platform/platform-bouncy.png`

Purpose: Launch the pet higher and/or farther than a standard jump.

Visual identity:
- Broad, rounded coral-pink mushroom cap.
- Warm cream-colored stem.
- Soft pastel highlights and subtle peach shading beneath the cap.
- Toy-like 3D finish consistent with World 1.

Animation concept:
- The asset is intended to have six frames showing a springy squash-and-stretch sequence:
  1. Resting at normal height.
  2. Initial compression.
  3. Deep compression.
  4. Maximum squash.
  5. Rebound.
  6. Return to the resting shape.
- Inspect the actual PNG. Do not assume the sprite sheet is arranged in a horizontal row or divided into equal cells until verified.
- Frame 6 should visually return to the resting pose so the animation can settle back into idle.

Behavior:
- Detect a valid landing on the mushroom.
- Trigger the bounce effect and play the compression/rebound animation.
- Apply a stronger upward impulse than a normal jump. Any additional horizontal impulse should be an explicit, tunable design decision.
- Prevent repeated bounce triggers while the pet remains in contact with the platform.
- Keep collision and bounce timing in game logic; animation alone must not determine the physics.
- Tune bounce strength and animation timing through playtesting.

Placement and collision (**Confirmed**, 2026-10-21):
- Bouncy mushrooms only appear on top of standard or moving platforms, never on their own. On a moving platform, the mushroom moves with it.
- A mushroom is scaled down to suit its host platform. Temporary: cap width = half the host's walkable width.
- ~~The mushroom is the one platform type that is **not** jump-through.~~ Revised (owner, 2026-10-22): the mushroom is **jump-through** like every platform. A solid mushroom stopped jumps from the platform below dead ("bumping the head"), found in the full climb test. Only its top collides: the pet passes through it from below and from the sides, and lands on it from above.

Prototype (built early at the owner's request, 2026-10-21; **temporary defaults, not decisions**):
- A valid top landing launches the pet straight up at once, at about 2.3× a normal jump's height. No horizontal impulse is added.
- Frames 1 → 6 play once at the moment of launch.
- Collision is a flat top set slightly below the dome's apex, fixed while the art squashes.
- One launch per landing, with a short cooldown. Values in `src/game/config/platformConfig.ts` (`MUSHROOM`).

### 7.3 Moving platform

**Asset:** `assets/world/the-sprout-trail/platform/platform-moving.png`

Purpose: Provide a moving traversal surface.

Visual identity:
- Compact grass-and-soil ledge consistent with the standard platform.

Behavior:
- Movement is controlled by game logic, not baked into the image.
- Support a configurable horizontal or vertical movement path.
- The platform should carry or reliably support a standing pet without causing slipping, jitter, or accidental detachment.
- Path range, speed, pause duration, and movement direction are level configuration values.
- Reuse the same art for static and moving instances where appropriate.

Collision (**Confirmed**, 2026-10-21): one-way, jump-through, like standard platforms (§7.1).

Prototype (built early at the owner's request, 2026-10-21; **temporary defaults, not decisions**):
- Horizontal or vertical back-and-forth paths at 120 px/s, pausing 0.5 s at each end.
- A standing pet is carried exactly (feet stay on the surface, no slipping or flicker) and walks relative to the platform.
- Jumping off a rising platform keeps its upward speed.
- Values in `platformConfig.ts` (`MOVER`); paths are per-instance level data.

### 7.4 Temporary leaf platform

**Asset:** `assets/world/the-sprout-trail/platform/platform-temporary.png`

Purpose: A temporary support surface that gives the player a short window to move or jump away before it collapses.

Visual identity:
- Broad, elongated mint-green leaf.
- Soft pastel-green highlights and a subtle central vein.
- Rounded edges and a friendly, natural silhouette.
- The resting pose must provide a broad, nearly horizontal landing surface.

Animation concept:
- The intended sprite sheet has six sequential frames:
  1. **Resting:** leaf is flat and stable.
  2. **Initial bend:** leaf dips slightly after landing.
  3. **Warning shake:** leaf begins wobbling to one side.
  4. **Intense shake:** leaf wobbles in the opposite direction and signals imminent collapse.
  5. **Collapse:** leaf bends downward and folds inward.
  6. **Disappearing:** leaf folds down to a small final pose before vanishing.
- Inspect the actual PNG and verify the frame count, layout, dimensions, alpha channel, and frame order before configuring animation.
- If the actual generated artwork does not include six frames or does not match this sequence, document the discrepancy and adapt deliberately rather than silently assuming.

Behavior:
- The leaf is stable until the pet lands on it.
- Landing starts a configurable temporary-platform timer.
- The leaf bends first, then provides a clear visual warning through shaking before collapse.
- The warning must be long enough to read and react to on a mobile screen.
- After the warning, play the collapse/disappearance animation and disable the platform collision at the appropriate point.
- Once gone, the leaf cannot support the pet.
- Respawn (**Confirmed**, 2026-10-21): no respawn during a run. Every new run rebuilds the level, leaves included (§2 Core loop).
- Timer values, shake duration, and collision-disable timing must be configurable and tested.
- The visual animation is separate from the collision/timer state machine.

Collision (**Confirmed**, 2026-10-21): one-way, jump-through, like standard platforms (§7.1). Jumping up through a leaf and landing on it starts its timer like any other landing.

Prototype (built early at the owner's request, 2026-10-21; **temporary defaults, not decisions**):
- Landing starts the timer, which keeps running if the pet leaves.
- Timeline: bend (frame 2) 0.25 s → warning shake alternating frames 3 and 4 for 0.75 s → collapse (frame 5, then 6) → gone.
- Collision switches off when the collapse starts, about 1 s after landing.
- No respawn, as now confirmed. The dev playground's "reset room" restores leaves for testing only.
- Collision stays flat while the art bends, so the pet stays level as the leaf dips slightly beneath it.
- Values in `platformConfig.ts` (`LEAF`).

Recommended conceptual states:
`AVAILABLE → TRIGGERED/BENDING → WARNING_SHAKE → COLLAPSING → GONE`
A new run builds every leaf fresh in `AVAILABLE`; there is no `GONE → AVAILABLE` transition within a run.

### 7.5 Wall-bounce surface

**Asset:** `assets/world/the-sprout-trail/platform/platform-wallbounce.png`

Purpose: A designated vertical surface the pet can bounce off to redirect movement and continue climbing.

Visual identity:
- Tree trunk/root wall with cocoa-brown bark and moss.
- Clear vertical collision boundary.
- Visually consistent with the Sprout Trail environment.

Behavior:
- It is a wall-bounce surface, not a normal walkable platform. Its top can be stood on (see below).
- Detect contact from a valid side and apply the configured bounce response.
- Direction, input requirements, cooldown, momentum, and bounce strength remain to be finalized.

Input behaviour (**Confirmed**, 2026-10-21):
- When the airborne pet touches the wall, it first holds onto it.
- It then slides down gradually.
- Pressing JUMP while holding or sliding bounces it off the wall.

Collision (**Confirmed**, 2026-10-21): solid. Jump-through applies to platforms only, and the wall is a vertical surface, not a platform. Its bounce faces must stay solid for the pet to grab them.

Both sides and the top (**Confirmed**, 2026-10-21, following the genre conventions the owner asked about: anything that looks grabbable works from either side, and anything that looks solid can be stood on):
- Both sides of a trunk are bounce faces.
- The pet can land and stand on a trunk's top. The trunk is solid, so the top behaves like a platform top; it can only be reached from above.

Prototype details (built early at the owner's request, 2026-10-21; **temporary defaults, not decisions**):
- The front face is the art's straight vertical edge; the art is mirrored so that edge faces the way the level needs. The back face is a straight line at the bulging edge's median (source x 1141), so the bark pokes a little past it in places and falls a little short in others (verified by eye: the paws read as gripping).
- The top surface sits where the rounded top settles (source y ≈ 176).
- Hold time, slide speed, and bounce strength are tuning values.
- The bounce pushes the pet away from the wall and upward, and briefly ignores horizontal input so the push carries.
- Pushing away from the wall, or landing, lets go.
- The pet won't grab the same wall again until it lands or touches another wall; a short cooldown follows each bounce.
- Wall-hold artwork: the `-wallgrab` sheets (added 2026-10-21). The pet faces the wall, mirrored when the wall is on its left. Frames 1 → 4 (leap, reach, paws hit the wall, pressed flat) play from the moment of contact (owner, 2026-10-21), and 4 holds while hanging and sliding. Temporary: frames 5 → 6 (push-off, leaping) play once after a bounce, facing away from the wall; 12 fps. The front paws sit on the body's wall-side edge, so they touch the bounce face.
- Two facing trunks form a climbable shaft. Because the pet can't re-grab the same wall before landing but can grab the other one, bouncing back and forth climbs (~176 px per bounce with trunks 220 px apart, verified in the Milestone 5 test route).
- Walking off a trunk's top drops past its side without grabbing when the pet keeps moving away. Landing on the top counts as landing, so the pet may grab that trunk again afterwards.
- Values are in `src/game/config/petConfig.ts` (`WALL_BOUNCE`).
- Keep the collision boundary separate from the decorative image bounds where needed.
- Prevent unintended repeated bounces from a single continuous contact.

## 8. World 1 — The Sprout Trail

World 1 is a cute pastel forest that rises around a giant magical tree and gradually transitions into a cloud-filled peak.

### Background asset structure

```text
assets/world/the-sprout-trail/background/
├── background-starting.jpg
├── background-lower.jpg
├── background-mid.jpg
├── background-higher.jpg
└── background-peak.jpg
```

### Background tiers — use this exact progression

1. **Starting — The Starting Tree**  
   `background-starting.jpg`  
   Base of the giant magical tree, visible roots, distant rounded trees, hills, blue sky, and clouds.

2. **Lower — The Lower Canopy**  
   `background-lower.jpg`  
   Elevated view through lower branches, rounded treetops, and more visible sky.

3. **Mid — The High Canopy**  
   `background-mid.jpg`  
   Above most treetops, with a broad sea of rounded green treetops far below, distant hills, and open sky.

4. **Higher — The Cloudline**  
   `background-higher.jpg`  
   Clouds dominate while the forest fades away.

5. **Peak — The Vinebound Peak**  
   `background-peak.jpg`  
   Fluffy clouds and long twisting green vines crawling through/across the clouds, with small rounded leaves, powder-blue sky, and warm soft light. **No trees, tree trunks, branches, forest, hills, or ground.** Vines are decorative background elements only, not interactive platforms.

Background rules:
- Blend or transition between tiers gradually as the player climbs.
- Use parallax scrolling where appropriate.
- Keep gameplay platforms and collision geometry separate from backgrounds.
- Background art must not be treated as a collision map.
- Reuse each tier across multiple sections rather than creating a unique image for every screen.
- Transition thresholds, scroll speeds, and blend duration are implementation tuning values.

Tier progression (**Confirmed**, 2026-10-21):
- Tiers follow the pet's vertical world-space progress through the level (normalised level progress), never screen coordinates.
- Initial distribution (tuning values, configurable): Starting Tree 0–15%, Lower Canopy 15–35%, High Canopy 35–55%, Cloudline 55–80%, Vinebound Peak 80–100%. The order never changes.
- Blending toward the next tier begins before its boundary, so changes are gradual.
- Parallax and visual continuity are kept through transitions.
- No rapid switching when the pet moves up and down near a boundary (hysteresis).
- Progression should feel rewarding, with Cloudline and Vinebound Peak increasingly special.
- Backgrounds stay decorative and never affect collision or physics.
- ~~A level with no fixed endpoint would need a consistent height-based progression instead of 0–100%.~~ Now needed: the run is endless (§2).

Tiers by platform number (**Confirmed**, 2026-10-22; replaces the percentage ranges above):
- Starting Tree 1–100, Lower Canopy 101–300, High Canopy 301–600, Cloudline 601–999, Vinebound Peak 1000+, endless.
- The ranges are set per climb in the World Generator plan. Blending, hysteresis, and parallax keep working as before.
- Implemented 2026-10-22 (Milestone 9c): the platform last stood on picks the background. Each tier's platform range is mapped onto the existing blend points, so blending, hysteresis and parallax are unchanged; the Peak's blend uses its first 100 platforms.

Implementation (Milestone 4; values in `BACKGROUND` in `src/game/systems/BackgroundController.ts` are tuning):
- Progress = height of the platform the pet last stood on, from the spawn height (0%) to the highest platform (100%). Jumps in place therefore never move it.
- Blending into the next tier starts 6% of the level before its boundary and completes at the boundary.
- Hysteresis: progress only drops once the pet is more than 3% of the level below what is shown. That's about two platforms in the tall test room, so stepping back near a boundary doesn't flip tiers; a real fall does.
- The shown progress eases toward the pet's (3 per second), so each landing blends in.
- Parallax: each tier drifts slowly downward across the part of the climb where it is visible.
- The backgrounds are fixed to the screen and covered to its shape; the landscape art crops at the sides in portrait.
- "Increasingly special": the given distribution gives Cloudline and Peak the longest stretches (25% and 20%). No extra visual effects were added. Any such effect (e.g. lighting or sparkle) would be a new feature needing approval.

### Ambient objects and effects (**Confirmed**, owner, 2026-10-22)

The owner added ambient and effect sprite sheets and specified how they behave. Art: `assets/world/the-sprout-trail/ambient/` and `effects/`. Measured frames and mismatches with the prompts are in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md) ("Ambient and effects", discrepancies 12–16).

Ambient objects, The Sprout Trail only:
- Leaves (`falling.png`) drift down into view from above now and then. Pollen motes (`floating.png`) rise from near the bottom of the screen.
- Spawn places and timing vary, and nothing spawns near the pet.
- They are removed once they leave the view.
- When one touches the pet, it is thrown (owner, 2026-10-22: it should react like a real object, not vanish). It flies off away from where the pet hit it, carried further by the pet's own speed, while its reaction animation (`falling-collide.png`, `floating-collide.png`) plays.
  - A leaf spins with its sideways speed, slows in the air, falls back under gravity, then sways and straightens like a free leaf until it leaves the screen.
  - A mote, which is light, drifts on along its throw while it bursts into sparkles, then fades.
- Purely decorative: no physics bodies, never platforms, no damage, knockback or other gameplay effect.
- They pause with the run (game over freezes them) and are rebuilt with each new run.

Pet effects, for any pet (they read the shared body and movement state, not the art):
- Grounded and standing still, airborne, or holding a wall: no dust.
- Grounded and walking: small puffs (`walking.png`) behind the feet.
- Grounded and running: directional plumes (`running.png`) trailing behind, mirrored when running left. Running means momentum at or above 50%, the existing line that makes a jump a momentum jump (§5).
- Puffs are spaced by distance travelled, not every frame. Walking and running dust never mix.
- Landing: a soft puff (`landing.png`). If the air time began with a momentum jump, the bigger burst (`landing-multiplier.png`) plays instead, never both. No new multiplier rule was added: it uses the existing momentum jump.

Layering: platforms → ambient objects → dust and reactions → pet. Dust and reactions stay behind the pet, so they never hide its silhouette.

Implementation (2026-10-22; every number is **temporary** tuning in `src/game/config/effectsConfig.ts`):
- **Sizes (widest pose):**
  - leaf ~43 px, mote ~30 px
  - landing puff ~104 px, walking puff ~57 px and slightly transparent
  - running plume ~124 px, momentum burst ~171 px at its fullest (its last, wispy pose spans ~200 px)
  - (the pet's body is 72 px wide)
- **Frame rates:** 8 fps for the ambient loops, 13–18 fps for one-shots. The last pose fades out over 0.1–0.2 s, because several sheets end before their "disappear" frame.
- **Dust spacing:** a puff every 90 px walking, 70 px running, the first 30 px after starting to move. A landing raises dust only after at least 0.12 s in the air.
- **Ambient:** at most 2 leaves and 2 motes at once. A leaf every 4–8 s at 90–140 px/s, a mote every 5–9 s at 60–100 px/s. None for the first 1.5 s of a run, and none within 140 px of the pet.
- **Throw:** away from the pet's centre at 420 px/s for a leaf and 340 px/s for a mote, plus half the pet's velocity, capped at 900 px/s.
  - Leaf: gravity 520 px/s² and air drag 2.2/s, so it falls at about 230 px/s once the throw is spent.
  - Mote: slight lift (−60 px/s²) and drag 1.6/s.
  - Measured: a leaf jumped into from below went up at 690 px/s and topped out after about 0.7 s. A leaf run into at full speed went off at 630 px/s, travelled about 320 px, and spun to about 155°. A mote run into went 614 px/s right and slightly up, and burst over about 180 px.
- **Walking vs running:** with today's 0.3 s ramp (§5), holding a direction reaches running within about 0.15 s, so walking puffs mostly show on short steps. But in real climbs the pet rarely runs far on the ground between hops: over 2,050 platforms the test run raised 698 walking puffs and only 10 running plumes. Whether to change that is **Open** (§14).
- **Where:** ambient objects only in the run (`ClimbScene`); dust also in the dev test rooms.
- **Not built:** no reduced-motion or performance setting exists, so none is respected. Adding one would be a new feature.

## 9. Art Direction

- Premium toy-like 3D-rendered/chibi look.
- Rounded shapes, smooth materials, soft ambient occlusion, and gentle warm lighting.
- Pastel mint, green, cream, powder blue, and coral pink.
- Strictly readable side-view gameplay composition.
- Strong contrast between interactive surfaces and background decoration.
- Keep the center and lower-middle gameplay area uncluttered in backgrounds.
- Avoid adding unapproved objects, characters, UI, or collectible art.
- The owner's full art direction is in `assets/world/visual-art-direction-asset-style-guide.txt` (added 2026-10-22); follow it for any visual work.

## 10. Opening Experience, Menu, and Pet Selection

The opening experience has three distinct concepts. Keep them separate in design and implementation: the **welcome splash**, the **home screen**, and the **menu / pet selection**.

### 10.1 Welcome splash

**Asset:** `assets/welcome/welcome-splash.jpg` (inspected; dimensions, composition, and a discrepancy with §13 are recorded in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md))

Purpose (**Confirmed**): Establish the game's identity and make the vertical-climbing concept immediately understandable. The splash introduces the game; it is not the place where the player starts playing.

Visual content (**Confirmed**):
- A gigantic enchanted tree extending toward a distant summit.
- A clear sequence of grassy platforms and branches climbing upward into the clouds.
- Visible gaps that suggest jumping between platforms.
- Clouds and atmospheric depth reinforcing the height of the world.
- Premium toy-like 3D style, rounded forms, soft lighting, cohesive pastel palette.

Content restrictions (**Confirmed**): The splash artwork contains **no pets, characters, buttons, menus, or gameplay UI**.

Baked-in title logo (**Confirmed**, 2026-10-21): the existing splash artwork includes an `ONE MORE STEP` title logo. It is accepted as-is; the art is not replaced.

Timing and transition (**Confirmed**, 2026-10-21):
- The splash shows for about 2.5 seconds, or until the player taps, whichever comes first.
- It then fades to the home screen.

**Open:**
- Whether the application overlays anything on the splash. Nothing is approved to be overlaid yet. (The title is already part of the splash artwork.)

### 10.2 Home screen

**Asset:** `assets/welcome/welcome-home.jpg` (inspected; dimensions and empty interface space are recorded in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md))

Purpose (**Confirmed**): The entry point after the splash, where the player starts the game.

Visual content (**Confirmed**):
- A similar magical environment to the splash, with a giant tree and an unmistakable upward route of platforms.
- Charming pastel forest, rounded branches, floating grassy platforms, soft clouds.
- Inviting, polished composition that leaves enough empty space for interface elements.

Content restrictions (**Confirmed**): The home-screen background contains **absolutely no text**. No title, logo, buttons, characters, or other UI are baked into the image.

Application-rendered elements (**Confirmed**):
- The game title `ONE MORE STEP` is rendered by the application on top of the background. Since 2026-10-22 (owner) it is the supplied logo, `assets/logo.png`, not text: drawn over the background with its transparency and aspect ratio, never recreated with text.
- A start prompt such as `TAP TO START` is rendered by the application on top of the background.

Confirmed (2026-10-21):
- The home screen shows the title and the start prompt `TAP TO START`.
- The title sits in the image's empty interface space, away from the tree that fills the middle of the image. The top cloud band is used (the right-hand sky strip was the alternative).
- Tapping anywhere starts and leads to the pet-selection screen (Confirmed 2026-10-22; §10.3).

Logo (implemented 2026-10-22; size and position are **temporary**):
- `logo.png` is cut to its measured visible area, downscaled once to twice its on-screen size, and drawn top-centre in the cloud band, about 66% of the screen width, below the safe area. Its lower edge touches the top of the tree's crown.
- The full-size source is freed after the downscale.
- Checked in 375 × 812, 360 × 640 and 3:4 views: sharp, uncropped, nothing behind it.
- The game draws at 720 game pixels across, so on a high-density phone the logo is as sharp as the rest of the game, not sharper.

**Open:**
- Title and prompt typography and any animation. (Temporary: a bold rounded system font with an outline, no animation.)
- Exact start-prompt placement. (Temporary: centred near the bottom, over the foreground grass.)
- ~~What the start interaction finally leads to.~~ Decided 2026-10-22: the pet-selection screen.

### 10.3 Menu and pet selection

**Confirmed:**
- Pet selection must exist somewhere in the menu or start flow.
- The selection behavior described in §3 (*Pet selection and persistence*) applies wherever pet selection is placed.

**Open:**
- The complete menu structure. No menu screens, settings, shop, or other menu features are approved.
- ~~Whether pet selection lives inside a menu or directly in the start flow.~~ **Confirmed** 2026-10-22: its own screen in the start flow, between the home screen and the run.

Pet-selection screen (implemented 2026-10-22; wording, look, and background are **temporary**):
- Shows Boba and Choco side by side, each playing its idle animation, with its name.
- Tapping a pet selects it, saves it at once, outlines and enlarges its card, and dims the other.
- START (temporary wording) then opens the run.
- The previously chosen pet is already selected when the screen opens.
- A first-time player sees Choco selected (Confirmed default), so START is ready at once. Pressing START saves the pet shown, so a player who keeps Choco is remembered too.
- The background is `welcome-home.jpg` under a soft green shade; no new art was made.
- A retry after game over goes straight back into the run without this screen (§2).
- ~~The initial default pet for a first-time player.~~ **Confirmed** 2026-10-22: Choco (§3).

World-selection screen (owner, 2026-10-22; implemented the same day; wording, look, and background are **temporary**):
- Title `CHOOSE YOUR WORLD`, then one card per world in world order, then START.
- A card shows the world's name over its first tier's background, cropped to the card, and `BEST n` once the player has a best there.
- A locked card is greyed, reads "Reach platform 1000 in The Sprout Trail" (from the unlock rule, §1 "Worlds"), and can't be picked.
- Tapping an open world selects and saves it at once, outlined and slightly enlarged; START opens the run there.
- Background: `welcome-home.jpg` under a soft green shade, like pet selection. No new art was made.
- Not built (not approved): a way back to pet selection, a message when a world unlocks during a run.

Do not invent a menu structure or add unapproved menu features. Keep navigation modular so the eventual placement decision does not require reworking the splash, home screen, or gameplay scene.

### 10.4 Screen-flow summary

```text
Welcome splash ──(~2.5 s or tap, then fade)──> Home screen ──(tap anywhere)──> Pet selection ──(pick a pet, START)──> World selection ──(pick an open world, START)──> Gameplay (the selected world)
(World selection is skipped while there is only one world: pet selection's START opens the run.)

Gameplay ──(fall below the screen)──> Game over ──(TAP TO RETRY)──> Gameplay (new run from the base, a climb picked at random)
(No completion: the run is endless, §2.)
```

Confirmed: the order *splash → home screen → gameplay*, the splash timing and fade, the tap-anywhere start, and the existence of pet selection somewhere in this flow. Also confirmed: game over → one-tap retry, and completion at the Peak (§2 Core loop).

## 11. Current Asset Inventory

```text
assets/
├── logo.png
├── pets/
│   ├── boba/
│   │   ├── boba-idle.png
│   │   ├── boba-midair.png
│   │   ├── boba-tricks.png
│   │   ├── boba-walk.png
│   │   └── boba-wallgrab.png
│   └── choco/
│       ├── choco-idle.png
│       ├── choco-midair.png
│       ├── choco-tricks.png
│       ├── choco-walk.png
│       └── choco-wallgrab.png
├── welcome/
│   ├── welcome-home.jpg
│   └── welcome-splash.jpg
└── world/
    ├── visual-art-direction-asset-style-guide.txt
    └── the-sprout-trail/
        ├── ambient/
        │   ├── falling.png
        │   ├── falling-collide.png
        │   ├── floating.png
        │   └── floating-collide.png
        ├── background/
        │   ├── background-higher.jpg
        │   ├── background-lower.jpg
        │   ├── background-mid.jpg
        │   ├── background-peak.jpg
        │   └── background-starting.jpg
        ├── effects/
        │   ├── landing.png
        │   ├── landing-multiplier.png
        │   ├── running.png
        │   └── walking.png
        └── platform/
            ├── platform-bouncy.png
            ├── platform-moving.png
            ├── platform-standard.png
            ├── platform-temporary.png
            └── platform-wallbounce.png
```

(`prompts.txt` files with the generation prompts also sit in the pet, welcome, and Sprout Trail folders.)

Treat the paths and filenames above as the current asset inventory (31 images: the 20 confirmed complete on 2026-10-21, the two `-wallgrab` sheets added the same day, and the logo, ambient and effect sheets added 2026-10-22). Inspect each file before implementation. Do not rename, overwrite, or regenerate artwork without permission. Measured dimensions, frame layouts, walkable tops, the welcome images' aspect ratio and empty interface space, the §10 content checks, and all mismatches with this document are recorded in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md).

## 12. MVP Scope and Implementation Order

1. Inspect repository and every asset's dimensions, transparency, frame layout, and visual bounds.
2. Implement the core scene, pet selection, input handling, horizontal movement, gravity, jumping, and standard-platform landing. (Early pet selection may be a minimal development mechanism until its final placement is decided.)
3. Implement a clear camera and the short-gap traversal pattern.
4. Add the five background tiers and parallax/transition behavior.
5. Implement wall bounce.
6. Implement the bouncy mushroom's landing trigger, bounce impulse, and squash/rebound animation.
7. Implement temporary-leaf timing, warning shake, collapse, disappearance, and collision-state changes.
8. Add moving platforms.
9. Tune controls, movement, animation timing, level difficulty, and mobile readability.
   - Also implement the run loop (§2 Core loop): a camera that only rises, game over on falling off the screen, the game-over screen, instant retry, the best-height line, tier banners, World 1 completion, and the saved best height.
10. Build the opening experience: welcome splash, home screen with application-rendered title and start prompt, the approved pet-selection placement, and persistence of the selected pet.

Do not build every special mechanic before basic movement feels reliable. The opening experience may be started earlier if useful, but its transition, start-flow, and pet-selection placement decisions (§10) must be confirmed before final implementation.

## 13. Out of Scope Unless Later Approved

- Collectibles and reward platforms.
- Currency, upgrades, or progression economies.
- Multiplayer or online features.
- ~~Additional worlds beyond The Sprout Trail.~~ Approved 2026-10-22 (owner): more worlds will follow (§1 "Worlds"); their art is the owner's to make.
- Interactive cloud vines.
- Any other use of the `tricks` animations beyond the momentum-jump flip (§5).
- Temporary-leaf respawn during a run. (Not needed: every run rebuilds the level; §2.)
- Checkpoints, save systems, or elaborate progression systems until their requirements are defined. (Exceptions, **Confirmed:** locally remembering the selected pet (§3) and the best height (§2 Core loop). Starting a run from a reached tier is Recommended only.)
- Ads, popups, or anything else between game over and the retry.
- Menu screens or features beyond pet selection (settings, shop, credits, etc.) until a menu design is approved.
- Text, logos, characters, or UI baked into the home-screen artwork, or added to the welcome splash artwork. (Exception, **Confirmed:** the title logo already in `welcome-splash.jpg` is accepted; see §10.1.)

## 14. Decisions Still Open

Opening experience and navigation:
- Pet-selection screen wording, look, and transitions (temporary for now).
- Title and start-prompt typography and animation, and exact prompt placement.
- Complete menu structure.

Gameplay and technical:
- Project architecture beyond the confirmed engine (Phaser 3 + TypeScript + Vite; see `TECH_STACK.md`).
- Level dimensions: decided as climbs of 999 numbered platforms plus the endless Peak (§6). The camera behaviour and fall result are decided (§2 Core loop, §6). The final climbs and their plans are the owner's to make in the World Generator.
- Generator tuning: rises, widths, sideways steps, and type mix per tier (temporary values in `generator.ts`), and how strict "reachable" is (`reachConfig.ts`).
- Run-loop details (§2):
  - camera downward allowance and fall-out line
  - what counts as height, and its unit
  - game-over screen layout and wording
  - tier banner look
  - anything offered besides retry
- Recommended, awaiting approval: run time as a second score, and starting from a reached tier.
- Movement and jump tuning values.
- Wall-bounce cooldown and momentum rules (input, both sides and the standable top are decided; §7.5).
- Bouncy-platform impulse and whether it adds horizontal force.
- Temporary-leaf timer, warning duration, and collision-disable moment. (Respawn is decided: none during a run.)
- Moving-platform paths, speed, and pause behavior.
- Background transition thresholds and parallax speeds.
- Frame timing for every sprite sheet. (Frame layouts are measured; see [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md).)
- Momentum tuning: run speed, ramp time, jump boost, chain boost, cap, chain window, keep window, tricks threshold (temporary values in `MOMENTUM`).
- Whether mushroom launches keep their momentum or brake like normal jumps (temporary: they brake).
- Ambient and effect tuning: sizes, frame rates, dust spacing, spawn rates and caps (temporary values in `effectsConfig.ts`).
- Whether a distinct walking-dust sheet is coming (`walking.png` is a near-copy of `landing.png`; ASSET_INVENTORY discrepancy 13), and whether the short sheets (`running` 3 poses, `landing-multiplier` 5, `floating-collide` 4) will be completed.
- Logo size and position on the home screen (temporary: top centre, 66% of the width).
- Running dust barely shows in real climbs (see "Ambient objects and effects"). Keep it, lower the running line, or puff at a running take-off?

## 15. Instructions for Development

- Read this document, `TECH_STACK.md`, and `DEVELOPMENT_PLAN.md` before coding.
- Inspect the existing repository and assets before making changes.
- Verify sprite sheet layouts instead of assuming them.
- Separate visuals from physics, collision, timers, and platform state.
- Start with a playable core loop and add special mechanics incrementally.
- Keep tuning values configurable and document meaningful decisions.
- Do not add features outside the agreed MVP or overwrite existing assets.