# ONE MORE STEP --- Technical Stack and Architecture

## 1. Purpose

This document defines the proposed technical foundation for **ONE MORE
STEP**, a mobile-first 2D side-scrolling climbing platformer.

It complements `GAME_DESIGN.md`, which is the source of truth for
gameplay, characters, platforms, background tiers, and visual direction.

The technical approach should prioritize: - Responsive and reliable 2D
platforming. - A fast development loop for a solo developer. - Reuse of
the existing art assets. - Browser-based development and testing. -
Mobile touch controls and responsive rendering. - A practical path
toward Android and iOS distribution. - Minimal dependencies and
operational complexity.

## 2. Recommended Technology

### Approved working direction

  -----------------------------------------------------------------------
  Area                                Recommendation
  ----------------------------------- -----------------------------------
  Game framework                      Phaser 3

  Language                            TypeScript

  Build tool                          Vite

  Package manager                     npm, unless the repository already
                                      uses another package manager

  Initial target                      Modern desktop and mobile browsers

  Installable web delivery            PWA, after the playable prototype
                                      is stable

  Potential mobile packaging          Capacitor, evaluated after browser
                                      gameplay is reliable

  Version control                     Git

  Testing                             Unit tests for pure logic and
                                      focused gameplay/manual testing
  -----------------------------------------------------------------------

**Decision status:** This is the recommended starting stack. Inspect the
existing repository before introducing or replacing tools. If the
repository already contains a working implementation, preserve it unless
there is a concrete reason to migrate.

### Why Phaser 3

Phaser is designed for 2D games and provides a game loop, scene
management, input handling, rendering, sprite animation, cameras, and
collision/physics integrations. It is a better fit for platforming than
implementing a game loop and collision system directly in Vue.

Use Phaser for the actual game world and gameplay. Do not use Vue as the
game engine.

Vue may be introduced later for non-game interfaces such as a settings
page or a larger surrounding application, but it is not required for the
initial playable prototype.

### Physics recommendation

Start with Phaser's Arcade Physics for basic platformer movement and
collision. It is generally suitable for axis-aligned 2D platforming and
is simpler than a full rigid-body simulation.

Keep physics-specific code behind a small, well-defined gameplay layer
so that movement tuning does not become scattered across scenes and UI
code.

Do not add another physics engine unless a concrete gameplay requirement
cannot be handled reliably by the chosen Phaser setup.

## 3. Architecture Principles

1.  **Gameplay first:** Make walking, jumping, landing, and falling feel
    good before adding content.
2.  **Separate responsibilities:** Input, movement, collision,
    animation, camera, backgrounds, and level construction should not be
    tightly coupled.
3.  **Data-driven tuning:** Put movement and platform values in
    configuration rather than scattering magic numbers through the code.
4.  **Reuse behaviors:** Standard, moving, temporary, and bouncy
    platforms should share common platform concepts while applying
    different behaviors.
5.  **Assets are not collision geometry:** Artwork provides appearance;
    explicit physics bodies and collision rules define gameplay.
6.  **Small-screen readability:** Characters, platform edges, and
    hazards must remain clear on mobile screens.
7.  **No premature backend:** The initial game does not require
    accounts, a server, or cloud services unless a later feature creates
    a real need.
8.  **Preserve approved art:** Load and inspect existing files before
    creating substitutes or regenerating assets.
9.  **Avoid unnecessary abstractions:** Use clear modules and reusable
    classes, but do not build a generic game engine inside the game.
10. **Test real behavior:** A successful build does not prove that
    jumping, touch controls, or collisions feel correct.

## 4. Suggested Project Structure

Adapt this structure to the existing repository rather than blindly
recreating it.

