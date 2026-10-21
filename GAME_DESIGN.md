# ONE MORE STEP — Game Design Document

## 1. Game Overview

**Game name:** ONE MORE STEP  
**World 1:** The Sprout Trail  
**Genre:** Casual 2D side-scrolling platformer with vertical progression  
**Target platform:** Mobile devices, with cross-platform support as a goal  
**Visual style:** Cute, premium toy-like 3D-rendered characters and environments presented in a 2D side view.

### Core Concept

ONE MORE STEP is a cute, approachable platform game where players control an animal character, walk across small platforms, jump over gaps, bounce off walls, and gradually climb toward higher areas of a magical world.

The core gameplay should be easy to understand but engaging enough to encourage players to try one more jump and reach one more platform.

The game should emphasize:
- Responsive movement and jumping.
- Short horizontal traversal sections combined with upward progression.
- Precise but approachable platforming.
- Charming characters and colorful environments.
- Gradually increasing difficulty.
- A satisfying sense of climbing higher through the world.

The game should prioritize fun movement and level design over unnecessary features.

## 2. Playable Characters

The player can choose between two playable pets: Choco and Boba.

Both characters should use the same gameplay physics and abilities. Their differences are primarily visual and animation-related unless a future design decision explicitly introduces character-specific abilities.

### 2.1 Choco

**Character:** Dachshund

Visual characteristics:
- Chocolate-brown body.
- Tan muzzle, eyebrows, chest, and paws.
- Long body and short legs.
- Floppy ears.
- Cute, rounded proportions.

Assets:
- `assets/pets/choco/choco-idle.png`
- `assets/pets/choco/choco-walk.png`
- `assets/pets/choco/choco-midair.png`
- `assets/pets/choco/choco-tricks.png`

### 2.2 Boba

**Character:** Bunny

Visual characteristics:
- Cream-colored body.
- Pink inner ears.
- Cute, rounded proportions.
- Friendly, soft appearance.

Assets:
- `assets/pets/boba/boba-idle.png`
- `assets/pets/boba/boba-walk.png`
- `assets/pets/boba/boba-midair.png`
- `assets/pets/boba/boba-tricks.png`

### 2.3 Character Animation States

The available sprite assets represent four animation categories:

| Asset | Intended use |
|---|---|
| `*-idle.png` | Character standing still |
| `*-walk.png` | Character walking or moving along a platform |
| `*-midair.png` | Character jumping, falling, or airborne |
| `*-tricks.png` | Character performing tricks or special visual animations |

Inspect each sprite sheet before implementation to determine its frame layout, dimensions, transparency, and animation sequence. Do not assume the number of rows or columns.

Animation transitions should respond to the character's actual movement state. For example, walking should stop when the character is stationary, and the airborne animation should be used while jumping or falling.

Use the existing character artwork as the visual source of truth. Do not redraw, recolor, or replace the characters unnecessarily.

## 3. Gameplay Controls

The initial interface uses three prominent controls.

```text
┌──────────────────────────────────────────┐
│                                          │
│              GAMEPLAY                    │
│                                          │
│                                          │
│    [  <  ] [  >  ]             [ JUMP ]  │
└──────────────────────────────────────────┘
```

This is a conceptual layout, not a finalized UI design.

### 3.1 Left Control `<`

- Moves the character to the left.
- Supports continuous movement while held.
- Stops horizontal movement input when released.

### 3.2 Right Control `>`

- Moves the character to the right.
- Supports continuous movement while held.
- Stops horizontal movement input when released.

### 3.3 Jump Control `[ JUMP ]`

- Initiates a jump when the character is grounded and jumping is allowed.
- Supports airborne movement control when the player steers left or right.
- Must respond consistently to player input.

The jump button should be visually separate from the directional controls.

### 3.4 Input Requirements

- Support simultaneous directional and jump input.
- Ensure controls work with touchscreens.
- Prevent stuck movement when a touch ends or is cancelled.
- Keep controls comfortably sized and separated for mobile use.
- Avoid placing controls over important gameplay elements.
- Keep gameplay logic independent of the visual control components.

Keyboard controls may be added during development for convenient desktop testing.

