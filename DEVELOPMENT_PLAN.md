# ONE MORE STEP — Development Plan

## How to Use This Plan

Small, verifiable milestones; don't start later mechanics until the current one meets its criteria. A checkbox is ticked only for verified work. What the game is: `GAME_DESIGN.md`; how it is built: `TECH_STACK.md`; art: `ASSET_INVENTORY.md`. The full history (every milestone's checklist with its verification evidence, superseded decisions): [`docs/archive/DEVELOPMENT_PLAN.md`](docs/archive/DEVELOPMENT_PLAN.md).

Keeping it short (owner, 2026-10-29): a new milestone gets a heading, the owner's request in one line, and checkboxes with one-line evidence (tests and the check that proved it). Long evidence goes in the task report and commit message, not here. When a milestone is fully done and reviewed, collapse it into a row of "Milestones done" and move its full text to the end of the archive.

Status (2026-10-31): Milestones 0–10c (with 9b–9z15) are built. Nothing has been tested on a real phone yet (Milestone 11); owner playtests and reviews are listed under "Still open".

## Milestones done

| Milestone | What it delivered |
|---|---|
| 0 Repository and asset audit | Assets measured (`ASSET_INVENTORY.md`, `tools/asset_audit.py`). |
| 1 Engine and setup | Phaser 3.90.0 + TS + Vite, pinned; dev server and build. |
| 2 Pet rendering and input | Pets from measured frames in runtime atlases; touch + keyboard → one intent. |
| 3 Core movement, standard platform | Physics body, movement, one-way platforms, coyote time, tuning panel. |
| 4 Camera and backgrounds | Vertical follow; five tiers with blends, hysteresis, parallax. |
| 5 Wall bounce | Hold → slide → JUMP; both faces, standable top, wallgrab frames. |
| 6 Bouncy mushroom | One launch per landing, on a host platform, jump-through. |
| 7 Temporary leaf | Leaf state machine; no respawn in a run. |
| 8 Moving platforms | Paths in logic; riding without slipping. |
| 9 Level assembly | The Little Gap route and test rooms. |
| 9b Run loop | Rise-only camera, fall = game over, one-tap retry, best saved, tier banners. |
| 9c Climbs and the World Generator | Climb format, checker, generator, saving to the repo; endless Peak. |
| 9d Momentum jump | Speed → higher jumps, chain to 2×, tricks flip. |
| 9e Logo, ambients, effects | Logo; leaves and motes with throws; pet dust. |
| 9f Content-driven worlds, pets, screens | JSON content; validation tests. |
| 9g Toolbox and in-play editing | Live editing during test-play. |
| 9h Multiple worlds | World selection, unlocks, per-world bests. |
| 9i Treats, skills, earned double jump | Treat balance, skills, charges. |
| 9j Momentum landing, mana, store | Charges from higher landings; mana; store platforms. |
| 9k Timer, floor counter, combo | HUD timer, counter, floor combo and records. |
| 9l Random run | `?random` dev run, notes and report. |
| 9m Placement rules everywhere | One rule set for every generated climb. |
| 9n Combo aura and counter | Aura stages, counter feedback. |
| 9o–9q Playtest rounds 1–3 | Touch fixes, HUD bitmap font, tips, jump trail, combo feel. |
| 9r High-floor progression | Sub-stages, best badge, falling/fading platforms, collapse wave, storm, pushers. |
| 9s–9v | Collapse reaches you, store stay, landing impacts; counter warnings; skip trails and lightning; fast play (later the ultimate); left-handed controls. |
| 9w Two apps, shared code, API | npm workspaces: game, world-builder, shared, api. |
| 9x Skills and ultimates per pet | Carrot, Pawquake; wind, rocket; shared meter. |
| 9y Worlds in the repo, atlas/endless | world.json v2, world editor, atlas and endless climbs, side anchors, bees, texts. |
| 9z Playtest round 4 | Editor polish, stage lists, loading screens, world-selection tiles, landing cut. |
| 9z2 Game-over screen | Floor count-up, near-miss line, ONE MORE STEP!, new-best celebration. |
| 9z3 Atlas manga story | In-game reader for `atlas.story`. |
| 9z4 Generate by stage table | Per-climb `Stage | Floors` table, store spacing, Generate prompts. |
| 9z5 Edges, measuring, jump log | Playable edges, Shift-pair measure, jump log. |
| 9z6 Bounce object, Ctrl pair, follow pet | Bounce as its own object; Ctrl keeps the pair; camera fix. |
| 9z7 Floor gaps, bounce size, treats per stage | Gap toggles and bands; resizable bounce; treats column. |
| 9z8 Wallbounces on a side | Side-anchored trunks, launch/receiver generation, side anchors on trunks, generated side anchors. |
| 9z9 Cast names | "Double jump!" / skill names; editor cards scroll; a wall gate per stage, no facing trunks. |
| 9z10 Placed dangers, wallbounces per stage | Dangers placed by platforms with triggers (storm/bees once, pusher repeats), generated at random; Wallbounces column (exact count, alternating sides). |
| 10, 10c Opening and the run's menu | Splash, home, pet and world selection; pause menu with switches. |

## Still open

Owner decisions and reviews:
- The owner's climbs: atlas climb 1 (442 floors, 3 storm clouds) and endless climb 1 (999 floors, 2 storm clouds) were regenerated by the owner with the 2026-10-28 rules; more climbs and hand-tuning to come.
- Tuning after playtests: movement and momentum, mushroom force (horizontal impulse left out), leaf timings, spacing, wall bounce, run-loop timings, combo window/thresholds/look, aura, tips, warnings (wording, 5 and 2), skip trails, landing impacts, falling/fading/collapse timings, storm, pushers, bees, ultimate values, carrot size and 2 s, rocket look, store prices, stall size, game-over look and near-miss threshold, world-selection tiles, the 40% landing cut, default 200 floors per stage, gap choices (Normal off = older spacing; help bands overlapping momentum/skill reach; combinations off in The Sprout Trail), dangers (spots, chances, trigger weights, default trigger, looks), Wallbounces default.
- Art from the owner: a second world; Pawquake burst and stomp pose; pusher base; flames/lightning, wind, dizzy, icons; a distinct walking-dust sheet and complete short sheets; atlas Story/Characters pages and its look; the words I wrote for the atlas entries.
- Smart floors (9z13): regenerate the owner's climbs to get them (saved climbs keep their old layout); confirm the temporary values (hard widths, chances' end values, endless bees from #800) and the fewer Peak pushers.
- Round 6 (9z14), mine to confirm: the words "ATLAS FOUND!", "Platforms stopped falling. . ." and "BIG JUMP!"; a placed pusher's 2 s; the found card's look; generated Peak pushers now ~10 per 600 floors (the full-length arm needs more room).
- Round 7 (9z15), mine to confirm: whether repeated bounces on one trunk in one air time should each count (they do now); 16 mm move buttons on a phone (and whether JUMP should follow); whether an anywhere storm should strike from where it waits; whether the pusher or side anchors want "anywhere" too; an anywhere trunk's face rule.
- Questions: whether records count in atlas climbs; `bouncy` missing from the owner's world.json platform list (kept); discrepancies 17 (store sheet) and 18 (`aura-max` poses).

Not yet verified (all need a real phone unless noted):
- Everything on the iPhone, especially the touch fixes, HUD hitches, thumps, the pause button under the notch, the ultimate button's reach, left-handed play.
- By hand in real play: long combos (50 floors), storms, pushers (incl. the right wall), bees, side anchors, falling/fading platforms, wall gates (the bounce onto the receiver), new gaps, the rocket's hit rate, skip trails of a real +3, a +5 skip charging 10, gates of saved climbs, a whole random run.
- Edge paths not exercised: double jump or Pawquake on a launch frame (guarded in code), a trap removed mid-storm, a mover collapsing, a dash onto a mover, the carrot under a collapsing platform, a retry in a second world, scrolling far below the pet in a test-play.
- In the owner's browser: Generate (the confirm-box diagnosis), Shift/Ctrl measuring (⌘ on a Mac; touch screens can't Shift), the jump-log card on narrow windows, the story page inside the frame (framing unknown).
- An old World Generator draft saved on `localhost:5173` stays with that address (open the World Builder once on 5173 to recover it).

## Milestone 9z11 — Playtest round 5, part 1 (2026-10-30)

Owner's list: cast text fixed and smaller; sting blink, sting not freezing the combo; combo drains at half speed in the air; sleeping z's on idle dangers; re-grab the same wall; "Rested" double jump; less predictable wall-bounce gates; outrunning bees (+2 mana, +2 charges); jump meter above the combo.
- [x] Cast names 24 px, no rise (`castPop.rise` 0): seen in a random run in the browser pane ("Double jump!" stayed where cast while the pet rose).
- [x] Sting: −15 mana, 4 fading blinks, `comboPaused` false (stepped frames in the pane: alpha 1 → 0.26 → 0.97 …). Storm traps still pause the window.
- [x] Combo window drains at `airRate` 0.5 in the air, can end mid-air (`tests/runRecords.test.ts`).
- [x] Sleeping z's over an idle cloud and bee, gone when triggered (seen in the pane).
- [x] Same wall re-grabbable after the 250 ms cooldown (`sameWallNeedsReset` false). Not yet played on a real trunk.
- [x] "Rested": a used double jump back after 1 s on a wall, once per grab (pane, faked wall hold: kept at 0.9 s, back at 1.1 s, not twice). Not yet played on a real trunk.
- [x] Wall gates by stage count: random floor in each slice, side by route, ≤ 2 in a row, ≤ 2 ahead (`tests/dangers.test.ts`, seeds 12–17).
- [x] Outrun bee: +2 mana, +2 charges, `OUTRAN!` (pane: mana 55 → 57, charges 0 → 2).
- [x] Jump meter: 0 → 2.0 m at a normal jump's top, 0.0 m on landing, hidden after 1 s (pane, stepped frames).

## Milestone 9z12 — Falling start / Falling stop lines (2026-10-30)

Owner: "falling start" puts a line where the platforms start falling, showing "Platforms starting falling. . ." once passed; "falling stop", available once a start exists, stops the falling (a breathing room). Defaults confirmed by the owner the same day: the collapse wave; any line turns off the #300 start; endless random floors keep it; several pairs; hand-placed only; no text at a stop.
- [x] Climb format `fallLines`, order start/stop/start… checked (`fallLineProblems`; `tests/fallLines.test.ts`, `tests/content.test.ts` on saved climbs; the save route refuses a broken order).
- [x] The wave takes only platforms in a stretch, the random floors by #300, moved lines rewind it (`tests/fallLines.test.ts`: #4–#7 between lines at 400/800, nothing from the stop up).
- [x] Toolbox Falling start / Falling stop (stop greyed until a start), place, drag, Delete (a start takes its stop), properties; a stop below the start and a drag past the stop refused (browser pane, atlas climb 01).
- [x] Test-play: Jump here above the start showed "Platforms starting falling. . ." and #4 collapsed, #1–#3 below stayed; from #8, #4–#6 fell, #7–#8 above the stop stayed (browser pane).
- [ ] Played by hand to the lines on a real climb; the notice's look on a phone.

## Milestone 9z13 — Smart platform floors (2026-10-30)