``` text
OneMoreStep/
├── assets/
│   ├── pets/
│   │   ├── boba/
│   │   │   ├── boba-idle.png
│   │   │   ├── boba-midair.png
│   │   │   ├── boba-tricks.png
│   │   │   └── boba-walk.png
│   │   └── choco/
│   │       ├── choco-idle.png
│   │       ├── choco-midair.png
│   │       ├── choco-tricks.png
│   │       └── choco-walk.png
│   └── world/
│       └── the-sprout-trail/
│           ├── background-starting.jpg
│           ├── background-lower.jpg
│           ├── background-mid.jpg
│           ├── background-higher.jpg
│           └── background-peak.jpg
├── src/
│   ├── main.ts
│   ├── game/
│   │   ├── config/
│   │   │   ├── gameConfig.ts
│   │   │   └── movementConfig.ts
│   │   ├── scenes/
│   │   │   ├── BootScene.ts
│   │   │   ├── PreloadScene.ts
│   │   │   ├── MainMenuScene.ts
│   │   │   └── GameScene.ts
│   │   ├── entities/
│   │   │   ├── Player.ts
│   │   │   └── platforms/
│   │   │       ├── StandardPlatform.ts
│   │   │       ├── BouncyPlatform.ts
│   │   │       ├── MovingPlatform.ts
│   │   │       └── TemporaryPlatform.ts
│   │   ├── systems/
│   │   │   ├── InputController.ts
│   │   │   ├── CameraController.ts
│   │   │   ├── BackgroundController.ts
│   │   │   └── LevelController.ts
│   │   └── data/
│   │       ├── characterDefinitions.ts
│   │       ├── platformDefinitions.ts
│   │       └── levelDefinitions.ts
│   ├── ui/
│   │   └── TouchControls.ts
│   └── styles/
│       └── main.css
├── public/
│   └── icons/                 # Add when PWA setup is implemented
├── tests/
├── GAME_DESIGN.md
├── TECH_STACK.md
├── DEVELOPMENT_PLAN.md
├── package.json
├── tsconfig.json
└── vite.config.ts
```

This is a suggested structure, not a requirement to create every file
immediately. Add modules when the implementation needs them. If the
current repository differs, document the existing structure and make
incremental changes.

## 5. Game Lifecycle and Scenes

Use Phaser scenes to separate lifecycle responsibilities.

### BootScene

-   Configure essential runtime settings.
-   Avoid loading the full asset set here.

### PreloadScene

-   Load the character and background assets.
-   Register sprite animations after inspecting each sprite sheet.
-   Handle asset loading failures visibly during development.

### MainMenuScene

-   Provide a simple entry point and character selection between Boba
    and Choco.
-   Keep the initial menu minimal.
-   If menu work delays core gameplay, use a temporary development entry
    point first.

### GameScene

-   Create the playable level.
-   Spawn the selected character.
-   Create platform and wall collision objects.
-   Update player, camera, and background behavior.
-   Coordinate gameplay systems without owning every detail itself.

Do not put all gameplay logic in one oversized scene file.

## 6. Player and Movement Architecture

The player implementation should coordinate: - Current movement state. -
Horizontal velocity. - Grounded/airborne state. - Jump input. -
Animation state. - Collision body configuration. - Selected character
appearance.

Use a small state model where it clarifies behavior, such as: - `idle` -
`walking` - `rising` - `falling` - `wall-bouncing`

Avoid allowing animation state to become the source of truth for
physics. Physics determines the actual movement state; animation
reflects it.

### Configurable movement parameters

Define a centralized configuration for values such as: - Horizontal
speed. - Ground acceleration and deceleration, if used. - Gravity. -
Jump velocity. - Air-control strength. - Maximum fall speed. -
Wall-bounce horizontal impulse. - Wall-bounce vertical impulse. -
Optional jump-buffer duration. - Optional coyote-time duration.

Start with simple behavior. Add acceleration, jump buffering, or coyote
time only when playtesting indicates they improve control.

## 7. Input Architecture

Create an input controller that translates touch or keyboard input into
a small set of game actions: - Move left. - Move right. - Jump.

