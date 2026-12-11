# GAME_DESIGN — archive

The full text of `GAME_DESIGN.md` before it was summarised on 2026-10-29, kept word for word: the history behind the summary (owner quotes, earlier versions, rationale, research, verification evidence and measurements). Later superseded text is appended at the end under dated headings. Read only when asked to look back, or when the summary does not say enough.

---

# ONE MORE STEP — Game Design

What the game is and what has been decided. How it is built, and the temporary tuning values in use, are in [`TECH_STACK.md`](TECH_STACK.md). Milestones, verification evidence and the dated decision log are in [`DEVELOPMENT_PLAN.md`](DEVELOPMENT_PLAN.md). Art measurements are in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md).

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
- **Temporary:** a reversible default in use while the decision is Open. Its current value is in `TECH_STACK.md`.

Whether something is implemented, and how it was verified, is recorded in `DEVELOPMENT_PLAN.md`, not here.

### Content files: worlds, pets, opening screens (**Confirmed**, owner, 2026-10-22)

The game's worlds, pets, and opening screens are described by JSON files under `game/content/`, not by code:
- `game/content/game.json`: the start world (first in the world order, always open, selected for a first-time player), the default pet, the splash, home and logo images (with the logo's visible box and where the logo and prompt sit on the home image), and the item art shared by every world (the treat's spin sheet, the mana-flask and double-jump icons; 2026-10-23).
- `game/content/pets/<id>/pet.json`: a pet's name, selection order, signature skill and ultimate (§3) with any art they need (Boba's carrot and rocket), visual size, sheets with their measured frame boxes and anchors, and which frames play in each animation state.
- `game/content/worlds/<id>/world.json` (version 2, the owner's structure, 2026-10-26): its `uniqueName` (the folder), name, description and order (and optional unlock platform); its interactive ambients `falling` and `floating` (a main and a collide sheet each), its dangers `punisher` (the storm cloud) and `chaser` (the bees); its `atlas` book sheet (and, owner 2026-10-27, its manga story's web address, `atlas.story`); its `stages` (title, index, background; the last is endless; since 2026-10-27 a stage has no number of floors or hand-made intro: each climb sets its floors; and, owner 2026-10-27, the platforms and dangers that can be generated there); its colour `tints` by floor; its `effects` (landing, landing-multiplier, running, walking); its `platform` art (standard, moving, bouncy, temporary, wallbounce, store, pusher-blocker, side-anchor); and its store (title and items, §7.6). Every platform, ambient, danger and store item also carries a name and description, the atlas's pages (§1, "Atlas and endless climbs"). It is made and changed in the World Builder's world editor (§6).
- `game/content/worlds/<id>/climb/<id>-<type>-climbNN.json` (2026-10-26; e.g. `the-sprout-trail-atlas-climb01.json`): the world's climbs, atlas or endless (platforms, trunks, treats, dangers, texts), saved by the World Generator.

Every asset is named by its path inside `assets/`. Adding a pet or a world means adding a folder and its JSON, with no code changes; the tests reject a file with a wrong field, a missing asset, or a frame box outside its image. Behaviour (physics, mechanics, timers) stays in code and is shared by every world and pet.

### Worlds (**Confirmed**, owner, 2026-10-22)

The owner will add more worlds; The Sprout Trail is the first. Each world is one folder:

```text
content/worlds/the-sprout-trail/
├── world.json
└── climb/
    ├── the-sprout-trail-atlas-climb01.json
    ├── the-sprout-trail-endless-climb01.json
    └── …  up to climb10 of each type
```

- Each world has up to 10 climbs of each type, atlas and endless (2026-10-26). Every run picks one of its type at random.
- The World Builder works on one world at a time, picked (or made) on its start screen. It numbers new climbs `climb01` to `climb10` per type and won't make or save an 11th.

Adding a world, in the order used for World 1:
1. The owner makes the art under `assets/world/<world-id>/` (backgrounds per tier, the five platform images, effect sheets).
2. Run the audit (`python tools/asset_audit.py`) and record the measurements in `ASSET_INVENTORY.md`: sizes, frame boxes, walkable tops, discrepancies.
3. Make the world in the World Builder (since 2026-10-26): **+ New world** starts as a copy of the first world; give it its unique name, name and description, then pick each asset from `assets/` (its frames, box and walkable top are measured from the image as it is picked: check them against the audit) and set its stages and the atlas's names and descriptions. Saving checks it with the game's validator and writes `game/content/worlds/<world-id>/world.json`; `npm test` checks it again, including that every asset exists and every frame box fits its image.
4. In the World Builder, pick the world and build its climbs: an atlas climb first, then endless ones.

World selection and unlocking (**Confirmed**, owner, 2026-10-22):
- The player picks a world on the world-selection screen after pet selection (§10.3). It is always shown (owner, 2026-10-24; it used to be skipped with one world), each card with the best floor reached there, and after the worlds a greyed "Coming soon" card for the next one.
- Worlds unlock in order, set by each world.json's `order`. The first (`game.json` `startWorld`, which must have the lowest order) is always open.
- Each later world opens once the world before it is open and the player's best there reaches that world's Peak, platform 1000 by default (owner, 2026-10-22; it was "the first platform of its endless tier by its tiers' default sizes" until a stage's floors moved to the climbs, 2026-10-27). A world.json can set `unlockPlatform` to ask for a different platform.
- Best scores are kept per world. The best saved before worlds existed counts as The Sprout Trail's.
- The selected world is remembered locally like the pet and pre-selected next time. A saved world that no longer exists, or is locked again, falls back to the start world.
- Retries stay in the same world.

### Atlas and endless climbs (**Confirmed**, owner, 2026-10-26)

A world has two kinds of climb:
- **Atlas:** the introduction. A fixed number of floors with the world's atlas book floating at the top, gently bobbing (the atlas sheet's first frame). Reaching it ends the climb: the pet plays its celebration (its `-celebration` sheet) while the book flies to it, then "You obtained The Sprout Trail Atlas!" with OPEN and CLOSE. CLOSE (or closing the book) returns to world selection.
- **Endless:** the competitive climb, opened in a world by finding its atlas. Hand-made floors first (from the World Generator), then random floors from #1000 on (owner: "hand-made start, then random starting at floor 1k+").
- World selection shows ATLAS and ENDLESS for the selected world as two picture tiles (owner, 2026-10-27: "not just dull buttons"): ATLAS shows the world's book bobbing over its first stage, with how many floors lead to it, or "Found!" once found; ENDLESS shows the last stage's sky with sparkles rising and the best floor. Until the atlas is found ENDLESS is greyed with a padlock and "Find the atlas first", and tapping it shakes it and points at ATLAS. The found atlases are saved on the device (an approved exception to §13), with the same safe fallback rules as the selected pet.
- **The atlas book:** OPEN plays the sheet's opening frames (1 → 6), then shows its directory: **Story** (owner, 2026-10-27: the world's manga story, a web page of the adventure reader whose address is world.json `atlas.story`, set in the world editor; The Sprout Trail's is `https://onemorestep-adventurereader.pages.dev/adventures/1`. It opens inside the game, in a reader over the paused book: CLOSE or Esc goes back to the atlas, and "Open in a new tab" opens it full size. It needs an internet connection. A world without one shows "Coming soon"), **Characters** ("Coming soon": the owner will give it later), **Platforms** (each platform type's name and description), **Store** (the items and what they do), **Interactive ambients** (the falling leaf and floating mote) and **Dangers** (the storm cloud, the wall pusher and the chaser bees). Each entry has a picture beside its words (owner, 2026-10-27): the world's own art for it (the ultimate charge shows the pet's ultimate icon). The words come from world.json and are edited in the world editor; the first ones are mine, for the owner to change. Closing plays the frames back (6 → 1).
- Once found, the run's menu has **Open atlas** (§10.5).
- Temporary defaults (mine, 2026-10-26): the best floor, best line, "floors to best" badge and run records count only in endless climbs; the next world still opens at the previous world's Peak.
- Look and wording **Temporary** (`RUN.atlas`, `RUN.copy.atlas`).

## 2. Core Experience

- Walk short horizontal distances between platforms.
- Jump over gaps and land on the next ledge.
- Progress through a route that climbs upward while also moving horizontally.
- Use designated wall-bounce surfaces to redirect upward or across gaps.
- Bounce higher or farther from mushroom platforms.
- Cross temporary leaf platforms before their warning shake and collapse.
- Encounter moving platforms whose movement is controlled by game logic.
- Build speed into higher momentum jumps (§5).
- Collect treats along the climb (§2, "Treats").
- Earn a double jump by landing higher, and spend it in the air (§5).
- Play to your pet's signature skill, Boba's carrot or Choco's Pawquake, paid for with mana (§3).
- Charge your pet's ultimate, Boba's rocket or Choco's wind, with combos and skips (§2, "The ultimate").
- Spend treats at store platforms on mana and double jumps (§7.6).
- Enjoy a cute, premium toy-like visual style with soft pastel colors and rounded shapes.

### Core loop: runs, game over, and rewards (**Confirmed**, 2026-10-21; endless since 2026-10-22)

The owner approved this model after research into how climbing games and their developers handle failure (summary at the end of this section).