## 4. Core Movement Mechanics

### 4.1 Horizontal Movement

The character moves horizontally along platforms in response to directional input.

Movement should feel responsive and predictable. Acceleration, deceleration, maximum speed, and air-control strength should be configurable rather than hardcoded throughout the game.

### 4.2 Jumping

The character can jump from a valid supporting surface to reach another platform.

Jump behavior should be tuned to support the game's short-gap platforming design.

The following parameters should be configurable:
- Jump impulse or jump velocity.
- Gravity.
- Maximum horizontal movement speed.
- Air-control strength.
- Optional jump buffering and coyote time, if testing shows they improve responsiveness.

Jump buffering and coyote time are candidates for testing, not mandatory features until approved.

### 4.3 Air Control

The player can steer left or right while airborne.

Air control should allow players to correct their trajectory without making jumps feel weightless or excessively easy.

### 4.4 Falling

When a character leaves a platform without reaching another supporting surface, gravity pulls the character downward.

The game must eventually define what happens when the character falls below the playable area, including whether the character respawns at a checkpoint or restarts a section. The exact failure and recovery rules remain to be decided.

### 4.5 Wall Bounce

Certain vertical surfaces, such as large tree trunks and roots, can be used to bounce the character away from a wall.

The wall-bounce mechanic should:
- Recognize contact with designated wall-bounce surfaces.
- Apply a controlled impulse away from the wall.
- Allow the player to redirect the character toward another platform.
- Work consistently with airborne movement.
- Avoid triggering repeatedly while the character remains in contact with the same surface.

Wall-bounce surfaces are special collision objects, not ordinary walkable platforms.

The exact wall-bounce input, cooldown, and momentum rules should be established during prototyping.

## 5. Level Design Philosophy

### Pattern A — The Little Gap

The primary level-design pattern consists of short horizontal sections separated by small gaps.

A typical sequence is:

1. The character stands on a platform.
2. The player walks toward the edge.
3. The player jumps across a gap.
4. The character lands on the next platform.
5. The next section continues horizontally or rises to a higher elevation.

The game should not consist exclusively of jumping straight upward on a plain screen.

Instead, the player traverses compact side-scrolling sections while the overall route gradually climbs.

### Level Design Principles

- Keep early gaps short and forgiving.
- Introduce one new challenge at a time.
- Make landing surfaces visually distinguishable from the background.
- Ensure jumps are physically achievable with the intended movement settings.
- Use wall bounces and special platforms to introduce variety.
- Increase difficulty gradually through spacing, elevation, and timing.
- Avoid visual clutter that makes collision boundaries difficult to read.
- Design for small mobile screens first.

## 6. Platform and Collision Types

World 1 uses five primary gameplay surface types. The tree trunk/root wall is a special wall-bounce surface rather than a walkable platform.

### 6.1 Standard Grass-and-Soil Platform

**Purpose:** Primary walking, standing, and landing surface.

Visual design:
- Mint-green grass on a flat top.
- Rounded cocoa-brown soil underneath.
- Soft, toy-like shapes.
- Clear horizontal top edge.

Behavior:
- Supports the character when landed upon from above.
- Allows walking and jumping.
- Acts as the baseline surface for level construction.

Asset status: The final asset filename and location are not yet documented.

### 6.2 Bouncy Mushroom

**Purpose:** Launch the character higher or farther than a normal jump.

Visual design:
- Broad coral-pink mushroom cap.
- Cream-colored stem.
- Rounded, friendly appearance.

Behavior:
- Detects the character landing on the designated bounce area.
- Applies a stronger launch impulse than the standard jump.
- Provides a readable visual response when activated.

The launch strength and whether the mushroom can be triggered repeatedly should be configurable.

Asset status: The final asset filename and location are not yet documented.

### 6.3 Moving Platform

**Purpose:** Introduce timing and movement challenges.

Visual design:
- Compact grass-and-soil platform.
- Matches the standard platform's visual style.

Behavior:
- Moves horizontally or vertically along a defined path.
- Provides a valid landing surface while moving.
- Carries or correctly supports a character standing on it.
- Uses configurable speed, travel distance, and movement range.