### Mobile input requirements

-   Direction controls should support press-and-hold movement.
-   The jump button should trigger a jump only when the current state
    allows it.
-   Simultaneous directional and jump input must work.
-   Release and cancellation events must clear held input reliably.
-   Inputs must not remain stuck after the browser loses focus or a
    touch is interrupted.
-   Use responsive positioning and account for device safe areas where
    relevant.

Keyboard support is recommended for development and desktop testing. It
should feed the same input actions as the touch controls instead of
implementing separate movement logic.

## 8. Collision and Platform Architecture

Keep physics bodies and collision behavior separate from sprite artwork.

### Standard platform

-   Static physics body.
-   Supports landing from above.
-   Allows the player to walk and jump from the surface.

### Bouncy platform

-   Detects a valid player landing or contact according to the chosen
    rule.
-   Applies a stronger launch impulse.
-   Prevents accidental repeated launches from persistent overlap.

### Moving platform

-   Moves along a configured horizontal or vertical path.
-   Provides a stable surface.
-   Correctly carries or maintains support for a player standing on it.
-   Uses explicit movement limits and speed settings.

### Temporary platform

-   Starts a timer when the player lands.
-   Changes visual state before disappearing if needed for clarity.
-   Disables its collision body when it disappears.
-   Defines whether and when it returns as a configurable behavior.

### Wall-bounce surface

-   Uses a distinct collision object or category.
-   Is not treated as a normal walkable platform.
-   Applies a controlled impulse away from the contacted wall.
-   Avoids repeated bounce activation while contact persists.

Use simple collision shapes that match gameplay needs. Do not attempt to
trace every decorative pixel of the art.

## 9. Backgrounds and Camera

The five background assets are environmental art, not collision
surfaces.

  Tier       Asset
  ---------- ---------------------------------------------------------
  Starting   `assets/world/the-sprout-trail/background-starting.jpg`
  Lower      `assets/world/the-sprout-trail/background-lower.jpg`
  Mid        `assets/world/the-sprout-trail/background-mid.jpg`
  Higher     `assets/world/the-sprout-trail/background-higher.jpg`
  Peak       `assets/world/the-sprout-trail/background-peak.jpg`

### Background controller

-   Chooses a tier using level progression or a configured vertical
    threshold.
-   Transitions between tiers without abrupt visual jumps where
    practical.
-   Supports parallax layers or offsets if the art and level layout
    benefit from them.
-   Keeps background art behind gameplay objects.
-   Never creates collision bodies from background pixels.

### Camera controller

-   Keeps the player visible during upward progression.
-   Avoids unnecessary camera jitter.
-   Does not reveal unintended empty space when following the player.
-   Uses explicit world bounds and camera bounds where appropriate.

The exact camera model---vertical follow, bounded scrolling, or a
combination---must be determined during the prototype. Do not lock the
game into an endless-climber model without confirming the intended level
structure.

## 10. Sprite and Asset Pipeline

Before implementing animation: 1. Inspect each PNG's dimensions and
alpha channel. 2. Determine whether each image is a sprite sheet, a
single frame, or a composed animation strip. 3. Determine frame count,
layout, spacing, and ordering from the actual file. 4. Register
animations from measured data rather than guessed row/column counts. 5.
Test frame alignment and character scale in the game. 6. Verify that
animation playback does not affect collision dimensions unexpectedly.

Use the existing names as the asset keys where practical. Centralize
paths and animation definitions so that renaming an asset does not
require editing many files.

The `tricks` sprite sheets are available, but their gameplay role is not
finalized. Do not automatically play them during ordinary movement.

Platform art files have not yet been listed in the documented asset
inventory. Use temporary, clearly identified development placeholders if
necessary, and replace them when the approved platform assets are
available.

## 11. Rendering and Mobile Performance