The run:
- One run is one climb of the selected world, starting from the base. Every run, retries included, plays one of the world's climbs at random (§6).
- The run is endless (**Confirmed**, 2026-10-22). Platforms 1–999 come from the saved climb; past the last one the climb continues forever in the endless tier (The Sprout Trail: the Vinebound Peak), generated randomly during each run. There is no completion.
- During a run the camera only goes up (§6). Falling below the bottom of the screen ends the run: game over.
- Platforms that scroll off the bottom are out of reach for the rest of the run, because the camera never comes back down. They don't need to vanish visibly.
- Every run rebuilds the level, so temporary leaves never need to respawn during a run (§7.4). (The need showed up in the sample route: with leaves that don't respawn and a floor that caught falls, a fall below the leaf section left the route impossible.)

Score:
- The score is the **platform number** stood on ("Platform 237", "Best 412"), not height in metres (**Confirmed**, 2026-10-22). A jump or a missed launch doesn't count; a momentum jump or mushroom launch that skips platforms counts the platform landed on.
- Background tiers follow the platform number (§8).

Game over and retry:
- The game-over screen appears in under a second (owner, 2026-10-27: "make it satisfying"; it was a list of stats, then briefly a BEST | CURRENT table that "looked like an accounting system"). It shows only this run's **floor** and **time** on a cream card with the pet standing on its top edge:
  - The floor counts up from 0, like a score tally, then punches. The time slides in under it.
  - The headline says how it went: **NICE CLIMB!**, **SO CLOSE!** (gold) when the run ended within 10 floors or 10% of the best, or **FIRST CLIMB!** for a first run. The line under the button says how many floors would have beaten the best ("Just 8 floors to beat your best!"; "Just" only when close).
  - The call to play again is the game's own name, **ONE MORE STEP!**, on a big breathing green button (replacing `TAP TO RETRY`, owner's request for more engaging words). A tap anywhere still starts the next run at once.
  - **A new best** is a moment: the count turns gold as it passes the old best; a coral ribbon stamps **NEW BEST!** onto the card with a jolt and keeps swaying; pastel confetti (mint, cream, coral, powder blue, gold, lavender) bursts from it in straight lines; treats (the game's spinning treat art) pop out from behind the card; soft gold sun rays open and turn behind it; the pet on the card plays its celebration (its `-celebration` sheet) on a loop; the line reads "Can you climb even higher?". The tap that starts the next run waits until the ribbon has landed (about 1.5 s), so the moment is seen.
  - New bests count only where records are kept (endless runs, not a test-play or the random run).
  - Why this design (research, 2026-10-27): a game-over screen should invite a retry, not punish (a prominent, immediate retry; failure framed as feedback); near misses are, across 51 experiments, one of the strongest pulls to play again, so the screen points out how close the best was; scores that tally up and pulse feel rewarding ("juice"); a confetti burst reads cleanly when pieces fly in straight lines from one point, and stays light at about 50 pieces on mobile. The look keeps to the art direction: rounded, pastel, toy-like, the HUD font, the pet's and the treat's own art.
  - Look, wording and timing **Temporary** (`RUN.gameOver`, `RUN.copy.over`).
- One tap (on ONE MORE STEP!, or anywhere) starts a new run from the base straight away. No loading, ads, popups, or extra screens come in between.
- Nothing is lost beyond the current run.

Rewards:
- The main reward is beating your best platform.
- A best line is drawn across the world at your record, so you can see how close a run gets.
- Reaching a new background tier during a run shows a banner with the tier's name. The tiers (§8) are the milestones.
- The best platform is saved locally, per world, with the same safe fallback rules as the selected pet (§3). This is an approved exception to §13.

### Run timer, floor counter and floor combo (**Confirmed**, owner, 2026-10-23)

- **Floor counter:** the run's floor (the highest platform number stood on, the score) at the top left: a small `FLOOR` label over a big number (playtest feedback, 2026-10-23: the small "FLOOR 12" line went unnoticed).
- **Every 100 floors** (playtest feedback, 2026-10-23): a big banner pops in at the centre ("100 FLOORS!", "200 FLOORS!" …) and the floor counter punches with it. A jump past a hundred (#99 → #101) still celebrates it; a test-play starting high skips the hundreds below its start.
- **Run timer:** the run's duration at the top right (m:ss.t). It starts at the player's first move or jump (owner, 2026-10-23: not when the run appears) and counts real time until game over, the open store included (owner's choice), the menu excluded (owner, 2026-10-24: the menu freezes the timer).
- **Floor combo** (like Icy Tower's): continuous landings, each on a higher floor than the one it left and higher than the combo's last floor. The starting ground is floor 0. Its value is the floors climbed since it started (#12 → #15 → #19 is a combo of 7). After each qualifying landing the player has 1 s (configurable) on the ground to take off again; the clock stops in the air, so the combo lives until the next landing. Landing on the same or a lower floor, on a trunk top, or standing too long ends it.
- The combo shows at the left edge while it is going (its floors and a bar draining with the window), from 2 floors; when it ends its total flashes ("7!").
- **Game over** shows the run's time (above). The best combo and the longest run are still saved per world, not shown there since 2026-10-27 (owner: only the floor and time).
- **Saved records** (owner): the best combo and the longest run, per world, kept locally with the same safe fallback rules as the best platform. Not saved in a World Generator test-play.
- **Skip rewards** (owner, 2026-10-24): a combo landing that gains +4 floors or more earns 1 treat; from +5 it also restores mana, 3 for +5 and 1 more for each floor past 5 (+7: 5 mana and a treat). They pop beside the pet as `+5 mana` and `+1 treat`; mana stops at its max. Treats are saved like any other (not in a test-play). Values **Temporary** (the owner's; `SKIP_REWARDS`).
- **Combo treats** (owner, 2026-10-23): every 50 floors within one combo earn 1 treat (50, 100, 150 …; a landing that passes several marks earns them all), saved like a picked-up treat (not in a test-play), with a `+1 treat` pop by the combo.
- **Combo turning** (owner, 2026-10-23): while a combo is going, turning in mid-air is faster and keeps the momentum, now heading the new way (§5). The turn gets faster as the combo grows, up to a maximum (temporary: 1.5× normal steering at the start, rising evenly to 3× at 50 floors, no higher).
- **Combo aura and counter feedback** (owner, 2026-10-23; presentation only: the combo's rules, physics, charges, mana and treats are unchanged). As a combo grows it shows power building:
  - **Aura:** a glow behind the pet in three stages, the owner's art (`assets/aura`): **min** from 5 floors ("starting a run"), **mid** from 25 ("building momentum"; the combo turn boost is halfway to its cap there), **max** from 50 ("on fire"; where the turn boost peaks and the first combo treat comes). It follows the pet, centred on its body, the same size for every pet; its ring's hole is about the pet's height. A new stage crossfades in with a small grow, the shown stage breathes gently, reaching max swells once, and the end of a combo fades it out. It sits behind the platforms, so their edges always stay crisp and it glows in the gaps around the pet. Without the art the game plays without it.
  - **Counter:** the number is the main element (big, thick outline) with `COMBO` smaller above it, in the stage's colour: cream-gold, then mint, then a warm sunny gold at max (round 3: the first max colour, coral, read as danger, like low health). Every increase punches the number up and back with a short glow and a little sideways shake; a fast run of increases restarts the punch instead of piling up. Reaching a stage, once per combo and together with the aura, punches and shakes harder, glows longer, and shows a short label that fades within a second (`NICE!`, `MOMENTUM!`, `SKY HIGH!`; max was `ON FIRE!` until round 3); max is the strongest. Only the HUD text shakes here; the world's thump belongs to the landing impacts (below).
  - **More excitement** (playtest feedback, 2026-10-23: "the combo is a bit dull"): every combo landing floats a "+n" (the floors just gained) up from the pet in the stage's colour, and when a combo of 10 or more ends, "COMBO 37!" pops big in the centre with a shake. (A coloured glow on the screen's edges at mid and max, flashing on each stage, was removed on 2026-10-24: the owner found the overlay distracting.)
  - **Landing impacts** (owner, 2026-10-24): every combo landing hits harder the more floors it gained, in tiers of 1, 2, 3 and 4+ floors, and a little more for each floor past 4 (up to +12). Dust bursts straight up along the whole top of the platform landed on (more, higher and warmer for each tier; tiers 2+ add sparkles), the pet squashes and springs back, the world bounces down (a dip, a smaller second dip, settling: 3 px for 1 floor up to 12 px for 4, 20 px at +12), and a skip of 2 or more pops "+7 FLOORS!" big above the pet, golden from 4. The aim is to make every jump of a combo satisfying so players keep jumping: game-feel writing advises the most feedback on the action done most often, growing with the reward, and short, decaying shakes. The shake moves the world only (never the HUD), vertically, and never stacks. The first version (a small fan of dust at the feet and a 1.5–5 px dip) wasn't felt at all, so it was made much bigger the same day (owner: "+7 and it doesn't feel satisfying"). Existing dust art and the HUD font only. Values and look **Temporary** (`LANDING_IMPACT`).
  - **Skip trails and lightning** (owner, 2026-10-24): the landing that makes a skip also lights up the path the pet just flew, from the take-off to the platform, then it fades: dust for +2, flames for +3 or more. From +5, lightning strikes the platform too: a few jagged bolts from above the screen with a glow and sparks. The flames and the lightning are drawn in code until there is art (replaceable without changing the rules). Values and look **Temporary** (`SKIP_FX`).
- Look, wording, colours and thresholds are **Temporary** (`COMBO_FEEDBACK` in `effectsConfig.ts`).

**Recommended** (proposed, not approved):
- Starting a run from a tier already reached, as in Leap Day or The Incident. Hold this back until playtesting shows full restarts are too harsh for a world's length.

**Open** (temporary defaults in `TECH_STACK.md`, "Run loop"):
- Whether the camera needs a small downward allowance, and exactly where the fall-out line is. Temporary: no downward scrolling; the fall-out line is the screen's bottom edge.
- Game-over screen look, wording and timing (temporary since 2026-10-27, above; `TAP TO RETRY` was replaced by ONE MORE STEP! at the owner's request); tier banner look and timing.
- Whether the game-over screen offers anything besides retry (e.g. home or pet change). No menu features are approved.
- How long a typical run should last, and so the size of a climb and its tiers. Not yet playtested: at about 1 s per platform, reaching #1000 takes 16 minutes or more of play without a fall.

### The ultimate (**Confirmed**, owner, 2026-10-25; it was fast play, 2026-10-24)

Every pet has an ultimate of its own (§3): Choco's wind and Boba's rocket. The meter that charges it, its length, the exhaustion after and its button are the same for every pet. (Until 2026-10-25 this was "fast play", the same for every pet: three +5 skips made it ready and every tap was a wind dash.)
- **Charging:** a meter from 0 to 75. A combo landing that skips (gains +2 floors or more) adds 1 (owner, 2026-10-27: "+2 floor skips to charge +1"; until then every combo landing added 2, configurable); a +1 landing adds nothing; a landing that skips 5 floors or more (+5) still adds 10 instead (owner, 2026-10-27: confirmed, and the meter filling more slowly than before is accepted); a store sells 25 (§7.6). It never goes past 75 and doesn't charge while the ultimate runs or the pet is exhausted.
- **The ultimate button** (owner, 2026-10-24) sits at the edge on JUMP's side (the right, or the left with left-handed controls), just above the height of the SHOP button, where the thumb on JUMP reaches it easily (it sat at mid-screen level with the combo at first), round, with the pet's ultimate icon (owner, 2026-10-25: a wind icon for Choco, a rocket for Boba) and its meter around it. It is hidden until the meter has some charge, then fades in, the meter filling gold with a pop at each gain. Full, it turns gold, "ULTIMATE READY!" pops, and "TAP TO DASH" (Choco) or "TAP TO BOOST" (Boba) pulses beside it for about 3 s and fades (owner, 2026-10-24: only a notice that it is ready; the player may keep it and use it later), or goes at once with the tap that starts it. Tapping it when ready starts the ultimate, and the tap is also its first use (keyboard: F). It stays for the 5 s, a blue arc draining, so it can be tapped as fast as possible, then fades out; it is hidden while the pet is exhausted and until the meter charges again.
- **5 seconds of ultimate:** every tap of the ultimate button (or JUMP) fires the pet's ultimate (§3): Choco dashes straight onto a platform (at most one dash every 0.3 s, owner 2026-10-27, below), Boba boosts her rocket. Each aims 1 floor up, or by a random chance 2, 3 or 4 (owner, 2026-10-24: 4 at most; temporary odds 55 / 25 / 13 / 7 %); a platform that is collapsing, gone or faded out is passed over. The landing counts as a combo landing that gained those floors, so the combo, score, tiers and records follow, and a skip gets its impact, trail and rewards (+4: a treat); the skill rests meanwhile (its button dimmed). Moving left and right still works. The camera follows faster while it runs.
- **Exhausted for 3 seconds** afterwards: dizzy stars circle above the pet's head under a bar draining for the 3 s, and its run speed and jump height (the double jump too) are 25% lower. No protection meanwhile (owner): the collapse wave, storms and falls work as usual.
- It pauses with the run (menu, store, notes). Values and look **Temporary**; the wind, the dizzy stars and the icons are drawn in code until there is art (`ULTIMATE` and `ROCKET` in `abilityConfig.ts`, `WIND_FX` and `DIZZY_FX` in `effectsConfig.ts`).

### "Floors to best" badge (**Confirmed**, owner, 2026-10-24)

- A small bubble at the top left, just under the floor number, its arrow pointing up at it, shows how many floors are left to the previous best: "250 best", "1 best" (owner, 2026-10-24: moved there from above the pet, with that wording).
- The target is the best saved before the run began, so it never moves up while this run sets a new record.
- Standing exactly on it reads "Best tied!"; passing it shows "NEW BEST!" for about 2 s, then the badge hides for the rest of the run.
- Hidden with no previous best (a first run), in a World Generator test-play and in the random run, while the store or notes are open, and after game over. A retry counts toward the newly saved best.
- It is fixed to the screen with the rest of the HUD. Look and wording **Temporary**.

### Counter warnings (**Confirmed**, owner, 2026-10-24)

A small bubble pointing at the counter it is about, during play:
- **Out of mana:** when mana no longer pays for the pet's skill. It comes again only after mana has paid for it again. (The red flash on the mana counter when a skill press fails reads OUT OF MANA too.)
- **No double jumps:** when they run out, after the player had at least one. Again only after earning one more.
- The wording is the owner's (2026-10-24: "Out of mana!", "No double jumps!").
- **Fewer double jumps:** when the player had 5 or more and falls to 2 or fewer ("Only 2 double jumps left!"). Again only after getting back to 5.

They look different from the tutorial tips (dark with an amber edge), stay about 2.5 s, come one at a time (a second one waits), and show in every run, test-plays included. The game keeps running underneath. Wording, thresholds and look **Temporary** (`RUN.warnings`, `RUN.copy.warnings`).

### Tutorial tips (**Confirmed**, owner, 2026-10-23)

Playtest feedback asked for a tutorial about the mechanics (treats, skills, mana, the double jump and its recharge). Approved: short tips during play, not a separate screen (no menu screens are approved).
- Each tip is a small bubble with an arrow pointing at the button or counter it explains, shown the first time its situation comes up. It stays about 4.5 s, or until tapped, and fades; the game keeps running. One at a time: a tip that comes up meanwhile waits its turn.
- The tips: **treats** (first one collected), **skill** (the first time it could fire in the air, with its button and mana cost), **mana** (the first time it falls to half), **charge** (the first charge earned by landing higher: "5 dots = 1 double jump"), **double jump** (the first time JUMP turns green in the air), **shop** (the first time SHOP shows), **combo** (the first combo of 5 floors).
- Each is shown once per device: the tips seen are saved locally (an approved exception to §13), with the same safe fallback rules as the selected pet. Not shown in a World Generator test-play or the random run, so they don't use them up.
- Not built (no menu): a way to see the tips again.
- Wording and look **Temporary** (`RUN.copy.tips`, `RUN.tips`).

### Treats — the collectible currency (**Confirmed**, owner, 2026-10-23)

- Treats are collectibles placed in the climb, like coins in other platform games. Touching one collects it: it disappears for the rest of that run and adds 1 to the player's balance at once.
- Some sit along the normal route (just above a platform); others float in harder places, out of reach of a normal jump, so they take a momentum jump, a double jump, or a pet's skill.
- The balance is saved on the device as soon as a treat is collected, and survives reloads, retries, falls, world changes and pet changes. It is separate from the treats placed in a climb.
- The balance is shown at the top centre of the run's screen. (The game-over screen no longer shows the treats collected: owner, 2026-10-27, only the floor and time.)
- Treats in a World Generator test-play count for that run but are not added to the balance.
- Treat placement works with the World Generator: generated in auto ranges, placed by hand in manual ranges (§6).
- Treats buy mana and double jumps at store platforms (owner, 2026-10-23; §7.6). The store takes the price once per purchase and saves the new balance at once; the balance never goes below 0.
- Not part of this (owner): no online accounts or cloud sync, no real-money purchases, no other shop or menu.
- Art: the owner's treat sheet (`assets/item/treats.png`, 2026-10-23), a spinning treat, used in the climb, the HUD and the store. There is no sound: the game has no audio system.

Research basis:
- **Genre classics:** in Icy Tower and Doodle Jump, falling off the bottom ends the run, and the score is height. Players come back for "one more metre" and to beat records, helped by score markers in the world.
- **Instant, fair retry:** design writing stresses a one-press restart and failure the player clearly caused. Losing progress, or long screens between tries, drives players away.
- **Harsh vs soft:** a study of respawn rules found harsher deaths raise frustration and that different player types prefer different rules.
- **Fall-all-the-way games:** these (Jump King) split players, which suits a niche rather than a cute casual game.
- **Hybrids:** Leap Day, The Incident and Rung Runner add checkpoints or height-based starts when full restarts are too long.

## 3. Playable Pets

Two pets are in play: Boba and Choco. Every pet shares the same gameplay physics, collision behavior, movement, platform systems, double-jump rules, and level access. They differ in their art, their **signature skill** (owner, 2026-10-23; replaces "differences are visual only") and their **ultimate** (owner, 2026-10-25). Another pet needs only its art and a `game/content/pets/<id>/pet.json` (see "Content files"); its `skill` and `ultimate` name ones below, or none.

### Choco
- A chocolate-brown dachshund.
- Tan muzzle, eyebrows, chest, and paws.
- Long body, short legs, and floppy ears.

### Boba
- A cream-colored bunny.
- Pink inner ears.
- Rounded, friendly proportions.

### Signature skills (**Confirmed**, owner, 2026-10-23)

Both pets must stay viable for the whole game; neither skill should make the other pet strictly better. Both skills are separate from the shared double jump (§5): neither spends, earns, or refunds charges. Both are paid for with mana (below).

**Boba — Carrot (active; owner, 2026-10-25, replacing her Nitro Pounce).**
- Pressing the skill button (`CARROT`, just left of JUMP) while airborne places a carrot platform under her feet (the owner's art, `boba-skill-carrot.png`). She can stand on it for 2 s; then it shakes briefly and drops away. Rising when she places it, she comes back down onto it.
- It doesn't break the combo: landing on it neither extends nor ends the combo, and the combo's window waits while she stands there. It isn't a floor for the score, tiers or traps either, and landing on it earns no double-jump charge.
- 5 mana, once per real landing (owner): jumping off the carrot doesn't make it ready again; only landing on a real platform does, so there are no carrot staircases.
- Meant for giving the player time to line up the next jump: a place to stand in midair, and a fresh normal jump from there. Collision is a flat one-way top like any platform's.
- (Nitro Pounce, 2026-10-23 to 25: a burst of lift and a push toward the held direction, once per air time.)

**Choco — Pawquake (active; owner, 2026-10-23, replacing the passive Paw Bounce).**
- Pressing the skill button (`QUAKE`, just left of JUMP) while airborne: a powerful midair paw stomp that propels Choco sharply upward.
- Mostly vertical: a strong upward push and no sideways push (his horizontal speed is left as it is). It never slows a faster rise, such as just after a mushroom launch.
- Once per air time, ready again after landing; not on the ground, on a wall, on the frame of a mushroom or wall-bounce launch, during a wall bounce's push, or while the run is paused or over (the same rules hold for the carrot).
- Meant for recovering height and reaching nearby higher platforms. It doesn't guarantee a landing.

The two skills differ: the carrot is a pause in midair to plan the next jump from; Pawquake is a vertical burst for recovering height.

Neither skill is a jump: they don't extend or break a momentum chain, and they never spend or earn double-jump charges. A JUMP and a skill pressed on the same frame fire only the skill.

Values (Pawquake's lift; the carrot's size, 2 s and its shake and drop) are **Temporary** tuning, `abilityConfig.ts` (`PAWQUAKE`, `CARROT`). Feedback: Boba's carrot pops in with a small dust puff. Pawquake (owner, 2026-10-25: "a quake impact mid air, like cracking") cracks the air where Choco stomped: jagged cracks shoot out from his feet, some branching, with a flash and shards flying off, over a paw-print shockwave with mint, cream and gold sparks. Both are **temporary drawings in code**, because no art for them exists (listed in `ASSET_INVENTORY.md`). Choco keeps his midair animation during it: there are no stomp frames, and the `tricks` sheet stays reserved for the momentum flip (§13). No sound (no audio system) and no reduced-motion handling (no such setting exists).

**Open:** whether the two skills are balanced, which needs playtests.

### Ultimates (**Confirmed**, owner, 2026-10-25)

Charged and started the same way for every pet (§2, "The ultimate"); what a tap does during its 5 s is the pet's own.

**Choco — Wind (icon: wind).** He becomes a gust of wind: see-through and pale blue, wind circling him. Every tap carries him instantly onto a platform 1–4 floors up, with wind streaks from where he was to where he lands and a soft puff at both ends (fast play's dash, Choco's own since 2026-10-25).

**Boba — Rocket (icon: rocket).** She wears a carrot rocket on her back (the owner's sheet, `boba-ultimate-rocket.png`). Every tap boosts her straight up, just enough to clear a platform 1–4 floors above (picked like Choco's dashes). She steers as in any jump, so landing on it is up to her and a boost can miss (owner's choice). Each boost plays the rocket's flame up (poses 2 → 6) and lets it die down again (6 → 2), a weakening boost; between boosts a small flame in the air, none on the ground.

**Balance** (owner, 2026-10-27: Choco's wind reached 40+ floors, Boba's rocket 20–30; "is 30+ floors balanced for this kind of game?"). A dash is instant, so the wind's reach was only limited by how fast a thumb taps (about 25 taps in 5 s, 1.72 floors each on average). Since then Choco's dashes come at most every 0.3 s (a tap meanwhile waits and fires when it may): at most 17 dashes, **about 29 floors on average, usually 21–37** (the 1–4 skip odds spread it by about ±4). Boba is unchanged (20–30: she steers and can miss).

Analysis (mine, 2026-10-27; **Recommended**, to be checked in playtests). There is no published figure for how far a climber's power-up should carry (Doodle Jump's jetpack and propeller hat are only described as "much higher in seconds", and its upgrades lengthen them), so the yardstick is this game's own numbers:
- *How much of a run it is.* Let C be the floors climbed while the meter fills and U the ultimate's reach; the ultimate's share of the climb is U / (C + U). Since 2026-10-27 only skips charge it (+2 to +4: 1; +5 or more: 10; 75 to fill). Assumed landing mixes (not yet measured): a casual player (15% of landings +2–4, 1% +5) fills it in about 380 floors; an average one (30%, 3%) in about 200; a skilled one (40%, 10%) in about 110. With U = 30 the ultimate is about 7%, 13% and 21% of their climb; with U = 40, 9%, 17% and 26%; with U = 20, 5%, 9% and 15%.
- *How it feels.* Floors rise about 135 px (110–160), so a 1280 px screen holds about 9–10 floors: 30 floors is three screens in 5 s, about 6 floors a second against the usual 1–1.5. A clear burst; under two screens (about 20 floors) it would hardly feel like one.
- *What it skips.* A breather comes every 50 floors and a store every 200; a stage is 100–400 floors. Under 50 floors an ultimate is a burst inside a stretch, not a way past one.

Conclusion: **about 30 floors is the top of the balanced range, and more than 30 is not balanced** here: at 40 a skilled player, who fills the meter quickly with +5 skips, would take about a quarter of the score from ultimates and skip most of a breather stretch, its storms and pushers included. The aim stays **25–30 floors for both pets** (noticeable at about 3 screens, under about 20% of a skilled climb, under a breather stretch, the two pets within about 20% of each other). Today Choco averages 29 but sometimes passes 30; a hard limit of 30 floors per ultimate (the ultimate ending early when reached) would guarantee it, and is not built: the owner's call. Worth measuring in playtests: the floors per ultimate for each pet and the floors between two ultimates.

**Open:** the rocket's look on her back (ASSET_INVENTORY discrepancy 22); the 25–30 floors aim (Recommended) and a hard 30-floor limit, after playtests.

### Mana (**Confirmed**, owner, 2026-10-23)

- One mana pool, shared by every pet's active skill. Each skill has its own cost.
- A skill that fires takes its cost once. Without enough mana it doesn't fire and nothing is taken; the mana counter flashes red with `NO MANA`. Mana spent pops by the counter.
- No regeneration over time. A store refills it (§7.6), touching a falling leaf or a floating mote restores a little (owner, 2026-10-23; §8), and so does a big skip in a combo (owner, 2026-10-24: a landing that gains +5 floors gives 3 mana, and 1 more for each floor past 5; §2). It never goes below 0 or above its max.
- Separate from treats and double-jump charges.
- Shown just above the skill button (owner, 2026-10-23: each reading over the button it is for): the flask icon, the amount, and a bar under it. The skill button lights only while the skill can fire and is affordable.

**Temporary** values (`abilityConfig.ts`, `MANA`): max 100; each run starts full; +3 per falling leaf and +2 per floating mote touched (owner); the carrot and Pawquake cost 5 each (owner's values, 2026-10-23 and 25). Mana is per run, like double-jump charges (not saved between runs).

### Pet art rules

Each pet has `idle`, `walk`, `midair`, `wallgrab` and `tricks` sheets (`assets/pets/<id>/`; measured layouts in `ASSET_INVENTORY.md`), and since 2026-10-26 `-selection` (played on the pet-selection screen, §10.3) and `-celebration` (played once on reaching the atlas, §1).
- Inspect each image before using it. Determine whether it is a sprite sheet, its frame dimensions, layout, transparency, and intended frame order. Do not assume a particular number of rows or columns.
- Use idle when stationary, walk when moving along a surface, and midair when airborne, according to the actual artwork.
- Use wallgrab while holding a wall-bounce surface (owner instruction, 2026-10-21). The art faces right, with the wall on the pet's right; mirror it when the wall is on the left.
- The `tricks` sheets are the flip played on momentum jumps (owner, 2026-10-22; §5). They have no other gameplay effect.
- Flip or orient artwork only as appropriate to its actual layout and the game's side-view movement.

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

Frame assignments per sheet are in each pet's `pet.json` and recorded in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md).

### Pet on-screen size (**Confirmed**, 2026-10-21)

- Starting target: standing height about 12% of the viewport height; tuning range about 10–15%. Since playtest feedback (2026-10-23, "a bit smaller"): 10.5% (temporary), visual only; the shared collision body is unchanged.
- Each pet keeps its original aspect ratio; neither is stretched to match the other.
- Boba and Choco should look comparable in size even though their source images differ.
- Idle, walk, and midair keep a consistent scale and ground position where practical.
- Physics and collision use one consistent logical size for every pet, not derived from image dimensions; the visible feet meet the platform surface.
- Validate in the gameplay scene: large enough to recognise on a phone, small enough to see the landing platform and next jump.

### Pet selection and persistence (**Confirmed**)

- The player chooses a pet on its own screen between the home screen and the run (2026-10-22; §10.3).
- The choice changes the art and the signature skill only; physics, collision, the double jump, treats and level access are shared.
- The game remembers the player's previously selected pet, and the selection screen opens with it already selected.
- A first-time player starts with Choco (2026-10-22). After that, the game keeps whatever the player last picked.

## 4. Controls

Mobile touch controls:
- Left (`<`) and right (`>`) directional controls in the lower-left area.
- Jump control (`JUMP`) in the lower-right area. In the air, JUMP is the double jump when one has been earned (§5): the button turns green while it would be one (owner, 2026-10-23). Otherwise a midair JUMP does nothing.
- Skill control just left of JUMP (owner, 2026-10-23), for a pet with a skill: Boba's `CARROT`, Choco's `QUAKE` (§3). Lit while the skill can fire and there is mana for it, dimmed otherwise.
- The ultimate button (2026-10-24) at the edge on JUMP's side, just above SHOP's height, with the pet's ultimate icon: the ultimate (§2).
- Left-handed controls (owner, 2026-10-24; a menu switch, §10.5): the row is mirrored, `<` and `>` lower-right and JUMP with the skill button lower-left, their counters over them; the ultimate button moves to the left edge and the combo to the right edge.
- `SHOP` (2026-10-23): shown above the counters over the control row only while the pet stands on a store platform (§7.6). Tapping it opens the store; landing alone never does.
- A pause button in the top-right corner (2026-10-24) opens the run's menu (§10.5).
- Support holding a direction while jumping.
- Releasing a control must stop its corresponding input cleanly. Prevent stuck movement if a pointer is released outside a button or touch is interrupted.

Keyboard input may be supported for desktop development and testing, with a conventional, documented mapping and centralized input handling (current keys in `TECH_STACK.md`; the skill on X or Shift; the store on Down or S; the ultimate on F).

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

Movement values—including run speed, jump velocity, gravity, air control, and wall-bounce strength—must be tuned through playtesting rather than guessed as final values. The dev build's tuning panel changes them live.

Jump assists:
- Coyote time is **on** (**Confirmed**, 2026-10-21: the owner asked for a small grace period; the duration is tuning).
- Jump buffering: **Recommended** (prototyped and verified to work); off until approved.

Air braking (**Temporary**): in a normal jump, letting go of the direction slows the pet so short hops can land precisely. Wall-bounce launches keep their momentum. Mushroom launches brake like normal jumps (at momentum speeds a launch otherwise drifted far past the platform above).

### Momentum jump (**Confirmed**, 2026-10-22; inspired by Icy Tower)

The owner asked for speed to build up and turn into higher jumps.
- Holding a direction on the ground ramps the pet from walking to running speed.
- A faster run jumps higher: up to +50% at full speed. A jump with no momentum is exactly the normal jump, so every climb the World Generator makes stays reachable without momentum.
- Momentum carries through the air. A landing cuts it (owner, 2026-10-27: a jump pressed right after landing was a full momentum jump that skipped two floors): the pet keeps a share of it (**Temporary** 40%, under the momentum-jump line), so a jump pressed at once is a plain one, and running on the landing builds it back within about 0.2 s. A wall bounce's landing is the exception (below). (Until 2026-10-27 it survived the landing whole, so jumping again right away kept it.)
- Stopping, turning around (on the ground or in the air), or running into something resets it to walking. Exception (owner, 2026-10-23): during a floor combo (§2), a mid-air turn keeps the momentum and steers harder, more as the combo grows (temporary: 1.5× air acceleration while reversing at the start, up to 3× at 50 floors).
- Wall bounce (**Confirmed**, owner, 2026-10-22): momentum is kept while holding a trunk, and a bounce carries it, now heading away from the wall, so the next jump after landing stays boosted. Since 2026-10-27 (owner: "search the best approach and do it") the landing after a wall bounce keeps it whole, where any other landing cuts it, and the bounce starts the chain afresh, so the next jump is one momentum jump (up to 1.5×), never a chained 2×. Why: in Icy Tower, the model for momentum here, speed comes from running, falling and wall bounces, and wall bouncing is the way to keep going where there is no room to run; keeping speed through a move is a reward for skill in momentum platformers (bunny hopping, wall jumps), while speed kept for free is what made the plain landing feel automatic. So momentum survives the move that takes skill (the bounce) and is cut after the one that doesn't (an ordinary landing), and resetting the chain keeps a bounce from becoming the old two-floor auto-skip. Letting go any other way (pushing away, or sliding down to land) loses it.
- Near-full-momentum jumps play the `tricks` flip during the rise (frames 1–5: leap, tuck, spin, upside down, reaching to land), then the normal fall frame. Ordinary jumps and mushroom launches keep the midair frames.
- Momentum jumps can rise past the next platform and land higher, skipping platforms. As in Icy Tower, that is the reward: the score is the platform landed on.
- Chain multiplier (**Confirmed**, owner, 2026-10-22): momentum jumps in a row multiply the jump further, up to a cap of 2× the normal jump height. The idea is that a momentum jump can skip at least one platform, and a chain at most about two. At full momentum the height goes 1.5× → 1.75× → 2× (cap).
- No rebound off the world's edges (**Confirmed**, owner, 2026-10-22). Icy Tower keeps speed by bouncing off the side walls; here the trunk wall bounce (§7.5) plays that role.

Speeds, ramp time, boosts, the chain window and the tricks threshold are tuning (`TECH_STACK.md`, "Momentum").

Known effect on play: building full speed takes most of the 720 px world's width, while climbs zig-zag between platforms about 150 px wide, so full momentum mostly comes from several hops in the same direction.

### The earned double jump (**Confirmed**, owner, 2026-10-23)

No pet has a free double jump: it is earned with charges. ("Nitro charges" in the first request was the name for this charging, not a separate button; revised the same day.) Landing never refills it.
- **Charges.** Every 5 charges make one double jump (owner). A run starts with a configured number of charges.
- **Using it.** Pressing JUMP in the air uses one double jump (5 charges) for a fresh jump of normal height, when one is ready. One per air time (owner, 2026-10-27: several in one air time "should be only for testing"); the next comes after landing on a real platform (Boba's carrot doesn't count). In a World Builder test-play with the unlimited double jumps helper, several can follow each other. (Until 2026-10-27 several could be used in one air time.) Nothing happens, and nothing is spent, on the ground, on a wall, on the frame of a mushroom or wall-bounce launch, or with none ready. JUMP turns green while it would be a double jump.
- **Its name where it is cast** (owner, 2026-10-28: "during the casting of skill and double jump add a fading text of their skill and 'double jump!' to where it was casted"): a double jump shows **Double jump!**, and a skill its name (**Pawquake!**, **Carrot!**), just above the pet's head where it was cast. The text stays at that spot in the world while the pet moves on, rises a little, holds, then fades (1.2 s), kept inside the playable width. Look and timing temporary (`RUN.castPop`, `RUN.copy.doubleJumpCast`, `RUN.copy.skillCast`).
- **Earning charges: momentum landing** (owner, 2026-10-23, replacing the momentum-chain rule). A jump from the ground that lands on a different platform whose top is higher earns the tier's reward (1 charge). Heights are the world's, not the screen's. Landing back on the same platform, or lower, earns nothing; so does a landing without a jump from the ground (walking off an edge). Nothing else earns charges: not treats, skills, or landing effects. The store sells refills (§7.6).
- **Anti-farming.** A jump in which a double jump was used earns nothing, however well it lands. The flag clears at the next jump from the ground. The skills don't change this.
- **Capacity.** One limit for the whole run, the same in every tier (owner, 2026-10-23; replaces the per-tier caps): 25 double jumps (125 charges). A charge earned at the cap is lost (the screen shows MAX).
- **Display.** Just above JUMP (owner, 2026-10-23: so the player doesn't look up to the top before pressing; the treat counter stays at the top centre): the number of double jumps ready, with five dots under it: filled green for each charge earned, hollow rings for the ones still to earn (revised 2026-10-23: white dots read as already full). Every charge pops +1 there, and a completed double jump also bumps the number; the cap pops MAX. Using one puffs dust under the pet. This is separate from the momentum landing burst, even when both happen on the same landing.

**Temporary** values (`abilityConfig.ts`, world.json): runs start with 0 charges; 1 charge per higher landing (counted when the feet end at least 8 px higher). The cap of 25 double jumps is the owner's value. The icon is the owner's art (`assets/item/double-jump.png`, 2026-10-23).


## 6. Core Level Pattern — The Little Gap

The primary level pattern is a sequence of short horizontal traversals connected by jumps. Platforms gradually rise through the world, producing a compact side-scrolling adventure that winds upward around a giant magical tree.

### Climbs and the World Generator (**Confirmed**, 2026-10-22)

A world is played as a **climb**: one full layout of numbered platforms.
- Platforms 1–999 are made in the World Generator, a development screen.
- Platforms 1000 and up (the endless tier) are generated randomly during each run.
- A world has 10 climbs (Confirmed, owner, 2026-10-22). Every run picks one at random.

In the World Generator (the World Builder app, `world-builder/`, a development tool never published with the game; owner, 2026-10-25):
- A world list picks which world's climbs are edited and test-played.
- **The process** (owner, 2026-10-27, revised the same day): create or open a climb, and set its own layout in the menu's **Generate** section, a table of the world's stages: `Stage | Floors`, one row per stage with the number of floors this climb gives it (0 leaves a stage out), the last stage shown as endless (it follows the climb's last floor), and **Store every [x] floors**. **Generate** makes every floor of the climb by the auto generation engine (no hand-made stretches: the floors are then adjusted and tested by hand in the live editor), a new or an existing climb, a new layout every time. It asks first in the editor's own box (owner: Generate "did nothing", most likely because the browser's own confirm box answered Cancel by itself in an embedded browser), shows "Generating…", prompts that the floors were generated for that climb, and the live preview restarts on them. Nothing reaches the repo until **Save to repo** (the menu and the toolbox say "Not saved to the repo yet"). A store comes on every multiple of the climb's spacing, the endless part included. The stages themselves (names, backgrounds, what each may generate) are the world's, in the world editor. (Before: a typed count split evenly into five tiers, 2026-10-25, then for a day the world's stage sizes.)
  - **Treats per stage** (owner, 2026-10-28: "beside the stages add a column for treats … the number of treats to be generated per stage"): the table is `Stage | Floors | Treats`. Generate places exactly that many treats in the stage, one per platform at most, on platforms picked at random among those that can have one (not movers, bounces or stores), so a stage never gets more than it has such platforms. Each is a high bonus treat as often as the placement chances make one (about 1 in 5), where it is out of a normal jump's reach, else a treat just above the platform. A new climb's table starts at the chances' average (0.19 per floor: 38 for 200 floors); an open climb's starts from its counts, or from the treats it has. The endless stage's treats stay by chance, and so do a Range generate's. The counts are saved in the climb (`plan[].treats`).
  - **Wallbounces per stage** (owner, 2026-10-28: "generate a wallbounce more frequently per stage both sides"; how many: "Set per climb"): the table is `Stage | Floors | Treats | Wallbounces`. Generate makes exactly that many wall-bounce gates in the stage, spread evenly through it and alternating left and right (the first on the left), where the stage lists wallbounce. A new climb's count starts at one per 50 floors, at least 2 (temporary: 4 for 200 floors); an open climb's starts from its counts, or from the wall gates it has. The endless stage's gates stay as before (at least one every 150 floors). The counts are saved in the climb (`plan[].walls`).
- **Range generate** (toolbox): type a range of floors and it is generated afresh, carrying on from the floor below; the floors above move with it so they stay joined. A range past the last platform makes the climb longer (e.g. #1001–1100 on a climb of 1000): the Vinebound Peak takes the new floors, and the tiers stay as first generated. The World Generator's menu (owner, 2026-10-24) is a modal like the run menu, in its look (cream card, green buttons, ON/OFF pills), closed with ✕, Esc or a click outside.
- **Start screen and live editor only** (owner, 2026-10-26: the schematic view went, since the live editor does its job). The World Builder opens on its start screen: the worlds, each with **Edit world**, its atlas climbs and endless climbs (open one, or **+ New atlas climb** / **+ New endless climb**), **+ New world**, and **Continue** for the unsaved draft. A climb opens straight in the live editor (below), whose **☰ MENU** (gold, at the top of the toolbox; also Esc and the dev button) opens the menu: the climb (world and type, name, seed, Save), Generate, Go to #, Play from the start or the selected platform, the test-play pet and helpers, **◂ Worlds & climbs** (back to the start screen) and **✎ Edit world**. The menu no longer has the toolbox or the error list (owner).
- **The world editor** (owner, 2026-10-26): a modal for a new or existing world: its unique name (fixed once made), name, description, order and unlock platform; its platforms, then its stages (title, background, background blend start, and what may be generated there; add and remove, the last endless; owner 2026-10-27: platforms before stages, a stage's remove button grey at its top right, and no Floors or Hand-made intro: a stage's floors are set per climb); and every asset, with the names and descriptions of the platforms, ambients, dangers and store items. Every picked asset shows a preview of its art (owner, 2026-10-27), stage backgrounds too.
- **What each stage can generate** (owner, 2026-10-27: "inside the stage add array of what are the platforms, dangers that can be generated on that stage"; then "the stage's defined platforms are the only ones generated during auto generation, but in live edit other platforms can still be added"): each stage has a Platforms list and a Dangers list, plain lists in the world editor: **+** adds an entry, each entry is a dropdown (mover, mushroom, leaf, wallbounce, falling, fading; storm cloud, chaser bees, wall pusher), **✕** removes it; no floor numbers are shown. Only the listed ones are generated in that stage (Generate, Range generate, the endless Peak, the random run). Standard floors and stores always come. The live editor's toolbox can still add any platform by hand. A listed type comes from its usual floor when the type already comes by the end of that stage, so introductions stay where they were (leaves from #30 in stage 1), otherwise from the stage's first floor (fading listed in stage 1 comes from #1; owner, 2026-10-27: a type turned on comes earlier). The Sprout Trail's lists (written 2026-10-27) name what the usual rules brought into each stage, so its climbs generate exactly as before: stages 1–2 movers, mushrooms, leaves, wallbounces, falling; stage 3 also fading; stage 4 also the storm; the Peak also the wall pusher; no bees (they come only where a stage lists them, or placed by hand). A world without lists follows the usual rules, and the world editor fills its lists from them. Picking an image from `assets/` measures its frames (or box, walkable top and surface) from its transparency; ↻ Measure does it again; other values are plain fields. Saving checks it with the game's validator first.
  - Every dropdown lists every type (owner, 2026-10-28: "I don't see the wall bounce, and others … it should list all the platforms"): a type another row already has shows "(listed)" and can't be picked twice. Each is named by the toolbox's type name, then the world's own name for its art: Mover (Drifting ledge), Bounce (Bouncy mushroom), Temporary (Wobbly leaf), Wallbounce (Tree trunk), Falling, Fading, Side anchor (Side branch). Before, a dropdown left out the types already listed, so a full list showed only its own entry and Fading, under the art's names.
- **Floor gaps per stage** (owner, 2026-10-28): each stage has toggles **Normal**, **Double jump**, **Skill**, and (owner, the same day: "additional logic for combination as new toggles") **Normal + double jump**, **Normal + skill**, **Normal + double jump + skill** (world.json stage `gaps`; left out: the first three; The Sprout Trail's five stages have the first three, the combinations off until turned on). A gap is measured from a floor to the floor after next (#n to #n+2, #0 to #2, #1 to #3, …), as the vertical gap the live editor's Shift + click shows (owner: "this is the vertical gap distance that was displayed from the shift when selecting two platforms"). See §6 Generation rules for what each does.
- Double-click a platform, trunk, treat or text (while test-playing) for its properties in a modal: type, position, height, width, mushroom, store, behaviour, mover path, side, a trunk, delete. A test-play waits while it is open.
- A selected platform shows handles at both ends: drag one to make it wider or narrower (at least 60 px, inside the world). A selected hand-placed wallbounce shows handles at its top and bottom: drag one to make it taller or shorter (at least 150 px; it grows wider with its height, as the art does).
- The generator only places reachable jumps.
- A checker runs on every platform and lists the unreachable jumps (errors). (Owner, 2026-10-25: the warnings, such as platforms in a hop's arc or trunks in a hop's way, are no longer listed: the climb is tested by playing.)
- **Play from #N** test-plays the climb with the selected pet from any platform; the edits are kept in the draft.
- Test-play pet (owner, 2026-10-26): the menu's Test-play section picks the pet to test with (Boba or Choco, every pet with a pet.json), remembered like the game's choice; picked during a test-play, the test-play starts again with it from the floor the pet stands on.
- Test-play helpers (owner, 2026-10-24): three switches in the panel, remembered, for easier testing: **unlimited ultimate** (full again whenever it is charging; the dizzy spell still follows each one), **unlimited mana** (kept full) and **unlimited double jumps** (kept at the cap), and **no collapse wave** (the platforms behind the pet stop falling away from #300; falling and fading platforms still work). Test-plays only; a normal run never gets them.
- **Save** writes the climb into the repo (`game/content/worlds/<world>/climb/<world>-<type>-climbNN.json`), so it is versioned and ships with the game. A world takes at most 10 of each type.
- Toolbox, named by type (owner, 2026-10-25; 2026-10-26 added the last four): **Standard, Mover, Temporary, Bounce, Wallbounce, Store, Side anchor, Treat, Text**, **Storm, Bees, Pusher** (the dangers, owner 2026-10-28) and **Range generate** (the Hazard ranges tool was removed the same day). Pick a type, click where it goes, anywhere. A new mover moves sideways (up and down is set in its properties). The properties' Type uses the same names (store: a plain one with the shop; side anchor: a branch from an edge, §7.7).
  - **Bounce is an object of its own** (owner, 2026-10-28: "the bounce platform must be an independent object that can be placed on top of a platform"): with Bounce armed, a click on a platform puts a mushroom on it where you click (or moves its own mushroom there); it no longer adds a platform. It goes on a standard platform or a mover, one per platform (§7.2): not on a temporary leaf, a store, a falling or fading platform or a side anchor (the toolbox says why). The mushroom is picked by itself (before its platform), dragged along its platform or onto another one (green where it can go, red where it can't; dropped elsewhere it stays), and Delete removes only the mushroom. Its properties are its platform's (Bounce on it, Bounce at %, kept 10–90%, **Bounce width**), and any standard platform or mover can tick Bounce on it. **Resizing** (owner, 2026-10-28): a selected bounce has a handle at each side; dragging one makes it wider or narrower (40–400 px across the cap; the height follows, as the art scales) while it stays centred where it stands; it keeps its size when moved to another platform. Bounce is no longer a platform type in the properties' Type or in Replace; changing a platform to a temporary leaf, a store or a side anchor drops its mushroom. The game and the climb files are unchanged (a mushroom is still saved on its host, `mushroom.at`).
  - **Wallbounces on a side** (owner, 2026-10-28): a wallbounce added from the toolbox goes against the edge nearer the click, its face into the playable area, as tall as the middle of the world's Generated size. Dragging it across moves it to the side nearer its face, buried in the edge by how far in the face is put (0–80%, temporary); resizing keeps its side and how much is buried. Its properties show its side, Buried % and Size (height); the face is never set by hand. Older climbs' free-standing trunks go to a side when edited.
  - **Scrolling the editor's cards** (owner, 2026-10-28: the world editor "cannot scroll back down"): while a card (the world editor, the menu, properties) is open, the game's keys are off, so Space, the arrows and Page Up/Down scroll the card (Space and Up were taken by the game: jump); the card keeps its scrolling to itself, pans by touch, and fits the visible screen on phones.
  - **Text** (owner, 2026-10-26): free text anywhere in the climb, dragged to move; its properties set the words, one of five fonts that suit the art (Fredoka, Baloo 2, Nunito, Sniglet, Chewy), colour, size and angle. Decoration only: drawn behind the platforms, no collision.
  - **Dangers placed like platforms** (owner, 2026-10-28: "change the behavior of the dangers into something like a platform that can be manually placed"; all three: the storm cloud, the chaser bees and the wall pusher): with Storm, Bees or Pusher armed, a click on a platform puts the danger by it, waiting idle on the side nearer the click (above it, or beside its left or right end; "they can be placed at any side of the platform"; the pusher only left or right, in that wall). A selected danger is outlined with a line to its platform; it is dragged to another platform or side, and Delete removes it. Double-click opens its properties: the danger, its side, and its **trigger**: **Time visible** (it fires once it has been on screen for the seconds set, "the moment they've become visible in the screen"), **Passed through** (when the pet stands on a floor above its platform), **Platform touched** (when the pet lands or stands on its platform), **Collision** (when the pet, standing on its platform, touches the danger). A new one starts with Platform touched (temporary). Generated dangers are marked so; changing one makes it hand-placed, and Generate keeps hand-placed dangers.
  - Any platform, wallbounce, treat or text can be moved, resized, changed or deleted.
  - Platforms are numbered by height, so adding, deleting, or moving one renumbers it, and every later number shifts.
- Platform numbers show on every platform: in the editor view (every 5th when zoomed far out) and on the platforms themselves during test-play.
- Editing while playing (owner, 2026-10-22; revised 2026-10-24: a live edit, "I am like god here"): during a test-play the toolbox is always shown and nothing pauses.
  - Drag platforms and wallbounces (the editor's name for the wall-bounce trunks) or their ends, add from the toolbox, delete, double-click for properties; the level rebuilds in place in an instant and play carries on.
  - **Jump here** (with a platform selected, in the toolbox or its properties) puts the pet on it at once.
  - **The playable area's edges** (owner, 2026-10-27: "I need to see the left and right edge … I can drag a platform outside the playable area"): a line at each side of the 720-px-wide area, the outside shaded. Dragging or resizing keeps everything inside: a platform (its ends too), a treat, a text and a wallbounce stop at the edge, and new ones are placed inside.
  - **Measure two platforms** (owner, 2026-10-27): with a platform selected, Shift + click another (two at most; another Shift + click replaces the second, a plain click ends it). The toolbox reads "#a → #b: N px apart sideways (or overlapping), R px up, C px centre to centre", and the view outlines the second, draws the sideways gap and the rise as an L with their numbers, and a line between the two tops. In the live editor Shift picks the second platform, so it isn't the skill key there (X still is); in the game it stays a skill key. Holding **Ctrl** (⌘ on a Mac) while dragging either of the two, or either's ends, keeps both selected, and the numbers and the drawing follow the drag live (owner, 2026-10-28); a platform moved past another keeps its place in the pair under its new number. A plain click ends the measurement. **Wallbounces too** (owner, 2026-10-28: "shift then select wallbounce is not selectable … for wallbounce type it measures horizontal and vertical gap from the bottom"): either end of a measurement can be a wallbounce, measured by its solid trunk across and its bottom up and down ("#78 → Wallbounce 1 (bottom): 281 px apart sideways, 128 px up"); the trunk is outlined with its bottom marked, and Ctrl drags or resizes it like a platform (hand-placed ones).
  - **Jump log** (owner, 2026-10-27: "the max distance reached per jump from the floor I started as a log I can see on the screen"): a small card at the top left, on by default, shown or hidden with 📏 Jump log (remembered). Each jump from the ground (perches aside) adds a line when the pet lands: "#from → #to (+floors): up R, across A", R the highest the pet's feet got above the take-off and A the farthest it got sideways from it, in game px, with the jump's momentum multiplier when it had one; double jumps, skills and launches in that air time count in. The newest 8 lines, then the highest and farthest so far; Clear empties it. It only reads the pet; the run is unchanged.
  - Scrolling (the mouse wheel) or dragging empty space looks around while the run carries on: the pet can't fall out meanwhile, the platforms (the endless part too) are built as the view goes up, and the floors in view show big in the middle ("FLOORS 147-156", fading a moment after the last scroll). **Back to pet #N** makes the view follow the pet again.
  - The view keeps following the pet (owner, 2026-10-28: "sometimes the camera is being left out, and the pet is not being followed during the live edit"): a plain click on empty space only puts the selection down; looking around starts once a press on empty space has moved 8 screen px (or with the wheel, Go to #). While looking around, a jump brings the view back to the pet, as Back to pet does. Cause: a click on empty space used to start looking around at once, so every deselect left the view behind.
  - **☰ MENU** (or Esc) opens the World Generator's menu over the live preview: Go to # scrolls the preview there, Generate rebuilds the level in place, Play from restarts the test-play there, the test-play helpers apply at once.
  - **Hide tools / Show tools** folds the toolbox to one button (remembered), keeping Back to pet while looking around. Hiding it also puts down the armed type (owner, 2026-10-27).
  - Round 2 (owner, 2026-10-27): the toolbox's first row is ☰ MENU, ↺ Restart (the test-play again from where it began; it was a DEV button over the preview) and Hide tools; the second MENU button over the preview is gone (Esc and R still work). A click on empty space puts the selection down. Treats are dragged like texts. **⇄ Replace**, with a platform selected, offers the other platform types: the platform becomes that type where it stands, keeping its height and floor number. **Generate** makes a new layout every time (a new seed; with the same seed it made the same floors, so it looked like nothing happened). While it works a "Generating 999 floors…" card with a spinner covers the screen; when done the menu closes, the test-play starts afresh on the new climb from the floor of the same number, and a prompt says it is done ("✓ Generated 999 floors (seed …): the preview shows the new climb"). Range generate shows the same card and a prompt (owner, 2026-10-27: "Generate does not update the platforms; need a prompt that it has completed"). Typing in any field (a text's words, names, numbers) no longer moves the pet or loses letters to the game's keys.
- Wall-bounce trunks are placed by hand in manual ranges, and generated for wall-bounce gates in auto ranges, the Peak and the random run (owner, 2026-10-23: trunks are extra fun, so generation must include them; this replaces the rule that trunks in saved climbs are hand-placed only). Generate redoes generated trunks and keeps hand-placed ones; a generated trunk can't be moved or deleted by hand. The checker can't model wall bounces: it warns at each wall gate and next to hand-placed trunks, and they are tested by playing.

Recommended plan (owner-editable; **Recommended**, the numbers are the owner's to change):

| Tier | Platforms | Manual | Auto | Introduces |
|---|---|---|---|---|
| Starting | 1–100 | 1–20 | 21–100 | standard; gates and trunks from #20; leaves #30, sideways movers #60, mushrooms #90 |
| Lower | 101–300 | 101–115 | 116–300 | up-and-down movers #150, mushrooms on movers #250 |
| Mid | 301–600 | 301–315 | 316–600 | (everything; hops a little taller and narrower every 100) |
| High | 601–999 | 601–620 | 621–999 | (as Mid) |
| Peak | 1000+ | — | endless, random each run | everything mixed |

Types unlock by floor number, the same in every world (owner, 2026-10-23, replacing the per-tier type weights in world.json).

Generated platforms follow the placement rules (owner, 2026-10-23: the random run's rules, below, for every generated climb: auto ranges, manual drafts and the Peak):
- Auto ranges get the whole set: the comfortable backbone where a normal jump never skips a floor, readable spacing, gates (momentum, skill, double jump, the three wall-bounce layouts) after a wide runway, the ramp every 100 floors, a breather every 50, and types unlocking with height. Every platform type is generated, trunks, up-and-down movers and mushrooms on movers included.
- A manual range's first draft is backbone hops only (no gates, no trunks), so the owner starts from something readable.
- Saved climbs are played by every pet, so their skill and double-jump gates are sized for the weakest skill (today Boba's carrot, a fresh normal jump of about 199 px from where she places it; Nitro Pounce, about 148 px, until 2026-10-25); Choco makes them more easily. Climbs saved before the carrot keep their gates, which are now easier. The Peak, generated during the run, fits the pet being played.
- A gate platform is marked in the climb file (`gate`), and the checker checks the hop onto it with the help it allows.
- The rules count floors as if every earlier tier had its default size, so adding or deleting a hand-made platform doesn't move the breathers and ramp of the tiers after it. Each range keeps its own random stream, and no gate lands on the last floor of a range that another follows.

Outside gates, every hop is a normal jump (no momentum), so a climb can be climbed at walking speed until a gate. Momentum jumps (§5) go higher and farther, and may skip platforms on purpose; the checker doesn't flag that.

Level rules found in testing (the generator follows them; the checker reports them):
- Mushrooms are jump-through (§7.2), and their caps count as surfaces a hop's arc can catch, so they are kept out of hop arcs like any platform.
- Store platforms (owner, 2026-10-25: on every multiple of a tier's share; it was every 200 floors from 2026-10-24, and one opening each tier before): with 1000 platforms #200, #400, #600, #800, #1000, then #1200 … in the endless part, generated during the run. They are plain, wide standard platforms with no treats on them. A climb saved before (the old plan) and the random run keep a store every 200 floors.
- No mover right after a leaf or another mover. The pet would have to wait for the mover to come into reach, and a leaf collapses about 1 s after landing. A leaf followed by a mover that is out of reach anywhere along its path is a checker error.
- No two mushrooms in a row. After a mushroom, the launch target is a short step from the cap toward the side with more room, and the floors after it keep heading that way, clear of the launch's tall arc (found in testing: otherwise the floor after the target could find no room).
- Floors keep out of trunks, and out from under them by a jump plus the pet's height, so a jump never hits a trunk's underside.
- Trunks in the way (owner, 2026-10-22): the checker warns when a trunk's solid body overlaps the space a reachable hop sweeps (across: from the take-off's centre to the target's, plus half a body; up: from just above the take-off to the head at the peak). The box is deliberately cautious: it flags a trunk a straight jump from any part of the take-off could reach, even when the usual hop direction would miss it.

The placement rules' values (rises, widths, sideways steps, unlock floors, gate rates, wall layouts) are in `placementConfig.ts`, shared by every world (described in `TECH_STACK.md`); those values are tuning.

Random run (dev room, owner, 2026-10-23): where the placement rules were made and are still tuned. Because there were no agreed placement rules yet, a dev-only run builds a random climb to test random generation, after how Icy Tower and Doodle Jump stay playable (owner's request; neither developer published its algorithm, so this follows fan wikis and clone write-ups). Opened with `?random` (see `TECH_STACK.md`); a new layout every run, nothing saved.
- A comfortable backbone: most hops are easy normal jumps, and floors sit close enough that a momentum jump can skip one or two, so combos have room. Widths, positions and steps are random.
- A normal jump never skips a floor (owner, 2026-10-23: floors placed too tight made the floor count unfair): no platform sits where a recent normal hop could land on it, so only momentum, mushroom launches and help climb several floors at once.
- **Floor gaps** (owner, 2026-10-28; tuning values `PLACEMENT.rules.gaps`), from #n to #n+2, vertical:
  - **Normal: 280–293 px.** The backbone: each hop is then about 140–147 px, under a normal jump's 199 px, so a normal jump can never reach the floor after next. A single full-momentum jump (≈298 px) only just clears it and chained momentum jumps (≈348–398 px) clear it comfortably, so skipping a floor still takes momentum. The floor right after a gate first gets back into the band, and an up-and-down mover or a mushroom one or two floors back can push a floor above it (the next floor clears the mover's peak or the launch's arc): about 95% of backbone floors are in the band. Without Normal a stage keeps the older spacing (each hop 110–160 px, so #n to #n+2 220–320 px).
  - **Double jump: 300–460 px**, and **Skill: 400–500 px**: now and then (owner: "normal + occasional"), at the gates' rate (about 1 hop in 12, never back to back, after a wide runway), a gap whose target is that far above the floor before its runway. It is out of a normal jump's reach from the runway and within the help's (a double jump alone; the weakest pet's skill). Unlike the double-jump gates before, these may also be made with full momentum, or the skill (the owner's bands overlap those reaches).
  - **The combinations** (owner, 2026-10-28, "new toggles, own gaps"): **Normal + double jump: 345–475 px**, needing a jump and a double jump; **Normal + skill: 310–510 px**, a jump and the skill; **Normal + double jump + skill: 420–715 px**, all three. Each is an occasional gap of its own, out of a normal jump's reach and within its help's; a stage's help gaps share the gates' rate, picked at random among those turned on (the double-jump ones keep the double-jump gates' spacing). Measured with the pets' reach: Normal + skill comes up to about 470 (Boba) / 490 (Choco) px and Normal + double jump + skill up to about 670 / 690 px; higher is past a comfortable jump for them, so those parts of the bands aren't made (saved climbs use the weakest pet's reach).
  - Momentum gates and wall-bounce gates stay as they were, in every stage (wall-bounce gates where the stage lists wallbounce) (owner, 2026-10-28: "keep both").
  - Saved climbs keep their floors until Generate is pressed for them; the endless Peak and a run without a saved climb follow the rule at once.
- Readable spacing (owner's notes from a played run, 2026-10-23): floors zig-zag across the screen instead of sticking to a wall; a floor straight above the last one is far enough up that the pet isn't squeezed under it; the floor after a store never sits above the store (its stall would hide it); and the next floor is spaced from a mover's highest point and kept out of a sideways mover's sweep.
- Occasional gates that need help: a momentum jump, the pet's skill, or (rarely) a double jump. The platform before a gate is a wide plain runway. Gates never come back to back and none come before floor 20; a double-jump gate only comes once the player could have earned one. Each gate is reachable with exactly the help it allows, and not without it.
- A ramp: every 100 floors platforms get a little narrower and hops a little taller, to a limit; every 50th floor is a wide breather. Platform types phase in with height (standard, then leaves, sideways movers, mushrooms, up-and-down movers, mushrooms on movers). A store comes every 200 floors.
- The first version (2026-10-23, every kind equally likely, about half the hops needing help) was too punishing (owner) and was replaced the same day.
- **Wall-bounce gates since 2026-10-28** (owner: "logic for generating the wallbounce"; they replace the three layouts below in every generated climb, the Peak and the random run):
  - The trunk is always on a side, against the world's left or right edge, its straight face into the playable area (chosen by its side, "the face must be auto"). Its height is random within the world's **Generated size** (world editor, Wallbounce entry; The Sprout Trail 320–560 px, temporary) and a random 0–50% (temporary) of its solid width is buried in the edge, so how far it stands into the playable area differs.
  - A **launch platform** before it: the trunk's bottom **85–245 px** above the launch platform's top, its face **217–352 px** across from the launch platform's near end. A **receiver platform** after it: its top **290–405 px** above the trunk's bottom, its near end **211–311 px** out from the face (owner, measured the way Shift + click shows them; owner: "the placement of the wallbounce is at random but must always have a launch platform and a receiver platform"). The receiver is out of a normal or momentum jump's reach from the launch platform, so the trunk is the way.
  - The jump onto the trunk is a mix (owner: "consider the normal jump, skill, combinations for better challenge"): a normal jump, or one that needs help, picked at random among the stage's help gaps that are on (double jump, skill, the combinations); with help, the trunk is out of a normal jump's reach from the launch platform (the jump model: the body reaching the face with its head at least 40 px past the trunk's bottom and its feet below the top; tested by playing). If that help can't be fitted, a normal jump.
  - The jump model can't follow the bounce itself; the receiver's gaps are the owner's measurements.
  - **Every stage gets one** (owner, 2026-10-28: "ensure each stage generates a wall bounce as its additional fun or challenge or flexibility"): if none has come by a stage's middle, the next gate is a wall-bounce gate; the endless stage gets one at least every 150 floors (temporary). Only where the stage lists wallbounce.
  - **A count per stage, both sides** (owner, 2026-10-28: "more frequently per stage both sides", "Set per climb"): a stage with a Wallbounces count in the Generate table gets exactly that many, evenly spread (the n-th of N due at the stage's (n − ½)/N), alternating left and right; the chance-made wall gates are off there, so the count is the number. The stage table's default is one per 50 floors, at least 2 (temporary).
  - **Never a gate-like pair** (owner, 2026-10-28: remove "a gate-like wallbounce", a floor between two trunks): two trunks never face each other across the playable area at overlapping heights (150 px apart at least). The saved climbs made before 2026-10-28 still hold the old layouts (free-standing trunks and two-trunk shafts) until Generate is pressed for them.
- The earlier wall-bounce gates, the owner's three layouts (2026-10-23 to 2026-10-28; the first version, a trunk right beside the runway, was grabbed too low to help or skipped with a momentum jump):
  - **Wide gap:** a free-standing trunk out across a wide gap from the runway. Run and jump at it, grab it near the top of the jump, and bounce back up onto the floor that hangs above the gap.
  - **Side (parkour):** the same with the trunk against the screen's edge.
  - **Double side (ninja):** two facing trunks above the runway; jump up between them and bounce from side to side, two or three times, onto the floor at the top.
  - The gate floor is out of reach of a normal or momentum jump, so the trunk is the way (or the skill and a double jump). Later floors are kept out of a trunk's way.
- Notes for tuning (owner, 2026-10-23): floor numbers show on every platform, and a Notes button (or N) pauses the run to write a note about the floors in view ("#10 #11 too close"). "Copy report" copies the run's seed and settings, the floors reached with their positions, and the notes, to hand back for tuning; the last run's report survives a retry.

Level layout principles:
- Keep the next landing surface visually readable.
- Use gaps that are possible to clear with the current movement capabilities.
- Introduce one new traversal challenge at a time.
- Avoid requiring precise jumps before the controls are tuned.
- Use background changes to communicate climbing progress without relying on background artwork for collision.
- Special platforms must be visually distinguishable from standard platforms.
- Because platforms are one-way (§7), a jump lands on any of them the pet's feet rise above. Keep platforms out of the space one jump height above a hop's path, unless landing there is intended. Otherwise hops skip ahead and the climb becomes easier than designed.

### Camera (**Confirmed**, 2026-10-21)

- Vertical smooth follow, with the pet in the lower part of the screen so the platforms above stay visible, and no sideways scrolling.
- During a run the camera only goes up. It follows the pet upward and never scrolls back down, so falling below the bottom edge ends the run. (The dev test rooms follow the pet both ways.)
- Framing and smoothing values are tuning.

## 7. Platform Types

All platform images are visual assets. Collision geometry, motion, timers, and gameplay effects must be implemented separately in game logic. Do not derive collision from background artwork.

Platform roles stay distinct:
- Standard: predictable, reliable landing surface.
- Bouncy: launches the pet higher for exciting vertical progress.
- Moving: adds timing and positioning challenges.
- Temporary: light urgency without being excessively punishing.
- Wall-bounce: a special vertical movement mechanic; its sides are for grabbing, not walking (its top can be stood on).
- Store: a standard platform with a shop stall, where treats buy refills.

The current temporary behaviour and values of each type are in `TECH_STACK.md`, "Platforms as built".

### 7.1 Standard platform

**Asset (World 1):** `assets/world/the-sprout-trail/platform/platform-standard.png`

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

### 7.2 Bouncy mushroom platform

**Asset (World 1):** `assets/world/the-sprout-trail/platform/platform-bouncy.png`

Purpose: Launch the pet higher and/or farther than a standard jump.

Visual identity:
- Broad, rounded coral-pink mushroom cap.
- Warm cream-colored stem.
- Soft pastel highlights and subtle peach shading beneath the cap.
- Toy-like 3D finish consistent with World 1.

Animation: six frames showing a springy squash-and-stretch sequence (layout verified; `ASSET_INVENTORY.md`):
1. Resting at normal height.
2. Initial compression.
3. Deep compression.
4. Maximum squash.
5. Rebound.
6. Return to the resting shape, so the animation settles back into idle.

Behavior:
- Detect a valid landing on the mushroom.
- Trigger the bounce effect and play the compression/rebound animation.
- Apply a stronger upward impulse than a normal jump. Any additional horizontal impulse should be an explicit, tunable design decision (**Open**; temporary: none).
- Prevent repeated bounce triggers while the pet remains in contact with the platform.
- Keep collision and bounce timing in game logic; animation alone must not determine the physics.
- Tune bounce strength and animation timing through playtesting.

Placement and collision (**Confirmed**, 2026-10-21; revised 2026-10-22):
- Bouncy mushrooms only appear on top of standard or moving platforms, or side anchors (owner, 2026-10-28; by hand and generated), never on their own. On a moving platform, the mushroom moves with it.
- A mushroom is scaled down to suit its host platform (temporary: cap width = half the host's walkable width), unless it was resized in the World Builder (owner, 2026-10-28: "make the bounce platform size resizeable from the preview"): then its own cap width, 40–400 px, its height growing with it (climb `mushroom.width`).
- The mushroom is **jump-through** like every platform (owner, 2026-10-22). It was solid at first, but a solid mushroom stopped jumps from the platform below dead ("bumping the head"). Only its top collides: the pet passes through it from below and from the sides, and lands on it from above.

### 7.3 Moving platform

**Asset (World 1):** `assets/world/the-sprout-trail/platform/platform-moving.png`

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

### 7.4 Temporary leaf platform

**Asset (World 1):** `assets/world/the-sprout-trail/platform/platform-temporary.png`

Purpose: A temporary support surface that gives the player a short window to move or jump away before it collapses.

Visual identity:
- Broad, elongated mint-green leaf.
- Soft pastel-green highlights and a subtle central vein.
- Rounded edges and a friendly, natural silhouette.
- The resting pose must provide a broad, nearly horizontal landing surface.

Animation: six sequential frames (layout verified; `ASSET_INVENTORY.md`):
1. **Resting:** leaf is flat and stable.
2. **Initial bend:** leaf dips slightly after landing.
3. **Warning shake:** leaf begins wobbling to one side.
4. **Intense shake:** leaf wobbles in the opposite direction and signals imminent collapse.
5. **Collapse:** leaf bends downward and folds inward.
6. **Disappearing:** leaf folds down to a small final pose before vanishing.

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

States: `AVAILABLE → BENDING → WARNING_SHAKE → COLLAPSING → GONE`. A new run builds every leaf fresh in `AVAILABLE`; there is no `GONE → AVAILABLE` transition within a run.

### 7.5 Wall-bounce surface

**Asset (World 1):** `assets/world/the-sprout-trail/platform/platform-wallbounce.png`

Purpose: A designated vertical surface the pet can bounce off to redirect movement and continue climbing.

Visual identity:
- Tree trunk/root wall with cocoa-brown bark and moss.
- Clear vertical collision boundary.
- Visually consistent with the Sprout Trail environment.

Input behaviour (**Confirmed**, 2026-10-21):
- When the airborne pet touches the wall, it first holds onto it.
- It then slides down gradually.
- Pressing JUMP while holding or sliding bounces it off the wall.
- Unintended repeated bounces from a single continuous contact must not happen.

Collision (**Confirmed**, 2026-10-21): solid. Jump-through applies to platforms only, and the wall is a vertical surface, not a platform. Its bounce faces must stay solid for the pet to grab them.

Both sides and the top (**Confirmed**, 2026-10-21, following the genre conventions the owner asked about: anything that looks grabbable works from either side, and anything that looks solid can be stood on):
- Both sides of a trunk are bounce faces.
- The pet can land and stand on a trunk's top. The trunk is solid, so the top behaves like a platform top; it can only be reached from above.

Wall-hold artwork (**Confirmed**, 2026-10-21): the `-wallgrab` sheets. The pet faces the wall, mirrored when the wall is on its left. Frames 1 → 4 (leap, reach, paws hit the wall, pressed flat) play from the moment of contact, quickly (owner, 2026-10-27: at 12 fps the clinging pose came a third of a second late and read as lag; now 30 fps, temporary), and 4 holds while hanging and sliding. The push-off frames after a bounce are **Open** (temporary: 5 → 6 once, facing away from the wall).

Momentum on walls: see §5.

Two facing trunks form a climbable shaft: the pet can't re-grab the same wall before landing, but can grab the other one, so bouncing back and forth climbs.

**Open:** hold time, slide speed, bounce strength, and cooldown (tuning).

### 7.6 Store platform (**Confirmed**, owner, 2026-10-23)

**Asset (World 1):** `assets/world/the-sprout-trail/platform/platform-store.png`

Purpose: a safe stop where the player spends treats on mana and double jumps.

Behaviour:
- A static standard platform: same landing, one-way collision and standing as §7.1. The stall on it is decoration; it has no body.
- The stall opens (and lights) while the pet stands on the platform, and closes when it leaves.
- While the pet is grounded on it, `SHOP` appears. The store opens only when the player taps it (or presses Down / S), never just by landing.
- The run pauses while the store is open. Closing it resumes exactly where the pet stood; a press made while it was open, or the tap that closed it, never fires a jump or a skill.
- Placement: §6 (on every multiple of a tier's share, the endless part included; the owner can add more anywhere).

The store panel:
- The world's store title (The Sprout Trail: "Sprout Trail Shop"), the treat balance, mana against its max, and double jumps with charges against the tier's capacity.
- One card per item with its icon, price and what it restores, and a BUY button; CLOSE.
- Items: a mana refill, a double jump, and an ultimate charge (owner, 2026-10-25: +25 of the meter's 75, for 25 treats; it can only be bought while the meter is charging, up to full, so it is `FULL` while the ultimate is ready, running or the pet is exhausted; the card shows the pet's ultimate icon). The double jump is sold whole (owner, 2026-10-23: "15 treats = 1 double jump"), not as charges; charges already earned towards the next one are kept. A purchase takes the price once and adds up to the item's amount, never past capacity (charges beyond the cap are dropped). An item can't be bought without enough treats (its price turns red) or when there is no room (`FULL`). A double tap buys once.
- A World Generator test-play buys with a copy of the balance; the saved balance is untouched.

**Temporary** (world.json `store`, `runConfig.ts`): mana refill 10 treats for +50 mana; double jump 15 treats for +1 double jump; ultimate charge 25 treats for +25 charge (the owner's values). The full price is paid even when the capacity cuts the restore short; the card shows what it will actually add. Panel and SHOP look and wording.

Art: the sheet is one long platform with six stalls standing on it (closed → opening → open → lit → closing → closed), not six self-contained frames (`ASSET_INVENTORY.md`). The game cuts the stalls only and stands them on the standard platform art.

### 7.7 Side anchor platform (**Confirmed**, owner, 2026-10-26)

**Asset (World 1):** `assets/world/the-sprout-trail/platform/platform-side-anchor.png`

- A branch growing from the left or right edge of the screen (the art mirrored for the right): a plain standard platform for landing, one-way collision and standing (§7.1), its bare end flush with the edge.
- Landing on it may shake something loose: a falling leaf, a floating mote (each restores mana when touched, §8), or a little ultimate charge (+10, a glowing orb with the pet's ultimate icon that floats up to be caught). With nothing, "nothing here" shows under the platform and fades after 2 s. Once per landing.
- **Temporary** chances (`SIDE_ANCHOR`, configurable): leaf 30%, mote 25%, ultimate charge 10% (owner: "just 10%, configurable"), else nothing.
- Placed by hand (the toolbox's Side anchor goes to the nearer edge), and **generated** since 2026-10-28 (owner: "yes", the generator places side anchors, some with a bounce): an ordinary backbone floor that is a side anchor, flush with the edge nearer where the zig-zag puts it, from #40 (weight 0.5 against standard's 4), with a bounce from #120 (weight 0.25) (temporary); never falling or fading, never a wall pusher's platform. A stage's Platforms list names it (`side-anchor`); The Sprout Trail's five stages list it. About 70 per 999 floors, about 20 of them with a bounce.
- **On a wallbounce** (owner, 2026-10-28: "make the side anchor platform anchorable to wall bounce too"): a side anchor at a wallbounce's height on its side grows from the trunk's face instead of the edge, and follows the face when the trunk is moved, resized or removed (back to the edge). It can carry a bounce (owner, the same day), by hand or generated (above). Generated side anchors grow from the edge only: the generator keeps floors out of a trunk's way, so none grows from a generated trunk.

## 8. World 1 — The Sprout Trail

World 1 is a cute pastel forest that rises around a giant magical tree and gradually transitions into a cloud-filled peak.

### Background tiers — use this exact progression

Art: `assets/world/the-sprout-trail/background/`.

1. **Starting — The Starting Tree** (`background-starting.jpg`): base of the giant magical tree, visible roots, distant rounded trees, hills, blue sky, and clouds.
2. **Lower — The Lower Canopy** (`background-lower.jpg`): elevated view through lower branches, rounded treetops, and more visible sky.
3. **Mid — The High Canopy** (`background-mid.jpg`): above most treetops, with a broad sea of rounded green treetops far below, distant hills, and open sky.
4. **Higher — The Cloudline** (`background-higher.jpg`): clouds dominate while the forest fades away.
5. **Peak — The Vinebound Peak** (`background-peak.jpg`): fluffy clouds and long twisting green vines crawling through/across the clouds, with small rounded leaves, powder-blue sky, and warm soft light. **No trees, tree trunks, branches, forest, hills, or ground.** Vines are decorative background elements only, not interactive platforms.

Background rules:
- Blend or transition between tiers gradually as the player climbs.
- Use parallax scrolling where appropriate.
- Keep gameplay platforms and collision geometry separate from backgrounds.
- Background art must not be treated as a collision map.
- Reuse each tier across multiple sections rather than creating a unique image for every screen.
- Transition thresholds, scroll speeds, and blend duration are implementation tuning values.

Tier progression (**Confirmed**, 2026-10-21; by platform number since 2026-10-22):
- Tiers follow the platform number the pet last stood on (§2), never screen coordinates. Jumps in place don't move them.
- Ranges are set per climb in the World Generator's stage table (since 2026-10-27); The Sprout Trail's saved climbs use Starting Tree 1–100, Lower Canopy 101–300, High Canopy 301–600, Cloudline 601–999, Vinebound Peak 1000+, endless. A run without a saved climb, and the random run, give each stage 200 floors. The order never changes.
- Blending toward the next tier begins before its boundary, so changes are gradual.
- Parallax and visual continuity are kept through transitions.
- No rapid switching when the pet moves up and down near a boundary (hysteresis).
- Progression should feel rewarding, with Cloudline and Vinebound Peak increasingly special. Today that is only their length (the longest stretches); any extra visual effect (e.g. lighting or sparkle) would be a new feature needing approval.
- Backgrounds stay decorative and never affect collision or physics.

### Visual sub-stages (**Confirmed**, owner, 2026-10-24)

Inside the five tiers the look changes about every 100 floors, so climbing feels different more often. Each sub-stage tints the platforms and the backgrounds with a soft pastel (The Sprout Trail: natural, warm sunlit, fresh mint, blossom pink, morning blue, golden, lavender, icy sky, apricot dusk, dewy green; the Peak cycles sun, lavender and icy sky every 100 floors). Platforms take the tint of their own floor and the backgrounds ease toward the floor you stand on, and neighbouring stages blend over the last 20 floors, so changes are gradual. Tints only: no new art (foliage or material changes would need art), and never any effect on physics, input, collision or reachability. The stages are content (world.json `stages`); values **Temporary**.

### High-floor progression (**Confirmed**, owner, 2026-10-24; all four phases built)

The owner's high-floor spec, with the owner's answers to the open points (all ten recommendations accepted). Built in phases: A (sub-stages and the "floors to best" badge, above) is done; B, C and D follow, each tested before the next.

- **B. Falling platforms from #100:** a platform that shakes after you land, then drops away; the warning shortens with height (temporary: 1.2 s at #100 to 0.6 s by #1000) and they grow more frequent, never every platform. Until art exists they look like the standard platform with drawn cracks and a dusty tint, so they read differently before you land. The level rules treat them like leaves (no mover right after, never a gate's runway).
- **B. Fading platforms from #500:** platforms that fade out and back in on a timer (temporary: 2.4 s there, 1.2 s gone), with a flicker before fading; collision exists only while they are visibly there; they fade even while you stand on them (landing in time is the challenge). A 10% chance per eligible platform at #500, rising gently. The rules keep a safe platform to wait on before one, and a way off within its visible window.
- Falling and fading platforms are a `behavior` on a plain standard platform (never a store, mover, mushroom platform or gate). The generator gives them out in every generated climb, the endless Peak and the random run; in a manual range the World Generator's Behaviour choice sets one by hand. The checker flags a fading platform right after a leaf or another falling or fading one, and a mover right after any of them.
- **B. The collapse wave from #300** (owner, 2026-10-24; inspired by Icy Castle, where the platforms behind you gradually fall): once you are past #300, the platforms below you collapse like overlapping dominoes, in floor order. Each gives a quick shake, then drops away, slowly at first and faster as it falls; the next starts while the one before is still falling, so several fall at once (owner, the same day: "overlapping dominoes"; then "forgiving from 300", so the drop starts gentle there). A falling platform doesn't fade: it falls at full colour and is destroyed once it leaves the screen. Only platforms on screen collapse (the rest are already gone), up to and including the one you stand on (owner, 2026-10-24: at first the wave stopped under you, which the owner found a bug). Your platform waits a short grace after you land (temporary: 0.8 s at #300, shrinking to 0.3 s by #2000), then shakes and drops, so you have to keep moving. A store platform is the exception: it doesn't shake while you stand on it, so you can shop (the run pauses while the shop is open), but only for 6 s of standing (temporary), so nobody stays there for good; once you leave it, it goes in turn and the chain carries on. Whatever stands on a platform (its mushroom, store stall, a mover) goes with it; trunks stay. A mushroom on a sinking platform still launches (owner, 2026-10-27; it used to stop bouncing). A sinking platform still holds the pet (owner, 2026-10-24: at first it dropped out from under it): it can stand on it, ride it down and jump off it, until it leaves the screen. The higher the floor, the shorter the shake, the faster the drop and the sooner the next starts (temporary, made much slower at the owner's request the same day: at #300 a 0.6 s shake, then a slow sink of about 90 px in the first 1.4 s, about 4 s to leave the screen, one platform every 0.7 s; at #1000 a 0.3 s shake, about 2 s to leave the screen, one every 0.3 s; at #2000 and after one every 0.15 s), so the crumbling closes in on your heels as you climb. It pauses with the run. Every jump ahead is unchanged, so the placement rules and the checker don't change.
- **Placed dangers** (owner, 2026-10-28; replaces the storm's own timer from #800, the storm ranges and the bee ranges: "Replace them"): every danger waits idle by a platform (the storm cloud as a small bobbing cloud, a bee hovering, the pusher's base in its wall with the arm in) and does nothing until its trigger fires (§6, Dangers placed like platforms: time visible, passed through, platform touched, collision): "once triggered only will play its animation to strike or chase". Then each does what it does (owner: "it depends on the behavior of the danger … the knocker/pusher repeats its action"): the **storm cloud** gathers over its platform, warns and strikes once, leaving its trap (below); the **bees** leave their spot and chase the pet once (below); the **wall pusher** starts its cycle and repeats it for good (below). A danger fires once per run; a pusher that scrolls out of view and back keeps its rhythm. **Generated** (owner: "include them as well in the generation as randomly placed"): where a stage lists them, a wall pusher where one fits (as below), else a storm cloud or bees by a plain platform whose take-off can be waited on, by chance (temporary: 6% and 5% per such platform, at least 6 floors apart; the storm from #800 by the usual rule, the bees only where listed), each with a random side and a trigger by weights (temporary; "seconds visible" 1–3 s). Measured (test physics, The Sprout Trail's lists, seeds 1 / 77 / 2026): 4 / 1 / 2 storm clouds in floors 800–999; the endless Peak, checked in the browser, made 6 dangers in its first chunk (2 storm clouds, 4 pushers).
- **C. The storm cloud from #800** (art: `ambient/punisher.png`; since 2026-10-28 it comes only when a placed cloud's trigger fires, above): it comes back again and again. After a random wait (temporary 12–25 s) it appears over a platform at least two floors ahead, marks it, and after a warning (temporary 1.5 s) strikes, leaving a trap on that platform that shows plainly (a dark storm tint and crackle) and wears off after about 5 s; you can wait it out or skip past it. **Hold:** 1.5 s with no moving, jumping or skill. **Lightning:** −20 mana (never below 0) and a 1 s freeze that keeps momentum and the combo. Both pause the combo's window. Each trap triggers once; the cloud never targets a platform whose take-off is a leaf, a falling or fading platform, a store or a gate.
  - As built (phase C; look **Temporary**): the cloud only targets a plain platform (also no mover or mushroom platform) whose cloud would show on screen; when none fits it tries again 2 s later. It hangs just above the platform it marks, with rain falling from it onto that platform, which pulses a stormy grey. It strikes with its lightning pose and drifts away; the trap is the platform tinted dark with sparks crackling along its top and a label, `HOLD` (pale blue) or `ZAP` (yellow), so the player knows which it is. Caught, the pet is tinted (blue for a Hold, a yellow flicker for Lightning) and `HELD!` or `ZAP! -20 mana` pops above it. Hold and Lightning are equally likely. The storm pauses with the run, and every world can have one (world.json `storm`; a world without it has no storm).
- **D. Wall pushers from #1000** (since 2026-10-28 a pusher's arm stays in until its trigger fires, then cycles for good; art: `platform/platform-pusher-blocker.png`, the arm; the wall base is still to come): an arm slides out from the left or right screen edge and back on a cycle (temporary: out over 0.5 s, holds 1.2 s, back over 0.5 s, waits 1.5–2.5 s), pushing the pet away with a fixed, gentle force; its top can't be stood on. The level rules place it like a gate: the hop beside it works with the arm retracted, from a platform outside its reach where you can wait.
  - As built (phase D; values and look **Temporary**): a pusher guards one platform near a wall. Its arm comes out at the height of the pet's body standing there and reaches just past the platform's far edge, so landing or standing there while it is out pushes the pet off, away from the wall (at a steady 380 px/s). The take-off below is never a leaf, a falling or fading platform, and neither it, the platform above nor any trunk is in the arm's way. About one in three plain platforms near a wall gets one, at least 5 floors apart, never a store, gate, mover, mushroom platform, falling or fading platform, nor a gate's runway. Saved climbs end at #999, so pushers appear in the endless Peak (and the random run past #999). The base is a stone block drawn in code until the owner's base art arrives (world.json `pusher.base` then replaces it with no code change). The arm pauses with the run.
- **From #800, more mixed challenges:** leaves, movers, wall-bounce routes, falling and fading platforms grow in share by per-floor curves, not all at once.
- **Storm ranges** (owner, 2026-10-26; removed 2026-10-28, replaced by placed dangers): a climb could set where the storm came.
- **Chaser bees** (owner, 2026-10-26; art: `ambient/ambient-bee.png`; placed by platforms since 2026-10-28, above): when its trigger fires, the bee leaves its spot and chases the pet, faster the higher the floor. A bee that catches it **stings**: a 1 s freeze and −15 mana (never below 0), then it flies off. It gives up after a while. They pause with the run. **Temporary** values (`CHASER`): 150 px/s plus 0.12 px/s per floor up to 340, 9 s each. (Before 2026-10-28 they flew in from off screen every 3.5–7 s inside a climb's chaser ranges, at most 2 at once.)
- "Respawn" in the spec means a retry (falling ends the run); "pause" means the store or notes being open.

### Ambient objects and effects (**Confirmed**, owner, 2026-10-22)

The owner added ambient and effect sprite sheets and specified how they behave. Art: `assets/world/the-sprout-trail/ambient/` and `effects/`. Measured frames and mismatches with the prompts are in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md) ("Ambient and effects", discrepancies 12–16).

Ambient objects, The Sprout Trail only (a world.json may leave any effect out):
- Leaves (`falling.png`) drift down into view from above now and then. Pollen motes (`floating.png`) rise from near the bottom of the screen.
- Spawn places and timing vary, and nothing spawns near the pet.
- They are removed once they leave the view.
- When one touches the pet, it is thrown (owner, 2026-10-22: it should react like a real object, not vanish). It flies off away from where the pet hit it, carried further by the pet's own speed, while its reaction animation (`falling-collide.png`, `floating-collide.png`) plays.
  - A leaf spins with its sideways speed, slows in the air, falls back under gravity, then sways and straightens like a free leaf until it leaves the screen.
  - A mote, which is light, drifts on along its throw while it bursts into sparkles, then fades.
- No physics bodies, never platforms, no damage or knockback. One gameplay effect (owner, 2026-10-23): each leaf or mote the pet touches restores mana (§3, "Mana"): +3 for a falling leaf, +2 for a floating mote (owner), shown as a small `+n mana` where it was hit. Each object counts once; at full mana nothing is added.
- They pause with the run (game over freezes them) and are rebuilt with each new run.

Pet effects, for any pet (they read the shared body and movement state, not the art):
- Grounded and standing still, airborne, or holding a wall: no dust.
- Grounded and walking: small puffs (`walking.png`) behind the feet.
- Grounded and running: directional plumes (`running.png`) trailing behind, mirrored when running left. Running means momentum at or above the momentum-jump line (§5; temporary, reusing that rule).
- Puffs are spaced by distance travelled, not every frame. Walking and running dust never mix.
- Landing: a soft puff (`landing.png`). If the air time began with a momentum jump, the bigger burst (`landing-multiplier.png`) plays instead, never both. No new multiplier rule was added: it uses the existing momentum jump.
- Jumping (playtest feedback, 2026-10-23: "add dust trail from the jump"): a smaller landing puff where the feet leave the ground on every jump.
- Jump dust trail (round 4, the owner: "keep the dust trail, don't use the floater"; it replaced round 3's pollen motes and round 2's Icy Tower-like stars, Icy Tower being only the reference for a trail that follows the whole jump): on a momentum jump, and on any jump during a combo, little dust puffs (the world's walking-dust art, playing its own puff animation) stream out behind the pet's feet along its whole flight, drifting back and up a little, shrinking and fading. During a combo they take a gentle shade of the stage's colour; from mid every few puffs is the bigger landing puff, more often at max. Existing art only.

Layering: platforms → ambient objects → dust and reactions → pet. Dust and reactions stay behind the pet, so they never hide its silhouette.

Known effect on play: in real climbs the pet rarely runs far on the ground between hops, so running plumes almost never show (10 plumes against 698 walking puffs over 2,050 platforms). Whether to change that is **Open** (§14).

Not built: no reduced-motion or performance setting exists, so none is respected. Adding one would be a new feature.

## 9. Art Direction

- Premium toy-like 3D-rendered/chibi look.
- Rounded shapes, smooth materials, soft ambient occlusion, and gentle warm lighting.
- Pastel mint, green, cream, powder blue, and coral pink.
- Strictly readable side-view gameplay composition.
- Strong contrast between interactive surfaces and background decoration.
- Keep the center and lower-middle gameplay area uncluttered in backgrounds.
- Avoid adding unapproved objects, characters, UI, or collectible art.
- The owner's full art direction is in `assets/world/visual-art-direction-asset-style-guide.txt` (added 2026-10-22); follow it for any visual work.

## 10. Opening Experience, Menu, and Selection Screens

The opening experience has distinct concepts. Keep them separate in design and implementation: the **welcome splash**, the **home screen**, and the **selection screens** (pet, then world).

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

**Open:** whether the application overlays anything on the splash. Nothing is approved to be overlaid. (The title is already part of the splash artwork.)

### 10.2 Home screen

**Asset:** `assets/welcome/welcome-home.jpg` (inspected; dimensions and empty interface space are recorded in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md))

Purpose (**Confirmed**): The entry point after the splash, where the player starts the game.

Visual content (**Confirmed**):
- A similar magical environment to the splash, with a giant tree and an unmistakable upward route of platforms.
- Charming pastel forest, rounded branches, floating grassy platforms, soft clouds.
- Inviting, polished composition that leaves enough empty space for interface elements.

Content restrictions (**Confirmed**): The home-screen background contains **absolutely no text**. No title, logo, buttons, characters, or other UI are baked into the image.

Application-rendered elements (**Confirmed**):
- The title is the supplied logo, `assets/logo.png` (owner, 2026-10-22), drawn over the background with its transparency and aspect ratio, never recreated with text. It sits in the image's empty interface space, in the top cloud band, away from the tree that fills the middle of the image.
- The start prompt `TAP TO START` is rendered by the application on top of the background.
- Tapping anywhere starts and leads to the pet-selection screen (2026-10-22).

**Open** (temporary values in `TECH_STACK.md`):
- Logo size and exact position (temporary: top centre, about 66% of the screen width).
- Prompt typography and any animation (temporary: a bold rounded system font with an outline, no animation).
- Exact start-prompt placement (temporary: centred near the bottom, over the foreground grass).

### 10.3 Menu and selection screens

**Confirmed:**
- Pet selection is its own screen in the start flow, between the home screen and the run (2026-10-22). The behaviour in §3 (*Pet selection and persistence*) applies.
- World selection is its own screen after pet selection, always shown (2026-10-22; shown even with one world since 2026-10-24). The behaviour in §1 (*World selection and unlocking*) applies.
- The run's menu (owner, 2026-10-24), below.
- A retry after game over goes straight back into the run without either screen (§2).

**Open:**
- Any menu beyond the run's menu (below): no settings screen, shop menu, credits or other menu features are approved.
- Both screens' wording, look, background, and transitions (temporary, below).

Pet-selection screen (temporary wording and look):
- Title `CHOOSE YOUR PET`; every pet, two per row, with its name; the selected pet plays its selection animation (its `-selection` sheet, owner, 2026-10-26; idle for a pet without one) and the others hold its first pose (owner, 2026-10-27: only the selected one moves).
- Tapping a pet selects it, saves it at once, outlines and enlarges its card, and dims the others.
- START opens world selection, or the run when there is one world.
- The previously chosen pet is already selected when the screen opens; a first-time player sees Choco selected, so START is ready at once. Pressing START saves the pet shown, so a player who keeps Choco is remembered too.
- Background: `welcome-home.jpg` under a soft green shade; no new art was made.

World-selection screen (temporary wording and look):
- Title `CHOOSE YOUR WORLD`, then one card per world in world order, then START.
- A card shows the world's name over its first tier's background, cropped to the card, and `BEST n` once the player has a best there.
- A locked card is greyed, reads what opens it (e.g. "Reach platform 1000 in The Sprout Trail"), and can't be picked.
- Tapping an open world selects and saves it at once, outlined and slightly enlarged; the ATLAS tile opens its atlas climb, the ENDLESS tile its endless climb once the atlas is found (§1; the tiles since 2026-10-27).
- Background: `welcome-home.jpg` under a soft green shade, like pet selection.
- Not built (not approved): a way back to pet selection, a message when a world unlocks during a run.

Do not invent a menu structure or add unapproved menu features. Keep navigation modular so later placement decisions do not require reworking the splash, home screen, or gameplay scene.

### Loading screens (owner, 2026-10-27)

Every screen that has files to load (the splash, home, pet and world selection, the run, the World Builder's live editor) shows a loading screen while they load: LOADING, a bar filling with the progress, and the file being loaded with how many are done ("18 / 37 · aura-max.png"). It goes when the last file is in; a screen whose files are already loaded shows none. Before the game's code itself has started, the page shows "Loading…". Look and wording **Temporary** (`OPENING.loading`).

### 10.4 Screen-flow summary (**Confirmed**)

```text
Welcome splash ──(~2.5 s or tap, then fade)──> Home screen ──(tap anywhere)──> Pet selection ──(pick a pet, START)──> World selection ──(pick an open world, START)──> Gameplay (the selected world)
(World selection is always shown, with a "Coming soon" card for the next world.)

Gameplay ──(fall below the screen)──> Game over ──(ONE MORE STEP!, a tap)──> Gameplay (new run from the base, same world, a climb picked at random)
(No completion: the run is endless, §2.)

Gameplay ──(pause button)──> Menu ──> RESUME (back to the run) | RESTART (a new run, same world) | CHANGE PET (pet selection → world selection → a new run) | WARP WORLD (world selection → a new run) | HOME (the home screen)
```

### 10.5 The run's menu (**Confirmed**, owner, 2026-10-24)

- A pause button in the run's top-right corner (the timer sits left of it) opens the menu; on a keyboard, P or Esc (P only in a World Generator test-play, where Esc opens the World Builder's menu).
- Opening it freezes the game and the run's timer (the store pauses the game but not the timer: the owner's earlier choice). Closing it resumes exactly where the pet was; a press made while it was open never fires a jump or a skill.
- Actions: **Resume**, **Open atlas** (once the world's atlas is found, §1; the book opens over the paused run and the menu comes back when it closes), **Restart** (a new run in the same world and climb type), **Change pet** (pet selection, then world selection, then a new run), **Warp world** (change world: world selection, then a new run), **Home** (the home screen).
- Leaving the run (Restart, Change pet, Warp world, Home) keeps its records, like a game over: the best floor, best combo and longest run reached (treats are already saved as they are collected).
- Switches, saved on the device (an approved exception to §13): **Sound** on/off (mutes all game sound; the game has no sounds yet, so it is ready for when it does), **Screen shake** on/off (the landing impacts' shake), **Tips messages** on/off (the "Out of mana!" and double-jump bubbles; the one-time tutorial tips are not affected), **Floors to best** on/off (the "250 best" bubble), **Controls** right/left (left-handed controls, §4; right-handed by default).
- A World Generator test-play shows only Resume, Restart and the switches (it has no home, pet or world screens).
- Look and wording **Temporary** (`RUN.menu`, `RUN.copy.menu`).

## 11. Asset Inventory

The full list of art, with measured sizes, frame layouts, walkable tops, the welcome images' empty interface space, the §10 content checks, and every mismatch with this document, is in [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md). It covers 38 images: the 20 confirmed complete on 2026-10-21, the two `-wallgrab` sheets added the same day, the logo, ambient and effect sheets added 2026-10-22, and the three item images, the store sheet and the three combo aura sheets added 2026-10-23. `prompts.txt` files with the generation prompts sit in the pet, welcome, and Sprout Trail folders.

Inspect each file before implementation. Do not rename, overwrite, or regenerate artwork without permission.

## 12. MVP Scope and Implementation Order

The original order was: asset audit → core scene, input, movement and standard platforms → camera and the Little Gap → background tiers → wall bounce → mushroom → leaf → moving platforms → tuning and the run loop → opening experience and pet selection. Every step except tuning has been built (see `DEVELOPMENT_PLAN.md`); tuning waits on playtests on a phone (Milestone 11).

Do not build every special mechanic before basic movement feels reliable: tuning and phone testing come before more mechanics.

## 13. Out of Scope Unless Later Approved

- Reward platforms, and collectibles other than treats.
- Upgrades, real-money purchases, or online accounts and sync. (Treats as a saved currency are approved, §2, and the store platform's refills, §7.6; any other shop is not.)
- Multiplayer or online features.
- Interactive cloud vines.
- Any other use of the `tricks` animations beyond the momentum-jump flip (§5).
- Temporary-leaf respawn during a run. (Not needed: every run rebuilds the level; §2.)
- Checkpoints, save systems, or elaborate progression systems until their requirements are defined. (Exceptions, **Confirmed:** locally remembering the selected pet (§3), the selected world and the best platform per world (§1, §2), the treat balance (§2), the best combo and longest run per world (§2), the tutorial tips already shown (§2), the run menu's switches (§10.5), and unlocking worlds in order (§1). Starting a run from a reached tier is Recommended only.)
- Ads, popups, or anything else between game over and the retry.
- Menu screens or features beyond pet and world selection, the in-run store panel and the run's menu (§10.5): a settings screen, a shop menu, credits, etc.
- Text, logos, characters, or UI baked into the home-screen artwork, or added to the welcome splash artwork. (Exception, **Confirmed:** the title logo already in `welcome-splash.jpg` is accepted; see §10.1.)

Approved since the first draft: additional worlds beyond The Sprout Trail (owner, 2026-10-22; §1 "Worlds"), whose art is the owner's to make; treats as a collectible currency, signature pet skills, and the earned double jump (owner, 2026-10-23; §2, §3, §5); mana and the store platform (owner, 2026-10-23; §3, §7.6).

## 14. Decisions Still Open

Current temporary values for every item are in `TECH_STACK.md`.

Run length and difficulty:
- How long a typical run should last, and where a typical player should fall. This decides the size of a climb, its tiers, and the platform that unlocks the next world (§2).
- Placement tuning (`placementConfig.ts`): rises, widths, sideways steps, type unlock floors, gate rates and wall layouts, and how strict "reachable" is; whether a world should get its own values.

Run loop (§2):
- Camera downward allowance and fall-out line.
- Game-over screen layout and wording; tier banner look and timing.
- Anything offered besides retry.
- Recommended, awaiting approval: starting from a reached tier.
- The floor combo's window, display threshold, treat rate, and mid-air turn strength (start, max, and the combo size that reaches it).
- The combo aura's stage thresholds, size, opacity and layering (temporary: behind the platforms), the counter's colours and labels; separated poses for `aura-max` (ASSET_INVENTORY discrepancy 18).

Movement and platforms:
- Movement and jump tuning values; jump buffering (Recommended).
- Momentum tuning: run speed, ramp time, jump boost, chain boost, cap, chain window, keep window, tricks threshold.
- Airborne behaviour with no direction held (temporary: normal jumps and mushroom launches brake; wall bounces keep momentum).
- Wall-bounce hold, slide, strength and cooldown; the push-off frames.
- Bouncy-platform impulse and whether it adds horizontal force.
- Temporary-leaf timer, warning duration, and collision-disable moment.
- Moving-platform paths, speed, and pause behavior.
- Falling and fading platforms: warning and drop times, the fade cycle, how often each appears per floor, and their look until art exists.
- The collapse wave: its start floor, pace by floor, shake and drop, and the grace on the platform stood on.
- The ultimate: the meter (75; +1 a skip of +2 to +4, +10 a skip of +5; since 2026-10-27), its length, the exhaustion's length and strength, the rocket's boost height and look, and the wind, dizzy and icon looks (drawn stand-ins until there is art).

Look and feel:
- Background transition thresholds and parallax speeds.
- Frame timing for every sprite sheet (layouts are measured; `ASSET_INVENTORY.md`).
- Ambient and effect tuning: sizes, frame rates, dust spacing, spawn rates and caps.
- Running dust barely shows in real climbs (§8). Keep it, lower the running line, or puff at a running take-off?
- Whether a distinct walking-dust sheet is coming (`walking.png` is a near-copy of `landing.png`; ASSET_INVENTORY discrepancy 13), and whether the short sheets (`running` 3 poses, `landing-multiplier` 5, `floating-collide` 4) will be completed.

Playtest feedback round 1 (2026-10-23):
- Whether the tips teach enough, their wording, and whether a way to see them again is wanted (it would need a menu).
- Sub-stage tints (strength and colours) and the "floors to best" badge's look.
- Pet size (temporary 10.5%), the jump dust and its trail, the combo finish, the 100-floor banner: look and strength.
- Landing impacts: the dust per tier, the squash, the thump's size and length (a thump moves the whole world, so it needs a phone check).

Treats, skills, and the double jump:
- Store prices and amounts, whether a capped purchase should cost less, and whether anything else should be sold.
- Mana: max, starting amount, skill costs, and whether it should carry between runs.
- Treat placement rates; whether hand-made climbs should place treats in their manual ranges (`climb01` has none there).
- Whether the carrot and Pawquake are balanced against each other; their values (the carrot's size and 2 s).
- Pawquake's effect art and a stomp pose for Choco (temporary: a drawn crack and burst, the midair frames).
- Double jump: starting charges, capacities per tier, reward, the minimum rise.
- Store stall size next to the pet, and the SHOP and panel look.
- Placed dangers (2026-10-28): the idle spots and hit boxes, the generator's chances and spacing, the trigger weights and 1–3 s, a new danger's Platform touched, the idle looks (a small bobbing cloud, a hovering bee); the Wallbounces default (one per 50 floors, at least 2) and their even spread and left–right order.
- The storm cloud: its warning, trap length, Hold and freeze times, mana loss, how often each kind comes, and its look (rain, tints, crackle, labels).
- Wall pushers: the cycle, push speed, how often they come, and the base art (stand-in until it arrives).
- Sound for pickups and skills (no audio system exists).

Round of 2026-10-27:
- The ultimates' reach: 25–30 floors each (Recommended, §3 "Balance"); a hard 30-floor limit; the wind's 0.3 s between dashes; Boba's reach after playtests.
- The landing cut's share (40% kept).

Worlds, atlas and hazards (2026-10-26):
- Whether the best floor and records should also count in atlas climbs (temporary: endless only), and whether finding the atlas should open the next world.
- `bouncy` (the mushroom) is missing from the owner's platform list for world.json; kept for now.
- Only the first falling, floating, punisher and chaser entry plays; what several would do.
- Chaser bee speed, sting, numbers and look; side anchor chances; the atlas book's look and its Story and Characters pages (to come from the owner).

Screens and navigation:
- Logo size and position; prompt typography, animation and placement.
- Pet- and world-selection wording, look, and transitions.
- Anything beyond the run's menu; the menu's look and wording.

Technical:
- Project architecture beyond the confirmed engine (Phaser 3 + TypeScript + Vite; see `TECH_STACK.md`).
- Logical resolution and scaling (temporary: 720 × 1280 with EXPAND).

## 15. Instructions for Development

- Read this document, `TECH_STACK.md`, and `DEVELOPMENT_PLAN.md` before coding.
- Inspect the existing repository and assets before making changes.
- Verify sprite sheet layouts instead of assuming them.
- Separate visuals from physics, collision, timers, and platform state.
- Start with a playable core loop and add special mechanics incrementally.
- Keep tuning values configurable and document meaningful decisions.
- Do not add features outside the agreed MVP or overwrite existing assets.


## Superseded 2026-10-30: combo in the air, cast names, wall re-grab, wall-bounce spread

Replaced by the owner's 2026-10-30 requests (air drain at half speed, cast names fixed and smaller, re-grabbing a wall and resting on it, less predictable wall-bounce gates). The summary's text before:

- §2 Floor combo: "consecutive landings each higher than the one left and than the combo's last floor; value = floors climbed since it began; 1 s (configurable) on the ground to take off again (the clock stops in the air). Same/lower floor, a trunk top, or standing too long ends it."
- §5 Use: "**One per air time** (owner, 2026-10-27); the next after landing on a real platform (not the carrot)."
- §5 Cast names: "a double jump shows **Double jump!**, a skill its name (**Pawquake!**, **Carrot!**) above the pet where cast; it stays in the world, rises, holds, fades (1.2 s), inside the playable width."
- §6 Wallbounces per stage: "exactly that many wall-bounce gates, evenly spread, alternating left/right (left first), where the stage lists wallbounce."
- §6 Wall-bounce gates: "or exactly the stage's Wallbounces count (above), alternating sides; chance-made wall gates are off where a count is set."
- §7.5: "Can't re-grab the same wall before landing, but can grab another."
- §8 Chaser bees: "a sting = 1 s freeze and −15 mana, then it flies off." (the sting also paused the combo window, as every stun did).
- §14 Dangers: "the Wallbounces default (one per 50 floors, ≥ 2), spread and left-first order".

## Superseded 2026-10-30: the collapse wave's start (Falling start / Falling stop lines)

GAME_DESIGN.md §8, before the World Builder's falling lines (Milestone 9z12):

- **Collapse wave from #300** (inspired by Icy Castle): platforms below collapse in order like overlapping dominoes (shake, then sink slowly then faster; several at once), on screen only, up to and including the one stood on after a grace (temporary 0.8 s at #300 → 0.3 s by #2000). A store doesn't shake while stood on, for up to 6 s (temporary). Things on a platform go with it; trunks stay; a sinking mushroom still launches; a sinking platform still holds the pet. Faster with height (temporary: #300 0.6 s shake, ~4 s to leave, one per 0.7 s; #1000 0.3 s, ~2 s, one per 0.3 s; #2000+ one per 0.15 s). Pauses with the run.

## Superseded 2026-10-30: smart platform floors (the ramp, fixed chances, bees only where listed)

Replaced by the owner's 2026-10-30 "Smart Platform Floors Generation" (Milestone 9z13). The summary's text before:

- §6 Stage lists: "Only listed types are generated there (Generate, Range generate, the Peak, the random run); standard floors and stores always come;"
- §6 Floor gaps: "**Normal 280–293 px** (each hop ~140–147 px; a normal jump never reaches #n+2; skipping needs momentum)."
- §6 Placement rules: "**Ramp:** every 100 floors a little narrower and taller (to a limit); every 50th floor a wide breather."
- §8 Placed dangers: "(temporary 6% / 5%, ≥ 6 floors apart; storm from #800 by default, bees only where listed)"
- §14 Run length and difficulty: "placement tuning (rises, widths, steps, unlock floors, gate rates, wall layouts, strictness; per-world values?)."

## Superseded 2026-10-30: the normal gap's easy end (280–293)

The owner reported low floors "still getting the max alternate distance": the smart floors started from the old fixed band. The summary's text before:

- §6 Floor gaps: "**Normal 280–293 px**, growing with the difficulty to **315–330 px** (smart floors, below) (each hop ~140–165 px;"
- §6 Smart platform floors: "As it rises: the normal gap grows 280–293 → 315–330 px (the most a comfortable normal jump allows)"

## Superseded 2026-10-31: playtest round 6 (Milestone 9z14)

- §1 Atlas: "Reaching it ends the climb: the pet celebrates (`-celebration`), the book flies to it, "You obtained The Sprout Trail Atlas!" with OPEN / CLOSE; CLOSE returns to world selection." Look and wording: "(`RUN.atlas`, `RUN.copy.atlas`)".
- §2 Floor combo: "a 1 s window (configurable) to land higher again, draining on the ground and at half speed in the air (owner, 2026-10-30; it can run out mid-air)."
- §5 Charges: "Earned only by a jump from the ground landing on a different, higher platform (tier reward: 1 charge, counted when the feet end ≥ 8 px higher). Nothing else earns them; stores sell them." Use: "holding or sliding on a trunk for 1 s gives the used one back".
- §6 Dangers: "Storm, Bees or Pusher armed, click a platform: the danger waits by it on the side nearer the click (above, left or right end; the pusher only left/right, in that wall). Selected = outlined with a line to its platform; drag to another platform/side; Delete. … New ones start on Platform touched (temporary)."
- §7.5: "Resting 1 s on one gives back a used double jump (§5)."
- §8 Collapse wave: "platforms from a stop line up stay (nothing shows there)."
- §8 Placed dangers: "every danger waits idle by a platform (a small bobbing cloud, a hovering bee, the pusher's base in its wall with the arm in; …)"; "random side and trigger (weights; 1–3 s for Time visible)."
- §8 Wall pushers: "once triggered, an arm slides out of a wall at the standing pet's body height, past the platform's far edge, and back on a cycle"; "The generator places one like a gate: the hop beside works with the arm in, …".
- §14: "Falling lines: the notice's look and timing (temporary 36 px, 1.5 s)."; dangers "the default Platform touched", "the 1 s wall rest"; worlds "the atlas book's look".

## Superseded 2026-10-31: playtest round 7 (Milestone 9z15)

- §14 Technical: "architecture beyond Phaser 3 + TypeScript + Vite; logical resolution (temporary 720 × 1280, EXPAND)."
- §2 Floor combo (before the wall bounce counted): "consecutive landings each higher than the one left and than the combo's last floor; value = floors climbed since it began;"
- §6 Wallbounces (before "anywhere"): "**Wallbounces always on a side** (owner, 2026-10-28): placed against the nearer edge, face into the playable area (automatic), the middle of the world's Generated size tall; dragging across sets how far it's buried (0–80%, temporary); properties side, Buried %, Size. Older free-standing trunks go to a side when edited."; §7.5: "Generated and hand-placed trunks sit against a side (§6)."

## Superseded 2026-11-02: backend API approved

- §2 Treats: "No accounts, sync, real money or other shop."
- §13: "Upgrades, real money, accounts, sync, other shops (treats and store refills are approved)." and "Multiplayer/online; interactive cloud vines; any use of `tricks` beyond the momentum flip."

## Superseded 2026-11-02: before the API's blank country, worlds and retry-safe registering

- §2 Online, Guest: "the owner wants it blank when the locale has none, but the API refuses a blank country, so such a browser stays unregistered until the API accepts it."
- §2 Online, Leaderboards: "The API has no world yet (§14), so with one world there is one Atlas and one Endless board."

## Superseded 2026-11-03: skip chain look, charges, leaderboard tabs

- §2 Skip chains: "same font for all, stronger pop, shake, sparkles, an upward burst (POWER SURGE) and rays (MOMENTUM BURST) by level".
- §5 Charges: "also +2 for outrunning a bee (§8) and +3 for a big jump (§2)"; a landing earned a charge whenever it was higher than its own take-off.
- §10.6: "**Leaderboards:** ENDLESS and ATLAS tabs".

## Superseded 2026-11-03: before sound

- Treats: "No sound (no audio system)."
- Menu: "**Sound** (no sounds yet)"
- Open list, under treats, skills, double jump: "sound (no audio system)."

## Superseded 2026-11-03: loading screen with file status

### Loading screens (owner, 2026-10-27)

Screens with files to load (splash, home, selections, the run, the live editor) show LOADING, a progress bar and the current file ("18 / 37 · aura-max.png"); none when already loaded; "Loading…" before the code starts. Look temporary (`OPENING.loading`).

## Superseded 2026-11-03: out of scope before ads

- Anything between game over and retry.

## Superseded 2026-11-03: NPC spacing

- **Placing them:** at random on each run, on plain standard platforms only, at least 20 platforms apart, the first no earlier than platform 20. Gaps are drawn from 20 to 50 (temporary).

## Superseded 2026-11-04: uploads and the 404 rule

- **403 or 404 on a stored guest** (owner's choice): sending stops for good on that device; play and leaderboards keep working; Profile will say so; no reset.
- **Pictures:** today JPEG, PNG or WebP up to 25 MB, stored as a PNG of at most 512 × 512. To be replaced (owner, 2026-11-04; not built yet): no uploads; each player is assigned a character picture, kept on the account as `profilePictureRef`, nothing in S3, and can then choose from the available ones. Temporary: all six characters' existing art on a background, from content JSON, until the owner's own asset.
On world selection, top corners above the title: left a round avatar button (Profile, the player's picture or a drawn icon) with the username beside it, also opening Profile and cut with "…" before the cup (owner, 2026-11-03), right a round cup button (the selected world's Leaderboards); hidden when the build has no API. The panels are cards over the screen; CLOSE, Esc or a tap on the shade closes them. **Profile:** picture with CHANGE PICTURE, name with SAVE, country saved on change, "n runs waiting to send"; a **My Runs** tab (unsent runs first, then the API's history with Counted / Not counted, LOAD MORE). **Leaderboards:** ATLAS (opens first) and ENDLESS tabs (owner, 2026-11-03), a bubble after a name with a celebration message, tapped to show it just above the name (not a modal; a tap, scroll or tab change closes it), the message written in Profile (one per player, at most 60 characters as seen, empty removes it, the API filters words and links; report and block still needed before a public release), 50 rows (rank, picture or first letter, name or "Unknown climber", country code or —, floor and time, or time for Atlas), the player's own rows highlighted with YOU. Offline: a message and TRY AGAIN. Nothing added to home, game over, the found card, the HUD or the run's menu.

## Superseded 2026-11-04: legal check and the web deletion page

- **Terms** (owner, 2026-11-04; implemented, wording temporary): every player starts with a generated name and no message, needing no terms. Before a typed name or a message: the terms' link (`ONLINE.termsUrl`, page not up yet) and an online-safety reminder, then I AGREE or NOT NOW. Asked again when the API's current version differs; what a player already has stays until they change it. No adult check; this needs the legal check before public release (§13b).
- **Delete my data** (owner, 2026-11-04; implemented, wording temporary): in Profile, after a warning and a second press. Online data only: game progress and the device's block list stay. It forgets the stored guest (with the Android native copy) and waiting runs, then registers as a new guest, waiting while the old one is still being removed. A web deletion page's link stays hidden until it has an address (`ONLINE.deletionPageUrl`, Open).
- **Online (2026-11-02):** the panels' look and wording (§10.6). **2026-11-04:** the legal check for no adult check; the terms page's content; the web deletion page's address; the final picture art. Temporary until then: dummy pictures, terms and safety wording.

## Superseded 2026-11-04: pictures assigned by the API

- The API assigns each player a name (`profilePictureRef`) from its allowed list, and the game draws it from `game.json` `profilePictures`:
- **Choosing** from the available pictures: Confirmed, not built: the API has no route for a player to set their picture yet (checked at its `351b929`).

## Superseded 2026-11-04: choosing a picture, waiting on an API route

- **Choosing** from the available pictures: Confirmed (owner, 2026-11-04), not built. It needs an API route to change the picture (owner, 2026-11-04), since the API takes one only at registration and every player registers automatically at start (`0d6a6ee`); the owner is asking the API session for it.

## Superseded 2026-11-04: choosing a picture from a grid in Profile

- **Choosing** (owner, 2026-11-04; implemented, look and wording temporary): Profile shows every picture in that map under the current one, marked; a tap saves at once, needing no terms. On a failure the current picture stays, with a message.

## Superseded 2026-11-04: dummy profile pictures cut from character art

- existing art of all six characters (`choco-1`, `boba-1`, `baggus-1`, `coral-1`, `espi-1`, `joji-1`) on a background colour, until the owner's own art: files in `assets/profile-pictures/` named `{name}-{increment}.jpg`, each listed in `profilePictures` under that name (owner, 2026-11-04). The folder is empty so far; the dummies stay until replaced.

## Superseded 2026-11-04: leaderboard first page only

- Pages beyond the first aren't built.
- Leaderboards panel: 50 rows (rank, picture or first letter, ...).

## Superseded 2026-11-04: About's memorial link, and the pause menu's HOME

- **About** is the owner's text, with the dedication to Choco and a memorial link to `https://onemorestep-adventurereader.pages.dev/for-choco`, opening in the same reader.
- The pause menu's HOME went to the home screen.

## Superseded 2026-11-04: the pause menu's WARP WORLD

- Gameplay ──(pause)──> Menu ──> RESUME | OPEN ATLAS | RESTART | CHANGE PET | WARP WORLD | HOME. WARP WORLD went to world selection; removed when HOME began to go there too (owner, 2026-11-04).

## Superseded 2026-11-04: Issues / Suggestions as a button only, and child-directed ads Open

- **Issues / Suggestions** is only a button for now and does nothing; the owner will send its design.
- child-directed ad requests are still Open;

## Superseded 2026-11-04: the ad ID permission still to check

- while the policy's Ads wording and the ad ID permission the ad library adds are still to check;

## Superseded 2026-11-04: the pause menu banner

- **Pause menu banner** (the panel moves up 40 px to clear it); it goes when the menu closes.

## Superseded 2026-11-13: §14 Custom climbs: before the maker

Players see no climb screens until the maker (Phase 3).

## Superseded 2026-11-13: CUSTOM button and the Custom panel (replaced by the CUSTOM CHALLENGE tile and screen)

§10.3: **CUSTOM** over the tiles (owner, 2026-11-13) once the selected world's atlas is found and the game is online, opening the Custom panel (§14 "Custom climbs").

§14: world selection's **CUSTOM** opens a panel with **MY CLIMBS** (this world's own climbs: public or private, the pass, its state, PLAY for the version waiting for the creator's clear or the live one) and **MAKE A CLIMB**. A custom climb's top returns to MY CLIMBS (no atlas book).

## Superseded 2026-11-14: custom climbs, before Phase 4

§14 "Custom climbs": `<` top left back to world selection, **CREATE** top right, then a card per climb of the player's in this world (the world's art, the name, floors, public or private with the pass, and the state with clears: "Play it to the top to publish it", "Waiting for review", "Live · 3 clears"); tapping a playable card plays the version waiting for the creator's clear or the live one, sometimes after a video like picking ATLAS or ENDLESS; the banner at the bottom. Other players' climbs come with Phase 4.

§14 "Custom climbs": the game-over card has no leaderboard button on it until Phase 4 (temporary).

## Superseded 2026-12-11: home screen and menu redesign

- World selection (§10.3) is always shown, after pet selection; each card shows its best floor; a greyed "Coming soon" card follows.

- World selection shows ATLAS and ENDLESS as picture tiles (owner, 2026-10-27): ATLAS = the book over the first stage, floors to it or "Found!"; ENDLESS = the last stage's sky with sparkles and the best floor; locked (padlock, "Find the atlas first", shakes and points at ATLAS) until the atlas is found. Found atlases are saved on the device (approved exception to §13).

**Balance on world selection** (the "home page", my reading), under the title: the treat icon and the count.

A pulsing **SHARE THE GAME** button shows on world selection until it is taken.

**Rate ONE MORE STEP**, a button in world selection's menu (§10) after Issues / Suggestions, opens

**Share ONE MORE STEP**, right after it, opens

§10.3: - **World selection** (temporary look): `CHOOSE YOUR WORLD`, a card per world (first tier's background, `BEST n`), locked cards greyed with what opens them; ATLAS / ENDLESS tiles (§1) and a third, **CUSTOM CHALLENGE** (owner, 2026-11-13): locked like ENDLESS (padlock, shakes, points at ATLAS) until the atlas is found, grey with "Needs the internet" offline, otherwise it opens the Custom Challenge screen (§14 "Custom climbs"). Not built: back to pet selection; an unlock message.
- **Guide to the tiles** (**Confirmed**, owner, 2026-10-31): once a world is selected (by the player or by default), a pulsing gold glow on the tiles to pick (ATLAS alone until the atlas is found, then both) and a tip-style bubble above them, "Start with the ATLAS!" / "Pick your climb!"; every visit, until a tile is tapped; nothing saved. Timing and look temporary (`OPENING.worldSelect.guide`).

On world selection, top corners above the title: left a round avatar button (Profile, the player's picture or a drawn icon) with the username beside it, also opening Profile and cut with "…" before the cup (owner, 2026-11-03), right a round cup button (the selected world's Leaderboards); hidden when the build has no API.

### World selection's menu and pet button (owner, 2026-11-03; **Confirmed**, implemented)

Top right, from the corner: the leaderboard cup (with an API), the menu, then the selected pet's picture, which goes back to pet selection.

The menu is a panel: **Tips**, **Show tips again** (§2 "Tutorial tips"), **About**, **Update Notes**, **Issues / Suggestions** and, in the app, **Rate ONE MORE STEP** and **Share ONE MORE STEP** (§2 "Rating and sharing"), then the switches Sound, Screen shake, Tips messages, Show NPC, Show Dialogues, Floors to best, Controls. They are the pause menu's settings; the two new ones are only here (owner OK'd). Show NPC off: no NPCs in the run. Show Dialogues off: no bubbles at all. **Tips** lists every tip, the same list the loading screen uses, with **View Adventure Dex** at its upper right, opening in the story's reader. The Dex is at `https://onemorestep-adventurereader.pages.dev/dex` (owner). **About** is the owner's text, with the dedication to Choco (the memorial link removed, owner, 2026-11-04). **Update Notes** (owner, 2026-11-04; implemented, look temporary) shows `game/content/update-notes.md`, newest first: the newest open, older ones closed until tapped; it ships with the app, so a new note needs a new build. **Issues / Suggestions** (owner, 2026-11-04; implemented, wording temporary, its personal-details and safety lines follow the privacy policy; only in a build with an API): a private text message, up to 2,000 characters with a count, needing a guest but no terms. SEND is off while empty, over the limit or sending; a thank-you clears the form; after a failure the text stays. The typed text lasts while the menu is open. The banner and its room go while typing. **Privacy Policy** (owner, 2026-11-04; implemented): a button in the menu and a link on the form, opening `https://migslab.com/onemorestep/privacy` outside the game. Temporary: the menu's other wording.

──> World selection ──(ATLAS / ENDLESS)──> Gameplay

found atlases, menu switches, world unlocks, whether the rating card was asked for (owner, 2026-11-12).

(opt-in video, a button under the world selection title, shown once its video has loaded)

at the screen's bottom, with the climb tiles moved up to leave it room, plus 16 px more so a tap on a tile can't land on the ad (owner, 2026-11-04).

## Superseded 2026-12-11: home screen round 2

the treat icon and the count. Tapping it opens the **TREATS** panel.

- **ASK FOR A TREAT:** a QR,

- **SEND TREATS:** a friend's code

padlocked (hold 3 seconds)

A **padlocked** button opens only after a 3-second hold, so a young child doesn't open it by accident; a short press says "Grown-ups: hold 3 seconds".

holding the picture 3 seconds opens Profile.

a **My Runs** tab (unsent runs first, then the API's history with Counted / Not counted, LOAD MORE).

Profile shows it under "Recovery code"

## Superseded 2026-12-11: home screen round 3

a short list of what treats are for (shop refills and boosts during a climb, building a challenge climb, entering others'), and two tabs, **RECEIVE** and **SEND** (owner, 2026-12-11).

**PLAY** plays a short warp before loading (owner, 2026-12-11): rings rush out as the pet spins away.

pet selection (between home and the run), then world selection (always shown)

START → world selection. Pre-selected last pet (Choco first time); START saves it.

Splash ──(~2.5 s or tap)──> Home ──(tap)──> Pet selection ──(START)──> World selection ──(PLAY)──> Gameplay

Own screen between home and world selection (§10.3); changes art and skill only. The last pick is remembered and pre-selected; a first-time player starts with Choco.

## Superseded 2026-12-11: floors, challenge screen, hold-to-open, atlas finish

- a jump past a hundred still counts; a test-play skips hundreds below its start.
- the daily share (+50, padlocked, until taken)
- a large **PLAY** under them starts it (the Custom Challenge screen for CHALLENGE, §14).
- A **padlocked** button opens only after a 2-second hold
- **PLAY** plays a warp of about 1.5 s before loading:
- a quarter, temporary) a padlocked star
- - **Rate the game**, a padlocked tile
- - **Share**, a padlocked tile in the menu
- pulsing gently and padlocked (hold 2 seconds)
- Privacy are padlocked (§10.3).
- world selection's **CUSTOM CHALLENGE** tile opens its own screen (owner, 2026-11-13): `<` top left back to world selection, **FIND** and **CREATE** top right, then tabs
- **FIND** searches public climbs by the start of their name (2 letters or more) and opens a private climb by its climb code and pass
- CREATE asks for the terms if needed, then confirms the 1,500 and the balance).
- A custom climb's top, its HOME
- the pet celebrates (`-celebration`), the book flies to it, then the found card

## Superseded 2026-12-11: challenge screen and climb page

- round back and find (magnifier) buttons with the treat balance on top, a big green **CREATE** at the bottom, then tabs
- tapping a card opens the climb's page (the creator, floors, clears;
- **ENTER** for a public climb not entered yet, 25 treats or the day's free entry, then unlimited plays; a private one asks for its pass; ☆ PIN; **LEADERBOARD**, the live version's board)
- and CREATE says how many are missing (owner, 2026-12-11).

## Superseded 2026-12-11: the maker and the challenge title

- **CREATE** opens the maker, **MAKE A CLIMB** (up to 3 drafts on the device: a name, who can play it, floors and treats per stage; GENERATE, GENERATE AGAIN, REGENERATE FLOORS from–to; TEST-PLAY from any floor as practice, back to the draft afterwards; CREATE asks for the terms if needed, then confirms the 1,500 and the balance). With fewer than 1,500 treats the maker shows a **NOT ENOUGH TREATS** warning at the top, and CREATE says how many are missing (owner, 2026-12-11).
- then tabs **MINE**
- drawn like the home screen (owner, 2026-12-11):

## Superseded 2026-12-11: maker tabs, tours and free entry

- **ENTER** for a public climb not entered yet, 25 treats or the day's free entry, then unlimited plays;
- **CREATE** opens the maker, **MAKE A CLIMB** (owner, 2026-12-11: easy enough for a child). Up to 3 drafts on the device.
- arriving with a burst of rays, fireworks and spark fountains (about 1.5 s, takes no taps):

## Superseded 2026-12-11: maker steps in any order

- Up to 3 drafts on the device. A draft is six numbered cards that turn green as they're done:

## Superseded 2026-12-11: the maker's six cards without a builder

- **CREATE** opens the maker, **MAKE A CLIMB** (owner, 2026-12-11: easy enough for a child), with two tabs: **CREATE** (the treat count and + NEW CLIMB, and the draft being made) and **MY CLIMBS** (the drafts, then the climbs made here, each opening its page), and a **?** button that replays the wisp's tour, which also runs by itself the first time. Up to 3 drafts on the device; + NEW CLIMB reopens an untouched one (no name, not built) instead of adding another, and with 3 in use says so, with SEE MY CLIMBS. A draft is six numbered cards done in order (owner, 2026-12-11): the first not done is lit, later ones are greyed and can't be pressed (the page still scrolls), done ones turn green and stay editable; changing the layout asks for BUILD and TRY IT again. **Name it** (typed, or a dice picks one), **How tall?** (SHORT 60, MIDDLE 150, TALL 300 floors, temporary), **Who can play?** (FRIENDS = private, EVERYONE = public), **Build it**, **Try it** (practice, back to the draft afterwards), **Share it** (CREATE: the terms if needed, then confirms the 1,500 and the balance). **More options (grown-ups)**, folded, holds floors and treats per stage, REGENERATE FLOORS from–to and TEST-PLAY from a floor. The maker always shows the treat icon, the balance out of 1,500 and a bar; with fewer it shows a **NOT ENOUGH TREATS** warning, **+ NEW CLIMB** is off, and CREATE says how many are missing. Both, and a short ENTER, have **ASK FOR TREATS** (the Treats window, then back), **PLAY ENDLESS** and **PLAY ATLAS** (starts that climb to earn some). Phrases and touch edits come later.

## Superseded 2026-12-11: the challenge intro, the 2-second hold, builder warnings

- arriving with a burst of rays, fireworks and spark fountains (about 1.5 s, takes no taps).
- A button marked with an hourglass opens only after a 2-second hold.
- In the builder a jump that may be too far is ringed red.

## Superseded 2026-12-11: the storm intro (owner: bad for children)

- arriving with a dare, not a celebration (owner, 2026-12-11): the sky darkens with red edges, ledges climb away to a flag, lightning strikes twice and **CAN YOU BEAT IT?** slams down (about 2.4 s, takes no taps).

## Superseded 2026-12-11: custom climbs without phrases

- Phrases come later; until the game shows phrases, a downloaded climb plays without its texts (temporary).

## Superseded 2026-12-11: ENTER, then PLAY

- The climb's page had one large PLAY or ENTER; ENTER for a public climb not entered yet (25 treats or the day's free entry), then PLAY.

## Superseded 2026-12-11: the hold hint

- A short press said "Grown-ups: hold 1 second".

## Superseded 2026-12-11: no climb links or QR

- PRIVATE opens a climb by its code and pass (owner, 2026-11-14: no QR; links later, they need `assetlinks.json` on the owner's domain).

## Superseded 2026-12-11: unlock message above the climbs, no banner while climbing

- World selection: ENDLESS and CHALLENGE locked until the atlas is found, "Complete the ATLAS to unlock" in a bubble above them, pointing down. Now a label in its own row under them.
- Ads: no banner during a climb (only on the pause menu, world selection, the atlas and game over). Now one at the top while climbing.

## Superseded 2026-12-11: where sharing is offered

- **Share**, a hold-to-open tile in the menu, opens Android's share sheet; the player picks the app. The message (temporary wording): "I reached floor {best} in ONE MORE STEP! Can you climb higher?" with the selected world's best floor, or "Climb a giant tree with Choco and Boba in ONE MORE STEP!" with none, then the Play Store link. The first share of a UTC day earns 50 treats ("Treat sharing" above); nothing else is saved or sent. Not on game over or the found card (§13, §10.6).

## Superseded 2026-12-11: retry and climb-pick videos

- Anything between game over and retry, except the occasional retry video (§13b).
Rule: an ad never buys an advantage in a ranked run, nothing plays during a climb, and a retry is never always an ad.
- **Occasional retry video** (owner): after a run ends, a tap on retry sometimes plays a video before the new run. Starting limits (mine, temporary): at least 5 minutes since the last ad and at least 3 runs since it; not after a new best or finding the atlas. **Every video:** about 1 s after the tap, the banner gone at the tap (owner, 2026-11-04); not in a first session, not for a player under 30 minutes old (owner), at most 4 a local day for the two kinds together. No ad ready or no network: the retry starts at once, with no waiting.
- **Occasional climb-pick video** (owner): after tapping ATLAS or ENDLESS, sometimes a video before the climb loads. Starting limits (mine, temporary): the 3rd pick since the last ad, sharing the 5 minutes and the limits above with the retry video (a player's age counts from when this device first ran the game with ads); an ad of either kind resets both counts. No ad ready: the climb starts at once. **TRY IT** in the climb builder counts as a pick too, and its game-over retry follows the retry video's rule (owner, 2026-12-11).
- **Not built; later, only if the income is needed:** a video on closing the leaderboard, sharing the retry video's limits, at most about every 10 minutes (a starting guess), never in a first session.
**Before real ads (Open):** the owner's AdMob account is approved and the Google Play developer account (personal, MigsLab) is identity-verified (both 2026-11-03), but the app is in no store yet (its ad unit IDs are saved in `config/adConfig.ts`, unused while `testing` is on); Google's current rules for the banners over the dimmed game on pause and game over (Google says banners shouldn't float over app content; only ONE MORE STEP! retries now, so check its gap to VIEW LEADERBOARD on the phone); the app's setup for all ages (**Confirmed** audience, owner, 2026-11-03: everyone, including under 13, so Google Play's Families rules apply; ad requests are child-directed (`ADS.childDirected`; owner, 2026-11-04), and the app has no advertising ID permissions (owner, 2026-11-04, following Google Play's Families policy), so no ad personalisation and no age screen, by my reading; the policy's Ads wording is still to change; no photo uploads, each player gets a character picture and can later choose another, players can report a name or celebration message and block a player on the device, and terms come before a typed name or message, with no adult check (owner, 2026-11-04; not built), while typed names and messages stay with the word filter; a legal check of this before public release, the deletion page's address and report alerts are still Open); EU and UK consent, which the app doesn't ask for yet (Google's consent step, before ads start); the daily gift following the device's clock, so changing the date claims it again; a test against a no-ads group (players returning after 1 and 7 days). §13 keeps real money out, so no paid "remove ads". Also to check (read 2026-12-11): Google Play's ads policy against full-screen ads between a button tap and its result, or at the start of a level, which appears to cover the retry and climb-pick videos; AdMob's advice against banners on a screen being played (the climbing banner); and the Families rule that an ad interrupting play, reward videos included, can be closed within 5 seconds.
**Before real ads (Open):** the owner's AdMob account is approved and the Google Play developer account (personal, MigsLab) is identity-verified (both 2026-11-03), but the app is in no store yet (its ad unit IDs are saved in `config/adConfig.ts`, unused while `testing` is on); Google's current rules for the banners over the dimmed game on pause and game over (Google says banners shouldn't float over app content; only ONE MORE STEP! retries now, so check its gap to VIEW LEADERBOARD on the phone); the app's setup for all ages (**Confirmed** audience, owner, 2026-11-03: everyone, including under 13, so Google Play's Families rules apply; ad requests are child-directed (`ADS.childDirected`; owner, 2026-11-04), and the app has no advertising ID permissions (owner, 2026-11-04, following Google Play's Families policy), so no ad personalisation and no age screen, by my reading; the policy's Ads wording is still to change; no photo uploads, each player gets a character picture and can later choose another, players can report a name or celebration message and block a player on the device, and terms come before a typed name or message, with no adult check (owner, 2026-11-04; not built), while typed names and messages stay with the word filter; a legal check of this before public release, the deletion page's address and report alerts are still Open); consent: the app asks for none, so the first release leaves out the EU, UK and Switzerland in Play Console (**Confirmed**, owner, 2026-12-11; adding them later needs Google's consent step before ads start); the daily gift following the device's clock, so changing the date claims it again; a test against a no-ads group (players returning after 1 and 7 days). §13 keeps real money out, so no paid "remove ads". Also to check (read 2026-12-11): Google Play's ads policy against full-screen ads between a button tap and its result, or at the start of a level, which appears to cover the retry and climb-pick videos; AdMob's advice against banners on a screen being played (the climbing banner); and the Families rule that an ad interrupting play, reward videos included, can be closed within 5 seconds.
- **Custom climbs (2026-11-12):** the owner's player-made worlds, reshaped as custom climbs; the owner had them built phase by phase (2026-11-12): Phase 0 (treat counts), Phase 1 (the recovery code, the treat wallet) and Phase 2 (custom climbs in the API, with the owner's review in the admin app) are built. Phase 3, the maker (owner, 2026-11-13), is built in the game: world selection's **CHALLENGE** tile opens its own screen (owner, 2026-11-13), drawn like the home screen (owner, 2026-12-11), arriving with encouragement (owner, 2026-12-11: uplifting, nothing dark or frightening for a child, and not a win): morning light, grassy ledges popping up to a shining flag, the player's pet hopping up the first few, and **YOU CAN DO IT!** (about 2.6 s, takes no taps), then, the first time, the wisp's tour (tabs, list, find, treats, CREATE); a round **TOP** button appears once the list is scrolled down (owner, 2026-12-11); a round back button and the treat balance top left (it behaves like the home screen's: gift count, tap opens Treats), find (magnifier) and a green **+ CREATE** top right, then the world's name (no CHALLENGE title) and tabs **MINE** (the player's pinned climbs in this world first, then their own), **NEW**, **MOST CLEARED** and **TOP RATED** (this world's public climbs, TOP RATED only those with 5 ratings or more, by average; MORE for the next page) over a list of cards that scrolls by dragging (the world's art, the name, floors; the player's own: public or private with the pass and the state with clears, "Play it to the top to publish it", "Waiting for review", "Live · 3 clears"; others': the creator and clears; ★ before a pinned one); the banner at the bottom. Phase 4 (owner, 2026-11-14) is built: tapping a card opens the climb's page (redrawn for children, owner, 2026-12-11: the pin and an **✕** on the title; floors, clears and stars as big numbers over the world's art; one large pulsing **PLAY**, with the treat price on a public climb not entered yet; then the creator, **BEST TIMES** and ratings. **PLAY**, sometimes after a video like picking ATLAS or ENDLESS: the creator plays the version waiting for their clear or the live one, others the live one; on a public climb not entered yet it asks first (25 treats or the day's free entry, then unlimited plays), and its **▶ PLAY** pays and goes straight into the climb, with no second press (owner, 2026-12-11); while the free one is there the 25 is crossed out beside **FREE** (owner, 2026-12-11); short of treats it offers today's free entry and the ways to get more; a private one asks for its pass; BEST TIMES is the live version's board). The creator's own page shows the **climb code** and pass to share, **NEW PASS** and **MAKE PUBLIC** / **MAKE PRIVATE** (going public sends it to review: nobody can play it until approved; going private gives a new pass). **FIND** has two tabs: **PUBLIC** searches public climbs by the start of their name (2 letters or more), **PRIVATE** opens one by its climb code and pass. A playable climb's page has **SHARE** for anyone, and the maker also a **QR CODE** (owner, 2026-12-11): both carry the Dex site's `/climb/CODE` page (a private climb's pass after `#`, only from its maker), whose **Open in game** opens the climb's page in its world; sharing a climb gives no treats, but sharing **another player's** climb gives **2 more free entries** that UTC day, once (owner, 2026-12-11). **Beating your own time** to the top (atlas, or a custom climb version; kept on the device) has its own celebration, a racing stopwatch instead of the golden book (owner, 2026-12-11). **HOW WAS IT?** scrolls only the reactions, each with an emoji; ✖️ CANCEL and 💌 SEND stay on screen (owner, 2026-12-11). The maker picks the climb's **card colour** and a **picture tint** for the lists from a few swatches (owner, 2026-12-11), in Share it and later from the climb's page. **CREATE** opens the maker, **MAKE A CLIMB** (owner, 2026-12-11: easy enough for a child), with two tabs: **CREATE** and **MY CLIMBS** (the drafts, then the climbs made here, each opening its page), and a **?** button that replays the wisp's tour, which also runs by itself the first time. The price is shown as a picture of a sum (you have − it costs 1,500 = left after, or how many are missing), on CREATE, in Share it and in the confirmation. Up to 3 drafts on the device; + NEW CLIMB is off when short of treats, reopens an untouched draft instead of adding another, and with 3 in use says so, with SEE MY CLIMBS. A draft is four numbered cards done in order: the first not done is lit, later ones are greyed (the page still scrolls). **Name it** (typed, or a dice), **Who can play?** (FRIENDS = private, EVERYONE = public), **Build it** (the builder), **Share it** (CREATE: the terms if needed, then pays). **The builder** (owner, 2026-12-11) first asks **how many floors** (50–500; SHORT 60, MIDDLE 150, TALL 300), shared among the world's stages; **ADVANCED** sets floors and treats per stage (the sizes are pictures; holding − or + keeps counting); **GENERATE** lays it out. The climb is then drawn with the world's art and edited by touch: the pieces are above the climb, clear of the banner: ledge, mover, leaf, bounce, trunk, treat, and the dangers **storm cloud** and **bees** (tap a ledge) and **wall pusher** (tap beside a wall); drag to move; tap to remove, resize or turn a mover (a picked platform also has a **⚙** above it that opens its properties, changed on the spot like the words picker: ledge/mover/leaf, width, height, left or right (a side branch: which edge), a mover's direction and distance, bounce, falls or fades (plain ledges), words; owner, 2026-12-11. Trunks and dangers have the ⚙ too: a trunk's side, height, place and how deep it sits; a cloud's or bees' side, a pusher's wall and height, and what sets them off. A pusher is drawn at its size in a run, its arm out in full. The World Builder's Falling start and Falling stop lines are pieces too, dragged up and down, from the bottom up start, stop, start, stop; removing a start removes its stop (owner, 2026-12-11). After a trial that reaches the top the maker opens on Share it, and both steps before it say the climb must be possible to finish); a tap elsewhere lets go; undo; a **Ruler** (the World Builder's Shift + click for touch): a label says to pick two platforms or trunks, then the sideways gap, the rise and the straight distance show, and they can still be dragged with the figures following (owner, 2026-12-11). With two platforms picked, **APPLY** (top middle) asks to give the floors above the same rise and sideways gap (owner, 2026-12-11); ↶ takes it back, and trunks, treats and dangers move with their floors. The pieces can be hidden to see more of the climb. A **Text** piece (owner, 2026-12-11) puts one of the preset phrases over a platform, which moves with it; the picker and Share it say **Platforms with texts are subject for review** (today the API reviews public climbs only). Floors stay within 50–500. No warning rings: TRY IT is the proof. The wisp tours it the first time and from **?**. **TRY IT** is inside it, and **a climb can be created only after it reached the top there** from the bottom, with the layout unchanged since (so it is known to be finishable); a try's menu has only RESUME, RESTART and **BACK TO BUILDER**, its game over ONE MORE STEP! and BACK TO BUILDER, and leaving early comes back to the builder. **Treats against farming** (owner, 2026-12-11): at most **75** a climb, shared among the stages by their floors, at least **3 floors** apart (the gap temporary). Generating keeps within this; the builder shows each stage's count, stripes where a treat can't go, and says why. **More options (grown-ups)** in the maker holds REGENERATE FLOORS from–to and TEST-PLAY from a floor (which never counts). Short of treats, the maker shows **NOT ENOUGH TREATS** with **ASK FOR TREATS** (the Treats window, then back), **PLAY ENDLESS** and **PLAY ATLAS**; a short ENTER offers the same. Reaching a challenge's top shows the celebration below with **CLEARED!** before going back. A custom climb's top, its HOME and a test-play return to that screen (a test-play to its draft in the maker; no atlas book); its run goes on the version's own board and touches no official best or atlas; the game-over card's leaderboard button opens the version's board. Phase 5, ratings and reactions (owner, 2026-11-14), is built: reaching a climb's top (a player, not its creator) goes back to that climb's page with the rating sheet, **HOW WAS IT?**: 1–5 stars and one preset reaction or none, SEND; **RATE IT** (or CHANGE YOUR RATING) stays on the page for a player who cleared any version, and rating again replaces the old one. The page shows "★ 4.6 · 5 ratings" from 5 ratings ("3 of 5 ratings so far" before), each reaction's count, most first, and the player's own stars. The creator can't rate their own climb; reactions are a fixed list, so nothing to report. The list (`game/content/reactions.json`, OK'd by the owner, 2026-11-14): WOW!, HAHA!, PHEW!, SO HARD!, LOVED IT! and lines from Adventure 1 by Boba, Baggus, Joji, Coral, Espi and Choco (20). A climb's texts are phrase ids, shown as words when it is played. Defaults, look and words temporary (`CUSTOM_CLIMBS`). Decided by the owner: safe for all ages (no age screen), creating in a world unlocked by clearing that world's atlas, typed names through the filter and terms, the owner's review for public climbs only, the creator's clear as the proof a climb can be finished, texts only from a preset phrase list (`game/content/phrases.json`, written from the lore, awaiting the owner's OK). Plan and what's still open: `docs/CUSTOM_CLIMBS_PLAN.md`. §13's "online features beyond §2" makes an exception for them.

## Superseded 2026-12-11: the owner’s review of public custom climbs

- **Custom climbs (2026-11-12):** the owner's player-made worlds, reshaped as custom climbs; the owner had them built phase by phase (2026-11-12): Phase 0 (treat counts), Phase 1 (the recovery code, the treat wallet) and Phase 2 (custom climbs in the API, with the owner's review in the admin app) are built. Phase 3, the maker (owner, 2026-11-13), is built in the game: world selection's **CHALLENGE** tile opens its own screen (owner, 2026-11-13), drawn like the home screen (owner, 2026-12-11), arriving with encouragement (owner, 2026-12-11: uplifting, nothing dark or frightening for a child, and not a win): morning light, grassy ledges popping up to a shining flag, the player's pet hopping up the first few, and **YOU CAN DO IT!** (about 2.6 s, takes no taps), then, the first time, the wisp's tour (tabs, list, find, treats, CREATE); a round **TOP** button appears once the list is scrolled down (owner, 2026-12-11); a round back button and the treat balance top left (it behaves like the home screen's: gift count, tap opens Treats), find (magnifier) and a green **+ CREATE** top right, then the world's name (no CHALLENGE title) and tabs **MINE** (the player's pinned climbs in this world first, then their own), **NEW**, **MOST CLEARED** and **TOP RATED** (this world's public climbs, TOP RATED only those with 5 ratings or more, by average; MORE for the next page) over a list of cards that scrolls by dragging (the world's art, the name, floors; the player's own: public or private with the pass and the state with clears, "Play it to the top to publish it", "Waiting for review", "Live · 3 clears"; others': the creator and clears; ★ before a pinned one); the banner at the bottom. Phase 4 (owner, 2026-11-14) is built: tapping a card opens the climb's page (redrawn for children, owner, 2026-12-11: the pin and an **✕** on the title; floors, clears and stars as big numbers over the world's art; one large pulsing **PLAY**, with the treat price on a public climb not entered yet; then the creator, **BEST TIMES** and ratings. **PLAY**, sometimes after a video like picking ATLAS or ENDLESS: the creator plays the version waiting for their clear or the live one, others the live one; on a public climb not entered yet it asks first (25 treats or the day's free entry, then unlimited plays), and its **▶ PLAY** pays and goes straight into the climb, with no second press (owner, 2026-12-11); while the free one is there the 25 is crossed out beside **FREE** (owner, 2026-12-11); short of treats it offers today's free entry and the ways to get more; a private one asks for its pass; BEST TIMES is the live version's board). The creator's own page shows the **climb code** and pass to share, **NEW PASS** and **MAKE PUBLIC** / **MAKE PRIVATE** (going public sends it to review: nobody can play it until approved; going private gives a new pass). **FIND** has two tabs: **PUBLIC** searches public climbs by the start of their name (2 letters or more), **PRIVATE** opens one by its climb code and pass. A playable climb's page has **SHARE** for anyone, and the maker also a **QR CODE** (owner, 2026-12-11): both carry the Dex site's `/climb/CODE` page (a private climb's pass after `#`, only from its maker), whose **Open in game** opens the climb's page in its world; sharing a climb gives no treats, but sharing **another player's** climb gives **2 more free entries** that UTC day, once (owner, 2026-12-11). **Beating your own time** to the top (atlas, or a custom climb version; kept on the device) has its own celebration, a racing stopwatch instead of the golden book (owner, 2026-12-11). **HOW WAS IT?** scrolls only the reactions, each with an emoji; ✖️ CANCEL and 💌 SEND stay on screen (owner, 2026-12-11). The maker picks the climb's **card colour** and a **picture tint** for the lists from a few swatches (owner, 2026-12-11), in Share it and later from the climb's page. **CREATE** opens the maker, **MAKE A CLIMB** (owner, 2026-12-11: easy enough for a child), with two tabs: **CREATE** and **MY CLIMBS** (the drafts, then the climbs made here, each opening its page), and a **?** button that replays the wisp's tour, which also runs by itself the first time. The price is shown as a picture of a sum (you have − it costs 1,500 = left after, or how many are missing), on CREATE, in Share it and in the confirmation. Up to 3 drafts on the device; + NEW CLIMB is off when short of treats, reopens an untouched draft instead of adding another, and with 3 in use says so, with SEE MY CLIMBS. A draft is four numbered cards done in order: the first not done is lit, later ones are greyed (the page still scrolls). **Name it** (typed, or a dice), **Who can play?** (FRIENDS = private, EVERYONE = public), **Build it** (the builder), **Share it** (CREATE: the terms if needed, then pays). **The builder** (owner, 2026-12-11) first asks **how many floors** (50–500; SHORT 60, MIDDLE 150, TALL 300), shared among the world's stages; **ADVANCED** sets floors and treats per stage (the sizes are pictures; holding − or + keeps counting); **GENERATE** lays it out. The climb is then drawn with the world's art and edited by touch: the pieces are above the climb, clear of the banner: ledge, mover, leaf, bounce, trunk, treat, and the dangers **storm cloud** and **bees** (tap a ledge) and **wall pusher** (tap beside a wall); drag to move; tap to remove, resize or turn a mover (a picked platform also has a **⚙** above it that opens its properties, changed on the spot like the words picker: ledge/mover/leaf, width, height, left or right (a side branch: which edge), a mover's direction and distance, bounce, falls or fades (plain ledges), words; owner, 2026-12-11. Trunks and dangers have the ⚙ too: a trunk's side, height, place and how deep it sits; a cloud's or bees' side, a pusher's wall and height, and what sets them off. A pusher is drawn at its size in a run, its arm out in full. The World Builder's Falling start and Falling stop lines are pieces too, dragged up and down, from the bottom up start, stop, start, stop; removing a start removes its stop (owner, 2026-12-11). After a trial that reaches the top the maker opens on Share it, and both steps before it say the climb must be possible to finish); a tap elsewhere lets go; undo; a **Ruler** (the World Builder's Shift + click for touch): a label says to pick two platforms or trunks, then the sideways gap, the rise and the straight distance show, and they can still be dragged with the figures following (owner, 2026-12-11). With two platforms picked, **APPLY** (top middle) asks to give the floors above the same rise and sideways gap (owner, 2026-12-11); ↶ takes it back, and trunks, treats and dangers move with their floors. The pieces can be hidden to see more of the climb. A **Text** piece (owner, 2026-12-11) puts one of the preset phrases over a platform, which moves with it; the picker and Share it say **Platforms with texts are subject for review** (today the API reviews public climbs only). Floors stay within 50–500. No warning rings: TRY IT is the proof. The wisp tours it the first time and from **?**. **TRY IT** is inside it, and **a climb can be created only after it reached the top there** from the bottom, with the layout unchanged since (so it is known to be finishable); a try's menu has only RESUME, RESTART and **BACK TO BUILDER**, its game over ONE MORE STEP! and BACK TO BUILDER, and leaving early comes back to the builder. **Treats against farming** (owner, 2026-12-11): at most **75** a climb, shared among the stages by their floors, at least **3 floors** apart (the gap temporary). Generating keeps within this; the builder shows each stage's count, stripes where a treat can't go, and says why. **More options (grown-ups)** in the maker holds REGENERATE FLOORS from–to and TEST-PLAY from a floor (which never counts). Short of treats, the maker shows **NOT ENOUGH TREATS** with **ASK FOR TREATS** (the Treats window, then back), **PLAY ENDLESS** and **PLAY ATLAS**; a short ENTER offers the same. Reaching a challenge's top shows the celebration below with **CLEARED!** before going back. A custom climb's top, its HOME and a test-play return to that screen (a test-play to its draft in the maker; no atlas book); its run goes on the version's own board and touches no official best or atlas; the game-over card's leaderboard button opens the version's board. Phase 5, ratings and reactions (owner, 2026-11-14), is built: reaching a climb's top (a player, not its creator) goes back to that climb's page with the rating sheet, **HOW WAS IT?**: 1–5 stars and one preset reaction or none, SEND; **RATE IT** (or CHANGE YOUR RATING) stays on the page for a player who cleared any version, and rating again replaces the old one. The page shows "★ 4.6 · 5 ratings" from 5 ratings ("3 of 5 ratings so far" before), each reaction's count, most first, and the player's own stars. The creator can't rate their own climb; reactions are a fixed list, so nothing to report. The list (`game/content/reactions.json`, OK'd by the owner, 2026-11-14): WOW!, HAHA!, PHEW!, SO HARD!, LOVED IT! and lines from Adventure 1 by Boba, Baggus, Joji, Coral, Espi and Choco (20). A climb's texts are phrase ids, shown as words when it is played. Defaults, look and words temporary (`CUSTOM_CLIMBS`). Decided by the owner: safe for all ages (no age screen), creating in a world unlocked by clearing that world's atlas, typed names through the filter and terms, the owner's review for public climbs only, the creator's clear as the proof a climb can be finished, texts only from a preset phrase list (`game/content/phrases.json`, written from the lore, awaiting the owner's OK). Plan and what's still open: `docs/CUSTOM_CLIMBS_PLAN.md`. §13's "online features beyond §2" makes an exception for them.

- **Reviewing reports** (owner, 2026-11-04; implemented, wording temporary): the owner's own app (`admin/`), a PWA that only ever runs on this computer at `http://localhost:4175` and is never published. It shows the open and hidden counts and the open reports with their evidence, and offers only the decisions that fit: dismiss, replace name, clear message, restore; replace and clear ask first. It also shows audit history and can delete a player's data; that screen stays with no web deletion page (owner, 2026-11-04). It is the only alert: no email or push (owner, 2026-11-04). The key and MAC address are kept in this browser's `localStorage` until Forget (owner, 2026-11-04), so anyone with this browser profile or its files could read them. **Look and support help** (owner, 2026-12-11; implemented, layout and wording mine, temporary): it follows ui.migslab.com, light only; a side menu counts what waits (issues and climbs once their screen has been opened); each list can be searched, and reports filtered, over what has loaded; a card opens its player and copies its IDs; every action that asks first does so in a dialog showing what it acts on.

## Superseded 2026-12-11: the game-over banner at the bottom

- **Climbing banner** (owner, 2026-12-11; implemented): at the screen's top while climbing, with the counters and pause moved down below it, so it is far from the controls and never at the bottom during a run. It goes when the run ends (game over then has its own at the bottom).
- **Game-over banner** (owner): below the card, the card moving up to clear it, 1 s after the card (past the first quick taps of a retry); it goes when the next run starts. A tap on the banner is the ad's, not a retry.
- Occasional run-end video: about 1 s after the end screen would show, the banner gone first, so a tap from play can't land on it.

## Superseded 2026-12-11: game-over banner checks

- Before real ads, banners over the dimmed game: only ONE MORE STEP! retries now, so check its gap to VIEW LEADERBOARD on the phone.

## Superseded 2026-12-11: the policy's ad wording note

- Before real ads (Open): the policy's Ads wording is still to change (done 2026-11-04, site commit `0a508a4`).

## Superseded 2026-12-12: ads consent entry before it was built

The entry as it stood at the top of §14 (owner's text, 2026-12-12), and the sentence in §13b "Before real ads":

- **Ads consent for the EU, UK and Switzerland** (**Recommended**, owner's idea, 2026-12-12; not built, not approved): a consent prompt in those regions on the first start. A player who accepts gets the full game with ads. A player who declines gets only the offline atlas mode: World 1's atlas climb, with choosing a pet; no leaderboard, no Profile, no endless climbs, no challenge, no other world, and no call to the server. Until it is built the three regions stay unticked in Play Console (**Confirmed**, owner, 2026-12-11). **Open:** whether regulators accept a reduced game for those who decline; how Google's consent tool treats an app for all ages including under 13; the Data safety form and privacy policy wording for those players; what else stays (treats, the daily gift, the Help screen); iOS. Owner's additions (2026-12-12): the limited play is also for every player who does not want ads, in any region (owner, 2026-12-12; **Recommended**, not built; **Open:** how it sits with §13, which keeps paid "remove ads" out, and with the ads' income), and a player can change their decision later, which switches between the limited and the full game (Google's consent tool asks for a way to do this, by my understanding, not checked).
- consent: the app asks for none, so the first release leaves out the EU, UK and Switzerland in Play Console (**Confirmed**, owner, 2026-12-11; adding them later needs Google's consent step before ads start);

## Superseded 2026-12-12: ads consent scope

The owner answered the open points: the limited mode is only for players who decline in the EU, UK and Switzerland (the "any player who does not want ads, in any region" idea is not wanted), it holds just the atlas climb and treats with no request to any service, and iOS gets none of it. Replaced text (GAME_DESIGN §14, §13b, DEVELOPMENT_PLAN 9z45): "the limited play is also for every player who does not want ads, in any region (Recommended, not built; Open: how it sits with §13, which keeps paid remove ads out, and with the ads income)"; "Not built: iOS; the any-region part"; "whether treats, the daily gift and the Help screen should stay in the limited mode".