The same artwork may be reused for stationary and moving variants. Movement should be implemented in game logic rather than baked into the image.

Asset status: The final asset filename and location are not yet documented.

### 6.4 Temporary Leaf Platform

**Purpose:** Introduce urgency and encourage continuous movement.

Visual design:
- Broad mint-green leaf.
- Flat, readable upper surface.
- Rounded edges and soft shading.

Behavior:
- Supports the character temporarily.
- Begins a configurable disappearance timer after landing.
- Disappears after the timer expires.
- Must communicate its temporary state clearly enough for the player to react.

The exact timer and whether the leaf returns after a delay remain to be decided.

Asset status: The final asset filename and location are not yet documented.

### 6.5 Tree Trunk / Root Wall

**Purpose:** Provide surfaces for wall bouncing.

Visual design:
- Vertical cocoa-brown tree trunk or root.
- Soft, rounded bark details.
- Small moss accents.
- Clear silhouette and collision boundary.

Behavior:
- Does not function as an ordinary horizontal walking platform.
- Supports the wall-bounce mechanic.
- Can be positioned to help the player reach higher routes.

The visual artwork and collision geometry must remain separate so that the bounce boundary can be tuned independently.

Asset status: The final asset filename and location are not yet documented.

### Platform Implementation Principle

Keep visual assets separate from their gameplay behavior.

A platform's appearance should not dictate whether it is stationary, moving, temporary, or bouncy. Define these behaviors through reusable game objects and configuration.

For the initial prototype, implement only the standard platform, basic walls, movement, jumping, and landing. Add special platform behaviors after the core movement feels reliable.

## 7. World 1 — The Sprout Trail

The first world is a cute, pastel forest environment that gradually transitions from the base of a giant tree to a cloud-filled peak.

The player experiences a sense of altitude as the environment changes during upward progression.

### Background Tiers

#### Tier 1: Starting — The Starting Tree

Asset: `assets/world/the-sprout-trail/background-starting.jpg`

Environment:
- Base of a giant magical tree.
- Tree roots and distant rounded trees.
- Green hills and blue sky.
- Soft clouds.

Purpose: Establish the starting environment and introduce the basic controls and platforming.

#### Tier 2: Lower — The Lower Canopy

Asset: `assets/world/the-sprout-trail/background-lower.jpg`

Environment:
- Elevated forest view.
- Rounded treetops and distant branches.
- More visible sky and clouds.

Purpose: Make the player feel that they are climbing above ground level.

#### Tier 3: Mid — The High Canopy

Asset: `assets/world/the-sprout-trail/background-mid.jpg`

Environment:
- Broad areas of rounded treetops far below.
- Distant hills.
- A more expansive sky.

Purpose: Reinforce the feeling of significant upward progress.

#### Tier 4: Higher — The Cloudline

Asset: `assets/world/the-sprout-trail/background-higher.jpg`

Environment:
- Large, fluffy cloud formations.
- Powder-blue sky and soft atmospheric lighting.
- The forest is no longer a prominent environmental element.

Purpose: Transition from the forest environment toward the clouds.

#### Tier 5: Peak — The Vinebound Peak

Asset: `assets/world/the-sprout-trail/background-peak.jpg`

Environment:
- Fluffy white and powder-blue clouds.
- Long, twisting green vines crawling through and across cloud formations.
- Occasional small, rounded leaves.
- Soft sunlight and a dreamy atmosphere.

**Strict visual requirement:** This tier contains clouds and decorative vines only. It must not introduce trees, tree trunks, branches, forest, hills, or ground.

The vines are background scenery only. They are not climbable, bouncy, or interactive gameplay objects unless a future feature explicitly introduces separate foreground vine assets.

### Background Behavior

- Select the background tier based on the character's progression through the level.
- Transition between tiers gradually where practical.
- Use parallax scrolling to create depth.
- Keep background scenery visually separate from platforms and collision geometry.
- Do not treat background artwork as a source of collision.
- Ensure the character remains visible against every tier.
- Reuse backgrounds across multiple level sections rather than creating a new background for every screen.

The exact altitude thresholds, transition duration, and parallax speeds should be configurable and tuned during implementation.

