# ONE MORE STEP — Project Overview

A snapshot of the game as built, for anyone (person or AI) who needs context to review or assess it. Written 2026-10-23. The authoritative, detailed documents are [`GAME_DESIGN.md`](GAME_DESIGN.md) (what the game is and what is decided), [`TECH_STACK.md`](TECH_STACK.md) (how it is built, with every tuning value) and [`DEVELOPMENT_PLAN.md`](DEVELOPMENT_PLAN.md) (milestones, verification, decision log). Art measurements are in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md). Where this summary and those documents disagree, they win.

---

## 1. What the game is

**ONE MORE STEP** is a cute, casual, mobile-first 2D vertical platformer. You guide a small pet up an endless climb of platforms around a giant magical tree, rising through background tiers into the clouds. It is in the lineage of **Icy Tower** and **Doodle Jump** (an endless climb, speed that turns into higher jumps, combos, falling off the bottom ends the run), with a soft, premium, toy-like pastel art style.

- **World 1:** The Sprout Trail (more worlds are planned; the game is built for them).
- **Pets:** Boba (a cream bunny) and Choco (a chocolate dachshund). Same physics; each has a signature skill.
- **Platform:** browser game (Phaser 3 + TypeScript + Vite), portrait, built for phones; native packaging (Capacitor) is a later option.
- **Score:** the floor (platform number) you reach. Best floor, best combo and longest run are saved per world on the device.
- **Session:** an endless run. Falling below the screen ends it; one tap retries instantly.

## 2. Current status

- **Built:** every planned feature milestone (0–10, plus 9b–9q): movement, all platform types, camera and backgrounds, the endless run loop, opening screens and pet selection, content-driven worlds and pets, the World Generator (level editor), momentum jumps, ambient life and effects, treats, skills, mana, the earned double jump, store platforms, run timer and floor combo, a random-run dev room, placement rules for all generated levels, combo aura and feedback, tutorial tips, and three rounds of phone-playtest fixes.
- **Tested:** 82 unit tests (`npm test`), production build (`npm run build`), and extensive scripted checks in the browser (desktop and phone emulation).
- **Playtested on a real phone:** three rounds by the owner's family on an iPhone (Safari). Their feedback drove the latest work (touch fixes, smaller pets, tutorial, combo feedback, a 100-floor banner, trail and colour changes).
- **Not done yet:** a full Milestone 11 phone pass (scaling, safe areas, performance measured on device), tuning by playtest, the owner's own hand-made climbs (only one generated test climb is saved), a second world's art, packaging (Milestone 12), sound (there is no audio system).

## 3. How a run plays

1. **Opening:** a welcome splash (~2.5 s or tap) → home screen with the logo and `TAP TO START` → pet selection (remembers your pet) → world selection (skipped while there is one world) → the run.
2. **The climb:** a run plays one of the world's saved climbs (picked at random): platforms #1–#999 are made in the World Generator; #1000+ (the endless "Peak") is generated live, different every run.
3. **Moving up:** hop from platform to platform. Run to build speed: faster runs jump higher, and chained fast jumps go higher still, so you can skip floors.
4. **Game over:** fall below the bottom of the screen. The panel shows floor, best, time, longest run, combo, best combo, furthest tier and treats; one tap retries from the base with a fresh level.
5. **Milestones:** a banner when you reach a new background tier (The Lower Canopy, The High Canopy, The Cloudline, The Vinebound Peak) and a big "100 FLOORS!" banner every hundred floors.

## 4. Controls

- **Touch (phone):** `<` and `>` bottom left; `JUMP` bottom right; the pet's skill button (`QUAKE` or `CARROT`) just left of JUMP; the ultimate button (the pet's icon) at the edge above SHOP once it has charge; `SHOP` appears above the controls only while standing on a store platform.
- **Keyboard (development):** arrows or A/D, Space/Up/W to jump, X or Shift for the skill, Down or S for the store.
- **Touch robustness:** a lost finger release (Safari sometimes drops them) is detected from the browser's live touch list and released; presses are latched the moment a finger lands, so a quick tap during a slow frame still counts; 5 touch slots.

## 5. Movement and mechanics