-   Prefer predictable rendering and a stable frame rate.
-   Avoid allocating large numbers of temporary objects every frame.
-   Reuse platform and background objects where appropriate.
-   Keep sprite dimensions and texture usage reasonable for target
    devices.
-   Test on a real mobile device, not only desktop browser emulation.
-   Ensure the game canvas resizes correctly without distorting
    character proportions.
-   Keep the visible play area and controls usable in portrait or
    landscape according to the final orientation decision.

**Orientation is not finalized.** Test the gameplay composition before
deciding whether portrait or landscape is the primary layout. The
background artwork is 16:9, but that alone does not settle the device
orientation.

## 12. PWA and Mobile Packaging

### Initial browser build

-   Serve the game through Vite.
-   Verify loading, resizing, input, and performance in current desktop
    and mobile browsers.
-   Ensure asset paths work correctly in the production build.

### PWA phase

After the core game is stable: - Add a web app manifest and appropriate
icons. - Configure service-worker caching deliberately. - Test offline
startup and asset updates. - Avoid caching stale game builds
indefinitely.

### Optional Capacitor phase

Evaluate Capacitor only after browser gameplay is reliable and mobile
packaging provides meaningful value.

Before adopting it, test: - Canvas rendering and touch responsiveness. -
Full-screen behavior and safe areas. - Audio behavior if audio is
added. - Build and release workflow for Android and iOS. -
Platform-specific requirements that affect distribution.

Do not add native wrappers, native plugins, or store-specific
integrations during the first movement prototype unless they are needed
to test a critical requirement.

## 13. Testing Strategy

### Pure logic tests

Test independent logic such as: - Background-tier selection from a
vertical position. - Platform timing and reset rules. - Level
configuration validation. - Input-state transitions where they can be
isolated.

### Gameplay tests

Manually verify: - The player can walk and stop reliably. - A jump can
clear the intended small gaps. - Landing does not cause unintended
sliding or falling through surfaces. - Air control behaves
consistently. - Wall bounce moves the player in the correct direction. -
Moving platforms can be boarded and exited. - Temporary platforms
disable collision at the intended time. - Backgrounds transition without
covering or colliding with the player. - Touch controls remain
responsive during simultaneous input. - Falling and recovery follow the
documented rules.

### Build checks

-   TypeScript type checking.
-   Production build.
-   Browser console review.
-   Asset loading checks.
-   Mobile device smoke test.

## 14. Dependencies and Scope Control

Start with the minimum dependencies required by Phaser, TypeScript, and
Vite.

Do not add: - A backend or database without a product requirement. -
Authentication or accounts. - Analytics SDKs before deciding what needs
to be measured. - A state-management library for gameplay state unless
the application genuinely needs one. - Vue solely because it is the
preferred stack for other apps. - A second physics engine without a
demonstrated need.

Review the existing `package.json` and lockfile before installing or
upgrading dependencies.

## 15. Implementation Rules for Claude

When working in this repository:

1.  Read `GAME_DESIGN.md`, `TECH_STACK.md`, and `DEVELOPMENT_PLAN.md`
    before implementation.
2.  Inspect the actual repository and assets before changing files.
3.  Report the current state and any important mismatch with the
    documents.
4.  Do not overwrite existing working code merely to match the suggested
    folder tree.
5.  Implement in small, testable milestones.
6.  Do not silently change the engine, physics model, language, or build
    tooling.
7.  Keep tunable gameplay parameters centralized.
8.  Separate background visuals from collision and level geometry.
9.  Use placeholder graphics only when necessary and clearly identify
    them.
10. Run the available checks after each meaningful change.
11. Record design assumptions and unresolved decisions in documentation.
12. Ask questions only when an ambiguity materially blocks
    implementation; otherwise use a reversible, documented prototype
    default.

The technical goal is a maintainable, web-first 2D game with responsive
platforming and a credible path to mobile packaging, not a complex
general-purpose game framework.