## 8. Art Direction

The game uses a consistent, premium toy-like visual style.

### Visual Principles

- Cute, rounded character proportions.
- Smooth materials and soft lighting.
- Pastel mint, green, cream, powder blue, coral pink, and cocoa brown.
- Clear silhouettes.
- Gentle shadows and ambient occlusion.
- Readable gameplay surfaces.
- Minimal unnecessary visual clutter.

The character assets, platforms, and backgrounds should feel like parts of the same world.

### Asset Handling

- Preserve the original image assets.
- Inspect dimensions, transparency, and sprite-sheet layout before use.
- Avoid stretching characters or distorting their proportions.
- Use transparent backgrounds for standalone gameplay sprites where applicable.
- Keep collision geometry independent of the artwork.
- Avoid regenerating or replacing approved artwork without a specific reason.

## 9. Current Asset Inventory

```text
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

This inventory reflects the currently documented assets. Do not assume that platform images already exist in the repository.

## 10. MVP Scope and Development Order

Build a playable prototype before expanding the content.

### Phase 1 — Core Movement

- Display one selectable character.
- Load and animate the character's idle, walk, and airborne states.
- Implement left and right movement.
- Implement jumping, gravity, and air control.
- Implement standard platforms and landing detection.
- Add the mobile directional and jump controls.
- Add basic camera behavior suitable for a climbing platformer.

### Phase 2 — Climbing and Recovery

- Construct short platform sequences with small gaps.
- Establish the intended upward progression.
- Implement the initial fall and recovery behavior.
- Tune movement and jumping until basic traversal feels reliable.

### Phase 3 — World Presentation

- Integrate all five background tiers.
- Implement parallax scrolling.
- Add gradual background transitions.
- Ensure backgrounds do not interfere with gameplay readability.

### Phase 4 — Special Mechanics

- Implement wall bouncing.
- Add bouncy mushrooms.
- Add moving platforms.
- Add temporary leaf platforms.
- Test combinations of mechanics for fairness and readability.

### Phase 5 — Character and Mobile Polish

- Add both Choco and Boba as selectable characters.
- Verify animation consistency.
- Tune mobile control placement and touch behavior.
- Test different screen sizes and aspect ratios.
- Optimize asset loading and runtime performance.

## 11. Explicitly Out of Scope for the Initial Prototype

Unless explicitly approved later, do not add:
- Collectible or reward platforms.
- Currency, inventories, or upgrade systems.
- Character-specific abilities.
- Multiplayer.
- Online accounts or leaderboards.
- Monetization systems.
- Additional worlds beyond the initial design.
- Interactive cloud vines.
- Unrequested AI features or backend services.

## 12. Decisions Still to Be Finalized

Do not silently invent permanent design decisions for the following:

- Exact game engine and project architecture.
- Level completion and victory conditions.
- Checkpoints, falling, and respawn rules.
- Camera follow and vertical-scrolling behavior.
- Whether the player can move downward freely or only progress upward through the route.
- Jump tuning, wall-bounce input, and cooldown rules.
- Moving-platform paths and temporary-platform timers.
- Background transition thresholds.
- Final platform asset filenames and dimensions.
- Whether the `tricks` animations are used in gameplay, celebrations, or another context.

Use the simplest practical defaults for a prototype, document temporary assumptions, and keep tunable values configurable.

## 13. Development Instructions

Before changing the codebase:

1. Inspect the existing repository, package configuration, and current implementation.
2. Inspect the available image assets and sprite-sheet dimensions.
3. Identify which requirements are already implemented.
4. Preserve the existing working architecture unless a change is necessary.
5. Build and test the core movement loop before adding more features.
6. Keep movement, physics, collision, input, camera, animation, and background management logically separated.
7. Avoid adding dependencies without a clear benefit.
8. Do not create missing art assets by substituting unrelated graphics without documenting the temporary placeholder.
9. Do not implement features listed as out of scope.
10. Document meaningful assumptions and validate important mechanics through actual gameplay testing.

**Primary objective:** Deliver a small, polished, playable climbing platformer in which movement feels good before the game becomes large.