- **Base movement:** gravity 2600 px/s², run 400 px/s, jump 1040 px/s (≈199 px high), air control, air braking when no direction is held. Coyote time on (100 ms). Jump buffering exists but is off (recommended, awaiting approval).
- **Momentum jump (Icy Tower inspired):** holding a direction ramps speed from 400 to 600 px/s in 0.3 s. A full-speed jump is 1.5× higher; chained momentum jumps (re-jumping within 0.3 s of landing) go 1.75× then 2× (cap). Near-full-speed jumps play a flip animation. Turning around or stopping resets momentum, except mid-air during a combo.
- **Wall bounce:** tree trunks can be grabbed from either side; the pet hangs briefly, slides, and JUMP bounces it away and up (≈177 px extra). Two facing trunks form a shaft you climb by bouncing side to side. Trunk tops can be stood on.
- **The earned double jump:** no free double jump. Every jump from the ground that lands on a higher platform earns 1 charge; 5 charges = 1 double jump; cap 25 per run. JUMP turns green in the air when one is ready. A jump that used a double jump earns nothing (no farming).
- **Signature skills (cost mana):** Boba's **carrot**, a platform under her in midair to stand on for 2 s (it doesn't break the combo), and Choco's **Pawquake**, a strong vertical burst that cracks the air.
- **Ultimates (charged by combos, 75 to fill):** 5 s of Choco's **wind** (each tap dashes onto a platform 1–4 floors up) or Boba's **rocket** (each tap boosts her towards one; she steers), then 3 s dizzy. Once per air time, 5 mana each.
- **Mana:** 100 max, starts full each run, no regeneration over time. Refills: touching falling leaves (+3) or floating pollen motes (+2), or buying at a store.

## 6. Platforms

| Type | Behaviour |
|---|---|
| Standard | One-way (jump up through, land on top). The reliable surface. |
| Bouncy mushroom | Sits on a standard or moving platform; landing launches the pet ≈389 px up (≈2.3× a jump). Jump-through. |
| Moving | Back-and-forth, sideways or up-and-down; carries the pet. Some carry a mushroom. |
| Temporary leaf | Bends on landing, shakes as a warning, collapses about 1 s later. No respawn within a run. |
| Wall-bounce trunk | Solid; grab and bounce off its sides, stand on its top. |
| Store | A wide standard platform with a shop stall: opens when you stand on it; SHOP lets you spend treats. One opens every new tier (and the Peak). |

## 7. Economy: treats and the store

- **Treats** are the collectible currency, placed along the climb (some in hard-to-reach spots). The balance is saved on the device across runs, worlds and pets. A combo also pays 1 treat per 50 floors.
- **Store** (pauses the run): mana refill, 10 treats for +50 mana; double jump, 15 treats for +1 double jump. No real-money purchases, no other shop.

## 8. Floor combo and its feedback