Owner's request: as the floor rises, gaps grow to the max, leaves, fading platforms, bees and storms come more often, platforms narrow; atlas barely, endless fully. Owner's answers: gap up to 315–330, difficulty from the floor only (full at #1000), atlas 0.3 / endless 1.0, bees also in endless climbs unlisted.
- [x] Difficulty 0–1 by floor and climb type (`levels/difficulty.ts`, `PLACEMENT.rules.difficulty`); replaces the 100-floor ramp (`tests/difficulty.test.ts`: 0.5 at #500, 1 from #1000, atlas ≤ 0.3, never easier higher up).
- [x] Normal gap 240–255 → 315–330 (the easy end lowered after the owner's report that low floors still got the max), widths 130–240 → 90–160: endless climb 01's plan, seed 1, median #n → #n+2 gap 253 px at #1–50, 256 at #51–150, 267 at #151–300, 279 at #301–500, 294 at #501–700, 310 at #701–999 (`tests/difficulty.test.ts`: easy band at #1–50, rising range by range to ≥ 295); median width 178 → 146 px (#1–200 → #601–800). Atlas climbs move ≤ 10 px and ≤ 15 px (`tests/difficulty.test.ts`). The normal-gap test still finds > 95% of backbone floors in the band.
- [x] Chances rise from each kind's first floor (leaf weight 1 → 2, falling 8 → 25%, fading 10 → 22%, storm 6 → 12%, bees 5 → 10%): falling/fading more than double and leaves +20% in endless (`tests/difficulty.test.ts`; fading still 10% at #500, `tests/hazards.test.ts`).
- [x] Bees in endless climbs from #800 even unlisted, still only where listed in atlas climbs (`tests/stageAllow.test.ts`). World Builder (`npm run dev:builder`): Generate on endless climb 01 made 999 floors with 3 bees (none before).
- [x] Climb type passed by Generate, Range generate and the game's fallback climb; the Peak and the random run count as endless (`npm run build` typechecks).
- [ ] Not played by hand yet: how the higher floors feel on a phone; the owner's saved climbs are not regenerated.

## Milestone 9z14 — Playtest round 6 (2026-10-31)

Owner's list: wall rest 0.6 s; finding the atlas "worth it, like the new best"; the combo 90% slower in the air; the wall pusher placeable anywhere on either wall, like a side anchor; the arm never past its own tail end; pushers default to Time visible; a notice at a Falling stop line; +3 charges and +4 mana for landing 6+ m up. Owner's OK to my defaults the same day: pusher saved as a height and a side, older ones load at their platform's arm height; triggers without a platform as below; generated pushers always Time visible; temporary wordings.
- [x] Wall rest `WALL_BOUNCE.restMs` 600 (`petConfig.ts`; `npm run build`). Not played on a real trunk.
- [x] Combo `RUN.combo.airRate` 0.1: 5 s in the air uses half the 1 s window, 10.1 s ends it (`tests/runRecords.test.ts`).
- [x] Pusher as `{ kind, h, side, trigger }` (`PusherDanger`); `upgradeDangers` loads one saved by a platform at its top + 58, drops one whose platform is gone (`tests/dangers.test.ts`). World Builder (browser pane, atlas climb 01): Pusher armed, a click on empty space put one in the left wall at height 500, Time visible 2 s; dragged to the right wall at 370; kept through a page reload (the draft); its arm came out after 2 s on screen. Test pushers removed from the draft afterwards; nothing saved to the repo.
- [x] Pusher triggers without a platform: passed = feet above its base, touched = on a platform its arm sweeps, collision = touching its base (`tests/dangers.test.ts`).
- [x] Arm limit: fully out exactly its own length (364 px for The Sprout Trail, from the art's box), tail at the wall, extension capped (`tests/dangers.test.ts`, `tests/pushers.test.ts`: generator reach = arm length, neighbours clear of the whole arm). Browser pane: fully out the tail sat in the base; pulling back it slid into the wall with no gap.
- [x] Default trigger: `DANGERS.placedTrigger` (pusher visible 2 s) and `DANGERS.triggers['pusher-blocker']` visible only; every generated Peak pusher Time visible (`tests/pushers.test.ts`, 8 seeds).
- [x] Falling stop notice `RUN.copy.fallStop` "Platforms stopped falling. . ." via `noticePassed` (the highest line passed; `tests/fallLines.test.ts`). Not seen in the browser.
- [x] Big jump: `bigJump` ≥ 6 m on landing (`tests/skipRewards.test.ts`: 5.99 m no, 6.0 m yes, landing back or lower no); `RUN.jumpReward` +3 charges, +4 mana through the outrun bee's code. Not played.
- [x] Atlas found card (`AtlasFoundPanel` with `ui/celebration.ts`, also used by `GameOverPanel` now): browser pane, atlas climb 01 test-play from #442: card pops in, pet celebrating on top, book spins in over the glow, ATLAS FOUND! ribbon, confetti, treats and rays, then the words and OPEN / CLOSE; OPEN opened the book and its CLOSE brought the card back settled. While the pane was hidden the page ran throttled and the moment came late, then finished.
- [ ] The new best's game-over moment after the move to `ui/celebration.ts` (same code, not seen in the browser); the Falling stop notice and big jump in real play; the pusher's properties card (double-clicks don't register through the pane); all on a phone.

## Milestone 11 — Mobile Usability and Build Quality

- [ ] Test on a real mobile browser (`PHONE_TEST_CHECKLIST.md` is ready).
- [ ] Portrait/landscape behaviour and scaling (emulated 320 × 568 to 768 × 1024: correct; a phone needed).
- [ ] Touch target sizes and safe areas (≥ 44 px at 375 wide; notch and home bar need the phone).
- [ ] Rapid taps, held inputs, interrupted touches, simultaneous direction/jump (done in emulation).
- [ ] The full flow on a phone, including reload with a remembered pet (done in the pane's production build).
- [ ] Performance during transitions and busy effects (60 fps on a desktop GPU; a phone needed).

## Milestone 12 — PWA and Optional Native Packaging

- [ ] Decide whether an installable PWA is needed.
- [ ] Manifest, icons and caching if approved.
- [ ] Offline expectations.
- [ ] Capacitor only if app stores or native APIs justify it.
- [ ] Test packaged builds separately from browser builds.

## Ongoing Definition of Done

Implemented as intended; edge cases tested; assets and frames verified; nothing unrelated broken; `npm run build` and `npm test` pass (and `npm run dev:builder` runs for World Builder changes); tunable values and decisions documented; the checklist updated.

## Milestone 9z15 — Playtest round 7 (2026-10-31)

Owner's list: bigger left / right buttons sized from research for a 6-foot man's thumb and most adults; ONE MORE STEP! spilling out of the game-over button on small screens; an "anywhere" option for a danger's side that bypasses the side rule. Owner's OK the same day to my plan: layout A (the row kept, `<` `>` 16 mm tall and as wide as it allows), anywhere for storm clouds and bees only; my defaults for the rest (temporary).
- [x] Move buttons in mm: `moveButtonSize` (`ui/touchSize.ts`, `TOUCH_LAYOUT.move` 16 mm, 6 CSS px per mm, min 128; `tests/touchSize.test.ts`). Browser pane at 375 × 667 (iPhone SE): `<` `>` 146 × 184 px from y 1069; `>` ends at x 340, CARROT starts at 364 (24 px, the two hit slops); JUMP 168 × 128 and CARROT unchanged; SHOP ends at y 993; the ultimate at 808–891. Left-handed: JUMP 28–196, CARROT 228–356, `<` from 380.
- [x] Labels fit their buttons: `fitWidth` (`ui/hudFont.ts`) on the game-over pill (`RUN.gameOver.pill`), headline and time, the found card's OPEN / CLOSE (`RUN.atlas.found.button`) and the ribbon (NEW BEST!, ATLAS FOUND!). Browser pane: ONE MORE STEP! was 445 px on the 460 px pill with this PC's font, now 392; a 21-letter test label at 320 × 568 fit inside the pill (scale 0.62); ATLAS FOUND! was 425 px on its 400 px ribbon, now 352. The iPhone font (Arial Rounded MT Bold, likely the wider one) not seen.
- [x] Anywhere: `side: 'anywhere'` with `x`, `h` on `PlatformDanger`; `dangerSpot` uses them; `placeableSidesFor` (generator unchanged), `anywhereAt`; triggers and renumbering keep the platform (`tests/dangers.test.ts`). World Builder (browser pane, atlas climb 01, port 5178): a cloud set to anywhere stayed above #4 (333, 584); dragged by the pointer to (258, 667) with no snapping and took #6, the nearest; drawn there asleep, outlined with its line; selection text "anywhere (at …)"; properties showed Waits anywhere, X and Height; back to "above it" dropped x and h. Test cloud removed and the draft restored; nothing saved to the repo.
- [x] Wall bounce adds to the combo (owner's follow-up the same day; OK'd option: +1, starts a combo, refills the window): `FloorCombo.bounce`, `RUN.combo.wallBounce` 1 (`tests/runRecords.test.ts`: starts at 1, refills after 9 s in the air, landing #10 → #12 makes 4, a landing back ends it, no start from a trunk top, counts towards the 50-floor treat). Browser pane, random run: two bounces counted by the scene took the combo 0 → 1 → 2, window refilled, "+1" at the pet, COMBO 2 shown, no landing shake. A real bounce off a trunk could not be driven from the pane (placing the pet by script was unreliable).
- [x] Wallbounce "On the" anywhere (owner's follow-up the same day: it was the property meant; OK'd plan): `ClimbWall.anywhere`, `freeWallAt` / `wallCentre` (`tests/wallAnchor.test.ts`: centred where asked, face toward the wider side, kept inside); `updateWall` `centreX`; side anchors skip anywhere trunks. World Builder (browser pane, atlas climb 01, port 5177): wallbounce 1 set anywhere stayed (nudged 24 px in, its buried part brought inside), X 360 drawn free in the middle; dragged to x 515 with no snapping; card showed On the anywhere and X (its middle); back to left side dropped `anywhere` and showed Buried %. Draft restored; nothing saved to the repo.
- [ ] On a phone: the buttons' real size and reach, the pet and next landing still visible, the game-over pill with the iPhone font; an anywhere storm or bees in real play (the game's `DangerField` reads the same spot; not played).

## Milestone 9z16 — Floor-skip chain rewards (2026-10-31)

Owner's spec: DOUBLE SKIP!, TRIPLE SKIP!, SUPER SKIP!, POWER SURGE!, MOMENTUM BURST! at the top centre for chained combo skips, all configurable. Owner's OK the same day to my plan: a chain is established at 2 and its reward shows on every landing from the 2nd; the ultimate's landings don't count; "+n FLOORS!" stays.
- [x] Config `SKIP_CHAIN` (`config/skipChainConfig.ts`); detection and safe resolution `state/skipChain.ts` (`tests/skipChain.test.ts`, 20 tests: every reward, priority, transition then the bigger skip's own chain, interrupted and reset chains, duplicate and rapid landings, disabled reward and system, new wording and thresholds, invalid values, overrides, intensity order, reduced motion).
- [x] `effects/SkipChainBanner.ts` hooked in `landingImpact` (combo end and the ultimate reset the chain). Browser pane at 375 × 812 (720 × 1559 logical), random run, landings fed through `landingImpact`: +2 +2 → DOUBLE SKIP! at (360, top + 150), clear of the floor counter, timer and pause; +2 +2 +5 replaced it with MOMENTUM BURST!: rises 25 px while popping to 1.16, shake, 12 sparkles and rays, float and fade, hidden at 1.3 s. The pane reports reduced motion: the plain fade ran (no scale, shake or sparkles). A scene restart mid-animation: no errors, fresh state. No console errors.
- [ ] Not played by hand (the pane can't drive real skips); not seen on a phone; no sound (no audio system).

## Milestone 9z17 — World selection: guide to ATLAS / ENDLESS (2026-10-31)

Owner: once a world is selected (by the player or by default), a guide highlighter for choosing between atlas and endless. Owner's OK the same day to my plan: glow + bubble, every visit, ATLAS alone until the atlas is found then both, "Pick your climb!".
- [x] `OPENING.worldSelect.guide` (delay, glow rings/colour/pulse, bubble, wording); `WorldSelectScene` `queueGuide` / `showGuide` / `placeGuide` / `hideGuide`: shown 0.5 s after the fade-in or a change of world, gone on a tile tap or another world. Presentation only, nothing saved. Build and 204 tests pass.
- [x] Browser pane at 375 × 812: atlas not found → gold pulsing rings on ATLAS and "Start with the ATLAS!" above it, ENDLESS untouched; atlas found (set in the pane's storage, then removed) → rings on both and "Pick your climb!" centred above them, clear of the tiles' words. No console errors.
- [ ] Not seen: switching world (only one world), the guide going away on a tap (the tap leaves the screen), a phone.

## Milestone 9z18 — Backend API: guest, runs, pictures, leaderboards (2026-11-02)

Owner's spec, answers and "build ui now" the same day, with API changes for blank country, `worldId`, retry-safe registering and a readable `Retry-After`.
- [x] Non-UI: `ONLINE`, `game/src/online/`, env vars, `ClimbScene` hooks. Build passes; tests pass with a fake client.
- [x] Real browser against dev on `localhost:5173`: first load registers (`Climber_xus7ay`), reload doesn't; failed `fetch` queues a run, the `online` event sends it, `Completed`; rename, taken name, bad name, country; 3 pictures (PNG, WebP, JPEG), 512 × 512 for the first (a 300 px one stays 300), untainted Phaser texture in WebGL; history; both boards show the runs with name, country and picture.
- [x] Real `ClimbScene` end paths (pet moved and timer set by script): endless fall and menu Restart, atlas found submit; floor 0, atlas fall, random run, test-play don't. World Builder: online off, no device ID, no calls.
- [x] API changes in the code (`worldId` saved with each run, old runs read as `the-sprout-trail`, boards per world, blank country, returned user as the truth). Checked against a **local mock only**, with the real generated clients: requests carry `worldId`, a real `ClimbScene` fall sent `the-sprout-trail`.
- [x] Panels and buttons (GAME_DESIGN §10.6), checked at 375 × 812 against the mock: buttons clear of the title; both tabs; missing name, country, picture; own row; 503 and 429 messages and TRY AGAIN; rename, taken and bad names; country; picture through the file input and onto the button; My Runs with a waiting run; 403 message, leaderboards still work; no API = no buttons, no requests.
- [x] Against dev once deployed (2026-11-02, browser on `localhost:5173`): a guest registered after the deploy gets the same user back, whatever name and country are sent; 409 for another device's name; null, empty and absent country give `countryCode: null`, and Profile shows "Not set" until one is picked; a real `ClimbScene` run, an atlas run and an old stored run without `worldId` all come back as `the-sprout-trail` and `Completed`, on that world's boards; another world's board is empty; panels, picture upload (512 × 512) and the button's cross-origin texture work; `X-Correlation-Id` readable in the browser on 200 and 400.
- [x] Owner's bugs (2026-11-02): typing W, A, S, D in the name field after a run did nothing, and panel clicks pressed what was behind (a click over ATLAS started a run). Both reproduced with real clicks and keys; after the fix W A S D X F P, Space and Left reach the field, a click over ATLAS and a shade click over the avatar button press nothing, and the button still opens Profile.
- [x] Story reader, same cause (2026-11-02): before, a click on its title or edge reached the game and P opened the run's menu under it. After, with real input: title and edge clicks reach nothing, P does nothing, the edge, Esc and CLOSE each close it, back to the book.
- [x] P or Esc with the atlas book open no longer opens the run's menu behind it (`toggleMenu` returns while `atlasBook` is set). Real keys: P still opens and closes the menu in a run; with the book open P and Esc do nothing; the book's CLOSE returns to the menu; P then resumes the run.
- [ ] **Guests registered before the deploy aren't recognised:** the pane's older device with its local id removed got a new user, not its own (after that, the new one is returned). The game only re-registers without a stored id. Reported to the owner.
- [ ] A real 429: none in 300 requests (150 leaderboard, 150 `getGuest`, 8 at a time). `Access-Control-Expose-Headers` names `Retry-After`; reading it was only exercised on the mock.
- [ ] Not seen: real network loss (`fetch` was made to fail), a real 5xx, a run played by hand, a phone (touch scrolling, the on-screen keyboard, the real file picker), LOAD MORE with a real second page, Cloudflare Pages, the 7-day drop on a real clock.

## Milestone 9z19 — Side anchor walkable end to end (2026-11-02)

Owner: "the side anchor has an open at the end so players are falling when they moved to the end" and "sometime players expect theyve landed on it because they atlease reach the branch but still fell". Before: collision only covered x 520–1290 of the art, a gap of 0.492 × width at the anchored end, past the 72 px body for widths over 146 (24 of 48 anchors in the atlas climb, 34 of 56 in the endless climb). Real keys, 187 px branch: fell at body x 19 (left), 628 (right), about 139 (trunk face 120).

- [x] Collision from the edge or trunk face to the leaves' edge: world.json `solidX` [141, 1826], `anchorSolid`, `ClimbStream`; art and saved climbs unchanged. Evidence: `tests/wallAnchor.test.ts`, `tests/content.test.ts`.
- [x] Walks to the anchored end without falling. Evidence: real keys, 187 px branches: body at x 0 (left), 648 (right), 120 and 528 (trunks), never left the ground.
- [x] A landing on the leaves holds. Evidence: real keys, body landed at x 296 (old surface ended at 279), counted as #1; walks off at about 409.
- [x] The World Builder re-measures `solidX` when the image is picked. Evidence: `tests/measure.test.ts`; builder opens with no console errors.
- [x] Saved climbs: every hop still works; the reach checks don't see the wider span. Evidence: scratch comparison with the wider span: 0 hops broken of 386 (atlas) and 898 (endless); new arc catches 5 (atlas) and 2 (endless), of which 3 are forward, #26, #36 and #84 in the atlas climb, on a normal hop. Owner: leave as is.
- [x] Looks attached (owner: "it looks detached from the side where its anchored"): the wood runs past the cut end, drawn only. Cause: screens wider than 9:16 show past the world's edge (19 px at 662 × 1117, 664 px at 1280 × 800), plus the cut end's uneven outline. Evidence: screenshots at both sizes, both edges, trunk behind its face; `tests/wallAnchor.test.ts`.

## Milestone 9z20 — Android package (2026-11-02)

- [x] Capacitor 6.2.3, `game/android/`, `npm run android:build` and `android:install`. Evidence: a 70 MB debug APK installed and opened on a Galaxy A56 (Android 16); title screen shown, WebGL, no console errors, 505 MB on the title screen.
- [x] The owner's icon, portrait lock, plain launch colour. Evidence: built from `assets/app-icon`; no app icons in `game/dist`.
- [ ] The phone checklist in the app: the black bars (not full screen), back button, going to the background, memory during play.
- [x] Saves in native storage (2026-11-03). Evidence: `tests/savesMirror.test.ts`; on the Galaxy A56 the real saves moved across on the first launch, then with `app_webview` deleted and the app reopened the same user, name, picture and message came back, and the native file was unchanged (no new device ID).
- [ ] Surviving an uninstall or a new phone: needs Auto Backup checked (off on the owner's phone) or sign-in.

## Milestone 9z21 — Phone round 1 (2026-11-03)

- [x] A height pays once a run, charges and big jumps. Evidence: `tests/abilities.test.ts`; in the game, keys sent by script, the same floor reached three times: 1 charge, not 3. Big jump only by reading the code.
- [x] `Charging` and `+1 JUMP`. Evidence: both on screen at 375 × 812, `Charging` in white, `+1 JUMP` 46 px gold (owner, 2026-11-03).
- [x] Tabs ATLAS, ENDLESS. Evidence: real clicks; opens on ATLAS.
- [x] Louder skip rewards. Evidence: `tests/skipChain.test.ts`; screenshots of DOUBLE SKIP!, TRIPLE SKIP! x4, MOMENTUM BURST! wide and at 375 px, started by script; rays, flash and sparkles on with reduced motion forced off (the pane has it on).
- [x] Celebration messages. Evidence: real clicks and typing on dev: a link and a blocked word refused with their own text, over 60 blocks SAVE, saved, kept after a reload, removed. The bubble and its pop-up with messages added to the real answer in that page only (no board entry of ours has one): above the name, closes on the same bubble, a tap, a tab change. Closing on a scroll not tried.
- [x] A generated name the filter refuses gets another. Evidence: `tests/online.test.ts` only.
- [ ] Report and block before a public release.
- [ ] All of it on the phone by the owner (installed, not yet played).

## Milestone 9z22 — Sound and music (2026-11-03)

Owner's 23 files moved from `assets/_temp/` to the list's paths and played by a small audio system (GAME_DESIGN §2 Sound).

- [x] Files moved, hashes unchanged; paths in content, checked by `npm test` (251 pass) with unknown ids refused. Rules unit-tested (`tests/soundRules.test.ts`).
- [x] In the browser, by real keys: footsteps in turn, treat, soft landing, double jump. By calling the game's own code or faking its state: combo notes rising (rate 1.059 to 1.587), combo end, aura min, mid, max, "+n FLOORS!", mana, +1 JUMP, orb, wall grab and bounce, dizzy.
- [x] Music in the browser: home loop kept across home, pet and world screens with no loading screen; climb loop replaces it and the home loop is released; game-over and celebration stings; climb loop back on retry; home again after a run. Mute measured at the output: peak 0.17 on, 0 muted. Pause and resume on the hidden and visible events, fired by hand.
- [x] On the owner's phone (Samsung SM-A566B, debug APK, real touches, measured through the WebView's audio): the home loop starts on the home screen with no touch and stays across the pet and world screens; the climb loop starts about 4 s after choosing a climb; footsteps, landings, +1 JUMP; Sound off measured 0 and on again; the Home key silences it (0) and coming back resumes (home loop at 11.1 s); a fall on a first climb plays the 6 s celebration sting; the climb loop returns on retry.
- [ ] **Not heard by anyone yet:** volumes, timing and whether the `.mp3` loops have an audible gap need the owner's ear. `move-land-soft` (0 dB) is now played at 0.5.
- [x] Owner's `move-jump.mp3` added and the soft landing halved (it peaked at 1.10 on the phone). Browser, real key: the jump file plays once per jump; landing at volume 0.5.
- [x] Owner's replaced `move-jump.mp3` (peak -7.7 dB) on the phone, same hash in the APK's files: five real jumps each started the jump and then a landing 0.8 s later; output peak at most 0.53, under the 1.0 limit, on the ground floor with the climb music.
- [x] Owner's two skill sounds moved to the list's paths and played on a cast (pet.json `skillSound`). On the phone, real touches, jump then skill: Choco's QUAKE started the 0.98 s file, Boba's CARROT the 1.54 s file, each once; output peak at most 0.51 with the climb music. `npm test` 251 pass.
- [ ] Not triggered on the phone: game-over sting, heavy landing, combo notes, aura, treat, mana, orb, wall grab and bounce, dizzy, double jump, atlas (all but the heavy landing and atlas sting seen in the browser).
- [ ] One 0.48 s effect started as a retry began (seen once on the phone, probably a landing); not looked into.
- [ ] Files to replace or supply: `ASSET_INVENTORY.md`, Sound.

## Milestone 9z23 — Loading screen: the Trail Walk (2026-11-03)

The plain LOADING bar replaced by the pet walking a platform over the home tree (GAME_DESIGN §10). No new art.

- [x] On the owner's phone (Samsung SM-A566B, debug APK, real touches): a first climb's load, recorded on video: pet walks, treats go as it passes, percent rises to "Getting ready…", two taps gave two hops, and the climb then started normally with the pet standing. Menu load: the rolling treat. No console errors reported.
- [x] Startup: the two extra files were in at about 540 ms, inside the 2.5 s splash.
- [x] World Builder, opening a climb: plain colour, tip and percent, then the editor; no console errors. `npm run build`, `npm test` (251 pass).
- [ ] Measured limits: about 7 frames a second during a climb load and a freeze of about 1.2 s at its end, before and after this change; the screen doesn't change either. The load itself isn't shorter.
- [ ] Not tried: a browser build on a slow network, landscape windows, memory compared with before.

## Milestone 9z24 — Skip lightning sound, banner shake and glow, tap prompt, leave question, username (2026-11-03)

Owner's plan OK'd. GAME_DESIGN §2, §10.

- [x] `skip-lightning.mp3` moved to the list's path. Browser, calling the landing's own code: +3 played `reward-skip`, +5 played the lightning at volume 2.
- [x] Banner, browser at phone size, measured over each reward: shake 9 → 30.7 px sideways, tilt 0.026 → 0.089 rad, glow 701 → 1099 px wide and alpha 0.5 → 0.85 from DOUBLE SKIP to MOMENTUM BURST; x4 above x2; screenshots show the glow. With the browser's reduce motion on: no shake or glow. Rule unit-tested (`npm test`, 252 pass).
- [x] Tap prompt, browser, real update loop with latched presses: on at 517 ms with no tap, off after a JUMP or ultimate tap, off during rapid tapping, back when tapping stops, off when the ultimate ends. Screenshot shows the ring and `TAP TAP!`.
- [x] Leave question on the owner's phone, real touches: before the first move RESTART just restarts; after a jump it asks; KEEP CLIMBING returns to the menu; HOME shows its own label; RESTART confirmed resets the timer. Username on the phone beside the picture.
- [ ] Not on the phone: lightning sound, banner, tap prompt (a +5 and a full meter weren't reached by hand). Nobody has heard the lightning sound. CHANGE PET's question and leaving by HOME's question not pressed through. A long username's cut not seen.

## Milestone 9z25 — Ads with test IDs (2026-11-03)

The owner's placements (GAME_DESIGN §13b), on Google's public test ads. No real ads or earnings yet.

- [x] Rules unit-tested (`tests/adRules.test.ts`; `npm test` 258 pass).
- [x] Daily gift on the owner's phone, real touches: button under the title; test video played; treats 658 → 668 after it ended; marked taken for the day, and the button gone afterwards (coming back to the screen not tried).
- [x] Banners on the phone: under the leaderboard, clear of the board; on the pause menu, clear of the lifted panel, gone on RESUME.
- [x] Retry video on the phone, using a temporary build that could end a run on command (reverted; the retry tap and ad were real): retries 1 and 2 no ad, retry 3 the test video; closing it started the run with the climb loop playing; retries 4–7 no ad (under 5 minutes).
- [x] Climb-pick video on the phone, real tile taps, with the last ad's time set back 10 minutes on the device to skip the wait: picks 1 and 2 went straight to the climb, pick 3 played the test video, and closing it opened the climb. `npm test` 260 pass.
- [x] New player rule on the phone, real tile taps, with the record's times set on the device: with enough picks and time, under 30 minutes no video, past 30 minutes the video. Unit-tested (`npm test` 261 pass).
- [x] World selection banner on the phone: the tiles and their glow clear of it; it stays under the leaderboard, and goes on entering a climb. Layout seen on this phone (1080 × 2340) only.
- [x] More banners on the phone (owner): Profile, clear of the panel, gone while the keyboard is up and back afterwards; atlas book and story reader, clear of both, handed back to the pause menu on closing. Hiding it for the keyboard checked after install.
- [x] Game-over banner on the phone (a temporary build ended the run on command; reverted): card clear of it; retry gone with the banner gone.
- [x] Fixes after the owner's review (2026-11-03): loading banner removed; game-over banner 1 s late; 4 videos a day; the 30 minutes for every video. Rules unit-tested (`npm test` 262 pass). On the phone, a temporary end-run build (reverted) with the record's times and counts set on the device: under 30 minutes no retry video; 4 today no retry video; 3 today the video, then 4. Screen recordings: no new banner during a first climb's load (world selection's goes in its first moments); game-over banner about 2 s after the card (the delay plus the ad loading).
- [ ] Not tried: a retry or the gift with no network or no ad loaded (first-session and no-ad paths go through the same plain retry); a real day change; a very long video; the leave question's restart with the banner up.
- [x] The owner's AdMob ad unit IDs saved in `config/adConfig.ts`; test ads stay on, so nothing changes in the game.
- [ ] Before real ads: the checks in §13b. Not checked by anyone yet.
- [x] The owner's ad units in test mode, debug builds only (owner, 2026-12-11; `docs/RELEASE_GUIDE.md`). Scratch builds: the device ID and owner units only in a debug build with `VITE_AD_TEST_DEVICE` set, not in a release-mode build with it set; that APK has the owner's app ID, a normal one the test ID, neither an advertising ID permission. `npm run build` and `npm test` (451) pass.
- [x] That build on the phone (Galaxy A56, installed over OMS Dev, save kept): the log says a registered test device; world selection's banner came from the owner's unit, labelled "Test Ad" in a screenshot; the owner's video unit loaded. No ad tapped.
- [ ] Not seen with the owner's units: a video playing, the daily gift (its video wasn't requested), the other banner places.
- [x] The video moved to a run's end (owner, 2026-12-11: Google Play bars one between a tap and its result); the climb-pick and retry videos are gone. Rules unit-tested; `npm run build` and `npm test` (448) pass.
- [x] On the phone (the owner's units in test mode, the ad record set to make a video due, then restored; runs ended from the debugger by calling `endRun`): GO went straight into an endless climb; ending the run played a "Test Ad" video, then the game-over card; ONE MORE STEP! started a run with no video; the next run end showed the card with no video.
- [ ] Not seen: a video after a real fall or from TRY IT.
- [x] Game over's banner moved to the top, above the card (owner, 2026-12-11): the climbing banner stays up, also over the leaderboard, which starts below it. `npm run build` and `npm test` (448) pass.
- [x] On the phone (runs ended from the debugger): one "Test Ad" banner stayed at the top through the climb, game over, the leaderboard and ONE MORE STEP!, with no new ad request; card and board sat clear below it.

## Milestone 9z26 — NPCs on the climb (2026-11-03)

The owner's four sprites, placed at random, speaking word by word (GAME_DESIGN §1).

- [x] Rules unit-tested (`tests/npcPlacement.test.ts`; content checks in `tests/content.test.ts`; `npm test` 271 pass).
- [x] On the owner's phone, a temporary build that moved the pet to the NPC (reverted), recorded and timed: Baggus on platform 20, plan 20, 45, 75, 127, 164; first word about 1.6 s after coming into view; one word every 0.2 s; talking animation while the words came, rest pose after; Choco answered with an Endless line; both bubbles gone.
- [x] World Builder: the list shows Baggus, Coral, Espi and Joji from `assets/npc`; saving changed only `npcs` in world.json; no console errors.
- [x] Bubble timing fixed after measuring it 1.84 s after the last word: it now starts fading at 1.5 s. Not re-timed on the phone.
- [x] Bubble rebuilt (see-through, autosized, two rows then pages, smaller text) and the pet's own lines added. `npm test` 276 pass. On the phone, the temporary build: two-row lines at about 400 px, a long line paged, a reward moment spoke at a forced chance and stayed silent at a forced miss, a random line played when its timer ran out. World-specific and reward lines not seen in real play.
- [x] Bug fixed: the climb-pick video's fallback tap fired on the tap that started it, so the climb began behind the video (found in a recording; 9z25 had reported this as working). The fallback now arms after 2 s. Checked on the phone: the world screen stays until the video is closed.
- [x] Pet lines on the skill, the ultimate and its end, by chance. `npm test` passes. On the phone, the temporary build with the chance forced: a real skill cast, the ultimate's start and its end each spoke their own list.
- [x] Placement changed by the owner: first on platforms 1–10, then every 50–80 floors. Unit-tested over 50 seeds.
- [ ] Not tried: a new folder appearing in the editor, the not-ready note, Atlas lines, Boba answering, a line during an ultimate or the collapse wave, a real climb up to an NPC by hand, memory compared with before.

## Milestone 9z27 — World selection's menu and pet button (2026-11-03)

The owner's menu, on world selection (GAME_DESIGN §10).

- [x] On the owner's phone, real taps: the pet and menu buttons beside the cup; the panel with the banner clear of it; Tips listing 18 tips; the Dex link opening the dummy address in the reader; About; Show NPC and Show Dialogues saving off and back on; a climb with both off showed no NPC or bubble in view; the pet button opening pet selection. `npm test` 276 pass.
- [ ] Not tried: choosing a different pet from it, a build with no API (the menu in the corner), long usernames with the smaller room, shorter screens, Show Dialogues off for a whole climb.

## Milestone 9z28 — Ready for Google Play (planned 2026-11-03; waiting for the owner's OK)

Three parts, in the owner's order (2026-11-03): the API, then the game, then the build for the Play Store. One step at a time.

**Part 1, the API** (the separate `OneMoreStep_API` project; dev first, then prod). The API session reports all but the last item live on dev at `eff7472`. Ticked where checked against dev on 2026-11-04 with throwaway guests in the world `test-world-9z28`:
- [x] No photos: upload routes and S3 pictures gone; each player has a `profilePictureRef`, sent by the game at registration as free text (API `0d6a6ee`). On dev: a new guest got `boba-1` back on the profile and the leaderboard; registering again from that device kept it; none stays null.
- [x] Reports of a player's name or celebration message: an endpoint, saved reports, and a private way for the owner to review them and to remove content. The endpoint, repeats and hiding after 3 reporters with runs checked on dev; the owner's review through the admin app on dev (Part 2b).
- [x] Terms accepted before a typed name or message. `TERMS_NOT_ACCEPTED` before, `TERMS_VERSION_MISMATCH` for a wrong version, 200 after, on dev.
- [x] Delete my data: the guest, picture, runs and leaderboard rows. 202, own routes 404 at once, off the test board within about 6 s, `DELETION_PENDING` then a new guest within 5 s, on dev.
- [ ] Name and message filter tested against common tricks, and existing names and messages checked once.
- [x] Prod deployed and smoke-tested with these changes. The API session reports dev and prod on `c1ce478` and its smoke test passing 70 of 70 on prod. Reported, not checked from here: nothing here has called prod.

**Part 2, the game:**
- [x] Pictures: dummies of all six characters on a background, from content JSON; every avatar drawn from `profilePictureRef`; the upload code removed from Profile. `picture.ts` and its tests gone, no file input; six draw in the browser under their first names, since renamed `choco-1` and so on (owner, 2026-11-04); null, `pawquake`, `Choco` and `constructor` fall back; the world selection button seen with a picture and its icon; `npm test` checks names and boxes.
- [x] A random picture for each new player. In the browser on dev, the real game registered with `espi-1` and drew it on world selection. `randomProfilePicture` by unit test.
- [x] Fallbacks on the leaderboard, with a stood-in board: no picture and an unknown name (`<img src=x>`) show the first letter, with no element created; a null username shows "Unknown climber" with its picture.
- [x] MY RUNS says old runs drop off. In the browser, with stood-in runs.
- [x] The prod config: `game/.env.release` and `npm run build:release`. `tests/releaseConfig.test.ts` builds it: prod addresses in, dev out; a plain build has none of prod's. The Android build doesn't use it yet (Part 3).
- [x] Choosing a picture. In the browser on dev: the grid marks the current one, a tap saved `boba-1` and updated Profile and the world selection button from the response; a stood-in 429, offline and 400 each gave a message and kept the picture; a tap on the current one sends nothing. By script on dev (API `c1ce478`): choosing from null, the leaderboard showing a change within a read, registering again keeps it, spaces rejected, another device 403, a real 429 with `Retry-After`.
- [x] The picture modal: CHANGE PICTURE, a large preview, SELECT (owner, 2026-11-04; replaces the grid). In the browser at phone size on dev: a tap only previews and sends nothing, SELECT saved `coral-1` and updated Profile, CANCEL and a stood-in 429 kept the picture, the 429 kept the modal open.
- [x] Shop limits per climb: ultimate 4, mana 6, double jump 25 (owner, 2026-11-04). `state/store.ts` by unit test; in the browser with stood-in treats and capacity: exactly 6, 25 and 4 sold for 535 treats, SOLD OUT on each, and a restart back to 6, 25 and 4 left. Not reached in real play.
- [x] The owner's picture folder: `assets/profile-pictures/`, each `{name}-{increment}.jpg` listed in `game.json` (owner, 2026-11-04). A temporary 96 × 48 test jpg drew as its centre square in the browser, and was removed; validation by unit test. The owner's six are listed and replace the dummies; seen in the modal in the browser and on the phone (SM-A566B).
- [x] End of climb: VIEW LEADERBOARD under ONE MORE STEP!, and no tap anywhere (owner, 2026-11-04). In the browser at phone size on dev: taps outside and on the card did nothing, the button opened only the Endless board after an endless run and only the Atlas board after an atlas run, with no tabs, while world selection's trophy keeps both; Space and CLOSE didn't retry, ONE MORE STEP! did. Not seen on the phone.
- [x] Leaderboard LOAD MORE to the top 500 and a your-rank bar from loaded pages only (owner, 2026-11-04; API `a1c8919`). On dev in a test world, 7 throwaway guests, page size cut to 3 in the browser: ranks 1–7 continued, LOAD MORE went at the end, the bar went from the not-loaded line to the rank once the row loaded, and a bad cursor got the real 400 and reset to page 1. Faked responses at phone size: short and empty pages kept the button, an empty first page, a repeated player and repeated self dropped, ended at 500 and earlier, a failure kept the rows, tabs asked once, the bar came and went on scroll; a real click on LOAD MORE worked. Unit tests. On the phone (SM-A566B, debug build on dev, world selection's board): real taps on LOAD MORE with continuing ranks and the line turning into the player's row, real swipes bringing the bar up and down, room kept for the banner. Not seen: a real board of 500, the end-of-climb board on the phone.
- [x] Own recent change over the board's row and bar, for the API's 30-second cache (`2878646`; owner, 2026-11-04). On dev with a throwaway guest in the test world: straight after changing picture and name the API's board still had the old ones while the row showed the new, rank and score the API's; 10 reopenings in 10 s showed the same with no errors; a new best and the changes reached the board directly after 31 s, reads all 200. Faked stale board: its own values came back at 60 s. Message and country by unit test only. On the phone: a new picture chosen through Profile showed at once on the Profile button, the row and the bar while the API's board still had the old one, and the board had it within about a minute (not timed exactly). Not seen: prod's timing.
- [x] Pause HOME to world selection, About's memorial link gone, the menu's Update Notes and Issues / Suggestions button (owner, 2026-11-04). In the browser at phone size: real clicks on the menu, on HOME (it landed on world selection with no console errors) and on a closed older note added by script, which opened; scripted clicks showed About with only BACK and the dedication kept, the launch note open, and Issues / Suggestions changing nothing. Unit tests for the file. WARP WORLD removed: real clicks in the browser showed RESUME, RESTART, CHANGE PET, HOME, then the switches, and HOME still landed on world selection. Not seen: the phone, HOME's leave question after the timer has started.
- [x] Issues / Suggestions form, its personal-details note, a Privacy Policy link, child-directed ad requests (owner, 2026-11-04; API `3f839ab`). On dev with a throwaway guest in the browser: a typed message with a line break and HTML sent as typed (201) and the form cleared; empty and 2,001 characters kept SEND off and the API refused them (400 `VALIDATION_FAILED`, `ISSUE_TOO_LONG`); a double tap sent once; a 429 kept the text and said about 30 minutes (Retry-After 1771; the API's two 400s seem to count toward its limit of 5). Faked offline, 500, 404 and 400 kept the text with their messages. On the phone: typed with the real keyboard, box and SEND above it after moving the box up, sent, and the Privacy Policy button opened the phone's browser; test banner still loaded with the setting on. Not seen: the page drawn in that browser (the screenshot was black), the flag's effect on a real ad, a 403 from the real API.
- [x] Issues in the admin app against the real dev API (owner, 2026-11-04; API `0d9dcfd`), with the owner's dev key: the game's messages listed under the right players, HTML shown as text with line breaks kept; Resolve moved one to Resolved with time and name, and resolving again in a second tab returned the first decision (200, same time); Delete's Cancel sent nothing, Yes removed an open and a resolved message (200, no text left on the page, gone after Refresh), and deleting again in the second tab said already gone (404). No 500s. Load more not seen against the real API (too few messages). Not run on prod.
- [x] Store screenshots in `assets/store-registration/` (owner, 2026-11-04): 8 each for phone, 7-inch and 10-inch, sizes read from the files, and out of the game's bundle. Gone through by eye, not every image at every size.
- [ ] Before publishing: retake the screenshots if the screens change. The end card's FLOOR label touches its number: the owner left it as it is.
- [x] Package name `com.onemorestepatlas.game`, to match the owner's Play Console listing (owner, 2026-11-04). Debug APK read with `aapt`: that name, no advertising ID permissions. Installed on the phone beside the old app: it opened, origin `https://localhost`, and a new guest registered on dev (201).
- [x] The Android app's origin. On an SM-A566B, reading a debug build's WebView: `https://localhost`, sent as `Origin`, and dev answered with it allowed. It reported itself as native Android, the branch that sends `deviceType` `Android`.
- [x] Terms screen (no adult check). In the browser on dev: asked before a typed name and message, NOT NOW keeps the typed text, I AGREE saves, asked again on the API's refusal, none for clearing a message.
- [x] Report and block on the leaderboard. In the browser on dev: options hidden for a generated name, no message and the own row; the same thanks each time; block, its row, reopening and unblock.
- [x] Delete my data. In the browser on dev: warning, keep, delete, then a new guest, with the queue cleared and other saves kept; `DELETION_PENDING` (stood in for) and a real web-style delete both recover; 403 stays unusable; unit test for the native copy.
- [x] Hidden content explained. In the browser on dev, hidden by 3 real reporters: both notes, the same name stays hidden, a new name and message show.
- [x] Every API error has its words. Real on dev: terms, link, taken, 404, 403. Stood in for by a fake `fetch`: too long, characters, word filter, conflict, 413, 429 with and without a body, 500, 503, offline.
- [ ] Not verified: the owner's play through on a phone, and the chooser's look there; a new guest registering as `Android` from the app itself; the native copy only by unit test; a truly offline device. The terms link was not opened from inside the game; the page itself answers 200 and shows version `2026-11-draft`, the same as the API's.
- [x] Ad placements for all ages (owner, 2026-11-04): pause banner moved to the top, videos 1 s after the tap, 16 px more above world selection's banner. On the phone with test ads: the pause banner at the top on each pause, gone on RESUME, at the bottom in the atlas from the menu and back at the top on closing it, at the bottom after HOME; world selection showed the extra gap; a due climb-pick video had the banner gone and no ad about half a second after the tap, the ad up by about 4 s; closing it started the climb. The exact 1 s and the retry video not measured.
- [x] The game-over banner's gap to VIEW LEADERBOARD: the banner is now at the screen's top, far from both buttons (seen on the phone, 2026-12-11). Test ads stay on.
- [x] Advertising ID out of the app (owner, 2026-11-04; Google Play's Families policy). `aapt dump permissions` on the debug APK and the phone's package list: no `AD_ID` or `ACCESS_ADSERVICES_AD_ID`; the phone logs the failed Ad ID check, as expected; the test banner still loads. The plugin sets child-directed and rating G once at start, for every request (read in its code). `ACCESS_ADSERVICES_ATTRIBUTION` and `_TOPICS` removed too (owner, 2026-11-04): `aapt dump permissions` on the debug and unsigned release APKs shows neither; installed over the app on the Galaxy A56, saves kept, the test banner shows and the retry video loads. The daily gift video not seen (no gift on offer then), and no video played to its end. The real ads' behaviour not seen.
- [x] The privacy policy's Ads section reworded for child-directed ads (site commit `0a508a4`, 2026-11-04).
- [ ] Consent (**Confirmed**, owner, 2026-12-11): no consent form; the EU, UK and Switzerland are left out of the first release in Play Console, still to be set there by the owner. Then check AdMob's dashboard for privacy warnings. No lawyer will be used (owner, 2026-11-04).
- [x] Privacy policy and terms published on migslab.com (owner, 2026-12-11; site commit `2e4d9d0`, seen live), now covering custom climbs, treats and help; the API's terms version is `2026-12` (`9173603`, 739 API tests pass; pushed to dev, deployment not checked).

**Part 2b, the admin app** (`admin/`, local only, never published):
- [x] Runs at exactly `http://localhost:4175`. `npm run dev:admin` serves the build there; a second start fails on the taken port instead of moving.
- [x] The game and World Builder can't import it. `tests/adminBoundaries.test.ts` covers every import form and the asset globs. It found the game's glob bundling `assets/admin-icon/`, now left out (`game/dist` has none of them).
- [x] No secrets in the build. `tests/adminBuild.test.ts` builds with stand-in secrets in the environment and finds none, nor anything shaped like a MAC address; the app's source has no logging, environment reads or HTML writing.
- [x] Installable as a PWA, by Chrome's own check rather than an actual install: headless Chrome's `Page.getInstallabilityErrors` returned none, the manifest had no errors, and the app reopened offline. Icons match `assets/admin-icon/` byte for byte.
- [x] The service worker caches no API calls. The real `sw.js` under test ignores all API requests; in the browser, after a real dev call, the cache held only the app's files.
- [x] Strict security policy: header and meta tag, with no third-party or inline resources; in the browser, hostile text from a stand-in API showed as plain text with no elements created.
- [x] Settings: dev by default, prod marked by a banner, the title and the confirm wording; Forget empties storage. In the browser and by unit test.
- [x] A wrong key on dev: fake values got a real 401 through CORS, exactly one call was made, and the app went to settings and stopped.
- [x] Screens, against a stand-in `fetch` in the browser: paging, the actions offered, confirmations, every error's words, a 401 from an action, delete and audit lookups, phone width.
- [x] On dev with the real key, typed by the owner, on 6 throwaway guests (all deleted after), checked from the player's side through the guest API: summary and list; restore (hidden name shows again); clear message (null); replace name (`Climber_fpzc6z`); dismiss; each report's audit has one record with actor `owner`, source IP and correlation ID, and no player text; player delete 202, then the guest's routes 404 and `DeletePlayer` in the player's audit.
- [x] Real errors on dev: `REPORT_CONTENT_CHANGED` (name changed after the list loaded; only dismiss offered after the refresh), `REPORT_CLOSED` (a stale second tab), `USER_NOT_FOUND`, `VALIDATION_FAILED`, 401.
- [x] Issues tab (owner, 2026-11-04): list, resolve and delete one message, with `shared/src/services/AdminService.ts` copied from the API's new build. `tests/adminIssues.test.ts`, and the real build in the browser against a stand-in `fetch`: open and resolved lists, paging request, delete with confirm and cancel (no text left on the page), already gone, 500, 401 to settings, hostile text as plain text, 360 px wide. Not yet run against the real API: the route isn't deployed.
- [ ] Not verified: pressing Install in a browser (only Chrome's own check); a real `REPORT_NOT_HIDDEN`, 429, 5xx or network failure (stand-in only); an actor other than `owner` on the real API; prod, on purpose.

**Part 3, the build for the Play Store:**
- [x] Android: Capacitor 8.6.0 and `@capacitor-community/admob` 8.3.0, API 36, built with JDK 21 and the SDK at `C:\Android`. On a Galaxy A56 (Android 16), installed over the old app: saves and the guest kept, origin `https://localhost` and allowed by dev, no crash in the log.
- [x] Edge to edge on that phone: the panels and story reader moved inside the safe area and above the banner (the Profile panel had run under the status bar and the banner), game over and the atlas given the same room in code. Seen right: home, pet and world selection, Profile with the keyboard up, a climb's HUD and controls, the pause menu.
- [x] Ads on that phone, test ads: world selection and pause banners; the daily gift video played to "Reward granted", and its button went.
- [x] The whole game and its ads rechecked by the owner on the phone, installed from Internal testing against prod (2026-11-04): reported as all good, apart from occasional FPS drops. Play run (unplugged) 90th percentile 40 ms and 99th 61 ms; `.debug` run (USB) 20 and 27 ms (`dumpsys gfxinfo`; different sessions). The game code is identical apart from the API URLs. Likely cause, from the owner: the Play run was on Power saving and unplugged, the `.debug` run plugged in; no controlled rerun. No game code changed for it.
- [x] Release build command: `npm run android:release`, with its checks. Run start to finish with a throwaway key (since deleted): all 10 checks pass, and the password wasn't in the log. The checks fail as they should on a debug bundle (debuggable, dev URLs, debug key) and with `AD_ID` put back in the manifest. Version numbers stay 1 and 1.0. Prod allows the app: an `OPTIONS` on `/v1/users/guest` with origin `https://localhost` returned 204 and that origin (writes nothing).
- [x] The real bundle (2026-11-04): the owner made and reports backing up the upload key, and ran `android:release`, password prompt included. All 10 checks pass: code 1, name 1.0, signed by `CN=Miguel Ramos`, upload certificate SHA-256 `68:B3:6B:ED:2E:86:CE:39:36:92:5E:59:FB:60:F3:D5:A2:BB:1E:8C:3A:92:4C:9E:04:D5:34:A8:6B:D2:5E:20`. Not uploaded yet.
- [x] Play Console: the app, its forms and internal test (release 1 (1.0) live and installed from Play, 2026-11-04).
- [ ] The closed test with 12 testers for 14 days. Owner, 2026-11-04: privacy wording, delete-data page, delete on prod and word filter are done. Closed test set up and submitted to the tester service, Testers Community (2026-11-04); its testing starts about 6 hours later. Not confirmed here: Google's approval of the closed test. Owner, 2026-12-11: the 12 testers' requirement is complete and production access can be applied for (the box stays open until seen).
- [ ] Production access, publish, then the AdMob link, `app-ads.txt` and real ads (`testing` false and the owner's app ID together).
- [x] `app-ads.txt` published by the owner (2026-12-11): `https://migslab.com/app-ads.txt` fetched, 200, plain text, the one line with the owner's publisher ID. The Play listing's website is migslab.com (owner). Not yet seen by AdMob's crawler.

## Milestone 9z29 — Rating and sharing the game (2026-11-12)

From the Testers Community report; the owner approved each part (GAME_DESIGN §2 "Rating and sharing").
- [x] Rate ONE MORE STEP in world selection's menu, only in the app, opening `RATING.storeUrl` outside the game. `npm run build` passes.
- [x] Google Play's rating card asked for once ever, back on world selection after a real ATLAS FOUND! (`rating/rating.ts`, `state/reviewStore.ts`). `tests/reviewStore.test.ts` (asked once, bad values, blocked storage); `npm test` 363 pass. `npm run android:build` builds the plugin into the debug APK; `aapt dump permissions` shows no new permission.
- [x] Share ONE MORE STEP after Rate, only in the app: the share sheet with the selected world's best floor or a plain line, then the store link (`rating/shareMessage.ts`). `tests/shareMessage.test.ts`; `npm test` 366 pass; the debug APK builds with it and `aapt` shows no new permission.
- [ ] Not tried on a phone: the Rate button opening the Play Store app, the share sheet, and the card after a find (it needs the next build; the card shows fully only once the game is live).
- [ ] Open: the card and sharing under the Families policy (§14).

## Milestone 9z30 — Control tips and Show tips again (2026-11-12)

The testers' walkthrough note, as tips (owner approved; GAME_DESIGN §2 "Tutorial tips").
- [x] move, jump and wall tips added to the one-time tips (`TIP_IDS`, `RUN.copy.tips`): move and jump at the first run's start, pointing at < > and JUMP from `TouchControls.rectOf` (so the left-handed row too), wall at the first trunk grab. `tests/tipsStore.test.ts`.
- [x] Show tips again in world selection's menu: `resetTipsSeen`, the button then rests on "Tips will show again ✓". `tests/tipsStore.test.ts`.
- [x] In the browser at phone size (dev server): a first ATLAS run showed "Hold < or > to run." above < >, then "Tap JUMP…" above JUMP; seen list then `["move","jump"]`. Show tips again emptied a saved list and the button read "Tips will show again ✓", disabled. Rate and Share hidden in the browser, as meant. `npm test` 368 pass.
- [ ] Not tried: on a phone; the wall tip in a run (no trunk reached); the left-handed row.

## Milestone 9z31 — Custom climbs (planned 2026-11-12; after the Play launch)

Player-made climbs with an entry fee, ratings, preset reactions and a board per climb. The full plan, its phases and its open decisions: [`docs/CUSTOM_CLIMBS_PLAN.md`](docs/CUSTOM_CLIMBS_PLAN.md).
- [ ] Open decisions settled. Audience, names, review, the atlas unlock, the Operation API, the recovery code, the entry fee, free entries, text objects, atlas-only, limits, private access, editing, refunds, the import cap (after Phase 0) and the recovery code decided (owner, 2026-11-12). Still needed: approval to build, and to send treats online (Phase 0).
- [ ] Phase 0: treat economy measured; 1,500 and 25 confirmed. Counting built (9z32); the measuring waits for production data.
- [ ] Phases 1–6, each its own milestone when started. Phase 1: the recovery code (9z33) and the treat wallet (9z34). Phase 2a, private climbs in the API: 9z35; Phase 2b, public climbs: 9z36; Phase 3, the maker: 9z37; Phase 4, finding and playing: 9z38; Phase 5, ratings and reactions: 9z39; played versions cached on the device: 9z40.

## Milestone 9z32 — Custom climbs Phase 0: measure the treat economy (2026-11-12)

Owner approved building it now so it ships in the production release (`docs/CUSTOM_CLIMBS_PLAN.md` Phase 0). API: `OneMoreStep_API`, not committed.
- [x] API: optional treat counts on `POST /v1/runs/completed` (`api-contract.md`), stored on the run record and history only. `dotnet test`: 641 pass, including validation, the HTTP round trip, storage and no counts on board rows.
- [x] API: `treat-report`, a read-only maintenance command (CSV per player by a hashed ID, plus spreads). Integration test on DynamoDB Local.
- [x] API: `LocalAws` settings so a local run can use DynamoDB Local and ElasticMQ. Unit tests for both addresses and for none.
- [x] Game: `state/treatStats.ts` counts climbs started, pickups, store spending and gifts; each run carries a snapshot. `tests/treatStats.test.ts`; `npm run build` and `npm test` (376) pass.
- [x] End to end on this PC against the local APIs (no AWS): a real endless run in the browser (floor 7, 3 treats) went out as a 202, and the queued message held `treatsEarned 3`, `treatBalance 103`, `runsStartedTotal 1` and the start time. Processing that message wasn't run locally (no queue runner here); it's covered by the integration tests.
- [ ] Not tried: the daily gift's count (needs the phone's ads), a store purchase in a real run, the Android build.
- [ ] After release: 2–4 weeks of production data, then `treat-report` (by the owner, within the 30 days runs are kept), and the owner confirms or changes 1,500 and 25 and sets the import cap.

## Milestone 9z33 — Custom climbs Phase 1, part 1: the recovery code (2026-11-12)

The owner's decisions in `docs/CUSTOM_CLIMBS_API.md` "Recovery code"; owner approved the plan. API: `OneMoreStep_API`, not committed.
- [x] API: `POST /v1/users/{userId}/recovery-code` and `POST /v1/users/recover` in the Guest API (`api-contract.md`), a `RECOVERY#` claim per keyed code hash (`database-design.md`), the move and the old code's removal each in one transaction, limits per device and IP, delete my data removing the claim. `dotnet test`: 657 pass (16 new: codes stored only as hashes, NEW CODE, moving, the fresh guest's deletion leaving the device with the recovered guest, the old device starting over, wrong and deleted codes, limits, HTTP).
- [x] Game: `online/recoveryStore.ts`, the sync asking once a session, `newRecoveryCode`, `recoverWithCode`, Profile's RECOVERY CODE section with NEW CODE and HAVE A RECOVERY CODE?. `tests/recovery.test.ts`; `npm run build` and `npm test` (382) pass.
- [x] End to end on this PC against the local APIs (no AWS): a new guest got `7WYU-3BKP` in the background; after clearing the browser's storage (a new install, a new guest with its own code), the real Profile panel took a wrong code ("didn't match") and then A's code typed in lowercase: "Welcome back!", A's name and code in Profile, A's routes 200 from the new device and 403 from the old one, and a deletion message queued for the replaced guest. NEW CODE through the panel showed `BDC8-YCF7` and the old code then got 400 `RECOVERY_CODE_INVALID`. The pane was hidden, so the panel was opened from the dev server's modules rather than from world selection's button.
- [ ] Not tried: the Android app (native copy of the code), the panel reached from world selection's Profile button with the game drawn, the look on a phone.
- [x] Before deploying: the owner set `Recovery__CodeHashKey` on dev (2026-11-12); deployed to dev and checked there with throwaway guests (every step as expected). Prod: not deployed.

## Milestone 9z34 — Custom climbs Phase 1, part 2: the treat wallet (2026-11-12)

The owner's choices: an event per climb, earnings capped per floor, the gift by the device once a UTC day, a temporary import cap. API: `OneMoreStep_API`, not committed.
- [x] API: `GET /v1/users/{userId}/wallet`, `POST .../wallet/import`, `POST .../wallet/events` in the Operation API (`api-contract.md`); the wallet and its events under the player's partition (`database-design.md`), each write conditional on the version read; temporary values in `WalletSettingsModel`. `dotnet test`: 670 pass (13 new: empty wallet, import cap and a raised cap, import after events, retries, the earn cap, never below 0, the gift once a day, order, two devices spending at once, validation, another device, deletion, HTTP).
- [x] Game: `online/walletQueue.ts`, `OnlineSync.syncWallet`, `setTreatBalance`, the climb's event in `ClimbScene`, the gift in `ads.ts`. `tests/wallet.test.ts` (10); `npm run build` and `npm test` (392) pass.
- [x] End to end on this PC against the local APIs (no AWS): a player with 300 treats imported 300; a real endless climb in the browser (3 treats, floor 5) kept its event open during the climb and sent it on leaving, both balances 303; the saved balance edited to 99,999 came back as 303 on restart; recovering the account on a fresh install (balance 0) brought its 303.
- [ ] Not tried: a store purchase and the daily gift in a real climb (the gift needs the phone's ads), the app killed mid-climb (the open event is meant to be sent next session; by unit test only), the Android build.
- [ ] Open: the import cap, the earn cap and the event retention (all temporary) from Phase 0's data.
- [x] On AWS dev (owner's OK, 2026-11-12), a throwaway guest: import 120, a climb of 500 at floor 10 credited 70 (430 cut), the same event again Duplicate, a second gift the same day refused, balance read back 200, then deleted (404).

## Milestone 9z35 — Custom climbs Phase 2a: private climbs in the API (2026-11-12)

The owner's choices: the creator's clear is the proof a climb can be finished (no server copy of the checker), private climbs first, preset phrases from a list written from the lore (`game/content/phrases.json`, awaiting the owner's OK). API: `OneMoreStep_API`, not committed. No game screens yet (the maker is Phase 3).
- [x] API: create (1,500 from the wallet in the same transaction, the atlas cleared, the terms, the word filter, a unique name, 3 climbs, 5 a day), the format check (50–500 floors, known kinds, phrase ids only, 64 KB on these routes only), own climbs, a climb and its versions for players with access, entering (a private climb's pass; a public one's daily free entry, then 25), a new pass, renaming and visibility, a new version, removal (no refunds), runs on `<climbId>-v<n>` boards with access checked, and the creator's clear publishing (private) or sending to review (public). `dotnet test`: 685 pass (15 new, including a 45 KB climb over HTTP and delete my data).
- [x] Game: the phrase list and `tests/phrases.test.ts`; the regenerated client. `npm run build` and `npm test` (394) pass.
- [x] Locally (no AWS): the official atlas climb (37 KB, 479 floors, texts swapped for phrase ids) created for 1,500 (2,000 → 500), read back whole by its owner, the owner's run on the pending version accepted (202, queued on `<climbId>-v1`), another player's run refused (403 `NO_ACCESS`), the unpublished climb not found for them (404) even with its pass, and free text refused (400). The owner's atlas record was written into the local table, as nothing processes runs locally.
- [x] On AWS dev (owner's OK, 2026-11-12), two throwaway guests: the official atlas climb created (2,000 → 500), not enterable before publishing (404), the creator's run processed by the real Lambda published it, a wrong pass 403, the right pass let the player in, both runs on the v1 board (the faster first), rename and removal (with `DeleteItem` added by the owner), 404 after removal, both guests deleted.
- [ ] Before deploying to prod: add `DeleteItem` on the operation table to the Operation API's role (done on dev, 2026-11-12); set `Terms__CurrentVersion` on the Operation API as on the Guest API, if it isn't the default.
- [ ] Open: the owner's OK on the phrase list.

## Milestone 9z36 — Custom climbs Phase 2b: public climbs, review, lists, favourites (2026-11-12)

The owner's choices: lists new and most cleared (top rated with ratings, Phase 5), a rejected climb goes back to private, favourites for any climb the player can open, any run brings an inactive climb back. API and admin app; no game screens yet (Phase 4). API: `OneMoreStep_API`, not committed.
- [x] API: the review queue (`GET /v1/climbs/review`, approve, reject, each audited) in the Admin API; `GET /v1/climbs?sort=new|cleared`, `GET /v1/climbs/search?name=`, favourites (`PUT`/`DELETE`/`GET /v1/users/{userId}/favorites…`, 20 at most) in the Operation API; clears (another player's first finish) and the last-played day from run processing; the climb's page with the creator's name and picture, clears, `isListed`, `isFavorite`, `isRejected`; list and review items kept in step in every write and removed with the climb or its owner. No new AWS permissions. `dotnet test`: 696 pass (11 new: queue and approval, rejection back to private and going public again, decisions only on waiting climbs, clears and the cleared order, the 30-day rule and a run bringing it back, paging and input checks, going private, favourites (any openable, 20, gone ones), removal and delete my data, a new version staying listed while reviewed, the admin routes over HTTP). The climb tests ran 3 times in a row clean after fixing a test that approved two climbs at the same fake time.
- [x] Admin app: the Climbs tab (`ui/ClimbsScreen.ts`, `climbActions.ts`), APPROVE and REJECT with a confirm, the gone and already-decided words; `tests/adminClimbs.test.ts`. In the browser at `localhost:4175` against a stand-in API (stand-in key, nothing sent to AWS): two waiting climbs listed, a name with `<b>` shown as text with no element made, approve confirmed ("Approved…"), reject of a stand-in gone climb ("This climb is gone…"), only the expected calls made.
- [x] Game: the regenerated clients; `npm run build`, `npm run build:admin` and `npm test` (397) pass.
- [x] On AWS dev (owner's OK, 2026-11-13), two throwaway guests: two public climbs cleared by their creator went into review through the real Lambda, not listed; the owner approved one and rejected the other in the Climbs tab against the real dev Admin API; the approved one in the new list and search, the rejected one private with a new pass and `isRejected`; a second player's free entry, run and clear (clears 1, in the most cleared list), pinned and shown in favourites; both guests deleted and the climb gone from search.

## Milestone 9z37 — Custom climbs Phase 3: the climb maker (2026-11-13)

The owner's choices: a CUSTOM CHALLENGE tile beside ATLAS and ENDLESS (locked until the atlas is found) opening its own screen (back, CREATE, a card per own climb with its state and clears, a video sometimes on picking one, the banner); CREATE opens MAKE A CLIMB; floors and treats per stage with GENERATE, GENERATE AGAIN and REGENERATE FLOORS; test-play from any floor; 3 drafts on the device; custom climbs' treats count with a lower cap; phrases and touch edits later. Committed on dev (390e51e, b8e00d4).
- [x] API: a wallet event's `custom` flag caps its earnings at `Wallet:CustomEarnBase` 25 + `CustomEarnPerFloor` 1 per floor (temporary); `api-contract.md` and `deployment.md` updated. Wallet tests 13 of 13 (new: 500 claimed at floor 10 → 35).
- [x] Game: `state/climbDrafts.ts`, `custom/makeClimb.ts`, `custom/myClimbs.ts`, `ui/CustomPanel.ts`, `ui/termsSheet.ts` (moved out of Profile), world selection's CUSTOM, `ClimbScene` `custom` and `trial`, the wallet's `custom` flag, a 409 keeps its code. `npm run build` and `npm test` (404) pass.
- [x] Fixed: since 9a054f8 the game wouldn't start (`content.ts` refused `content/phrases.json`); the list is now left out of its glob.
- [x] Locally in the browser at phone size (local APIs, the guest's atlas record written into the local table): CUSTOM shown over the tiles; a draft made (4 stages, 152 floors), generated, floors 20–35 regenerated; a test-play from 148 ran as practice (no wallet event, no run) and its top and its game over both returned to the draft; CREATE asked for the terms, then the price (5,000), created it (device and server 3,500, draft gone, MY CLIMBS with the pass); PLAY loaded v1 for real (wallet event `custom`, sent); its top returned to MY CLIMBS; the owner's run on `<climbId>-v1` accepted (202); the same name again refused in the maker's words, nothing taken.
- [x] On AWS dev (owner's OK, 2026-11-13; API 44ef2c7 deployed), one throwaway guest: a 152-floor climb from the game's `makeCustomClimb` (a regenerated stretch, 10.5 KB) created for 1,500 (5,000 → 3,500), version 1 read back with the same layout, the creator's run on its `-v1` board published it through the real Lambda (playable 1, nothing pending, in MY CLIMBS); 500 claimed at floor 10 added 35 as a custom event and 70 as an official one; the guest deleted.
- [ ] Not yet: a real climb played to the top on the phone (in the browser a 10-second climb wasn't played; its run was sent by hand).
- [x] The Custom Challenge screen (owner, 2026-11-13, replacing the CUSTOM button and panel tabs): `scenes/CustomClimbsScene.ts`, the third tile, the maker as CREATE. `npm run build` and `npm test` (404) pass. In the browser at phone size (local APIs): three tiles fit, the guide bubble between ATLAS and ENDLESS; the tile opened the screen (empty line, then CREATE, a draft generated and created: 5,000 → 3,500, the card with art, name, 152 floors, the pass and its state); tapping the card played v1 for real (wallet event `custom`), its top came back with "You reached the top!"; a test-play came back to the maker on its draft; `<` went back; with no atlas found the tile was grey with a padlock and "Find the atlas first" and stayed put.
- [ ] Open: the terms sheet's words are about names and messages, shown also for a climb's name.

## Milestone 9z38 — Custom climbs Phase 4: finding and playing (2026-11-14)

The owner's choices: a public climb still costs 25 treats to enter, or the day's free entry (replacing "entries removed"); no QR; a private climb opened by its climb code and pass (links later). Committed on dev.
- [x] Game: tabs MINE / NEW / MOST CLEARED and FIND on the Custom Challenge screen, a list that scrolls, `ui/ClimbPage.ts` (PLAY, ENTER, pass, PIN, LEADERBOARD; the creator's code, pass, NEW PASS, public/private), `ui/FindClimbsPanel.ts`, the API calls in `online/online.ts`, `forbidden` failures, `refreshWallet`, the game-over board of a custom climb, `climbForPlaying`. `npm run build` and `npm test` (408) pass.
- [x] Locally in the browser at phone size (local APIs; the creator's clear and the approval of two public climbs written into the local table and the local Admin API's approve route): NEW listed both; the first ENTER was the free one (server 3,500 kept), the second took 25 (server and device 3,475); PIN put the climb in MINE with ★; LEADERBOARD opened its board and CLOSE came back to the page; FIND: "m" asked for 2 letters, "mo" found Mossy Leap, a wrong pass and a bad code refused in words, the right code with a lowercase pass opened the private climb free; PLAY started the climb for real (`custom` wallet event, board `-v1`); the game over's board button opened that board; as the creator: the code and pass shown, NEW PASS changed it, MAKE PUBLIC sent it to review, MAKE PRIVATE made it live again with a new pass; dragging stopped at both ends and a short drag was a tap.
- [x] On AWS dev (owner's OK, 2026-11-14), two throwaway guests, through the game's own `callApi` and shared clients: a private climb from the game's maker published by the real Lambda; NEW and search answered `{ climbs, nextCursor }` without it; the player couldn't read it before the pass (`CLIMB_NOT_FOUND`); the code read back from `climbCode`; a wrong pass came back as `forbidden` `PASS_WRONG` through the real gateway; the right pass in lowercase let them in free (300 → 300; the answer has no creator name, as handled); their page offered PLAY with the pass hidden; PIN put it in MINE; its board read (1 entry); version 1 passed `climbForPlaying`; the creator's NEW PASS changed it, public sent it to review (unplayable, no pass), private made it live with a new pass; both guests deleted.
- [ ] Not yet: the phone.
- [x] Private climbs' boards (2026-11-14, the plan's rule "private pages and boards only for players with access"): the API's leaderboard routes check a `<climbId>-v<n>` board like the climb's page (listed: public; otherwise its owner and players with access, 404 `CLIMB_NOT_FOUND` for anyone else); official boards unchanged. The game's `getLeaderboard` sends the player's ids for such a board (`isCustomBoard`). API tests 701 of 701 (new: owner, no reader, a player before and after the pass, an unknown climb, a listed climb then made private, the HTTP 404); `npm run build` and `npm test` (409) pass. Not checked in the browser: the local containers had been removed.
- [x] On AWS dev (owner's OK, 2026-11-14; API daf59a1 deployed), two throwaway guests through the game's `callApi`: a private climb published by the real Lambda; its board with no ids and for the other player before the pass: 404 `CLIMB_NOT_FOUND`; for the creator: 200 (1 entry); the player's ids from the creator's device: `mismatch`; after entering with the pass: 200; an official board with no ids: 200; both guests deleted.

## Milestone 9z39 — Custom climbs Phase 5: ratings and reactions (2026-11-14)

The owner's choices ("go now" on the recommended answers): the rating sheet on the climb's page after a clear, ratings changeable, not by the creator, reactions not reported, TOP RATED now; the reaction list of 20 with Choco's lines. Committed on dev (API 7a28965, game 62bd7da).
- [x] API (`OneMoreStep_API`): `PUT /v1/users/{userId}/climbs/{climbId}/rating` (`{ stars, reactionId? }`; 400 `VALIDATION_FAILED` / `REACTION_UNKNOWN`, 403 `OWN_CLIMB` / `NOT_CLEARED`, 404); a clear is a board entry on any version; the rating in the player's partition (goes with Delete my data), the counts on the climb; `rating` from 5, `ratingsCount`, `reactions`, `myStars`, `myReactionId`, `canRate`; `GET /v1/climbs?sort=rated` (`CLIMBLIST#RATED`); `CustomClimbs:ReactionIds`. `dotnet test` 707 of 707 (new `ClimbRatingTests`: the clear rule, the creator, bad stars and reactions, rating again, the average from 5, top rated order and leaving it, a private climb by pass, a rater's deletion, an earlier version's clear; the HTTP route). `api-contract.md`, `database-design.md`; clients regenerated.
- [x] Game: `game/content/reactions.json` and `custom/reactions.ts`; `rateClimb` and `listClimbs('rated')` in `online/online.ts`; `ui/ClimbPage.ts` the rating line, reaction counts, RATE IT / CHANGE YOUR RATING and the HOW WAS IT? sheet; the TOP RATED tab (two-line tab labels, a label too wide is scaled to fit) and a card's "★ 4.2"; a clear returns to the climb's page with the sheet (`CustomReturn.climbId`). `tests/reactions.test.ts`; `npm run build` and `npm test` (411) pass.
- [x] Locally in the browser at phone size (DynamoDB Local, local Guest and Operation APIs, no queue; the creator's clear, the approval and the players' clears written into the local table as the run Lambda would): five seeded raters (5, 4, 5, 4, 5) gave "★ 4.6 · 5 ratings" over HTTP and TOP RATED listed the climb; the four tabs fit (MOST / CLEARED and TOP / RATED on two lines) and the card shows "0 clears · ★ 4.2"; back from a clear, the climb's page opened with HOW WAS IT?; SEND with no stars asked for stars; 4 stars and Choco's "I really did it." gave "★ 4.5 · 6 ratings", the reaction × 1 and "Your rating: ★★★★☆"; CHANGE YOUR RATING opened on 4 stars and that reaction, 2 stars and no reaction gave "★ 4.2 · 6 ratings" with Choco's line gone; a private climb opened by its pass, before the clear reached the server: "No ratings yet", SEND answered "Your clear is still on its way" (403 `NOT_CLEARED`) and kept the sheet; after the clear, "1 of 5 ratings so far" and WOW! × 1. `npm run build` and `npm test` (411) pass after the tab and card changes. Not seen: a real run to the top (the return was started as ClimbScene does), the creator's own page in the browser (API tests cover it).
- [x] On AWS dev (owner's OK, 2026-11-14; API 7a28965 deployed), two throwaway guests through the game's `callApi` and shared clients: a private climb from the game's maker published by the real Lambda; the creator: `OWN_CLIMB` (`canRate` false); the player before the pass: `CLIMB_NOT_FOUND`; entered, before a clear: `canRate` false, `NOT_CLEARED`; after their run went through the real Lambda: 4 stars and rx-20 gave count 1, `rating` null (under 5), reactions `{rx-20: 1}`, `myStars` 4; 0 and 6 stars `VALIDATION_FAILED`, rx-99 `REACTION_UNKNOWN`, the creator's device `mismatch`; changed to 2 stars and no reaction: count 1, reactions `{}`, the page `canRate` true, `myStars` 2; `sort=rated` 200 without it (private, under 5); after the player's deletion the creator still saw count 1; both guests deleted (202). Not seen: the rating item's removal (no route reads it; the API tests cover it).
- [ ] The phone.

## Milestone 9z40 — Custom climbs: played versions cached on the device (2026-11-14)

The owner asked for local caching ("yea wee need local caching") and OK'd the plan: a version never changes once made, so PLAY uses a saved copy instead of downloading the layout again. Game only, no API change. Committed on dev.
- [x] `game/src/custom/climbCache.ts`: one `oms-climb-cache:<climbId>-v<n>` key per version plus `oms-climb-cache:index`; the oldest played dropped past `CUSTOM_CLIMBS.cachedVersions` (20, TEMPORARY); a full storage drops the oldest and tries again, then gives up; bad, old or blocked storage means a miss. The keys don't start with `one-more-step:`, so the phone's save mirror leaves them out.
- [x] `CustomClimbsScene.play`: a saved copy that passes `climbForPlaying` plays at once; otherwise the version is downloaded, checked and saved; a copy that fails the check (or throws in it) is dropped. The climb's page still loads from the API before PLAY, and runs still check access on the server.
- [x] `tests/climbCache.test.ts` (6: a hit and a miss across launches, the oldest played dropped, a full storage, bad JSON / old format / bad index, blocked or missing storage, the keys outside the save mirror); `npm run build` and `npm test` (417) pass.
- [x] Locally in the browser (DynamoDB Local, local APIs, a seeded public climb; `fetch` counted in the page; the screen's `go` stubbed, as the hidden pane never finishes the fade-in): first PLAY 1 version request and a 3,318-character copy saved; the next two PLAYs 0 requests (board `<id>-v1`, 60 platforms); a wrong-shaped copy put in by hand: 1 request and the good copy saved again (this found `climbForPlaying` throwing on it, now caught); the play after: 0. Not seen: starting the climb from a saved copy on screen, the phone.
- [ ] The phone.

## Milestone 9z41 — Treat sharing (2026-12-11)

The owner's choices are in the decision log and GAME_DESIGN §2 "Treat sharing". API (`OneMoreStep_API`) and the Dex page (`OneMoreStep_AdventureReader`) not committed.
- [x] API: `GiftController` (treat code, receiver lookup, gifts, send, claim) and the daily `share` wallet event; `dotnet test` 725/725. `node Tests/Local/run-localstack.mjs`: smoke 76/76, extras 12/12 (one covers share and gifts), 0 calls outside deployment.md's IAM table (the first run found two `UpdateItem` calls; both writes now use permitted actions).
- [x] Game: balance chip and red counter on world selection, `ui/TreatPanel.ts`, the SHARE THE GAME button, treat links; `npm run build` and `npm test` (421) pass.
- [x] In the browser at 375×812 against LocalStack, the second player driven by script: share (sheet stubbed) 0 → 50 and the button gone; QR and code shown and the link text correct; a 100 gift put "1" on the chip, CLAIM gave 150; sending 100 by typed code left 50 and the other player had it waiting; a treat link (DEV hook) opened SEND TREATS filled in.
- [x] Dex `/treat/:code` page built and seen locally.
- [x] On the phone (OMS Dev over USB against LocalStack): world selection shows the balance and the share button; an `onemorestep://treat/CODE` link opened SEND TREATS with the other player's name; a gift of 25 from a scripted player put "1" on the chip; the owner claimed it and the balance went 22 → 47.
- [ ] The phone, still: the real share sheet's reward, scanning the QR, the Dex page's "Open in game" button.
- [ ] Deploy, API first (an older API refuses a wallet batch holding a `share` event), then the Dex page, then the game.

## Milestone 9z42 — Home screen and menu for all ages (2026-12-11)

GAME_DESIGN §10.3 and "World selection's menu"; mockup `docs/poc/home-navigation.html`. Not committed.
- [x] Treat counter, share, gift and menu on top; picture and name; large pet with a switch button; world name chip with a world list; ATLAS / ENDLESS / CHALLENGE choose, PLAY starts; tiled menu with 3-second holds; fastest atlas time recorded. `npm run build` and `npm test` (425) pass.
- [x] Browser at 375×812 and 375×667: new player and atlas-found views; a tile chooses; the world list; a short press on share and My profile only says how, a hold opens (share sheet stubbed, +50); menu pages and back; PLAY started the atlas for a new player.
- [x] On the phone (OMS Dev): home screen with the real name, picture, 47 treats and best 762; the menu; holding My profile and the picture opened the profile.
- [x] Round 2 (2026-12-11): 2-second hold, Recovery tab, RECEIVE / SEND tabs, treat uses, tile icons and names on one line each, Rate star, PLAY warp. `npm run build` and `npm test` (426) pass; browser at 375×812: both panels' tabs, the star beside the pet, the warp then an endless climb. The browser couldn't reach LocalStack, so panel contents from the server weren't seen. On the phone (OMS Dev): the aligned tiles, the Treats window with its real QR and code, the three profile tabs and the recovery code (MY RUNS wrapped to two lines; fixed). The Rate star, the warp and SEND not seen there.
- [x] Round 3 (2026-12-11): title screen straight to world selection; SELECT on pet selection; Treats USE tab with pictures; wisp tour; entrance animation; longer warp. `npm run build` and `npm test` (427) pass; browser at 375×812 from cleared storage: the title screen led to world selection, the tour ran its steps and its PLAY started the atlas, entrance and warp seen in frames, USE tab. On the phone (OMS Dev): the title screen led straight to world selection and the wisp's tour started. The rest of this round is the owner's to try there.
- [x] Round 4 (2026-12-11): warp on entering a challenge (GO with arrows on the home screen, no warp there); bounce walls count as floors; the celebration on reaching the top; FIND's PUBLIC and PRIVATE tabs; the not-enough-treats warning; the challenge screen restyled with the balance; hourglass instead of the padlock on hold-to-open buttons. `npm run build` and `npm test` (428) pass; browser at 375×812: those screens seen, the cards with made-up data (the local API refuses the dev server's origin). On the phone (OMS Dev): the GO button, the hourglass, the challenge screen's NEW tab with the 3 seeded climbs from the local API, and Treat Parade's page.
- [x] 3 public challenges (Treat Parade, Mushroom Mayhem, Sky High Dare!) listed on the local backend by `tools/seed-challenges.ts` (the list read back from the API).
- [x] Round 5 (2026-12-11): + CREATE beside search; the climb page redrawn (pin and ✕ on the title); ASK FOR TREATS / PLAY ENDLESS / PLAY ATLAS when short; the challenge screen's treat counter like home's. `npm run build` and `npm test` (428) pass; browser at 375×812 with made-up climb data: those screens, ASK FOR TREATS and back to the page, PLAY ENDLESS into an endless climb. On the phone (OMS Dev): the new climb page with real data (Sky High Dare!) and the maker's not-enough-treats box.
- [x] Round 6 (2026-12-11): the maker as six picture steps with the treat count, + NEW CLIMB off when short; no CHALLENGE title; sparks on arriving. `npm run build` and `npm test` (428) pass; browser at 375×812: the maker's steps, dice, size, BUILD; the sparks' first frames. Installed on the phone (OMS Dev): the challenge screen without its title lists the seeded climbs; CREATE not run from the new steps. 54 more test challenges seeded on the local backend (57 in all, pages of 20 behind **MORE**).
- [x] Round 7 (2026-12-11): TOP button on the list; wisp tours on the challenge screen and in the maker with a ? button; maker tabs CREATE / MY CLIMBS; the price crossed out while entry is free (API wallet field `isFreeEntryTakenToday`). `npm run build`, `npm test` (428) and the API's tests (725) pass; browser at 375×812: tours, TOP, tabs, the crossed price (set by hand). Installed on the phone (OMS Dev) with the local Operation API's function replaced in place (data kept): 9999 test treats and the sparks show there. A four-digit count crowding the icon was fixed after that install (`ui/fitCount.ts`). Also after it: + NEW CLIMB was off because of 3 drafts, two empty (an empty one now reopens), and the maker's steps unlock one at a time. `npm run build` and `npm test` (428) pass; browser: the count fits, steps unlock in order, greyed steps still scroll. Installed on the phone (OMS Dev); the owner's check there is open.
- [x] Round 8, the builder (2026-12-11): floors asked and split by stage with ADVANCED; touch editing; TRY IT inside, creation only after reaching the top; at most 75 treats, shared by stage, 3 floors apart, shown to the player; the price as a picture; a wisp tour. `npm run build` and `npm test` (432) pass; browser at 375×812: generate, place and refuse a treat, drag a ledge, try, a clear (triggered by hand) unlocking Share, an early exit back to the builder, ADVANCED; fresh layouts show no red jumps. Installed on the phone (OMS Dev); the owner's check there is open.
- [x] Round 9 (2026-12-11): size pictures and hold-to-count in the floors sheet; pieces above the climb; dangers in the builder; no red rings, a tap elsewhere lets go; a short menu in test runs; the hourglass hold 1 s; the challenge intro is a dare. `npm run build` and `npm test` (433) pass; browser at 375×812: held +10, deselect, three dangers placed, the test menu and game over, the intro. Installed on OMS Dev 2026-12-11; the owner's phone check is open.
- [x] Round 10 (2026-12-11): the challenge screen's storm intro (rejected as frightening) replaced by YOU CAN DO IT!; a Ruler in the builder. `npm run build` and `npm test` (434) pass; browser at 375×812: the intro, a measurement between two platforms. Installed on OMS Dev 2026-12-11; the owner's phone check is open.
- [x] Round 11 (2026-12-11): the ruler's APPLY (same gap to the floors above, with confirm and undo) and a collapsible toolbox. `npm run build` and `npm test` (435) pass; browser at 375×812: apply to 148 floors, undo, pieces hidden. Installed on OMS Dev 2026-12-11; the owner's phone check is open.
- [x] Round 12 (2026-12-11): TRY IT has the same ad chance as picking a climb. `npm run build` and `npm test` (435) pass; ads show only in the app, so not seen. Installed on OMS Dev 2026-12-11; the owner's phone check is open.
- [x] Round 13 (2026-12-11): ruler help label and dragging while measuring; a Text piece (preset phrases) with the review note. `npm run build` and `npm test` (436) pass; browser at 375×812: measure, drag, live figures, words added and seen in a test run. Installed on OMS Dev 2026-12-11; the owner's phone check is open.
- [ ] The owner's OK on the phrase list (`content/phrases.json`), now offered in the builder; whether private climbs with texts need review too (API).
- [x] Round 14 (2026-12-11): entering a public climb is one PLAY press and its prompt, then the climb starts. `npm run build` and `npm test` (436) pass; not tried against the API. Installed on OMS Dev 2026-12-11; the owner's phone check is open.
- [x] Round 15 (2026-12-11): SHARE on climb pages, a QR for the maker, climb links into the app, the Dex site's `/climb` page; the hold hint without "Grown-ups". `npm run build`, `npm test` (437) and the site's build pass; browser at 375×812: the buttons and the QR. Not on the phone.
- [ ] Publish the Dex site (`/treat`, `/climb`), without which a shared link or QR opens nothing; then try one on the phone.
- [ ] Round 16 (2026-12-11): 2 more free entries for sharing someone's climb; card colour and picture tint per climb (API and game); best-time celebration; HOW WAS IT? with reactions scrolling and emojis.
- [ ] Round 17 (2026-12-11): help with the atlas (ASK FOR HELP after 15 fails, ASSIST OTHERS, 250 treats, 4 rewards a day with unlimited assists, assist count on the profile, 10 minutes a run, sharing a request); the atlas redrawn as a book with turning pages; private help requests (code or username).
- [ ] Treat rules in the API too (a changed client could upload more than 75).
- [ ] The phone, still: PLAY into each climb, the world list, the gift button, a held share.
- [ ] Try it with a young child.
- [ ] The Families policy points in `docs/HOME_SCREEN_PROPOSAL.md`.

## Milestone 9z43 — Admin app: easier for support, light theme (2026-12-11)

- [x] ui.migslab.com's look, light only; side menu with counts; summary tiles; waiting times; search and report filters; open player from a card; copy IDs; confirms in a dialog. `npm run typecheck`, `npm run build:admin` and `npm test` pass (`tests/adminLists.test.ts` new).
- [x] In the browser against a stand-in `fetch` (nothing sent to AWS): the three lists, replace name, climb approve and reject, delete message (Cancel), resolve, a second page, history, search and filter, open player, PROD banner, a 401 to settings, 390 px wide, hostile text as plain text.
- [ ] Not verified: against the real dev Admin API; the Copy buttons; Yes on delete message and delete player; install and offline (the preview browser refused the service worker; `sw.js` is unchanged).

## Milestone 9z44 — No climb approval; climb names can be reported (2026-12-11)

Owner: no approval for challenge climbs, only a way to watch reports of inappropriate names. Pushing the API deploys it to dev.
- [x] API: a cleared climb is live at once; `CLIMB_NAME` reports (hidden at the usual threshold, dismiss / replace name / restore); the review endpoints removed. `dotnet test` 739 pass.
- [x] Game and admin app: **Report this name** on another player's climb page; review wording and the admin's Climbs tab removed. `npm run build`, `npm test` 449 pass.
- [x] Local end-to-end run on LocalStack: 76/76 and 12/12 extra checks, no Lambda errors; a climb name reported and replaced.
- [x] On AWS dev: a cleared public climb listed with no review; **Report this name** in the browser answered "Thanks. The report was sent."
- [ ] The climb name card in the admin app on dev (needs the owner's key); the button on the phone.

## Milestone 9z45 — Ads consent and the limited play mode (2026-12-12; version 4, Android)

Owner's request (2026-12-12): Google's consent prompt where it applies; a decline plays only the offline atlas mode, with no call to the server. Design and temporary defaults: GAME_DESIGN §13b and §14.

- [x] Limited-mode rules in one module, tests: `state/limitedPlay.ts`, `tests/limitedPlay.test.ts` (8 tests; `npm test` 458 pass)
- [x] Consent step and privacy options form wired to the ad plugin's UMP calls: `ads/consent.ts`, `main.ts` (typechecked and built; **not run against Google's servers or a phone**)
- [x] No API call in the limited mode: `send` guard, paused `OnlineSync`, `identity()` null; a browser run with fake API addresses showed no request in the limited mode (title, world selection, menu, pet choice, an atlas climb, pause, HOME) and the guest request in the full game
- [x] Limited screens: ATLAS tile alone, no profile, help, gift, endless, challenge, other worlds, Dex or Story link (browser, `?limited`)
- [x] `versionCode` 4, name 1.0; update note says what the build does
- [ ] Google's consent form seen on a phone in a debug geography (the owner sets up the AdMob message first: `docs/RELEASE_GUIDE.md`)
- [x] Signed bundle, code 4 (1.0), every release check PASS (2026-12-12, owner typed the key password; not uploaded)
- [x] Scope settled (owner, 2026-12-12): limited mode only for decliners in the EU, UK and Switzerland, atlas climb and treats, no request to any service, Android only; the any-region "no ads" option is not wanted

## Milestone 9z46 — Server cost and spikes (2026-12-12)

Owner's request (2026-12-12): ads should cover the server cost, and the servers should cope if the game spreads. The game's part; the API's and the infrastructure's are in their own repositories.

- [x] API calls in the apps sent natively, so they have no CORS preflight: `online/nativeFetch.ts`, `tests/nativeFetch.test.ts` (`npm test` 465 pass, build passes)
- [ ] Native requests seen working on a phone (register, a run, the leaderboard, a rate limit), Android and iOS
- [x] The home screen asks how the player's help request stands only while there is one, or until the first answer (built, typechecked)
- [ ] The help request's states seen in the running game after that change (asked, taken, done, run out)

## Milestone — Age screen and more run-end ads (2027-01-01)

- [x] Neutral age screen before any ad; child-directed requests only under 13 (`npm test`, build)
- [x] Run-end limits: every run, 30 seconds apart, 1-minute new player, no daily limit (owner, 2027-01-01; `npm test`, build)
- [x] Seen on the Android phone, debug build: the screen shows; an adult answer requests ads without the child flag, a child answer with it (answers set by script)
- [ ] Privacy policy and store declarations updated (owner)

## Milestone — Pets and NPCs drawn from moving parts (2027-01-02; merged into `dev`)

- [x] Parts in content (`parts.json`, checked by `tests/petParts.test.ts`); Choco's old frames no longer loaded, except the painted momentum flip (the spun cut-out looked bad to the owner). `npm test` 477 pass, `npm run build`.
- [x] Idle stands, then after 5 s sits with the tongue out (owner, 2027-01-02): checked in stills and in the dev room; the painted flip and wall grab seen in the dev room too. `npm test` 479 pass.
- [x] Livelier jump (owner, 2027-01-02: "dull"): squash and stretch, new airborne poses; seen in stills, and measured in a dev-room jump. `npm test` 480 pass.
- [x] Browser, dev server: world selection, pet selection, a run (walk, jump, turn, 60 fps), pause, game over, dev rooms; no errors from the code.
- [x] Boba from parts too (owner, 2027-01-02): stills of run, sit, jump and menu; menu and a run seen in the dev server. `npm test` 483 pass.
- [x] NPCs from a head and a body (`tests/npcParts.test.ts`): all four seen in the game, silent and talking.
- [x] Aura poses fade into each other (owner, 2027-01-02: "looks laggy"): seen at max in the dev server.
- [ ] Not seen: a phone, the wall bounce in the game (checked in the prototype), the atlas-found card, the challenge screens, memory measured on a device.

## Milestone — A picture with every share (2027-01-02)

- [x] A drawn score card goes with every share's words and link; words alone where a picture can't go (`npm test` 481, build; the cards seen in a browser)
- [x] Android phone, debug build: the home share's sheet shows the picture with the words; closed, no reward
- [ ] On the phone: score, climb, help and treat shares; the reward after picking an app; how the chosen apps receive it
- [ ] iOS: build and try on a device

## Open Decisions Log

Current decisions only, newest first; superseded rows and their history are in the archive. Status: **Confirmed**, **Recommended**, **Open**, **Implemented**. "Mine (temporary)" marks values I chose that the owner hasn't approved.

| Decision | Status |
|---|---|
| A picture with every share (2027-01-02): a drawn score card from the game's art, never a username, code or pass | Confirmed (owner); implemented, not released |
| Server cost and spikes (2026-12-12): native API requests in the apps, no help poll without a request; in the API and infrastructure, a capped help list, a higher sign-up limit, throttling, alarms, more reserved concurrency in prod and capped queue triggers | Confirmed (owner: "do it all"); built, not tried on a phone or AWS. The figures: mine (temporary) |
| Play counts the automatic guest as an account (2026-12-12): deletion requests by email through the privacy policy, still no deletion web page of its own (`docs/PLAY_DATA_SAFETY.md`) | Confirmed (owner); policy published (MigsLab_Web `6013e8d`, seen live) |
| Ads consent and the limited play mode (2026-12-12): Google's consent prompt where it applies; a decline plays the offline atlas mode only (World 1's atlas, choosing a pet), no call to the server; changeable later from More, Ad choices; Android only (iOS none). Only for decliners in those regions: no any-region "no ads" option | **Confirmed** (owner, 2026-12-12); built (9z45), not run against Google's form. **Open:** regulators, under 13, Data safety and policy wording. Temporary defaults: wording, Ad choices place, treat balance panel closed, Rate, 6 s wait, limited with no answer |
| First production release (2026-12-12): version name stays 1.0; the "Initial launch" note also covers Challenge, help, the recovery code and sending treats (and, from version 4, the ads choice). `versionCode` 4 (3 was the closed-testing build; Play already holds it) | Confirmed (owner); implemented (wording mine, temporary) |
| Home screen for all ages (2026-12-11): PLAY with tiles that only choose; CHALLENGE (was CUSTOM CHALLENGE); world name chip with a list; tiled menu; share, profile, rate, issues and privacy behind a 2-second hold; Profile tabs PROFILE / MY RUNS / RECOVERY; Treats tabs RECEIVE / SEND with what treats are for; a Rate star on some visits; a warp after PLAY; title screen straight to world selection; a Treats USE tab; a wisp tour; an entrance animation; bounce walls count as floors; a celebration on reaching the top; the challenge screen like the home screen | Confirmed (owner, from the mockup); implemented (9z42). Sizes, wording, the 2 seconds, how often the star shows and the warp: mine (temporary). +250 treats for rating: not built (Play forbids it), Open |
| Treat sharing (2026-12-11): balance and red counter on world selection; ask by QR or link to a Dex site page; send 1–250 from your own balance, 250 a day per sender; claim to receive; +50 once a UTC day for sharing, paid when an app is picked | Confirmed (owner); implemented (9z41). Menu and treat-link shares also earning the 50, no limit on receiving, gifts kept 90 days: mine (temporary) |
| Custom climbs cached on the device (2026-11-14): played versions kept in browser storage, outside the phone save mirror, the oldest played dropped past 20 | Confirmed (owner); implemented (9z40). The count of 20: mine (temporary). |
| Custom climbs Phase 5 (2026-11-14): after a clear, 1–5 stars and a preset reaction (or none) on the climb's page; changeable; not the creator's own; average shown from 5; reactions not reported; a TOP RATED tab; the reaction list of 20 (emotes as words, lines from Adventure 1 incl. Choco's) | Confirmed (owner); implemented (9z39), checked on AWS dev (API 7a28965). The sheet's look and words, "No reaction", the clear's lag message: mine (temporary). |
| Custom climbs (2026-11-12): players make climbs in existing worlds; 1,500 treats to create (to confirm with earning data), the creator's own clear to publish, 25 treats to enter then unlimited tries, preset reactions, ratings after a clear, a board per climb; no daily upkeep (30 days unplayed = hidden); daily gift stays +10 (`docs/CUSTOM_CLIMBS_PLAN.md`) | Recommended (owner agreed the shape); not approved to build; after launch. Owner, 2026-11-12: safe for all ages (no age screen), creating in a world unlocked by clearing that world's atlas, typed names through the filter and terms, the owner's review only for public climbs, endpoints in the Operation API, a public climb's entry 25 treats or the day's free entry (owner, 2026-11-14, replacing "entries removed"; no creator share), preset text phrases only, atlas climbs only, starting limits (temporary), pass holders free, no removing access, free edits with a fresh board, no refunds on deleting a climb or its creator, the import cap set after Phase 0. |
| Treat counts sent with runs (2026-11-12): the run's and the device's running totals, for measuring only; the balance stays on the device (GAME_DESIGN §2 "Treats") | Confirmed (owner approved Phase 0); implemented (9z32), not released. |
| Custom climbs Phase 3 (2026-11-13): a CUSTOM CHALLENGE tile (three in a row, locked until the atlas is found) opening its own screen: back, CREATE (the maker), a card per own climb with its state and clears; own climbs only until Phase 4; floors and treats per stage, GENERATE / AGAIN / REGENERATE FLOORS; test-play from any floor; 3 drafts on the device; custom treats count with a lower cap; phrases and touch edits later | Confirmed (owner); implemented (9z37); API on dev. Cap 25 + 1 per floor, the default draft, the panel's look and words: mine (temporary). |
| Custom climbs Phase 4 (2026-11-14): tabs MINE (pins first, then own), NEW, MOST CLEARED and FIND; a climb's page with PLAY, ENTER (25 or the day's free entry) or the pass, PIN and its board; the creator's code, pass, NEW PASS and public/private; private climbs opened by climb code and pass (no QR, links later) | Confirmed (owner); implemented (9z38), on dev. Tabs, page and FIND look and words, 20 a page, phrases dropped when playing until phrases are shown: mine (temporary). |
| Custom climbs Phase 2b (2026-11-12): lists new and most cleared, name search, favourites (20), the 30-day rule with any run bringing a climb back | Confirmed (owner); implemented (9z36). Page sizes 20 (at most 50). |
| Challenge climbs need no approval; players report an inappropriate climb name, watched in the admin app (owner, 2026-12-11; replaces the owner's review of public climbs) | Confirmed; implemented (9z44), not deployed. Hiding at 3 reports, the replacement name and the wording: mine, temporary. |
| Custom climbs Phase 2a (2026-11-12): private climbs in the API; the creator's clear is the proof, no server checker; preset phrases from a list written from the lore | Confirmed (owner); implemented (9z35), not deployed. The phrase list: mine, awaiting the owner's OK. Pass stored as is, removal marks the climb: mine. |
| Treat wallet (2026-11-12): the server keeps the balance, fed by an event per climb and per gift; the device takes the server's balance once nothing is waiting; import once up to a cap; earnings capped per floor; gift once a UTC day | Confirmed (owner); implemented (9z34), not deployed. Import cap 5,000, earn cap 50 + 2 per floor, events kept 90 days, 30 requests a minute: mine (temporary). |
| Recovery code (2026-11-12): every player gets a unique alphanumeric code that recovers their account permanently; saving it is up to the player (replaces "no device migration or recovery") | Confirmed (owner); implemented (9z33), not deployed. Wording and the 5 tries an hour: mine (temporary). |
| Control tips (2026-11-12): move and jump at the first run's start, wall at the first trunk grab, as one-time tips; Show tips again in world selection's menu (GAME_DESIGN §2 "Tutorial tips") | Confirmed (owner); implemented (9z30). Wording: mine (temporary). |
| Rating and sharing (2026-11-12): Rate and Share buttons in world selection's menu (the share message with the best floor and the store link) and Google Play's rating card once ever after the first ATLAS FOUND!, all only in the app (GAME_DESIGN §2 "Rating and sharing") | Confirmed (owner); implemented (9z29), not tried on a phone. Wording and the 0.8 s: mine (temporary). Families check: Open. |
| The Play bundle (2026-11-04): upload key outside the repo at `~/.onemorestep-release/`, password typed at each build and never stored; home screen name stays One More Step (mine, temporary: the owner said "next" to the plan without answering these) | Implemented; real bundle built and checked, not uploaded yet |
| Audience (2026-11-03): all ages, including under 13 (the owner's 5-year-old plays it) | Confirmed (owner). How ads comply: Open (GAME_DESIGN §13b). |
| No photo uploads: each new player gets a random character picture from the game, kept as `profilePictureRef`, nothing in S3, then can choose from the available ones through a modal; the owner's art in `assets/profile-pictures/`, listed in `game.json` (owner, 2026-11-04); shop limits per climb: ultimate 4, mana 6, double jump 25; only ONE MORE STEP! retries, with VIEW LEADERBOARD under it (owner, 2026-11-04); players can report a name or celebration message and block a player on the device; terms before a typed name or message, no adult check; delete my data keeps on-device progress (2026-11-04; replaces picture approval) | Confirmed (owner); API live on dev; game implemented against dev (9z28 Part 2), the chooser implemented. Mobile only, Android then iOS; no public web version (owner, 2026-11-04). Wording: mine (temporary). Terms page live; no legal check and no web deletion page (owner, 2026-11-04). Admin app: the delete-a-player screen kept with no web deletion page, the key and MAC address in `localStorage`, no report email (owner, 2026-11-04). |
| Leaderboards: LOAD MORE to the top 500; no rank lookup, so the your-rank bar knows only loaded pages and says so otherwise; a repeated player keeps the first copy | Confirmed (owner, 2026-11-04). Bar wording: temporary. |
| Boards can lag about 30 seconds (the API's cache): no automatic refresh or polling, and the player's own change shows over their row and bar for 60 seconds | Confirmed (owner, 2026-11-04). |
| NPCs and dialogue (2026-11-03): chosen per world from `assets/npc` folders, placed at random, the first on platforms 1–10 then every 50–80 floors, speaking 1.5 s after coming into view, word by word, gone 1.5 s after the last word, the pet answering; the pet talking at random and by chance on rewards and momentum (GAME_DESIGN §1) | Confirmed (owner); implemented (9z26). The pet answering, sizes, word speed, chances and what counts as a reward or momentum: mine (temporary). Story and game differ on pronouns and Fast Move (owner to settle). |
| Atlas Characters page (2026-11-03): the pets and NPCs with their art and a line from the story | Confirmed (owner asked); implemented. Words mine. |
| Adventure Dex prompt (2026-11-03): `dex/GAME_ADVENTURE_DEX.md` and 71 screenshots in `dex/screenshots/`, for an AI to build the web page the menu links to | Owner asked; written, page not built. Its numbers are a copy of today's values, so update it when they change. |
| World selection's menu (2026-11-03): pet button, Tips with the Adventure Dex link, About, the switches with Show NPC and Show Dialogues | Confirmed (owner OK'd the plan); implemented (9z27). Tips' wording: mine (temporary). About's text and the Dex's address: owner's. The memorial link was removed (owner, 2026-11-04). |
| A player's message with personal details is deleted, one message at a time, from the admin app's Issues tab (owner, 2026-11-04) | Confirmed (owner chose this for the privacy wording); admin side implemented and tested on dev; the route is merged to the API's `main`, not checked on prod. Screen wording: mine, temporary. |
| Pause HOME goes to world selection; the menu has Update Notes (from `game/content/update-notes.md`, bundled with the app) and an Issues / Suggestions button with no action yet | Confirmed (owner, 2026-11-04); implemented. Launch note's wording: mine, for the owner to edit. Bundled rather than fetched live: my default. |
| Ads (2026-11-03): daily gift, banners on world selection, Profile, pause, game over and atlas, an occasional video as a run ends (owner, 2026-12-11; was before a retry and after picking a climb type); no ad buys an advantage (GAME_DESIGN §13b) | Confirmed (owner asked to build them); implemented with test ads (9z25). AdMob, limits and amounts: mine (temporary). The owner's units in test mode on their phone: Confirmed (owner, 2026-12-11). Consent: none, EU, UK and Switzerland left out of the first release (owner, 2026-12-11). Real ads, children's rules and testing Open. |
| Skip lightning sound in place of the skip sound from +5 at volume 2; banner shake and glow growing with level and chain; `TAP TAP!` after 0.5 s untapped; "Leave this climb?" once the timer runs; username by the picture (2026-11-03) | Confirmed (owner OK'd the plan); implemented (9z24). Values and wording: mine (temporary). |
| Loading screen, the Trail Walk (2026-11-03): pet walks a platform over the home tree, tips, tap to hop for fun only, percent instead of file names (replaces the 2026-10-27 file status) | Confirmed (owner OK'd the plan and mockup); implemented (9z23). Values and layout: mine (temporary). |
| Sound and music (2026-11-03): the owner's 26 files, what plays when (GAME_DESIGN §2), one Sound switch, silent test-plays | Confirmed (owner OK'd the plan); implemented (9z22). Soft landing at 0.5: owner's OK. Other volumes, step timing, pitch steps, music restarting on retry: mine (temporary). |
| A height pays once a run for charges and big jumps (2026-11-03) | Confirmed (owner reported the farm; plan OK'd); implemented (9z21). |
| `Charging` for a charge, `+1 JUMP` only for a finished double jump; tabs ATLAS, ENDLESS | Confirmed (owner); implemented (9z21). |
| Louder skip rewards (2026-11-03): ribbon, sizes, rays, flash, a cheer line, the count | Confirmed (owner asked; plan OK'd); implemented (9z21). Values and wording: mine (temporary). |
| Celebration message (2026-11-03): one per player, 60 characters, Profile, bubble after the name, pop-up above it, API word and link filter | Confirmed (owner asked; recommendations taken when the API was built); implemented (9z21). Report and block open. |
| Ships as a packaged mobile app (2026-11-02): the browser build has proved the game playable; Android first, tested on the owner's phone. No recovery code for now; saves move to native storage (Capacitor Preferences, device ID in the iOS Keychain) as a later step, sign-in decided near launch | Confirmed (owner: "time to build the mobile package"); package and Android native saves implemented (9z20); iOS Keychain not built (no iOS build yet). |
| Leaderboards show one row per player, their best for that board (2026-11-02; was per run) | Confirmed (owner); implemented in the API. Checked on dev: endless 5 rows for 2 players before, 2 rows after, atlas 2 rows; no game code needed. |
| Side anchor walkable end to end (2026-11-02): solid from the edge or trunk face to the leaves' edge, flat at the walkable top | Confirmed (owner chose the leaf edge); implemented (9z19). Generator and reach checks unchanged, so they don't see the wider span (owner: leave as is). |
| Side anchor never looks detached (2026-11-02): the wood runs past its cut end to beyond the screen's side, or behind a trunk's face | Confirmed (owner asked); implemented (9z19). Stretched look on wide screens: owner OK, 2026-11-02. |
| Backend API (2026-11-02): silent guest `Climber_xxxxxx`; 403/404 stop sending, no reset; atlas submits on completion (fastest time), endless at game over or leaving from the menu at floor 1+; never the random run, test-plays, dev rooms; blank country when the locale has none; a board per world's climb type by `worldId` | Confirmed (owner); implemented (9z18), confirmed on dev except a real 429. Delays, retry and poll counts: mine (temporary, `ONLINE`) |
| Online panels on world selection (GAME_DESIGN §10.6) | Confirmed (owner, "build ui now"); implemented (9z18), checked on dev. Look, sizes, wording: mine (temporary, `ONLINE.buttons`, `ONLINE.copy`) |
| World selection guide: once a world is selected, a pulsing gold glow on the tiles to pick (ATLAS alone until the atlas is found, then both) and a tip-style bubble ("Start with the ATLAS!" / "Pick your climb!"), every visit, until a tile is tapped; presentation only (2026-10-31) | Confirmed (owner); implemented (9z17). 0.5 s delay, ring sizes, colour, pulse, bubble look: mine (temporary, `OPENING.worldSelect.guide`) |
| Floor-skip chain rewards at the top centre: DOUBLE / TRIPLE / SUPER SKIP! for 2+ combo landings in a row of exactly +2 / +3 / +4 (shown on every one from the 2nd); POWER SURGE! (+3 or +4) and MOMENTUM BURST! (+5 or more) right after an established +2 chain, taking precedence; the ultimate's landings don't count; "+n FLOORS!" kept; everything in `SKIP_CHAIN` (2026-10-31) | Confirmed (owner); implemented (9z16). Timings 180/250/450/350 ms (the spec's), colours, sizes, place, intensity levels, sparkles from the world's sparkle effect, rays, no sound: mine (temporary) |
| Playtest round 7: `<` `>` sized in real mm (16 mm tall, as wide as the row allows, row layout kept); labels always inside their buttons; an "anywhere" side for storm clouds and bees (free spot, no snapping) and for wallbounces ("On the" anywhere); each wall bounce +1 to the combo, starting one and refilling the window (2026-10-31) | Confirmed (owner); implemented (9z15). 16 mm, 6 CSS px per mm, the anywhere danger keeping the nearest platform for triggers and the storm's strike, never generated, the pusher excluded: mine (temporary, OK'd by the owner) |
| Playtest round 6: wall rest 0.6 s; combo window 90% slower in the air; the atlas found as a moment like a new best; the wall pusher placed anywhere in either wall (a height and a side), its arm never past its own length; pushers start Time visible (placed and generated); a notice at a Falling stop line; +3 charges and +4 mana for landing 6+ m above the take-off (2026-10-31) | Confirmed (owner); implemented (9z14). Pusher triggers without a platform, older pushers at their platform's arm height, a placed pusher's 2 s, the found card's look, "ATLAS FOUND!", "Platforms stopped falling. . .", "BIG JUMP!": mine (temporary, OK'd by the owner) |
| Smart platform floors: a difficulty from the floor (full at #1000 in endless climbs, 0.3 of it in atlas climbs) widens the normal gap from 240–255 at the bottom to 315–330, narrows platforms, raises leaf, falling, fading, storm and bee chances; bees also unlisted in endless climbs; replaces the 100-floor ramp (2026-10-30) | Confirmed (owner); implemented (9z13). The easy gap 240–255 (owner: smaller at low floors), widths 90–160, older-spacing rises 134–184, the chances' end values (leaf 2, 25%, 22%, 12%, 10%), endless bees from #800: mine (temporary) |
| Falling start / Falling stop lines in the World Builder: they start and stop the collapse wave; any line turns off the #300 start (endless random floors keep it); several pairs; hand-placed only; "Platforms starting falling. . ." when passing a start; a stop's notice since 9z14 (2026-10-30) | Confirmed; implemented (9z12). Order rule (start, stop… from the bottom), a start deleting its stop, test-play inside a stretch without text, notice 36 px / 1.5 s, line look: mine (temporary) |
| Playtest round 5 part 1: cast names fixed and smaller; sting blinks and doesn't pause the combo; combo window drains in the air (90% slower since 9z14); sleeping z's on idle dangers; same wall re-grabbable; a wall rest gives back the double jump ("Rested"; 0.6 s since 9z14); wall gates at random floors in their slices, side by route; outrun bees +2 mana +2 charges; jump meter (2026-10-30) | Confirmed; implemented (9z11). 24 px, 4 blinks, z look, slice 15–85%, 2 in a row / 2 ahead, metres (100 px): mine (temporary) |
| Docs summarised; the full text archived in `docs/archive/`, appended to when text is superseded (2026-10-29) | Confirmed (owner) |
| Dangers placed by platforms (the pusher in a wall at a height since 9z14) with a trigger (time visible, passed through, platform touched, collision) and a side; storm and bees act once, the pusher repeats; generated at random by stage lists; replaces the storm's timer, the bee spawner and Hazard ranges; a Wallbounces count per stage, both sides (2026-10-28) | Confirmed; implemented (9z10). Spots, chances (6%/5% at their first floor, rising since 9z13; 6 apart), trigger weights, 1–3 s, default Platform touched (pushers Time visible since 9z14), idle looks, default one per 50 floors (≥ 2), even spread, left first: mine (temporary) |
| Every stage generates a wall-bounce gate; never two trunks facing at overlapping heights; editor cards scroll both ways (2026-10-28) | Confirmed; implemented (9z9). From the stage's middle, every 150 endless, 150 px apart: mine (temporary) |
| Cast names "Double jump!", "Pawquake!", "Carrot!" where cast (2026-10-28) | Confirmed; implemented (9z9). Look and 1.2 s: mine (temporary) |
| Generated side anchors, some with a bounce (2026-10-28) | Confirmed; implemented (9z8). From #40 / #120, weights 0.5 / 0.25, edge only: mine (temporary) |
| Wallbounces always on a side (face automatic, random bury and size within the world's Generated size); launch 85–245 up / 217–352 across, receiver 290–405 up / 211–311 out, a mix of approach jumps; side anchors can grow from a trunk and carry a bounce (2026-10-28) | Confirmed; implemented (9z8). Bury 0–50% generated, 0–80% by hand, Generated size 320–560: mine (temporary) |
| Shift + click measures wallbounces by trunk and bottom (2026-10-28) | Confirmed; implemented (9z7) |
| Floor gaps #n → #n+2 per stage: normal 240–255 at the bottom (280–293 until 2026-10-30), growing to 315–330 with the floor since 9z13, double jump 300–460, skill 400–500, normal + double jump 345–475, normal + skill 310–510, all three 420–715; bounce resizable; treats per stage (2026-10-28) | Confirmed; implemented (9z7). Normal off = older spacing; bands capped at the pets' comfortable reach: mine (temporary) |
| Bounce as its own object; Ctrl keeps the measured pair; the view keeps following the pet (2026-10-28) | Confirmed; implemented (9z6) |
| Live editor edges, Shift measuring, jump log (2026-10-27) | Confirmed; implemented (9z5). Looks mine (temporary) |
| Each climb sets floors per stage and its store spacing; every floor generated; Generate asks in the editor's box and prompts when done (2026-10-27) | Confirmed; implemented (9z4). Default 200 per stage: mine (temporary) |
| Atlas Story opens the world's manga in-game with a new-tab link (2026-10-27) | Confirmed; implemented (9z3) |
| Game-over screen: floor and time only, count-up, near-miss line, ONE MORE STEP!, new-best celebration (2026-10-27) | Confirmed; implemented (9z2). Look, 10 floors / 10%, 1.5 s: mine (temporary) |
| Stage lists as plain lists, only listed types generated; loading screens; Generate busy card and prompt (2026-10-27) | Confirmed; implemented (9z) |
| Playtest round 4: Replace, Restart in the toolbox, Hide tools unarms, empty click deselects, draggable treats, new layout per Generate; world editor previews, platforms before stages; one double jump per air time; landing cuts momentum to 40%, a wall-bounce landing keeps it; ultimate +1 per +2–4 skip, +10 per +5; wallgrab 30 fps; selection animates only the picked pet; ATLAS/ENDLESS tiles; Choco's dashes ≥ 0.3 s apart (2026-10-27) | Confirmed; implemented (9z). 40%, 0.3 s, tile look: temporary |
| CLAUDE.md points to doc sections instead of importing the docs (2026-10-27) | Confirmed |
| Worlds in the repo: world.json v2 made in the world editor; climbs `<world>-<atlas|endless>-climbNN.json`, ≤ 10 per type; atlas climbs end at the book; ENDLESS opens once the atlas is found; side anchors, bees, texts (2026-10-26) | Confirmed; implemented (9y). Records only in endless: temporary |
| Skills and ultimates per pet: Boba's carrot (5 mana, 2 s) and rocket, Choco's Pawquake and wind; one meter (75) for all; store sells +25 charge for 25 treats (2026-10-25) | Confirmed; implemented (9x) |
| Two apps and an API: npm workspaces game / world-builder / shared / api (2026-10-25) | Confirmed; implemented (9w) |
| Ultimate: 5 s of taps (+1–4 floors each), then 3 s exhausted (−25%); button at the edge on JUMP's side above SHOP (2026-10-24/25) | Confirmed; implemented. Odds 55/25/13/7 and looks temporary |
| Ultimates' reach 25–30 floors each; a hard 30 cap | Recommended (analysis in the archive); cap not built |
| Left-handed controls (menu switch) (2026-10-24) | Confirmed; implemented |
| The run's menu: resume, open atlas, restart, change pet, home (to world selection; WARP WORLD removed, owner, 2026-11-04); switches sound, shake, tips messages, floors to best, controls; freezes game and timer (2026-10-24) | Confirmed; implemented (10c) |
| World selection always shown, with bests and "Coming soon" (2026-10-24) | Confirmed; implemented |
| Skip rewards: +4 = 1 treat; +5 = 3 mana +1 per floor past 5 (2026-10-24) | Confirmed; owner's values, temporary |
| Skip trails (+2 dust, +3 flames) and lightning (+5), drawn in code (2026-10-24) | Confirmed; implemented |
| Counter warnings: out of mana, no double jumps, only 2 left (2026-10-24) | Confirmed; implemented. Wording owner's; look temporary |
| Collapse reaches the platform stood on after a grace; a store waits up to 6 s; landing impacts by floors gained (2026-10-24) | Confirmed; implemented. Values temporary |
| High-floor progression: sub-stage tints, floors-to-best badge, falling from #100, fading from #500, collapse wave from #300, storm cloud, wall pushers (2026-10-24) | Confirmed; implemented (9r). Values temporary |
| Store platforms on every multiple of the climb's spacing (2026-10-24/27) | Confirmed; implemented |
| Combo aura (5 / 25 / 50) and counter feedback (2026-10-23) | Confirmed; implemented (9n). Look temporary |
| Playtest rounds 1–3: touch release fixes, latched taps, HUD bitmap font, pet 10.5%, tips, take-off dust, dust jump trail, combo "+n" and finish, 100-floor banner, sunny gold max, combo shake (2026-10-23) | Confirmed; implemented (9o–9q) |
| Placement rules for every generated climb: comfortable backbone (a normal jump never skips a floor), occasional gates after a runway, a ramp (smart floors since 9z13), breather every 50, types unlock by floor, stores (2026-10-23) | Confirmed; implemented (9m). Values tuning (`placementConfig.ts`) |
| Random run dev room (`?random`) with notes and report (2026-10-23) | Confirmed; implemented (9l) |
| Run timer from the first move (menu excluded), floor counter, floor combo (1 s window), records per world; 1 treat per 50 combo floors; combo turning (2026-10-23) | Confirmed; implemented (9k) |
| Store platform: SHOP while standing on it, opens on tap, pauses the run; mana refill, whole double jumps (15 treats), ultimate charge (2026-10-23/25) | Confirmed; implemented. Prices owner's; capped purchases cost full price: temporary (Open) |
| Mana: one pool, cost per skill, no regeneration; +3 leaf, +2 mote; HUD above the skill button (2026-10-23) | Confirmed; implemented. Max 100: temporary |
| Earned double jump: 5 charges each, charges from landing higher after a ground jump, none after using one, cap 25 for the run (2026-10-23) | Confirmed; implemented. Start 0 charges: temporary |
| HUD: double jumps above JUMP, mana above the skill button, treats top centre (2026-10-23) | Confirmed; look temporary |
| Signature skills on a button left of JUMP (2026-10-23) | Confirmed; implemented |
| Treats: collected on touch, saved balance, spent at stores; no other shop, accounts or purchases (2026-10-23) | Confirmed; implemented |
| Worlds, pets and opening screens are content JSON; each world its own tier list, the last endless (2026-10-22) | Confirmed; implemented |
| More worlds, unlocking in `order` at the previous world's Peak (platform 1000 or `unlockPlatform`); choice remembered (2026-10-22) | Confirmed; implemented |
| Climbs saved as JSON in the repo; 10 per type per world; a run picks one at random (2026-10-22) | Confirmed; implemented |
| The run is endless; the score is the platform number; tiers by platform number (2026-10-22) | Confirmed |
| Fall recovery: a fall ends the run; no checkpoints in a run | Confirmed |
| Starting a run from a reached tier | Recommended; held until playtests ask for it |
| Momentum jump (+50%), chain to 2×, tricks flip at 80%+; no edge rebound; a wall bounce keeps momentum (2026-10-22) | Confirmed; values tuning (`MOMENTUM`; ramp 300 ms) |
| Ambient leaves and motes react to touch and restore mana; pet dust (2026-10-22/23) | Confirmed; tuning temporary |
| Running dust almost never shows in real climbs: keep, lower the line, or puff at a running take-off? | Open (owner) |
| Home title is `assets/logo.png` (2026-10-22) | Confirmed; size and position temporary |
| Pet selection its own screen between home and the run; first-time default Choco, then the last pick (2026-10-22) | Confirmed; implemented |
| Pet- and world-selection wording, look, background | Open; temporary (`OPENING.petSelect`, `OPENING.worldSelect`) |
| Title/prompt typography and animation; prompt placement | Open; temporary: bold rounded system font, outline, no animation; bottom centre |
| Logical resolution and scaling | Open; temporary 720 × 1280, EXPAND |
| Camera framing | Tuning; temporary: pet 62% down, lerp 0.12, dead zone 10% |
| Movement, gravity, jump values; air braking with no direction (launches keep momentum; mushroom launches brake) | Open / tuning (`petConfig.ts`) |
| Jump buffering | Recommended; off until approved |
| Wall bounce: hold, slide, JUMP; both faces; standable top; grab frames 1→4 then hold 4 (2026-10-21) | Confirmed. Push-off 5→6 at 12 fps: Open (temporary); timings tuning (`WALL_BOUNCE`) |
| Mushroom strength and horizontal impulse | Open; 1500 px/s, none |
| Leaf timer, warning, collision-off moment | Open; 0.25 s bend + 0.75 s shake, off at collapse start |
| Mover paths and speed | Open; 120 px/s, 0.5 s pauses |
| Run-loop details: downward camera allowance, game-over and banner design | Open; temporary: none, fall-out at the bottom edge |
| Custom climb builder (2026-12-11): touch editing in the game; a climb is created only after TRY IT reached its top; at most 75 treats, shared by stage, 3 floors apart | Confirmed; the 3-floor gap temporary |
| Run length and difficulty (climb and tier sizes, unlock platform) | Open; not playtested (~16 min to #1000 without a fall) |
| Sprite-sheet frame rates | Open (layouts measured in `ASSET_INVENTORY.md`) |
| Background tiers by level progress, blend before boundaries, hysteresis (2026-10-21) | Confirmed; ranges tuning |
| Early decisions (2026-10-21): splash and home art rules; app-rendered title and prompt; engine; portrait first; splash logo accepted; art served from `assets/`, derivatives only by an approved build step; splash ~2.5 s or tap; one-way platforms (mushrooms too since 10-22), solid walls; no leaf respawn; mushrooms only on hosts; coyote time 100 ms; midair sheets for rise/apex/fall; explicit frame metadata; pet ~12% (now 10.5%) with one shared body | Confirmed |

- 2026-12-11: assist message, the two help cards, the "rewarded assists left" label and SHOW / HIDE on the recovery code: Implemented.
- 2026-12-11: climb page COPY buttons and wisp guide; top ad banner while climbing; new-player home fix and unlock label; help panel buttons; climb cards' text and border colours, own colours, SURPRISE ME, no play mark, loading cards; 250 treats for a first climb rating: Implemented. Checked on a phone against LocalStack; needs the API deployed to dev (text and border colours, rating reward).
- 2026-12-11: ⚙ on a picked platform in the builder, its properties editable; the helper's card shows once; walls made in the endless part count as floors: Implemented (card tried in the browser, the helper card on the phone, 444 tests; endless wall count not played).
- 2026-12-11: the builder's cog on trunks and dangers too, with editable properties; the pusher drawn at its size in a run: Implemented (tried in the browser at phone width, 445 tests).
- 2026-12-11: SHARE with the score when a climb is finished (replaces "no share on game over or the found card"); the Challenge screen no longer repeats a cleared climb's page on the next visit: Implemented.
- 2026-12-11: Falling start / stop lines in the climb builder; a cleared trial opens on the Share it step, with a note that the climb must be finishable: Implemented.
- 2027-01-02: Choco drawn from moving parts of the owner's art, not frames, replacing a scripted 3D model the owner rejected: Implemented (amounts and timings temporary). Boba and the NPCs followed the same day: Implemented.
