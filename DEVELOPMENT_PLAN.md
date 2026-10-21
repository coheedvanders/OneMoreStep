# ONE MORE STEP --- Development Plan

## 1. Purpose

This document tracks the implementation sequence for **ONE MORE STEP**.

Use it with: - `GAME_DESIGN.md` for approved gameplay and visual
design. - `TECH_STACK.md` for the proposed technical approach.

The goal is to establish a fun, playable platforming loop first, then
add the world presentation and special mechanics in manageable steps.

## 2. Current Starting Point

### Documented assets

``` text
assets/
├── pets/
│   ├── boba/
│   │   ├── boba-idle.png
│   │   ├── boba-midair.png
│   │   ├── boba-tricks.png
│   │   └── boba-walk.png
│   └── choco/
│       ├── choco-idle.png
│       ├── choco-midair.png
│       ├── choco-tricks.png
│       └── choco-walk.png
└── world/
    └── the-sprout-trail/
        ├── background-higher.jpg
        ├── background-lower.jpg
        ├── background-mid.jpg
        ├── background-peak.jpg
        └── background-starting.jpg
```

### Known facts

-   Boba and Choco each have idle, walk, midair, and tricks image files.
-   World 1 has five background tiers: Starting, Lower, Mid, Higher, and
    Peak.
-   The intended controls are left, right, and jump.
-   The game uses short horizontal platforming sections with gaps and
    gradual upward progression.
-   Wall bouncing and special platform types are part of the intended
    design.
-   Platform asset files have not yet been included in the documented
    inventory.

### Must inspect before implementation

-   Existing source code and project structure.
-   `package.json`, lockfile, and installed dependencies.
-   Sprite-sheet dimensions, frame layout, transparency, and animation
    order.
-   Background image dimensions and visual composition.
-   Current game engine, if one has already been selected in the
    repository.

Do not assume the repository is empty.

## 3. Milestone Overview

  -----------------------------------------------------------------------
  Milestone               Goal                    Exit condition
  ----------------------- ----------------------- -----------------------
  M0 --- Repository       Understand the current  Existing implementation
  inspection              project and assets      and gaps documented

  M1 --- Playable         Make a character walk,  Core movement works
  movement                jump, fall, and land    reliably

  M2 --- Short climbing   Build a small sequence  Player can complete a
  route                   of platforms and gaps   compact route

  M3 --- Camera and       Add upward camera       Climbing is readable
  backgrounds             behavior and five tiers and background
                                                  transitions work

  M4 --- Wall bounce      Add vertical            Player can bounce
                          wall-bounce gameplay    predictably between
                                                  surfaces

  M5 --- Special          Add bouncy, moving, and Each behavior works
  platforms               temporary platforms     independently and in
                                                  combinations

  M6 --- Character        Add Boba and Choco      Both characters work
  selection and polish    selection and animation with the same gameplay
                          polish                  rules

  M7 --- Mobile readiness Validate responsive     Mobile browser testing
                          controls and package    passes; packaging
                          options                 decision documented

  M8 --- Release          Stabilize a small       Acceptance criteria and
  preparation             playable build          release checks pass
  -----------------------------------------------------------------------

## 4. Detailed Tasks

## M0 --- Repository and Asset Inspection

-   [ ] Inspect the repository root and current source files.
-   [ ] Read existing package configuration and lockfile.
-   [ ] Identify whether Phaser, Vue, or another framework is already
    installed.
-   [ ] Identify the existing build and run commands.
-   [ ] Inspect all Boba and Choco PNG files.
-   [ ] Record image dimensions, transparency, and likely sprite-sheet
    layout.
-   [ ] Inspect all five background images and record dimensions.
-   [ ] Confirm whether any platform assets already exist outside the
    documented inventory.
-   [ ] Record findings and blockers before restructuring the project.

**Acceptance criteria** - The actual project state is documented. - No
working implementation has been replaced without justification. -
Sprite-sheet layout assumptions are based on inspection, not guesses. -
Missing assets and unresolved decisions are clearly listed.

## M1 --- Playable Movement Prototype

Build the smallest useful game loop with one character and simple
placeholder platforms if necessary.

-   [ ] Initialize or verify the game framework and TypeScript build.
-   [ ] Create a playable game scene.
-   [ ] Load one character's idle, walk, and midair artwork.
-   [ ] Register animations using the inspected frame layout.
-   [ ] Add left and right movement.
-   [ ] Add gravity and jumping.
-   [ ] Add static platform collision.
-   [ ] Add airborne steering.
-   [ ] Add mobile left, right, and jump controls.
-   [ ] Add keyboard controls for development if practical.
-   [ ] Add a basic camera configuration.
-   [ ] Add a visible temporary fall boundary or recovery mechanism for
    testing.