- **Rule (Icy Tower style):** chain landings, each on a higher floor than the one you left and than the combo's last floor. The combo's value is the floors climbed. After each qualifying landing you have 1 s on the ground to jump again (the clock stops in the air). Landing level/lower, on a trunk top, or standing too long ends it.
- **Rewards:** 1 treat per 50 combo floors; faster mid-air turning that keeps momentum, growing from 1.5× to 3× steering at 50 floors.
- **Stages:** min from 5 floors, mid from 25, max from 50.
- **Feedback (presentation only):**
  - A three-stage **aura** behind the pet (the owner's art, six-pose loops), crossfading between stages, gently breathing, swelling at max.
  - The **combo number** (big, in the stage colour: cream-gold, mint, sunny gold) punches, glows and shakes on every increase, harder on each stage, with a short label (`NICE!`, `MOMENTUM!`, `SKY HIGH!`).
  - "+n" floats up from the pet on every combo landing.
  - A soft **edge glow** in the stage colour at mid and max, flashing brighter on each stage (no camera shake: it read as a stutter on a phone).
  - A **dust trail** behind the pet on momentum jumps and jumps during a combo (the world's own dust puffs, gently tinted, bigger puffs mixed in at mid and max).
  - "COMBO 37!" pops in the centre when a combo of 10+ ends.

## 9. Tutorial

Seven one-time tips during play (no tutorial screen; no menus are approved yet). Each is a bubble pointing at the button or counter it explains, shown the first time its situation comes up: treats, the skill, low mana, earning a charge, the double jump, the shop, the combo. They stay ~4.5 s or until tapped, the game keeps running, and they are remembered on the device.

## 10. Worlds, art and content

- **Content-driven:** worlds, pets and opening screens are JSON under `game/content/`; every asset is named by its path in `assets/`. Adding a pet or world is a folder and a JSON file, no code. Tests reject broken content (missing files, frame boxes outside images).
- **The Sprout Trail:** five background tiers by floor (Starting Tree 1–100, Lower Canopy 101–300, High Canopy 301–600, Cloudline 601–999, Vinebound Peak 1000+), blended gradually with parallax.
- **Ambient life:** falling leaves and rising pollen motes; touching one throws it like a real object (and restores a little mana).
- **Effects:** landing puffs (a bigger burst after a momentum jump), walking and running dust, take-off puffs, the jump dust trail, the Pawquake shockwave (drawn in code until art exists).
- **Art direction:** premium, toy-like, rounded, soft pastel (mint, cream, powder blue, gentle coral), gentle lighting; no harsh outlines, neon or threatening shapes (the owner's style guide in `assets/world/`).
- **Assets:** 38 images (pets' idle/walk/midair/wallgrab/tricks sheets, welcome images, logo, backgrounds, platform art, ambient and effect sheets, item icons, store stall, combo aura). All are the owner's; the code never edits them, only cuts measured frames at runtime.

## 11. Level generation

- **World Generator (the World Builder app, `world-builder/`):** plan a climb as tiers of ranges, each **manual** (hand-arranged with a toolbox: platforms, leaves, movers, mushrooms, stores, trunks, treats) or **auto** (generated). A checker flags unreachable jumps (errors), platforms a hop could land on by accident, and trunks in a hop's way. Test-play from any platform, edit while playing, save climbs into the repo (10 per world).
- **Placement rules (all generated levels):** an easy backbone where a normal jump never skips a floor; readable zig-zag spacing; occasional **gates** after a wide runway that need help (a momentum jump, the skill, a double jump, or a wall bounce in one of three layouts: a trunk across a wide gap, a trunk on the screen edge, two facing trunks); a ramp every 100 floors (slightly narrower, taller); a wide breather every 50; platform types unlocking with height (leaves at 30, sideways movers 60, mushrooms 90, up-and-down movers 150, mushrooms on movers 250). Saved climbs size skill gates for the weakest pet's skill; the live Peak fits the pet being played.
- **Random run (dev, `?random`):** a whole climb generated every run, with a notes panel and a copyable JSON report (seed, settings, floors, notes) used to tune the rules from playtests.

## 12. What is saved on the device

The selected pet, the selected world, the best floor per world, the best combo and longest run per world, the treat balance, and the tutorial tips seen. All are versioned `localStorage` values, validated on read; missing, corrupt or blocked storage falls back safely without crashing. No accounts, cloud or backend.

## 13. Technology and performance

- **Stack:** Phaser 3.90 (Arcade physics), TypeScript, Vite; pinned versions. Logical resolution 720 × 1280 portrait, expanded to fill the screen.
- **Architecture:** scenes per screen; pure, unit-tested logic modules (combo, charges, mana, store, records, generator, reach model, placement, storage); visuals separated from physics (sprites never drive collision); config files hold every tuning value.
- **Mobile performance work:** platforms built near the view only; sprite sheets cut into runtime atlases and their huge sources freed; HUD numbers drawn with a bitmap font baked once, so nothing is uploaded to the GPU during play (an iPhone hitch found in playtest); effect sprites pooled.
- **Dev tools:** a live tuning panel, debug overlays, test rooms per platform type, the World Generator and the random run.

## 14. Known limitations and open questions

Good topics for an assessment:

- **Feel and balance are untuned:** movement, momentum, combo window, skill and ultimate balance (carrot vs Pawquake, rocket vs wind), mana costs, store prices, gate frequency. Every value is temporary until playtests.
- **Run length:** reaching floor 1000 takes roughly 16+ minutes without a fall; whether that is too long for a casual phone game, and whether to allow starting from a reached tier, is open.
- **Content:** one generated climb only; the owner's 10 hand-made climbs per world are still to be made; World 2 art doesn't exist yet.
- **Menus:** none beyond pet and world selection and the in-run store (no settings, no way to replay tips, no pause menu).
- **Audio:** no sound or music system.
- **Phone verification:** the touch and hitch fixes were verified in emulation; confirmation on the iPhone is pending.
- **Art gaps:** Pawquake effect art and a stomp pose; separated poses for the max combo aura (its poses overlap in the sheet); a few short effect sheets.
- **Monetisation, retention:** out of scope so far (no ads or purchases). Guest profiles and leaderboards are approved (2026-11-02; `GAME_DESIGN.md` §2).

## 15. Where things are

- `game/src/scenes/` — splash, home, pet/world selection, the run (`ClimbScene`), test rooms.
- `game/src/levels/` — climb format, reach model and checker, generator and placement rules, the level streamer.
- `game/src/state/` — pure game state (combo, charges, mana, store, records, storage).
- `game/src/ui/`, `game/src/effects/`, `game/src/systems/` — HUD, effects, input, camera, backgrounds.
- `game/src/config/` — all tuning values.
- `game/content/` — game, pet and world JSON, saved climbs.
- `tests/` — unit tests. `tools/asset_audit.py` — art measurement script.