-   [ ] Document the initial movement tuning values.

**Acceptance criteria** - The character can move left and right. - The
character can jump from a platform and land on another. - The character
cannot pass through standard platforms during normal landing. -
Animation state follows actual movement. - Mobile touch controls support
held directional input and simultaneous jump input. - Touch cancellation
or loss of focus does not leave movement stuck. - The build runs without
blocking console errors.

**Do not proceed to extensive level content until this milestone feels
good to play.**

## M2 --- The Little Gap: First Climbing Route

-   [ ] Create a short level with several standard platforms.
-   [ ] Add small horizontal gaps.
-   [ ] Arrange platforms to produce gradual upward progression.
-   [ ] Tune platform spacing against the actual jump arc.
-   [ ] Make platform tops easy to distinguish.
-   [ ] Add a basic playable boundary.
-   [ ] Define provisional fall and recovery behavior.
-   [ ] Test the route at the intended mobile viewport.

**Acceptance criteria** - A player can complete the route using walking,
jumping, and air control. - Gaps are achievable without relying on
unintended physics exploits. - The route includes both horizontal
movement and upward progress. - The player can distinguish safe landing
surfaces from background scenery.

## M3 --- Camera and Five Background Tiers

-   [ ] Load `background-starting.jpg`.
-   [ ] Add the Lower, Mid, Higher, and Peak backgrounds.
-   [ ] Implement a camera behavior suitable for vertical progression.
-   [ ] Keep the character within a useful visible area.
-   [ ] Implement background-tier selection from level progression or
    vertical thresholds.
-   [ ] Add gradual transitions where practical.
-   [ ] Add parallax movement if it improves depth without harming
    readability.
-   [ ] Verify that backgrounds never create collision.
-   [ ] Test tier transitions while moving and falling.

**Acceptance criteria** - All five background assets load correctly. -
Tier order is Starting → Lower → Mid → Higher → Peak. - Transitions do
not cause disruptive visual jumps. - The player remains visible and
gameplay surfaces remain readable. - Peak shows clouds and decorative
green vines only, without trees or forest elements. - Background artwork
does not interfere with physics.

## M4 --- Wall Bounce

-   [ ] Create a designated wall-bounce collision type.
-   [ ] Add a temporary wall or approved trunk/root asset for testing.
-   [ ] Detect valid airborne contact with the wall.
-   [ ] Apply a controlled impulse away from the contacted side.
-   [ ] Prevent repeated triggering from continuous overlap.
-   [ ] Allow directional input to steer after the bounce.
-   [ ] Tune the mechanic against the first climbing route.
-   [ ] Document any final input or cooldown decisions.

**Acceptance criteria** - The player bounces in the correct direction. -
The bounce is repeatable and predictable. - Ordinary walkable platforms
do not accidentally trigger wall bouncing. - The player can use the
mechanic to reach a higher platform.

## M5 --- Special Platforms

### Bouncy mushroom

-   [ ] Add the mushroom visual or a temporary placeholder.
-   [ ] Detect a valid landing.
-   [ ] Apply a stronger launch impulse.
-   [ ] Prevent unintended repeated activation.
-   [ ] Tune launch height and horizontal reach.

### Moving platform

-   [ ] Add configurable horizontal movement.
-   [ ] Add configurable vertical movement.
-   [ ] Define movement limits and speed.
-   [ ] Ensure the player can stand on the platform while it moves.
-   [ ] Test boarding, riding, and leaving the platform.

### Temporary leaf platform

-   [ ] Detect player landing.
-   [ ] Start a configurable timer.
-   [ ] Provide a visual warning before disappearance if appropriate.
-   [ ] Disable collision when the platform disappears.
-   [ ] Decide whether the platform respawns; keep the behavior
    configurable until decided.
-   [ ] Test the player falling if the platform disappears while
    occupied.

**Acceptance criteria** - Each platform type has an isolated,
understandable behavior. - Platform artwork and physics behavior can be
changed independently. - Combining special platforms does not break
standard movement. - Timing and launch values can be adjusted without
editing unrelated systems.

## M6 --- Choco and Boba

-   [ ] Add character selection.
-   [ ] Load Boba's idle, walk, and midair animations.
-   [ ] Load Choco's idle, walk, and midair animations.
-   [ ] Inspect and determine the intended use of both `tricks` assets.
-   [ ] Use the same movement and collision rules for both characters.
-   [ ] Verify sprite scale and physics-body alignment for each
    character.
-   [ ] Test animations during landing, jumping, falling, and wall
    bouncing.

**Acceptance criteria** - The player can choose either character. - Both
characters can complete the same test route. - Character selection
changes visuals without accidentally changing physics. - No character
artwork is stretched or unintentionally recolored. - Animation
transitions do not cause collision or position glitches.

## M7 --- Mobile Readiness

-   [ ] Confirm the primary screen orientation through gameplay testing.
-   [ ] Test control size and spacing on small screens.
-   [ ] Test simultaneous directional and jump input.
-   [ ] Test touch cancellation and focus changes.
-   [ ] Test canvas resizing and aspect ratios.
-   [ ] Test performance on a real mobile device.
-   [ ] Check asset loading in a production build.
-   [ ] Decide whether PWA installation is needed for the first test
    release.
-   [ ] Evaluate Capacitor only after browser gameplay is stable.
-   [ ] Document platform-specific issues and workarounds.

**Acceptance criteria** - The game remains playable on the target mobile
browser. - The controls are reachable without obscuring important
landing areas. - The game scales without distorting the artwork. - The
production build loads all required assets. - The next distribution step
is based on actual testing, not assumption.

## M8 --- Release Preparation

-   [ ] Remove or clearly identify temporary placeholders.
-   [ ] Run TypeScript checks and the production build.
-   [ ] Test all movement and platform behaviors.
-   [ ] Test all five background transitions.
-   [ ] Test both playable characters.
-   [ ] Check console output and failed asset requests.
-   [ ] Verify loading, pause/resume, and recovery behavior.
-   [ ] Record known issues.
-   [ ] Create a small test checklist for future changes.
-   [ ] Tag or otherwise identify a stable playable version in version
    control.

**Acceptance criteria** - A new tester can start the game and understand
the controls. - The first route is completable. - Core mechanics behave
consistently. - No known blocker prevents the intended prototype
experience. - Remaining issues and excluded features are documented.

## 5. Cross-Cutting Quality Checklist

Use this checklist during every milestone.

### Gameplay

-   [ ] Movement values are configurable.
-   [ ] Collision behavior is deterministic enough for repeatable play.
-   [ ] Animation follows physics state.
-   [ ] Falling and recovery are intentional.
-   [ ] Platforms are visually readable.

### Assets

-   [ ] File paths are centralized where practical.
-   [ ] Sprite-sheet layouts are inspected.
-   [ ] Existing artwork is preserved.
-   [ ] Backgrounds are not used as collision sources.
-   [ ] Temporary placeholders are identified.

### Code

-   [ ] Responsibilities are separated.
-   [ ] No unnecessary framework or backend has been introduced.
-   [ ] Changes are incremental.
-   [ ] Important assumptions are documented.
-   [ ] Existing working code is preserved where possible.

### Mobile

-   [ ] Touch controls handle press, release, and cancellation.
-   [ ] Simultaneous inputs work.
-   [ ] Layout responds to viewport changes.
-   [ ] Performance is tested on a real device.
-   [ ] Safe areas and screen orientation are considered.

## 6. Decisions and Assumptions Log

Keep this section updated as decisions are made.

  -----------------------------------------------------------------------
  Topic                               Current status
  ----------------------------------- -----------------------------------
  Game framework                      Phaser 3 recommended; inspect
                                      repository before confirming

  Language/build                      TypeScript + Vite recommended

  Physics                             Phaser Arcade Physics recommended
                                      for initial prototype

  Primary orientation                 Not finalized

  Camera behavior                     Must be tested against the level
                                      structure

  Fall and respawn rules              Not finalized

  Jump tuning                         To be established by playtesting

  Wall-bounce input/cooldown          Not finalized

  Background thresholds               Not finalized

  Platform asset paths                Not documented yet

  PWA                                 After core browser gameplay works

  Capacitor                           Evaluate after mobile browser
                                      testing
  -----------------------------------------------------------------------

When a decision is finalized, update the relevant section in
`GAME_DESIGN.md` or `TECH_STACK.md` and update this table. Do not let
the same decision diverge across multiple documents.

## 7. Rules for Updating Progress

-   Mark a task complete only after its acceptance criteria have been
    checked.
-   Do not mark a feature complete merely because code was written.
-   Record blockers with enough detail to reproduce them.
-   Keep the next milestone small enough to test independently.
-   If a requirement changes, update the source-of-truth document before
    expanding implementation.
-   Do not add features simply to make the game feel more complete.
-   Prioritize movement feel, reliable collision, and a clear first
    route over content volume.

## 8. First Action

Start with **M0 --- Repository and Asset Inspection**.

Do not immediately create a large codebase. First establish what already
exists, inspect the images, identify the current engine and build setup,
and report the smallest safe implementation plan. Then proceed to M1.
