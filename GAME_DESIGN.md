# ONE MORE STEP — Game Design

What the game is and what is decided, as it stands now. How it is built and the temporary values in use: [`TECH_STACK.md`](TECH_STACK.md). Milestones and the decision log: [`DEVELOPMENT_PLAN.md`](DEVELOPMENT_PLAN.md). Art measurements: [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md). History (owner quotes, earlier versions, rationale, research): [`docs/archive/GAME_DESIGN.md`](docs/archive/GAME_DESIGN.md).

Labels: **Confirmed** (agreed), **Recommended** (proposed, awaiting approval), **Open** (unresolved: don't implement a guess), **Temporary** (a reversible default while Open; its value is in `TECH_STACK.md`). Implementation status lives in `DEVELOPMENT_PLAN.md`.

## 1. Game Overview

ONE MORE STEP (World 1: The Sprout Trail) is a casual 2D platformer: a small pet hops short gaps and climbs upward through a magical forest to the clouds. Core pattern: **The Little Gap** (walk, jump a gap, land, keep rising). Readable on a phone; challenge comes from timing, spacing, special surfaces and routes, not cluttered scenery.

### Content files: worlds, pets, opening screens (**Confirmed**, owner, 2026-10-22)

Content is JSON under `game/content/`, not code:
- `game.json`: start world (lowest order, always open), default pet, splash/home/logo images (logo box and placement), shared item art (treat spin, mana flask, double-jump icon).
- `pets/<id>/pet.json`: name, order, skill and ultimate (§3) with their art, size, sheets with measured frame boxes and anchors, frames per animation state.
- `worlds/<id>/world.json` (version 2, owner's structure, 2026-10-26): `uniqueName` (the folder), name, description, order, optional `unlockPlatform`; ambients `falling` and `floating` (main + collide sheets); dangers `punisher` (storm cloud) and `chaser` (bees); `atlas` sheet and `atlas.story` URL; `stages` (title, index, background, the platform/danger lists and gap toggles that may be generated there; last stage endless; floors are set per climb); `tints`; `effects` (landing, landing-multiplier, running, walking); `platform` art (standard, moving, bouncy, temporary, wallbounce, store, pusher-blocker, side-anchor); store (title, items). Every platform, ambient, danger and store item has a name and description (the atlas pages). Edited in the World Builder's world editor (§6).
- `worlds/<id>/climb/<id>-<atlas|endless>-climbNN.json`: a climb (platforms, trunks, treats, dangers, texts), saved by the World Builder.

Assets are named by their path in `assets/`. A new pet or world is a folder + JSON, no code; tests reject wrong fields, missing assets, frame boxes outside the image. Behaviour stays in code, shared by all.

### NPCs and dialogue (owner, 2026-11-03; **Confirmed**, implemented)

`worlds/<id>/dialogue.json`, from the story manuscript: each pet and NPC has lines for Atlas not yet found (the story up to the summit, no later reveals), Atlas found (after the story, pushing to beat a time) and Endless (the story, pushing to climb the ranks). World 1: Choco, Boba, Baggus, Joji, Coral, Espi, 6 lines each per case.

- **Choosing them:** world.json `npcs`, a list set in the world editor. The editor's list is the folders in `assets/npc` with a `<folder>-standing.png`. Each also needs `content/npcs/<id>/npc.json` with its measured frames: until then the editor shows it as not ready, and `npm test` fails.
- **Placing them** (owner): at random on each run, on plain standard platforms only, the first on platforms 1–10, then every 50–80 floors. A platform that can't take one moves it up to the next that can. Everyone takes a turn before anyone appears again. No collision; they change nothing in the climb.
- **Speaking:** 1.5 s after coming into view, once each. The NPC plays its `-standing` sheet while its line appears word by word in a bubble over its head, gone 1.5 s after the last word; then the pet answers the same way. Play never pauses. Lines don't repeat until all have been said. Off screen before the 1.5 s: it waits until it is seen again for a full 1.5 s.
- **The pet talking by itself** (owner): a story line from the world's dialogue at random times (temporary every 25–60 s), and by chance a line of its own, the same in every world (`pets/<id>/dialogue.json`), on a reward (a skip chain, a big jump; temporary 35%), momentum (the combo stage rising, POWER SURGE, MOMENTUM BURST; temporary 50%), casting its skill (temporary 25%), starting its ultimate (temporary 60%) and when the ultimate ends (temporary 60%). Not while someone is talking, nor within 8 s of its last line (the ultimate's end may be, as an ultimate lasts 5 s).
- **The bubble** (owner): see-through, sized to its text up to a maximum width, at most two rows; a longer line goes on to a next page after a short pause (temporary 0.7 s).
- **Temporary (`NPCS`):** word speed 0.2 s, sizes, bubble look.
- **Open:** the manuscript's Fast Move, which the game doesn't have; pronouns (the story has Choco as she and Boba as he, the game's code comments the reverse; the lines avoid them).

### Worlds (**Confirmed**, owner, 2026-10-22)

- One folder per world; up to 10 climbs of each type (atlas, endless); a run picks one of its type at random. The World Builder numbers them `climb01`–`climb10` and refuses an 11th.
- Adding a world: owner makes the art under `assets/world/<id>/` → run `python tools/asset_audit.py` and record measurements in `ASSET_INVENTORY.md` → **+ New world** in the World Builder (copies the first world; pick each asset, measured on pick; saving validates) → build its climbs (atlas first).
- World selection (§10.3) is always shown, after pet selection; each card shows its best floor; a greyed "Coming soon" card follows.
- Worlds unlock in `order`. The start world is always open; a later one opens when the best in the world before reaches its Peak (platform 1000, or that world.json's `unlockPlatform`).
- Bests are per world (the pre-worlds best counts as The Sprout Trail's). The selected world is remembered (falls back to the start world if missing or locked). Retries stay in the world.

### Atlas and endless climbs (**Confirmed**, owner, 2026-10-26)

- **Atlas:** the introduction; a fixed number of floors with the atlas book bobbing at the top. Reaching it ends the climb: the pet celebrates (`-celebration`), the book flies to it, then the found card, a moment like a new best (owner, 2026-10-31: "worth it, like the new best"): the card pops in with the pet celebrating on it, the book spins in over a soft golden glow, an **ATLAS FOUND!** ribbon stamps on with a jolt, confetti and treats burst out and gold rays turn behind (the new best's own pieces, §2); then "You obtained The Sprout Trail Atlas!", the endless line and OPEN / CLOSE (OPEN breathing). Back from the book the card shows settled. CLOSE returns to world selection.
- **Endless:** the competitive climb, opened by finding the atlas: hand-made floors, then random floors from #1000.
- World selection shows ATLAS and ENDLESS as picture tiles (owner, 2026-10-27): ATLAS = the book over the first stage, floors to it or "Found!"; ENDLESS = the last stage's sky with sparkles and the best floor; locked (padlock, "Find the atlas first", shakes and points at ATLAS) until the atlas is found. Found atlases are saved on the device (approved exception to §13).
- **The atlas book:** OPEN plays frames 1→6, then a directory: **Story** (world.json `atlas.story`, a manga page shown in an in-game reader over the paused book; CLOSE/Esc back; "Open in a new tab"; needs internet; none → "Coming soon"; The Sprout Trail's is `https://onemorestep-adventurereader.pages.dev/adventures/1`), **Characters** (owner, 2026-11-03: the pets, then the world's NPCs, each with its art and a line from the story; pet.json and npc.json `description`), **Platforms**, **Store**, **Interactive ambients**, **Dangers**. Each entry has the world's art beside its words (the ultimate charge shows the pet's icon). Words come from world.json. Closing plays 6→1. Once found, the run's menu has **Open atlas** (§10.5).
- Temporary: best floor, best line, "floors to best" and records count only in endless climbs; the next world opens at the previous world's Peak. Look and wording temporary (`RUN.atlas`, `RUN.atlas.found`, `RUN.copy.atlas`; the words "ATLAS FOUND!" are mine).

## 2. Core Experience

Walk and jump short gaps; climb while moving sideways; wall-bounce off trunks; launch from mushrooms; cross leaves before they collapse; ride movers; build momentum jumps (§5); collect treats; earn and spend double jumps (§5); use the pet's skill with mana (§3); charge and fire the pet's ultimate; shop at store platforms (§7.6). Cute, pastel, toy-like look.

### Core loop: runs, game over, and rewards (**Confirmed**, 2026-10-21; endless since 2026-10-22)

- A run is one climb of the selected world from the base; each run (retries too) picks a climb at random. The run is endless: past the saved climb (#1–999) it continues in the endless tier, generated randomly. No completion.
- The camera only goes up; falling below the screen's bottom ends the run. Each run rebuilds the level (leaves never respawn mid-run).
- **Score** = the platform number stood on ("Platform 237"), not height. Skipped platforms count as the one landed on. Background tiers follow it (§8).
- **Game over** (owner, 2026-10-27: "make it satisfying"): in under a second, a cream card with the pet on top showing only this run's **floor** (counts up from 0, then punches) and **time**. Headline **NICE CLIMB!**, **SO CLOSE!** (within 10 floors or 10% of the best) or **FIRST CLIMB!**; a line says how many floors would beat the best. The retry button reads **ONE MORE STEP!** (big, breathing, green) and is the only tap that retries (owner, 2026-11-04); under it, smaller, **VIEW LEADERBOARD** opens only the board of the climb type just played, with no tabs (owner, 2026-11-04; online and not practice). World selection's trophy keeps both tabs.
- **New best:** count turns gold passing the old best, a coral **NEW BEST!** ribbon stamps on and sways, pastel confetti (~50 pieces) and treats burst out, gold rays turn behind, the pet celebrates; "Can you climb even higher?"; the retry tap waits ~1.5 s for the ribbon. Only where records are kept (endless runs; not test-plays or the random run). Look/timing temporary (`RUN.gameOver`, `RUN.copy.over`).
- **Rewards:** beating your best; a best line across the world at your record; a banner on reaching each tier. The best platform is saved per world (approved exception to §13).

**Recommended:** starting a run from a reached tier (only if playtests show full restarts are too harsh).
**Open:** a downward camera allowance / exact fall-out line (temporary: none; the screen's bottom); game-over and tier-banner look; anything besides retry on game over; typical run length (≈1 s per platform: #1000 is 16+ min).

### Run timer, floor counter and floor combo (**Confirmed**, owner, 2026-10-23)

- **Floor counter** top left (`FLOOR` over a big number). **Every 100 floors** a big centre banner ("100 FLOORS!") and a punch; a jump past a hundred still counts; a test-play skips hundreds below its start.
- **Run timer** top right (m:ss.t): starts at the first move or jump, runs through the open store, freezes with the menu.
- **Floor combo** (Icy Tower-like): consecutive landings each higher than the one left and than the combo's last floor; value = floors climbed since it began, plus **+1 per wall bounce** (owner, 2026-10-31: "make the wallbounce jump also adds to combo"; `RUN.combo.wallBounce`): a bounce off a trunk adds 1, starts a combo from the floor left if none is going, refills the window and pops "+1" (no landing impact, skip reward or big jump; the landing after counts as usual); a 1 s window (configurable) to land higher again, draining on the ground and 90% slower in the air (owner, 2026-10-31: a tenth of the speed, `RUN.combo.airRate` 0.1; it can still run out mid-air). Same/lower floor, a trunk top, or the window running out ends it. A storm trap pauses it; a bee's sting doesn't. Shown at the left edge from 2 floors with a draining bar; the total flashes at the end.
- **Jump meter** (owner, 2026-10-30): above the combo, the pet's height above the platform it jumped from, live during a jump from the ground ("2.0 m"); on landing the landing's height for 1 s, then hidden. Unit (100 px = 1 m) and look temporary (`RUN.jumpMeter`).
- **Big jump** (owner, 2026-10-31): a jump from the ground that lands on a platform 7 m or more above its take-off (the meter's landing height, not the peak; a double jump, skill or wall bounce on the way still counts; not the carrot), above the highest landing that has earned one this run (2026-11-03), gives +2 double-jump charges and +1 mana (within their caps), `BIG JUMP!` at the pet. Values the owner's (`RUN.jumpReward`); wording mine (temporary).
- **Saved records:** best combo and longest run per world (not in test-plays); not shown on game over.
- **Skip rewards** (owner, 2026-10-24): a combo landing of +4 or more = 1 treat; from +5 also mana: 3, +1 per floor past 5. Pops `+5 mana`, `+1 treat`. Temporary values (`SKIP_REWARDS`).
- **Skip chains** (owner, 2026-10-31): combo landings that skip the same floors in a row: 2 or more of exactly +2 → `DOUBLE SKIP!`, +3 → `TRIPLE SKIP!`, +4 → `SUPER SKIP!`, shown on every landing from the 2nd. Right after an established +2 chain (2+ landings) a +3 or +4 → `POWER SURGE!`, +5 or more → `MOMENTUM BURST!`; these win over the chain rewards, and that landing starts its own chain (+2 +2 +3 +3: POWER SURGE!, then TRIPLE SKIP!). One reward per landing; a different skip breaks the chain; the combo ending (a failed jump) resets it; wall bounces don't count or break it; the ultimate's landings don't count and reset it. Shown at the top centre, below the floor counter and timer, over the play (no input, no layout change); made louder (owner, 2026-11-03; look and wording temporary): on a dark ribbon, about 1.9 s, with rays at every level, 64/72/80 px words by level, a line under them (`Keep going!`, `You're flying!`, `Unstoppable!`) and the chain's count from the 3rd landing (`DOUBLE SKIP! x3`); stronger pop, shake, sparkles, an upward burst (POWER SURGE, MOMENTUM BURST) and a white flash from SUPER SKIP by level; reduced motion: a plain fade; a new one replaces the running one; the device's reduce-motion setting gives a plain fade. "+n FLOORS!" at the pet stays. Wording, thresholds, timing and looks: `SKIP_CHAIN` (temporary).
- **Skip chain banner's shake and glow** (owner, 2026-11-03): the banner at the top centre shakes hard once (all ways, with a tilt), and a soft glow in the reward's colour breathes behind it. Both grow with the reward's level and, from x3, the chain's count, up to 1.6×. Reduce motion: the plain fade. Implemented; values temporary (`SKIP_CHAIN`).
- **Combo treats:** every 50 floors within one combo = 1 treat.
- **Combo turning:** during a combo a mid-air turn keeps momentum and steers harder (temporary 1.5× → 3× at 50 floors).
- **Combo feedback** (presentation only): an **aura** behind the pet (owner's `assets/aura`): min from 5, mid from 25, max from 50; crossfades, breathes, swells at max, fades at the end; behind the platforms. The **counter** (big number, `COMBO` above) in stage colours (cream-gold, mint, sunny gold), punches on every gain; stage labels `NICE!`, `MOMENTUM!`, `SKY HIGH!`. Every combo landing floats "+n"; a combo of 10+ ending pops "COMBO 37!".
- **Landing impacts** (owner, 2026-10-24): stronger by floors gained (tiers 1, 2, 3, 4+, a little more per floor to +12): dust along the platform top (sparkles from tier 2), pet squash, the world dips (3 px → 12 px, 20 px at +12; never the HUD, never stacks), "+7 FLOORS!" from a skip of 2 (gold from 4). Temporary (`LANDING_IMPACT`).
- **Skip trails and lightning:** the flown path lights up (dust +2, flames +3); from +5 lightning bolts strike the platform. Drawn in code until art exists. Temporary (`SKIP_FX`).
- Look, wording, colours, thresholds temporary (`COMBO_FEEDBACK`).

### The ultimate (**Confirmed**, owner, 2026-10-25)

Each pet has its own ultimate (§3); the meter, length, exhaustion and button are shared.
- **Charging:** meter 0–75. A combo landing skipping +2 to +4 adds 1; +5 or more adds 10; a +1 landing adds nothing; a store sells 25 (§7.6). Never past 75; doesn't charge during the ultimate or exhaustion.
- **Button:** at the edge on JUMP's side, just above SHOP's height; round, the pet's ultimate icon, meter around it. Hidden until charged; full → gold, "ULTIMATE READY!", "TAP TO DASH"/"TAP TO BOOST" pulses ~3 s (it can be kept for later). Tap (or F) starts it and is its first use; it stays 5 s with a draining arc, then hides.
- **Rapid tap prompt** (owner, 2026-11-03): while it runs, 0.5 s with no tap (of it or JUMP) brings up a pulsing ring round the button and `TAP TAP!` beside it, until the next tap. Implemented; values temporary (`ULTIMATE_TAP_PROMPT`, `TOUCH_LAYOUT.tapPrompt`).
- **5 seconds:** each tap (or JUMP) fires the pet's ultimate, aiming 1 floor up, or by chance 2, 3 or 4 (temporary odds 55/25/13/7%); collapsing/gone/faded platforms are skipped. Counts as a combo landing (score, combo, impacts, rewards follow). The skill rests; left/right still work; the camera follows faster.
- **Exhausted 3 s** after: dizzy stars and a draining bar; run speed and jump height (double jump too) −25%. No protection.
- Pauses with the run. Temporary values and drawn stand-in looks (`ULTIMATE`, `ROCKET`, `WIND_FX`, `DIZZY_FX`).

### "Floors to best" badge (**Confirmed**, owner, 2026-10-24)

Bubble under the floor number pointing up: "250 best" (floors left to the best saved before the run). "Best tied!" when equal; "NEW BEST!" for ~2 s on passing, then hidden for the run. Hidden on a first run, in test-plays and the random run, while store/notes are open, after game over. Look temporary.

### Counter warnings (**Confirmed**, owner, 2026-10-24)

Small dark/amber bubbles pointing at the counter: **"Out of mana!"** (mana can't pay for the skill; again only after it could again), **"No double jumps!"** (ran out after having one), **"Only 2 double jumps left!"** (fell from 5+ to 2 or fewer; again after reaching 5). ~2.5 s, one at a time, every run including test-plays; the game keeps running. Temporary (`RUN.warnings`, `RUN.copy.warnings`).

### Tutorial tips (**Confirmed**, owner, 2026-10-23)

Short bubbles during play (no tutorial screen), pointing at what they explain, shown the first time each comes up: **treats**, **skill**, **mana** (first time at half), **charge** ("5 dots = 1 double jump"), **double jump** (JUMP turns green), **shop**, **combo** (first 5-floor combo), and the controls (owner, 2026-11-12, for the testers' walkthrough note): **move** (at the first run's start, at < >), then **jump** (at JUMP), and **wall** (the first grab of a trunk, at the pet: tap JUMP to bounce off). ~4.5 s or until tapped (that is the skip); one at a time. Once per device (saved; approved exception to §13); not in test-plays or the random run. **Show tips again** (owner, 2026-11-12) in world selection's menu clears the seen tips, so they all show again. Players from before see the three control tips once. Temporary (`RUN.copy.tips`, `RUN.tips`, the menu wording).

### Treats — the collectible currency (**Confirmed**, owner, 2026-10-23)

- Placed in the climb; touching one collects it (+1, gone for the run). Some sit on the route, others out of normal reach (momentum, double jump, skill).
- The balance is saved at once and survives everything; shown top centre. Test-play treats count for the run only.
- Generated with the climb (per-stage counts, §6) or placed by hand. Spent at stores (§7.6); never below 0.
- No real money or other shop. Art: `assets/item/treats.png` (spinning).
- **The treat wallet** (owner, 2026-11-12; custom climbs' Phase 1, implemented): the server keeps each player's balance too, so treats can later pay for custom climbs. The device keeps its balance for offline play and the shops. Every real climb (falls included) and every daily gift is sent as a wallet event; once nothing is waiting, the device takes the server's balance, which also undoes an edited save. A player's balance from before the wallet is brought in once, up to 5,000 (temporary). The server caps one climb's earnings at 50 + 2 per floor reached, a custom climb's at 25 + 1 per floor (owner, 2026-11-13: they count, with a lower cap; values temporary) and the gift at +10 once a UTC day; spending never takes it below 0. Recovering an account brings its wallet. Players see nothing new.
- **Treat counts sent with runs** (owner, 2026-11-12; custom climbs' Phase 0, implemented): each submitted run carries its treats collected and spent, the balance, and this device's running totals (collected, spent at stores, daily gifts, climbs started) since counting began, so the owner can set the custom climb prices from real play. Measuring only: the server doesn't hold or change the balance. Test-plays and the random run aren't counted.

### Online: guest, runs, leaderboards (**Confirmed**, owner, 2026-11-02)

The game plays fully with no network or a failing API; no request ever blocks play, a retry or game over, and on-device saves stay as they are.
- **Guest:** made in the background on first load, with no prompt: a permanent device ID and a first username like `Climber_a7k2q9` (a taken name means another). A browser losing the game's site data loses every on-device save (seen once on iOS Safari, 2026-11-02; what wiped it is unknown); the online account comes back only with its recovery code (below). The Android app keeps a copy in native storage and restores it (owner, 2026-11-03), so only an uninstall can lose them there, unless Android's own backup restores them. Registering again from a registered device gets the same guest back; the API's user and name are the truth. Country: the browser's locale, blank when it has none (changeable in Profile; once set it can't be blanked).
- **Recovery code** (owner, 2026-11-12; implemented, wording temporary): every player gets a unique 8-character code (`XXXX-XXXX`, no 0/O, 1/I/L), asked for in the background after registering. Profile shows it under "Recovery code" with "Keep it somewhere safe…"; saving it is up to the player, nothing forces it. NEW CODE (with a confirm) replaces it and the old one stops working. HAVE A RECOVERY CODE? takes a code from another device: the account moves to this device, the player this device had until then is deleted, and runs still waiting here are sent as the recovered player. The device the account had gets `DEVICE_MISMATCH` from then on (below). The server keeps only a keyed hash, so the code shown is this device's copy; if that copy is ever lost, NEW CODE makes another. 5 tries an hour per device and per IP (temporary); a wrong code only says it didn't match. Delete my data ends the code.
- **403 `DEVICE_MISMATCH` on a stored guest** (owner's choice): sending stops for good on that device; play and leaderboards keep working; Profile says so; no reset. **404 `USER_NOT_FOUND`** (owner, 2026-11-04; deleted through the web page): the device forgets the guest and its waiting runs and starts as a new guest. A 404 about anything else doesn't touch the guest.
- **Runs that submit:** an atlas run on reaching the atlas (its board is the fastest completion time); an endless run at game over or when left from the menu, at floor 1 or higher. Never: a fall in an atlas run, leaving an atlas run, test-plays, the random run, dev rooms, or a run outside the API's limits. Unsent runs wait on the device, oldest first, for 7 days. No rank is shown after a run.
- **Leaderboards** (owner): each world has its own Atlas and Endless board, by `worldId` (the world's unique name). A run keeps its world from the moment it ends. One row per player, their best for that board (owner, 2026-11-02; the API's rule): atlas by time, endless by floor then time; an identical score keeps the existing row, so a run needn't change the board. **Paging** (owner, 2026-11-04; implemented): 50 rows at a time, LOAD MORE adds the next page only on a tap, and only while the API gives a next page; boards show the top 500 only, and lower players stay stored. A repeated player keeps their first row, and ranks show as the API sent them, so a gap can appear. **Your rank bar** (owner, 2026-11-04; implemented, wording temporary): there is no rank lookup, by the owner's choice to avoid expensive calls, so the bar under the list knows only the loaded pages and never loads any itself. Your row loaded but out of view: your rank, picture, name and score, gone while the row is in view. Not loaded: `YOU: not in these rows. LOAD MORE to look further.`; when the board has ended, `YOU: not in the top 500.` or `YOU: not on this board yet.` No bar with no guest or an empty board. **Boards can lag** (API cache, 2026-11-04): a new best or a changed name can take about 30 seconds to reach a board, which isn't an error, and boards never refresh by themselves. For 60 seconds after the player changes their name, message, picture or country, their own row and bar show the new details; rank and score are always the API's.
- **Pictures** (owner, 2026-11-04; implemented): no uploads, nothing in S3. The game picks each new player's name (`profilePictureRef`) at random and sends it at registration (owner, 2026-11-04); the API stores it as free text, and registering again keeps the current one. Players from before this have none and show the fallback. The game draws the name from `game.json` `profilePictures`: the owner's art, one file per name in `assets/profile-pictures/`: `{name}-{increment}.jpg`, each listed in `profilePictures` under that name (owner, 2026-11-04). Six so far: `choco-1`, `boba-1`, `baggus-1`, `coral-1`, `espi-1`, `joji-1`. A missing or unknown name shows the fallback (the name's first letter; the drawn icon on the Profile button). Names are exact, case-sensitive keys into that map only, and a character can have several, numbered (owner, 2026-11-04: `choco-1`, `choco-2`). **Choosing** (owner, 2026-11-04; implemented, look and wording temporary): Profile's CHANGE PICTURE button opens a modal with a large preview and every picture in that map. A tap only previews; SELECT saves, needing no terms; CANCEL leaves it. On a failure the modal and the current picture stay, with a message. Runs in a player's history expire after about 30 days (MY RUNS says so; wording temporary); leaderboard rows stay until the player deletes their data.
- **Terms** (owner, 2026-11-04; implemented, wording temporary, OK for now): every player starts with a generated name and no message, needing no terms. Before a typed name or a message: the terms' link (`ONLINE.termsUrl`, live since 2026-11-04) and an online-safety reminder, then I AGREE or NOT NOW. Asked again when the API's current version differs; what a player already has stays until they change it. No adult check, and no legal check for that (owner, 2026-11-04).
- **Report and block** (owner, 2026-11-04; implemented, wording temporary): a ⋯ on another player's leaderboard row reports their name (not a generated one) or message (if any), with the same thanks however it was counted, and blocks them on this device only: the row keeps its rank and score, shows "Blocked player", no message and the fallback picture, and its ⋯ unblocks. Not on the player's own row.
- **Reviewing issues and suggestions** (owner, 2026-11-04; admin side implemented, wording temporary): the admin app's Issues tab lists players' private messages, open or resolved. The owner can resolve one, or delete one after a confirmation. A message that holds personal details is deleted (owner's choice). The game's send screen is in §10.
- **Reviewing reports** (owner, 2026-11-04; implemented, wording temporary): the owner's own app (`admin/`), a PWA that only ever runs on this computer at `http://localhost:4175` and is never published. It shows the open and hidden counts and the open reports with their evidence, and offers only the decisions that fit: dismiss, replace name, clear message, restore; replace and clear ask first. It also shows audit history and can delete a player's data; that screen stays with no web deletion page (owner, 2026-11-04). It is the only alert: no email or push (owner, 2026-11-04). The key and MAC address are kept in this browser's `localStorage` until Forget (owner, 2026-11-04), so anyone with this browser profile or its files could read them.
- **Hidden content:** reported content can be hidden until reviewed (the API decides). Others see a generated name or no message; Profile explains this to its owner; a different name or message shows straight away.
- **Delete my data** (owner, 2026-11-04; implemented, wording temporary, OK for now): in Profile, after a warning and a second press. Online data only: game progress and the device's block list stay. It forgets the stored guest (with the Android native copy) and waiting runs, then registers as a new guest, waiting while the old one is still being removed. No web deletion page (owner, 2026-11-04).

### Rating and sharing (owner, 2026-11-12; **Confirmed**, implemented)

From the testers' report. Only in the Android app (a browser and the World Builder have neither):
- **Rate ONE MORE STEP**, a button in world selection's menu (§10) after Issues / Suggestions, opens the game's Play Store page outside the game.
- **Share ONE MORE STEP**, right after it, opens Android's share sheet; the player picks the app. The message (temporary wording): "I reached floor {best} in ONE MORE STEP! Can you climb higher?" with the selected world's best floor, or "Climb a giant tree with Choco and Boba in ONE MORE STEP!" with none, then the Play Store link. Nothing saved or sent by the game. Not on game over or the found card (§13, §10.6).
- **Google Play's rating card** (In-App Review), asked for once ever: on coming back to world selection from the first real ATLAS FOUND! (CLOSE; not a test-play or the random run), 0.8 s after the screen fades in (temporary). Never at game over or between game over and retry (§13). Google decides whether the card really shows and says nothing back, so the game neither waits nor asks again.
- **Open:** sharing under the Families policy (the system sheet, no personal data; not expected to be a problem); whether the card is allowed in a Families app (Google's rule is that a mixed-audience app mustn't *require* an API not approved for children; the card is optional; to confirm before public release). The card can't be fully tried before the game is live (internal app sharing shows it without a working Submit).

### Sound (2026-11-03)

Confirmed by the owner (plan OK'd); implemented. Files: `SFX_ASSET_LIST.md`. What plays when, by what exists so far:
- **Pet:** jump (also off a perch); double jump; soft landing, or heavy for a landing that gains 2+ floors; footsteps while walking; wall grab and bounce; dizzy when the ultimate runs out; each pet's skill sound when the skill is cast (Boba's carrot pop, Choco's Pawquake cast).
- **Pickups:** treat, mana, ultimate orb, +1 JUMP.
- **Combo:** one note per gained floor, a semitone higher each floor up to an octave; combo end (not at the end of a run); aura min, mid, max when the stage rises; a sound with "+n FLOORS!", and from +5, when the lightning strikes, the lightning sound in its place.
- **Music:** one home loop on the home, pet and world screens; the world's climb loop in a run, from its start on every run; on a fall a game-over sting, or the celebration sting on a new best; the celebration sting on finding the atlas. It keeps playing with the menu open.
- The menu's Sound switch covers it all. Nothing plays on the splash or in the background; music resumes where it was on coming back. In a browser, sound waits for the first touch; the Android app plays the home loop without one. World Builder test-plays are silent.
- **Temporary (mine):** every volume, the step timing, the pitch steps, the climb music restarting on a retry.
- **No sound yet:** the other items in the list, whose files don't exist. Ultimates, the rest of the skills' sounds, platforms, dangers, store and menus have none.

## 3. Playable Pets

Boba and Choco share all physics, movement, collision, double-jump rules and level access; they differ in art, **signature skill** (owner, 2026-10-23) and **ultimate** (owner, 2026-10-25). A new pet needs only art and a `pet.json` naming its skill and ultimate (or none).

### Choco
Chocolate-brown dachshund: tan muzzle, eyebrows, chest and paws; long body, short legs, floppy ears.

### Boba
Cream bunny with pink inner ears; rounded, friendly proportions.

### Signature skills (**Confirmed**, owner, 2026-10-23)

Both cost mana, are separate from the double jump (never spend/earn charges), aren't jumps (don't extend or break a momentum chain), and fire alone if pressed with JUMP. Not usable on the ground, on a wall, on a launch frame, during a wall-bounce push, or while paused/over.
- **Boba — Carrot** (owner, 2026-10-25; replaced Nitro Pounce): `CARROT` (left of JUMP) in the air places a carrot platform under her (owner's art `boba-skill-carrot.png`); she can stand 2 s, then it shakes and drops. It doesn't extend or end the combo (the window waits), isn't a floor for score/tiers/traps, earns no charge. 5 mana; once per real landing (no carrot staircases). One-way flat top. Pops in with dust.
- **Choco — Pawquake** (owner, 2026-10-23): `QUAKE` in the air: a strong upward stomp, no sideways push, never slows a faster rise. Once per air time. The air cracks where he stomped (jagged cracks, flash, shards, paw-print shockwave, sparks), drawn in code; he keeps his midair frames (no stomp art; `tricks` is reserved for the momentum flip).
- Values temporary (`PAWQUAKE`, `CARROT`). No sound, no reduced-motion setting.

**Open:** whether the skills are balanced (playtests).

### Ultimates (**Confirmed**, owner, 2026-10-25)

Charged and started as in §2 "The ultimate"; what a tap does is the pet's own.
- **Choco — Wind:** a see-through pale-blue gust; each tap carries him instantly onto a platform 1–4 floors up, with streaks and puffs. At most one dash every 0.3 s (owner, 2026-10-27; taps wait their turn): about 29 floors per ultimate on average (21–37).
- **Boba — Rocket:** a carrot rocket on her back (owner's sheet `boba-ultimate-rocket.png`); each tap boosts her straight up just enough to clear a platform 1–4 floors up; she steers and can miss (owner's choice). Flame poses 2→6→2 per boost. Reach 20–30 floors.
- **Balance** (**Recommended**, analysis 2026-10-27, in the archive): ~30 floors is the top of the balanced range; aim 25–30 for both. A hard 30-floor cap is not built (owner's call).

**Open:** the rocket's look on her back (ASSET_INVENTORY discrepancy 22); the 25–30 aim and a hard cap, after playtests.

### Mana (**Confirmed**, owner, 2026-10-23)

One shared pool; each skill has its own cost, taken once when it fires; not enough → no fire, the counter flashes red `NO MANA`. No regeneration: refilled by a store (§7.6), touching a falling leaf (+3) or floating mote (+2) (§8), and big combo skips (§2). Between 0 and max. Shown above the skill button (flask, amount, bar); the skill button lights only when it can fire and is affordable. Temporary: max 100, each run starts full, both skills cost 5; per run, not saved.

### Pet art rules

Sheets per pet: `idle`, `walk`, `midair`, `wallgrab`, `tricks`, `-selection` (pet-select screen) and `-celebration` (reaching the atlas). Inspect every image; never assume rows/columns. idle when still, walk on a surface, midair in the air, wallgrab holding a trunk (art faces right with the wall on its right; mirror for the left). `tricks` is only the momentum-jump flip (§5).

### Pet animation states (**Confirmed**, 2026-10-21)

`midair` for both rising and falling (rising part going up, a floaty apex frame, falling part going down); switch at take-off; back to idle/walk on landing; launches keep midair. Chosen from the body's vertical speed and grounded state, never from frames, never affecting movement. Irregular sheets use explicit frame metadata. Frame assignments: each `pet.json`, recorded in `ASSET_INVENTORY.md`.

### Pet on-screen size (**Confirmed**, 2026-10-21)

Standing height temporary 10.5% of the viewport (range 10–15%), visual only. Original aspect ratios; both pets look comparable; consistent scale across states. One logical collision size for every pet; feet meet the surface.

### Pet selection and persistence (**Confirmed**)

Own screen between home and world selection (§10.3); changes art and skill only. The last pick is remembered and pre-selected; a first-time player starts with Choco.

## 4. Controls

- Touch: `<` `>` lower left; `JUMP` lower right (in the air it's the double jump when one is ready, green then; otherwise nothing). Skill button just left of JUMP (`CARROT` / `QUAKE`), lit when usable and affordable. Ultimate button at the edge on JUMP's side above SHOP's height.
- **Left-handed** (menu switch, §10.5): the row mirrored; the ultimate button to the left edge, the combo to the right.
- `SHOP` shows above the counters only while standing on a store; tapping opens it (landing never does).
- Pause button top right opens the run's menu (§10.5).
- Holding a direction while jumping works. Releasing or interrupting a touch always stops its input (no stuck movement).
- Keyboard for development: centralised mapping (`TECH_STACK.md`); skill X or Shift, store Down or S, ultimate F.
- Controls big enough for phones without hiding the pet or the next landing.
- **Move buttons sized in real mm** (owner, 2026-10-31: bigger, for a large adult thumb; **Confirmed**, sizes temporary): `<` `>` 16 mm tall, as wide as the row allows next to the skill button and JUMP (~13 mm on a 6.1" phone, ~12 mm on an iPhone SE, 16 mm with room), never under 128 game px. Why 16 mm: a typical thumb's contact is ~25 mm ([NN/g](https://www.nngroup.com/articles/touch-target-size/)); men's thumbs ~23 mm wide at the joint (NASA-derived table); one-handed thumb taps need ≥ 9.2–9.6 mm (Parhi, Karlson & Bederson, MobileHCI 2006); bottom-edge taps ~12 mm (Hoober); Apple 44 pt ≈ 7 mm, Material 48 dp ≈ 9 mm; held game buttons pressed without looking need more than these minimums.

## 5. Movement and Traversal

Horizontal movement, jumps, gravity, air control, landing/grounded detection, level bounds and walls, wall bounce, special platforms. Falling below the screen ends the run (§2). Values are tuned by playtesting (the dev build's tuning panel changes them live).
- Coyote time **on** (**Confirmed**, 2026-10-21; duration is tuning). Jump buffering **Recommended**, off until approved.
- Air braking (**Temporary**): releasing the direction in a normal jump slows the pet; mushroom launches brake too; wall-bounce launches keep momentum.

### Momentum jump (**Confirmed**, 2026-10-22; inspired by Icy Tower)

- Holding a direction on the ground ramps walk → run; a faster run jumps higher, up to +50%. No momentum = exactly the normal jump (every generated climb stays reachable without momentum).
- Momentum carries through the air. **A landing cuts it** (owner, 2026-10-27) to a share (temporary 40%, under the momentum-jump line); running rebuilds it in ~0.2 s.
- Stopping, turning or hitting something resets it to walking — except a mid-air turn during a combo (§2).
- **Wall bounce** (**Confirmed**): momentum is kept while holding a trunk and carried by the bounce (now away from the wall). Since 2026-10-27 the landing after a wall bounce keeps it whole, and the bounce restarts the chain, so the next jump is one momentum jump (≤1.5×), never a chained 2×. Letting go any other way loses it.
- Near-full momentum jumps play the `tricks` flip (frames 1–5) while rising.
- Momentum jumps may skip platforms (the score is the platform landed on).
- **Chain:** momentum jumps in a row multiply further, capped at 2× height (1.5× → 1.75× → 2×).
- No rebound off the world's edges; trunks play that role (§7.5).
- Values: `TECH_STACK.md` "Momentum". Full speed needs most of the 720 px width, so it mostly comes from several hops one way.

### The earned double jump (**Confirmed**, owner, 2026-10-23)

- **Charges:** 5 charges = 1 double jump. Earned by a jump from the ground landing on a different, higher platform (tier reward: 1 charge, counted when the feet end ≥ 8 px higher); also +2 for outrunning a bee (§8) and +2 for a big jump (§2); stores sell them. **A height pays once a run** (owner, 2026-11-03): the landing must also beat the highest one that has earned a charge, so going back down and up again earns nothing until the pet passes it. The pop says `Charging`; `+1 JUMP` (larger) only when a double jump is completed.
- **Use:** JUMP in the air spends one for a fresh normal-height jump, when ready. **One per air time** (owner, 2026-10-27); the next after landing on a real platform (not the carrot), or after **resting on a wall** (owner, 2026-10-30): holding or sliding on a trunk for 0.6 s (owner, 2026-10-31; `WALL_BOUNCE.restMs`) gives the used one back, once per grab, and **Rested** shows at the pet (when one is ready). Several in a row only with the test-play helper. Nothing on the ground, a wall, a launch frame, or with none ready. JUMP is green while it would be one.
- **Cast names** (owner, 2026-10-28; smaller and fixed since 2026-10-30): a double jump shows **Double jump!**, a skill its name (**Pawquake!**, **Carrot!**) just above the pet where cast; it stays in that spot in the world (no rise), holds, fades (1.2 s), inside the playable width. Temporary (`RUN.castPop`, `RUN.copy.doubleJumpCast`, `RUN.copy.skillCast`, `RUN.copy.rested`).
- **Anti-farming:** a jump that used a double jump earns nothing; clears at the next ground jump.
- **Cap:** 25 double jumps (125 charges) for the whole run (owner's value); extra charges are lost ("MAX").
- **Display** above JUMP: the count ready and five dots (green filled = earned, rings = to earn); +1 pops, MAX at the cap; a dust puff on use.
- Temporary: runs start with 0 charges. Icon: owner's `assets/item/double-jump.png`.

## 6. Core Level Pattern — The Little Gap

Short horizontal traversals joined by jumps, rising around a giant tree.

### Climbs and the World Generator (**Confirmed**, 2026-10-22)

A climb is one layout of numbered platforms: #1–999 made in the World Builder; #1000+ (the endless tier) random each run. Up to 10 per type per world (§1).

**The World Builder** (`world-builder/`, a dev tool never published; owner, 2026-10-25/26):
- **Start screen:** worlds, each with **Edit world**, its atlas and endless climbs (open, **+ New atlas climb**, **+ New endless climb**), **+ New world**, **Continue** (unsaved draft). A climb opens in the live editor.
- **Menu** (☰ MENU, gold, top of the toolbox; Esc): the climb (world, type, name, seed, Save), Generate, Go to #, Play from start / selected platform, test-play pet and helpers, **◂ Worlds & climbs**, **✎ Edit world**. A modal in the run menu's look (cream card, green buttons, ON/OFF pills), closed with ✕, Esc or a click outside.
- **Generate** (owner, 2026-10-27): a table of the world's stages: `Stage | Floors | Treats | Wallbounces` (0 floors leaves a stage out; the last stage is endless) and **Store every [x] floors**. Generate makes every floor with the auto engine (a new layout each time), after asking in the editor's own box; shows "Generating…", then a done prompt, and the preview restarts on the new climb. Nothing reaches the repo until **Save to repo** ("Not saved to the repo yet" shows meanwhile). A store comes on every multiple of the spacing, endless part included.
  - **Treats per stage** (owner, 2026-10-28): exactly that many, one per platform at most, on random eligible platforms (not movers, bounces, stores); ~1 in 5 a high bonus treat out of normal reach. Default = 0.19 per floor. The endless stage and Range generate keep chance-based treats. Saved as `plan[].treats`.
  - **Wallbounces per stage** (owner, 2026-10-28: "more frequently per stage both sides", "Set per climb"): exactly that many wall-bounce gates where the stage lists wallbounce. Not evenly spaced or strictly alternating (owner, 2026-10-30: "very predictable"): each comes at a random floor within its own slice of the stage, and its side follows the route, with never 3 in a row on one side and neither side more than 2 ahead in a stage (temporary). Default one per 50 floors, at least 2 (temporary). Saved as `plan[].walls`.
- **Range generate** (toolbox): regenerates a typed floor range carrying on from below; floors above move to stay joined; a range past the end lengthens the climb (the Peak takes the new floors).
- **World editor** (owner, 2026-10-26): unique name (fixed once made), name, description, order, unlock platform; platforms, then stages (title, background, blend start, generation lists; add/remove, last endless); every asset with a preview, picked from `assets/` and measured from transparency (↻ Measure again); names and descriptions. Saving runs the game's validator.
  - **Stage lists** (owner, 2026-10-27): each stage has a Platforms list and a Dangers list (+ adds, a dropdown per entry, ✕ removes). Only listed types are generated there (Generate, Range generate, the Peak, the random run), except bees in endless climbs, which come from #800 even unlisted (owner, 2026-10-30; #800 temporary); standard floors and stores always come; the toolbox can still place anything by hand. A listed type comes from its usual floor if that falls by the stage's end, else from the stage's first floor. Every dropdown lists every type ("(listed)" ones disabled), named by toolbox type + the world's art name. The Sprout Trail: stages 1–2 movers, mushrooms, leaves, wallbounces, falling, side anchors; 3 + fading; 4 + storm; Peak + wall pusher; no bees. A world without lists follows the usual rules.
  - **Floor gaps per stage** (owner, 2026-10-28): toggles **Normal**, **Double jump**, **Skill**, **Normal + double jump**, **Normal + skill**, **Normal + double jump + skill** (world.json stage `gaps`; default the first three). Measured #n → #n+2, as Shift + click shows. Rules below.
- **Live editor** (owner, 2026-10-24: "I am like god here"): a test-play with the toolbox always shown; nothing pauses; edits rebuild the level in place.
  - **Toolbox:** ☰ MENU, ↺ Restart, Hide tools (folds to one button; disarms the type); types **Standard, Mover, Temporary, Bounce, Wallbounce, Store, Side anchor, Treat, Text, Storm, Bees, Pusher, Falling start, Falling stop**; **Range generate**; **Jump here**; **⇄ Replace** (change a platform's type in place).
  - Click to place; drag to move; ends/handles to resize (platforms ≥ 60 px; wallbounces ≥ 150 px tall); Delete; double-click for properties (type, position, height, width, mushroom, store, behaviour, mover path, side, delete; a test-play waits while open). A click on empty space deselects. Typing in fields never moves the pet. Any object can be moved, resized, changed or deleted. Platforms are numbered by height (renumbering on every change), with numbers shown on them.
  - **Bounce** is its own object (owner, 2026-10-28): placed on a standard platform, mover or side anchor (not a leaf, store, falling/fading platform), one per platform; dragged along or to another platform (green/red preview); Delete removes only it; properties Bounce at % (10–90) and **Bounce width**; resizable 40–400 px by side handles. Saved on its host (`mushroom.at`, `mushroom.width`).
  - **Wallbounces on a side** (owner, 2026-10-28): placed against the nearer edge, face into the playable area (automatic), the middle of the world's Generated size tall; dragging across sets how far it's buried (0–80%, temporary); properties On the (side), Buried %, Size. Older free-standing trunks go to a side when edited. **Anywhere** (owner, 2026-10-31: the "On the" property, bypassing the side rule): it stays where it is, then drags freely (no snapping, inside the playable edges) or takes an X (its middle) in properties instead of Buried %; its straight face turns toward the wider open side (temporary; both faces bounce); side anchors grow only from trunks on a side; choosing a side snaps it back; new and generated ones are on a side.
  - **Dangers** (owner, 2026-10-28: "something like a platform that can be manually placed"): Storm or Bees armed, click a platform: the danger waits by it on the side nearer the click (above, left or right end); selected = outlined with a line to its platform; drag to another platform/side. **Anywhere** (owner, 2026-10-31: "bypasses the side rule and lets me place it at any position"): a cloud or bees with Waits set to anywhere stay where they are, then drag freely (no snapping, inside the playable edges) or take an X and Height in properties; they still belong to a platform (the nearest at each drop) for the triggers and the storm's strike (temporary); choosing a side again snaps them back; never generated; the pusher keeps its wall rule. **Pusher** (owner, 2026-10-31: "like a side anchor"): click anywhere, it goes in the nearer wall at that height; drag it up, down or to the other wall; selected, its arm fully out is outlined. Delete. Properties: danger, side, **trigger** — **Time visible** (N seconds on screen), **Passed through** (pet stands on a floor above), **Platform touched** (pet lands/stands on it), **Collision** (pet on its platform touches it); a pusher has no platform: passed = the pet's feet above its base, touched = the pet lands on a platform its arm sweeps, collision = the pet touches its base; its properties also give its wall and height. New pushers start on **Time visible** 2 s (owner, 2026-10-31; 2 s temporary), clouds and bees on Platform touched (temporary). Generated ones are marked; editing one makes it hand-placed; Generate keeps hand-placed dangers. An older pusher saved by a platform loads in its wall at the height its arm had there. Behaviour in §8.
  - **Falling start / Falling stop** (owner, 2026-10-30: "put a line where the falling of platforms is going to start"; the stop "a breathing room for players"): a dashed line across the whole width at the height clicked (start red, stop green, named at the left); drag it up or down, Delete, double-click for its height. **Falling stop** is greyed out until a start exists. From the bottom up lines go start, stop, start, stop (several pairs allowed); a place or drag that breaks the order is refused (grey preview). Deleting a start deletes the stop just above it. Hand-placed only (Generate keeps them, places none). Saved as `fallLines`. Behaviour in §8 (collapse wave).
  - **Text** (owner, 2026-10-26): free decoration text (words, font Fredoka/Baloo 2/Nunito/Sniglet/Chewy, colour, size, angle), behind platforms, no collision.
  - **Playable edges:** a line at each side of the 720 px area, outside shaded; nothing can be dragged or placed outside.
  - **Measure** (owner, 2026-10-27/28): select a platform, Shift + click another (two max): "#a → #b: N px apart sideways (or overlapping), R px up, C px centre to centre", drawn as an L. Hold **Ctrl/⌘** while dragging either to keep the pair and update live. Wallbounces measure by their solid trunk across and their bottom vertically. (Shift is the pair key in the editor; X is still the skill key.)
  - **Jump log** (📏, on by default): each ground jump logs "#from → #to (+floors): up R, across A" (max rise and sideways reach, momentum multiplier); newest 8 lines plus records; Clear.
  - **Looking around:** wheel or dragging empty space (after 8 px) scrolls while the run continues (the pet can't fall out); "FLOORS 147-156" shows; **Back to pet #N** or a jump returns the view to the pet.
  - **Generate/Range generate** show a "Generating N floors…" card, then restart the test-play from the same floor number with a done prompt.
  - **Cards scroll** (owner, 2026-10-28): while a card is open the game's keys are off (Space, arrows, Page Up/Down scroll it); scrolling stays inside the card; touch pans; fits phones.
- **Test-play:** Play from #N; the test-play pet (any pet, remembered; switching restarts from the current floor); helpers, remembered, test-plays only: **unlimited ultimate**, **unlimited mana**, **unlimited double jumps**, **no collapse wave**.
- **Checker:** lists unreachable jumps only (errors); it can't model wall bounces (tested by playing). The generator only places reachable jumps.
- **Save** writes the climb into the repo, so it ships with the game.
- Generated trunks are redone by Generate; hand-placed ones are kept.

**Placement rules** (owner, 2026-10-23: one rule set for every generated climb, the Peak and the random run; values in `placementConfig.ts`, shared by all worlds; tuning):
- **Backbone:** most hops are easy normal jumps; a **normal jump never skips a floor** (owner, 2026-10-23); widths, positions and steps random; floors zig-zag (not hugging a wall), aren't stacked too close above each other, never sit above a store, and keep clear of movers' paths and peaks.
- **Floor gaps** (owner, 2026-10-28; `PLACEMENT.rules.gaps`), #n → #n+2 vertically:
  - **Normal 240–255 px** at the bottom (owner, 2026-10-30: "lower floors ... should be at least smaller gaps easier to jump then its scaling up to max gradually"; 240–255 temporary, was 280–293), growing with the difficulty to **315–330 px** (smart floors, below) (each hop ~120–165 px; a normal jump never reaches #n+2; skipping needs momentum). ~95% of backbone floors are in the band (exceptions after gates, up-and-down movers, mushrooms). Without Normal: the older spacing (hops 110–160 px).
  - Occasional gaps at the gates' rate (~1 hop in 12, never back to back, after a wide runway), out of normal reach and within the help's: **Double jump 300–460**, **Skill 400–500**, **Normal + double jump 345–475**, **Normal + skill 310–510**, **Normal + double jump + skill 420–715** (bands capped at what the pets can comfortably reach). Picked at random among those turned on.
  - Momentum and wall-bounce gates continue in every stage (owner: "keep both").
- **Gates:** occasional hops needing help (momentum, skill, rarely a double jump) after a wide plain runway; never back to back, none before #20; a double-jump gate only once one could be earned; each reachable with exactly its help. Saved climbs size skill/double-jump gates for the weakest pet's skill; the Peak fits the pet played. Gate platforms are marked (`gate`) and checked with their help.
- **Smart platform floors** (owner, 2026-10-30; replaced the 100-floor ramp): each floor has a difficulty from 0 to 1, from the floor alone (owner: "floor only"), full at #1000 in **endless** climbs, **atlas** climbs feeling 0.3 of it (barely: ~0.13 at the top of atlas climb 1). As it rises: the normal gap grows 240–255 → 315–330 px (endless: ~253 px at #1–50, ~279 at #301–500, ~310 at #701–999; 315–330 is the most a comfortable normal jump allows) and the older spacing's hops 110–160 → 134–184 px (capped the same way); platforms narrow 130–240 → 90–160 px; leaves (weight 1 → 2), falling (8% → 25%), fading (10% → 22%), storms (6% → 12%) and bees (5% → 10%) come more often, each from its own first-floor value. The Peak and the random run count as endless. Saved climbs change only when regenerated. Widths, older-spacing rises and chance end values temporary.
- **Breathers:** every 50th floor a wide breather. Types phase in with height (leaves #30, sideways movers #60, mushrooms #90, up-and-down movers #150, mushrooms on movers #250, side anchors #40 and with a bounce #120, falling #100, fading #500, storm #800, pushers #1000) unless a stage list says otherwise.
- **Stores** on every multiple of the climb's spacing (old climbs and the random run: every 200): plain wide platforms without treats.
- **Wall-bounce gates** (owner, 2026-10-28):
  - The trunk is always against the left or right edge, face into the playable area (automatic), random height within the world's **Generated size** (The Sprout Trail 320–560 px, temporary), 0–50% of its width buried (temporary).
  - **Launch platform:** trunk bottom 85–245 px above its top, face 217–352 px across from its near end. **Receiver:** top 290–405 px above the trunk's bottom, near end 211–311 px from the face (the owner's measurements). The receiver is out of normal/momentum reach from the launch, so the trunk is the way.
  - The jump onto the trunk is a mix: normal, or one needing a help gap the stage has on (double jump, skill, combinations); falls back to normal.
  - **Every stage gets one** (from its middle if none yet; the endless stage at least every 150 floors, temporary), or exactly the stage's Wallbounces count (above, with its slices and side rules); chance-made wall gates are off where a count is set.
  - **Never a gate-like pair:** two trunks never face each other at overlapping heights (≥ 150 px apart).
- **Other rules:** no mover right after a leaf, mover, falling or fading platform; no two mushrooms in a row (after one, floors head toward the side with room, clear of the launch arc); floors keep out of trunks and out from under them by a jump plus the pet's height; mushroom caps count as surfaces in hop arcs; falling/fading platforms never a gate's runway.
- Outside gates every hop is a normal jump, so a climb is climbable at walking speed until a gate.
- **Random run** (dev, `?random`): a new random layout each run with these rules, nothing saved. **Notes** (N): pause and write a note about the floors in view; **Copy report** copies seed, settings, floors and notes.

**Level layout principles:** keep the next landing readable; gaps clearable with current moves; one new challenge at a time; no precise jumps before tuning; backgrounds never collide; special platforms look different; platforms are one-way, so keep them out of the space a jump height above a hop's path unless intended.

### Camera (**Confirmed**, 2026-10-21)

Vertical smooth follow with the pet low on screen; no sideways scrolling; in a run it only goes up (dev rooms follow both ways). Framing and smoothing are tuning.

## 7. Platform Types

Images are visuals only; collision, motion, timers and effects are game logic, never derived from art or backgrounds. Roles: standard (reliable), bouncy (launch), moving (timing), temporary (light urgency), wall-bounce (vertical mechanic; sides grabbed, top standable), store (shop stop), side anchor (branch from an edge). Current behaviour and values: `TECH_STACK.md` "Platforms as built".

### 7.1 Standard platform

`platform/platform-standard.png`: mint grass top, cocoa soil. Static; land, stand, walk, jump; collision aligned to the visible top, not the image box. **One-way, jump-through** (**Confirmed**, 2026-10-21): pass through from below and the sides, land from above. If play feels too easy, adjust spacing and special platforms before making platforms solid.

### 7.2 Bouncy mushroom platform

`platform/platform-bouncy.png`: coral cap, cream stem; six frames (rest, compress, deep, max squash, rebound, settle).
- A valid landing triggers the bounce and the animation; a stronger upward impulse than a jump; horizontal impulse **Open** (temporary: none); no repeat triggers while in contact; physics never from the animation.
- (**Confirmed**, 2026-10-21/22) Only on top of a standard platform, a mover (moves with it) or a side anchor; never alone. Scaled to its host (temporary: cap = half the host's walkable width) unless resized in the World Builder (40–400 px, `mushroom.width`). **Jump-through**: only its top collides.

### 7.3 Moving platform

`platform/platform-moving.png`. Movement is game logic: horizontal or vertical path, range, speed, pause are level configuration. Carries a standing pet without slipping or jitter. One-way like §7.1 (**Confirmed**).

### 7.4 Temporary leaf platform

`platform/platform-temporary.png`: broad mint leaf; frames rest → bend → shake → intense shake → collapse → disappear.
- Stable until landed on; landing starts a configurable timer: bend, a readable warning shake, collapse, collision off at the right point, gone. Animation separate from the state machine.
- States `AVAILABLE → BENDING → WARNING_SHAKE → COLLAPSING → GONE`; **no respawn in a run** (**Confirmed**, 2026-10-21); every run rebuilds leaves.
- One-way (**Confirmed**); landing from below-through starts its timer too.

### 7.5 Wall-bounce surface

`platform/platform-wallbounce.png`: a tree trunk wall.
- (**Confirmed**, 2026-10-21) The airborne pet touching it holds on, then slides down; JUMP while holding/sliding bounces off; no repeated bounces from one contact.
- **Solid.** Both sides are bounce faces; the top can be stood on.
- Art: `-wallgrab` frames 1→4 from contact (temporary 30 fps), 4 holds while hanging; push-off frames **Open** (temporary 5→6, facing away).
- Can grab the same wall again in the same air time (owner, 2026-10-30: "so the pet may be able to come back"), after the 0.25 s cooldown that follows each bounce. Resting 0.6 s on one gives back a used double jump (§5). Generated and hand-placed trunks sit against a side unless set anywhere (§6).
- Momentum: §5. **Open:** hold time, slide speed, bounce strength, cooldown.

### 7.6 Store platform (**Confirmed**, owner, 2026-10-23)

`platform/platform-store.png` (one long sheet with six stall states; the game cuts the stalls and stands them on the standard art).
- A static standard platform; the stall (no body) opens and lights while the pet stands there. `SHOP` shows while grounded on it; the store opens only on tap (or Down / S). The run pauses while open; closing resumes exactly; presses made meanwhile never fire.
- Panel: the world's store title ("Sprout Trail Shop"), balance, mana/max, double jumps and charges; one card per item (icon, price, restore, BUY), CLOSE.
- Items: **mana refill**, **double jump** (sold whole; owner: "15 treats = 1 double jump"), **ultimate charge** (+25 of 75, only while charging, else `FULL`). Price taken once; restores up to capacity; red price without enough treats; `FULL` without room; a double tap buys once. Test-plays buy with a copy of the balance.
- Temporary (world.json `store`): mana 10 treats → +50; double jump 15 → +1; ultimate 25 → +25 (the owner's values). Full price even when capacity cuts the restore.
- **Limits per climb** (owner, 2026-11-04; implemented, wording temporary; world.json `store` item `limit`): ultimate charge 4, mana refill 6, double jump 25. Counted across all stalls, reset by every new climb or retry; a purchase counts even when capacity cuts its restore. Each card shows how many are left, then SOLD OUT.

### 7.7 Side anchor platform (**Confirmed**, owner, 2026-10-26)

`platform/platform-side-anchor.png`: a branch from the left or right edge (mirrored on the right), a plain one-way standard platform, its bare end flush with the edge.
- **Walkable from end to end** (owner, 2026-11-02): solid from the edge or trunk it grows from out to the leaves' edge at walkable height, so the pet can walk to the anchored end and a landing that visibly reaches the leaves holds. The top is flat, so the pet hovers a little over the branch's drooping cut end.
- **Never detached** (owner, 2026-11-02): the wood runs on past the cut end, to beyond the screen's side or just behind a trunk's face. Screens wider than 9:16 show past the world's edge, so there it looks like a log the pet can't walk out along (owner OK; the pet still stops at the world's edge).
- Landing may shake loose a falling leaf, a floating mote (mana when touched), or an ultimate charge (+10, an orb to catch); otherwise "nothing here" for 2 s. Once per landing. Temporary chances (`SIDE_ANCHOR`): 30% / 25% / 10% (the 10% is the owner's).
- Placed by hand (nearer edge) and **generated** (owner, 2026-10-28): from #40, with a bounce from #120 (temporary weights); never falling/fading or a pusher's platform; stage list name `side-anchor`. ~70 per 999 floors, ~20 with a bounce.
- **On a wallbounce** (owner, 2026-10-28): at a trunk's height on its side it grows from the trunk's face and follows it. Can carry a bounce. Generated ones grow from the edge only.

## 8. World 1 — The Sprout Trail

A pastel forest around a giant magical tree, rising into a cloud peak.

### Background tiers — use this exact progression

`assets/world/the-sprout-trail/background/`: 1 **The Starting Tree** (`background-starting.jpg`), 2 **The Lower Canopy** (`background-lower.jpg`), 3 **The High Canopy** (`background-mid.jpg`), 4 **The Cloudline** (`background-higher.jpg`), 5 **The Vinebound Peak** (`background-peak.jpg`: clouds and decorative vines only; no trees, trunks, branches, hills or ground; vines aren't platforms).
- Gradual blends, parallax, decorative only (never collision); tiers reused across sections; thresholds and speeds are tuning.
- (**Confirmed**, 2026-10-21/22) Tiers follow the platform number last stood on; ranges are set per climb in the stage table (The Sprout Trail's atlas climb 1: 1–115, 116–229, 230–338, 339–442; endless climb 1: 1–100, 101–300, 301–600, 601–999, then the Peak; without a saved climb 200 each). Blending starts before a boundary; hysteresis prevents flicker. Extra visual specialness for the high tiers would need approval.

### Visual sub-stages (**Confirmed**, owner, 2026-10-24)

About every 100 floors a soft pastel tint on platforms and backgrounds (natural, warm sunlit, fresh mint, blossom pink, morning blue, golden, lavender, icy sky, apricot dusk, dewy green; the Peak cycles sun, lavender, icy sky). Platforms take their own floor's tint, backgrounds ease to the current floor's, 20-floor blends. Tints only, no physics effect. Content (world.json); values temporary.

### High-floor progression (**Confirmed**, owner, 2026-10-24)

- **Falling platforms from #100:** shake after landing, then drop; the warning shortens with height (temporary 1.2 s → 0.6 s by #1000); more frequent higher, never all. Standard art with drawn cracks and a dusty tint until art exists. Treated like leaves by the rules.
- **Fading platforms from #500:** fade out and in on a timer (temporary 2.4 s there, 1.2 s gone) with a flicker first; solid only while visible; fade even under the pet. ~10% at #500, rising. A safe wait platform before one.
- Falling and fading are a `behavior` on a plain standard platform (never a store, mover, mushroom platform or gate), generated everywhere and settable by hand.
- **Collapse wave** (inspired by Icy Castle): from #300, or where a climb's **Falling start / Falling stop** lines say (owner, 2026-10-30; §6). A climb with any line has no automatic start: the platforms from a start line up to the next stop line (or up for good) fall once the pet's feet pass the start line, which shows "Platforms starting falling. . ." (the owner's words; look and 1.5 s hold temporary); platforms from a stop line up stay, and passing it shows "Platforms stopped falling. . ." (owner, 2026-10-31; wording mine, temporary). The endless random floors past the hand-made ones keep the automatic #300 start. A test-play started inside a stretch has it running, without the text; the **no collapse wave** helper turns it all off. Platforms below collapse in order like overlapping dominoes (shake, then sink slowly then faster; several at once), on screen only, up to and including the one stood on after a grace (temporary 0.8 s at #300 → 0.3 s by #2000). A store doesn't shake while stood on, for up to 6 s (temporary). Things on a platform go with it; trunks stay; a sinking mushroom still launches; a sinking platform still holds the pet. Faster with height (temporary: #300 0.6 s shake, ~4 s to leave, one per 0.7 s; #1000 0.3 s, ~2 s, one per 0.3 s; #2000+ one per 0.15 s). Pauses with the run.
- **Placed dangers** (owner, 2026-10-28; replaced the storm's own timer, the storm ranges and the bee ranges): every danger waits idle (a small bobbing cloud or a hovering bee by its platform, the pusher's base in its wall at its own height with the arm in, owner 2026-10-31; the cloud and the bee asleep, small and big z's rising from them, owner 2026-10-30, look temporary `SLEEP_ZS`) until its trigger fires (§6): "once triggered only will play its animation to strike or chase". The **storm** then strikes once; the **bees** chase once; the **pusher** cycles for good (owner: "the knocker/pusher repeats its action"). Each fires once per run; a pusher scrolled out and back keeps its rhythm. **Generated** where a stage lists them: a pusher where one fits, else a storm or bees by a plain platform with a waitable take-off (rising with the difficulty, temporary 6% → 12% / 5% → 10%, ≥ 6 floors apart; storm from #800 by default, bees only where listed, or in endless climbs from #800), random side and trigger (weights; 1–3 s for Time visible; generated pushers always Time visible, owner 2026-10-31).
- **The storm cloud** (`ambient/punisher.png`; world.json `storm`): once triggered it hangs over its platform with rain, the platform pulsing grey; after a warning (temporary 1.5 s) it strikes, leaving a trap (dark tint, crackling sparks, label) that wears off after ~5 s. Landing on it springs it once: **Hold** (`HOLD`, pale blue; 1.5 s with no moving, jumping or skill) or **Lightning** (`ZAP`, yellow; −20 mana, a 1 s freeze keeping momentum and combo), equally likely. Both pause the combo window. Pet tinted; `HELD!` / `ZAP! -20 mana`. Look temporary.
- **Wall pushers** (`platform/platform-pusher-blocker.png` arm; base drawn in code until art, world.json `pusher.base`): once triggered, an arm slides out of its wall at its height and back on a cycle; fully out it reaches exactly its own length with its tail still in the wall, never further (owner, 2026-10-31: "the extension limit should be its own tail end"; The Sprout Trail's arm 364 px: its art's box drawn 84 px tall) (temporary: out 0.5 s, hold 1.2 s, back 0.5 s, wait 1.5–2.5 s), pushing the pet away (380 px/s); its top can't be stood on. The generator places one like a gate, at the standing pet's body height over a plain platform whose far edge the arm reaches: the hop beside works with the arm in, from a waitable platform out of its reach; its take-off is never a leaf, falling or fading; nothing in the arm's way; never on a store, gate, mover, mushroom, falling/fading platform or a runway; from #1000 by default, ≥ 5 floors apart. Pauses with the run.
- **Chaser bees** (`ambient/ambient-bee.png`): once triggered the bee chases the pet, faster with height (temporary 150 px/s + 0.12/floor, max 340), gives up after 9 s; a sting = 1 s freeze and −15 mana (the pet fades out and in 4 times, hurt; the combo window keeps running), then it flies off. **Outrun** (owner, 2026-10-30): a bee still chasing that has been on screen and is now wholly off it is gone and gives +2 mana and +2 double-jump charges (within their caps), `OUTRAN!`; one that gave up or stung gives nothing. Pauses with the run.
- From #800 leaves, movers, wall routes, falling and fading grow in share by per-floor curves.
- "Respawn" in the owner's spec means a retry; "pause" means the store or notes.

### Ambient objects and effects (**Confirmed**, owner, 2026-10-22)

Art: `ambient/` and `effects/` (measurements and discrepancies 12–16 in `ASSET_INVENTORY.md`).
- Leaves (`falling.png`) drift down from above now and then; pollen motes (`floating.png`) rise from the bottom. Varied spawns, none near the pet, removed off screen.
- Touching the pet throws them (owner: react like real objects): a leaf spins away, slows, falls and sways; a mote drifts on bursting into sparkles (collide sheets). No bodies, no damage. Each restores mana once: +3 leaf, +2 mote, shown `+n mana`. Pause with the run; rebuilt each run.
- **Pet dust** (from the shared body state): walking puffs (`walking.png`), running plumes (`running.png`, mirrored; running = at/above the momentum-jump line), spaced by distance, never mixed; landing puff (`landing.png`) or the bigger burst (`landing-multiplier.png`) after a momentum jump; a small take-off puff on every jump; on momentum jumps and combo jumps a trail of little dust puffs along the flight, tinted by the combo stage.
- Layering: platforms → ambients → dust → pet.
- **Open:** running plumes almost never show in real climbs (§14). No reduced-motion setting exists.

## 9. Art Direction

Premium toy-like 3D/chibi; rounded shapes, soft lighting; pastel mint, green, cream, powder blue, coral. Readable side view; strong contrast between interactive surfaces and background; uncluttered centre and lower middle. No unapproved objects, characters, UI or collectibles. The owner's guide: `assets/world/visual-art-direction-asset-style-guide.txt`.

## 10. Opening Experience, Menu, and Selection Screens

Separate concepts: welcome splash, home screen, selection screens (pet, then world).

### 10.1 Welcome splash

`assets/welcome/welcome-splash.jpg` (**Confirmed**): identity and the climbing idea; a giant tree, platforms rising into clouds; no pets, buttons or UI; its baked-in title logo is accepted. Shows ~2.5 s or until tapped, then fades to home. **Open:** any overlay (none approved).

### 10.2 Home screen

`assets/welcome/welcome-home.jpg` (**Confirmed**): no text in the art. The app draws the logo (`assets/logo.png`, never recreated as text) in the top cloud band and `TAP TO START`; tapping anywhere goes to pet selection. **Open** (temporary): logo size/position (top centre, ~66% width), prompt font/animation (bold rounded outline, none), prompt position (centred near the bottom).

### 10.3 Menu and selection screens

**Confirmed:** pet selection (between home and the run), then world selection (always shown), the run's menu (§10.5); a retry skips both screens.
**Open:** any other menu (none approved); both screens' wording, look and transitions.
- **Pet selection** (temporary look): `CHOOSE YOUR PET`, two per row; the selected pet plays its `-selection` animation, others hold still; tap selects and saves (outlined, enlarged, others dimmed); START → world selection. Pre-selected last pet (Choco first time); START saves it. Background: home art under a green shade.
- **World selection** (temporary look): `CHOOSE YOUR WORLD`, a card per world (first tier's background, `BEST n`), locked cards greyed with what opens them; ATLAS / ENDLESS tiles (§1) and a third, **CUSTOM CHALLENGE** (owner, 2026-11-13): locked like ENDLESS (padlock, shakes, points at ATLAS) until the atlas is found, grey with "Needs the internet" offline, otherwise it opens the Custom Challenge screen (§14 "Custom climbs"). Not built: back to pet selection; an unlock message.
- **Guide to the tiles** (**Confirmed**, owner, 2026-10-31): once a world is selected (by the player or by default), a pulsing gold glow on the tiles to pick (ATLAS alone until the atlas is found, then both) and a tip-style bubble above them, "Start with the ATLAS!" / "Pick your climb!"; every visit, until a tile is tapped; nothing saved. Timing and look temporary (`OPENING.worldSelect.guide`).
- Don't invent menu structure; keep navigation modular.

### 10.6 Online panels (**Confirmed**, owner, 2026-11-02; look and wording temporary, `ONLINE.buttons`, `ONLINE.copy`)

On world selection, top corners above the title: left a round avatar button (Profile, the player's picture or a drawn icon) with the username beside it, also opening Profile and cut with "…" before the cup (owner, 2026-11-03), right a round cup button (the selected world's Leaderboards); hidden when the build has no API. The panels are cards over the screen; CLOSE, Esc or a tap on the shade closes them. **Profile:** picture, name with SAVE, celebration message with SAVE, country saved on change, "n runs waiting to send", DELETE MY DATA; a **My Runs** tab (unsent runs first, then the API's history with Counted / Not counted, LOAD MORE). **Leaderboards:** ATLAS (opens first) and ENDLESS tabs (owner, 2026-11-03), a bubble after a name with a celebration message, tapped to show it just above the name (not a modal; a tap, scroll or tab change closes it), the message written in Profile (one per player, at most 60 characters as seen, empty removes it, the API filters words and links), rows with LOAD MORE and the your-rank bar (§2) (rank, picture or first letter, name or "Unknown climber", country code or —, floor and time, or time for Atlas, ⋯ on other players' rows), the player's own rows highlighted with YOU. Questions (terms, ⋯, delete) are a small card over the panel. Offline: a message and TRY AGAIN. Nothing added to home, game over, the found card, the HUD or the run's menu.

### Loading screens: the Trail Walk (owner, 2026-11-03; **Confirmed**, implemented)

Screens with files to load show the home tree and logo, a tip from the full list on a card (changing every 2.6 s), and the selected pet walking a real platform as the files load, eating treats on the way, with the percent, then "Getting ready…". "Tap to hop!": a tap makes the pet hop, for fun only, with no treats, score or sound. No file names. None when already loaded; "Loading…" before the code starts.

Only art already in memory shows: before pet selection a treat rolls in the pet's place; the very first load and World Builder test-plays have a plain colour, the tip and the percent. Look and timing temporary (`OPENING.loading`).

### World selection's menu and pet button (owner, 2026-11-03; **Confirmed**, implemented)

Top right, from the corner: the leaderboard cup (with an API), the menu, then the selected pet's picture, which goes back to pet selection.

The menu is a panel: **Tips**, **Show tips again** (§2 "Tutorial tips"), **About**, **Update Notes**, **Issues / Suggestions** and, in the app, **Rate ONE MORE STEP** and **Share ONE MORE STEP** (§2 "Rating and sharing"), then the switches Sound, Screen shake, Tips messages, Show NPC, Show Dialogues, Floors to best, Controls. They are the pause menu's settings; the two new ones are only here (owner OK'd). Show NPC off: no NPCs in the run. Show Dialogues off: no bubbles at all. **Tips** lists every tip, the same list the loading screen uses, with **View Adventure Dex** at its upper right, opening in the story's reader. The Dex is at `https://onemorestep-adventurereader.pages.dev/dex` (owner). **About** is the owner's text, with the dedication to Choco (the memorial link removed, owner, 2026-11-04). **Update Notes** (owner, 2026-11-04; implemented, look temporary) shows `game/content/update-notes.md`, newest first: the newest open, older ones closed until tapped; it ships with the app, so a new note needs a new build. **Issues / Suggestions** (owner, 2026-11-04; implemented, wording temporary, its personal-details and safety lines follow the privacy policy; only in a build with an API): a private text message, up to 2,000 characters with a count, needing a guest but no terms. SEND is off while empty, over the limit or sending; a thank-you clears the form; after a failure the text stays. The typed text lasts while the menu is open. The banner and its room go while typing. **Privacy Policy** (owner, 2026-11-04; implemented): a button in the menu and a link on the form, opening `https://migslab.com/onemorestep/privacy` outside the game. Temporary: the menu's other wording.

### 10.4 Screen-flow summary (**Confirmed**)

```text
Splash ──(~2.5 s or tap)──> Home ──(tap)──> Pet selection ──(START)──> World selection ──(ATLAS / ENDLESS)──> Gameplay
Gameplay ──(fall)──> Game over ──(ONE MORE STEP!, a tap)──> Gameplay (new run, same world, random climb)
Gameplay ──(pause)──> Menu ──> RESUME | OPEN ATLAS | RESTART | CHANGE PET | HOME
          (HOME goes to world selection, not the tap-to-start screen; owner, 2026-11-04)
          (RESTART, CHANGE PET, HOME ask "Leave this climb?" once the timer runs; not in test-plays; owner, 2026-11-03)
```

### 10.5 The run's menu (**Confirmed**, owner, 2026-10-24)

- Pause button top right (keyboard P or Esc; in a test-play P, since Esc opens the World Builder menu). Freezes the game and timer (the store doesn't freeze the timer). Resumes exactly; presses meanwhile never fire.
- **Resume**, **Open atlas** (once found), **Restart**, **Change pet** (→ pet → world → run), **Warp world** (→ world → run), **Home**. Leaving keeps the run's records like a game over.
- Switches saved on the device (approved exception to §13): **Sound** (all effects and music, §2), **Screen shake**, **Tips messages** (the warning bubbles), **Floors to best**, **Controls** right/left.
- Test-plays show only Resume, Restart and the switches. Look temporary (`RUN.menu`, `RUN.copy.menu`).

## 11. Asset Inventory

All art, measured sizes, frame layouts, walkable tops, the welcome images' empty space and every art/design mismatch: [`ASSET_INVENTORY.md`](ASSET_INVENTORY.md). Inspect files before use; never rename, overwrite or regenerate art.

## 12. MVP Scope and Implementation Order

Built: asset audit, core scene/input/movement/standard platforms, camera and the Little Gap, tiers, wall bounce, mushroom, leaf, movers, run loop, opening screens and selection. Tuning waits on phone playtests (Milestone 11). Tuning and phone tests come before more mechanics.

## 13. Out of Scope Unless Later Approved

- Reward platforms; collectibles other than treats.
- Upgrades, real money, other shops (treats and store refills are approved). Accounts and sync beyond the guest API (§2 "Online"; owner, 2026-11-02).
- Multiplayer; online features beyond §2 "Online" (except custom climbs, §14); interactive cloud vines; any use of `tricks` beyond the momentum flip.
- Leaf respawn within a run.
- Checkpoints, saves or progression systems. **Confirmed exceptions** (saved locally): selected pet and world, best platform per world, treat balance, best combo and longest run, tips shown, found atlases, menu switches, world unlocks, whether the rating card was asked for (owner, 2026-11-12). Starting from a reached tier is Recommended only.
- Anything between game over and retry, except the occasional retry video (§13b).
- Menus beyond pet/world selection, the store panel, the run's menu and the online panels (§10.6).
- Text, logos, characters or UI baked into the home art or added to the splash (its own logo is accepted).

Approved since the first draft: more worlds; treats; pet skills; the earned double jump; mana; store platforms; ultimates; atlas/endless climbs; dangers.

## 13b. Ads (**Confirmed** placements, owner, 2026-11-03; implemented with test ads only)

Rule: an ad never buys an advantage in a ranked run, nothing plays during a climb, and a retry is never always an ad.

- **Only in the Android app:** browsers and the World Builder show none. Temporary: AdMob with Google's public test IDs, so only test ads show and nothing is earned.
- **Daily treat gift** (opt-in video, a button under the world selection title, shown once its video has loaded): +10 treats (temporary), once a local day, so watching more can't buy more. Paid only for a video watched to its end.
- **World selection banner** (owner): at the screen's bottom, with the climb tiles moved up to leave it room, plus 16 px more so a tap on a tile can't land on the ad (owner, 2026-11-04). It stays up below the leaderboard and Profile; while typing in Profile it goes, as it would sit right above the keyboard.
- **Atlas banner** (owner): below the open atlas book and its story reader.
- **Game-over banner** (owner): below the card, the card moving up to clear it, 1 s after the card (past the first quick taps of a retry); it goes when the next run starts. A tap on the banner is the ad's, not a retry.
- **Rejected after review (owner, 2026-11-03):** a loading screen banner (about 2 s on screen, "Tap to hop!" beside it, Google's rule unclear). **Pause menu banner** (owner, 2026-11-04): at the screen's top, the panel moving down 40 px to clear it, so it's away from the menu's buttons; it goes when the menu closes. It still sits over the paused game, which is on the list to check against Google's rules.
- **Occasional retry video** (owner): after a run ends, a tap on retry sometimes plays a video before the new run. Starting limits (mine, temporary): at least 5 minutes since the last ad and at least 3 runs since it; not after a new best or finding the atlas. **Every video:** about 1 s after the tap, the banner gone at the tap (owner, 2026-11-04); not in a first session, not for a player under 30 minutes old (owner), at most 4 a local day for the two kinds together. No ad ready or no network: the retry starts at once, with no waiting.
- **Occasional climb-pick video** (owner): after tapping ATLAS or ENDLESS, sometimes a video before the climb loads. Starting limits (mine, temporary): the 3rd pick since the last ad, sharing the 5 minutes and the limits above with the retry video (a player's age counts from when this device first ran the game with ads); an ad of either kind resets both counts. No ad ready: the climb starts at once.
- **Not built; later, only if the income is needed:** a video on closing the leaderboard, sharing the retry video's limits, at most about every 10 minutes (a starting guess), never in a first session.
- **Rejected by the owner (fairness):** double treats at game over; a free store refill.
- **Advised against, not settled:** forced video on pausing or on opening the leaderboard. A continue after a fall would have to leave the run off the leaderboard.

**Before real ads (Open):** the owner's AdMob account is approved and the Google Play developer account (personal, MigsLab) is identity-verified (both 2026-11-03), but the app is in no store yet (its ad unit IDs are saved in `config/adConfig.ts`, unused while `testing` is on); Google's current rules for the banners over the dimmed game on pause and game over (Google says banners shouldn't float over app content; only ONE MORE STEP! retries now, so check its gap to VIEW LEADERBOARD on the phone); the app's setup for all ages (**Confirmed** audience, owner, 2026-11-03: everyone, including under 13, so Google Play's Families rules apply; ad requests are child-directed (`ADS.childDirected`; owner, 2026-11-04), and the app has no advertising ID permissions (owner, 2026-11-04, following Google Play's Families policy), so no ad personalisation and no age screen, by my reading; the policy's Ads wording is still to change; no photo uploads, each player gets a character picture and can later choose another, players can report a name or celebration message and block a player on the device, and terms come before a typed name or message, with no adult check (owner, 2026-11-04; not built), while typed names and messages stay with the word filter; a legal check of this before public release, the deletion page's address and report alerts are still Open); EU and UK consent, which the app doesn't ask for yet (Google's consent step, before ads start); the daily gift following the device's clock, so changing the date claims it again; a test against a no-ads group (players returning after 1 and 7 days). §13 keeps real money out, so no paid "remove ads".

## 14. Decisions Still Open

Current temporary values for each: `TECH_STACK.md`.

- **Run length and difficulty:** typical run length and where players fall (decides climb and tier sizes, unlock platform); placement tuning (rises, widths, steps, unlock floors, gate rates, wall layouts, strictness; per-world values?); the smart floors' temporary values (hard widths 90–160, older-spacing rises 134–184, the chances' end values, endless bees from #800) and whether Peak pushers should stay as frequent (fewer plain platforms left for them: ~13 per 601 Peak floors, was ~19).
- **Run loop:** camera downward allowance and fall-out line; game-over and tier-banner look; anything besides retry; starting from a reached tier (Recommended); combo window, display threshold, treat rate, turn strength; aura thresholds, size, opacity, layering, counter colours/labels; the skip-chain rewards' timing, look and place; separated `aura-max` poses (discrepancy 18).
- **Movement and platforms:** movement and jump values; jump buffering (Recommended); momentum (speeds, ramp, boosts, chain, windows, tricks line, the landing cut's 40%); air braking; wall-bounce hold/slide/strength/cooldown and push-off frames; mushroom impulse and horizontal force; leaf timings; mover paths/speed/pauses; falling and fading timings, rates and look; the collapse wave's start, pace and grace; the ultimate (meter, length, exhaustion, rocket boost, looks).
- **Look and feel:** background thresholds and parallax; frame timings; ambient/effect sizes, rates, caps; running dust barely shows (keep, lower the line, or puff at take-off?); a distinct walking-dust sheet and completing the short sheets (discrepancy 13).
- **Playtest round 1:** whether tips teach enough (the control tips, 2026-11-12, not playtested); sub-stage tints and the badge's look; pet size (10.5%); jump dust, trail, combo finish, 100-floor banner; landing impacts (needs a phone check).
- **Treats, skills, double jump:** store prices/amounts; mana max, start, costs, carrying over; treat rates; skill balance and values (carrot size and 2 s); Pawquake art and a stomp pose; double-jump start charges, reward, minimum rise; stall size and SHOP/panel look.
- **Falling lines:** the notices' look and timing (temporary 36 px, 1.5 s); the stop notice's words.
- **Dangers:** placed dangers' spots and hit boxes, generator chances and spacing, trigger weights and 1–3 s, the default Platform touched (clouds, bees) and a placed pusher's 2 s, idle looks; the Wallbounces default (one per 50 floors, ≥ 2), slice jitter (15–85%) and side limits (3 in a row, 2 ahead); storm warning, trap length, Hold/freeze times, mana loss, kind odds, look; pusher cycle, push speed, frequency, base art; bee speed, sting, blink, look; sleeping z's look; the jump meter's unit and look; the big jump's `BIG JUMP!`.
- **Ultimates (2026-10-27):** 25–30 floors each (Recommended); a hard 30 cap; the wind's 0.3 s; Boba's reach after playtests.
- **Worlds and atlas:** records in atlas climbs (temporary: endless only); whether finding the atlas should open the next world; `bouncy` missing from the owner's world.json platform list (kept); only the first falling/floating/punisher/chaser entry plays; side anchor chances; the atlas book's and found card's look (and "ATLAS FOUND!"), Story and Characters (owner to provide).
- **Screens:** logo and prompt; selection screens' wording, look, transitions; any further menu; the menu's look.
- **Technical:** architecture beyond Phaser 3 + TypeScript + Vite; logical resolution (temporary 720 × 1280, EXPAND); the move buttons' 16 mm and the assumed 6 CSS px per mm (phones 5.6–6.4, so ±7%).
- **Platforms (owner, 2026-11-04):** mobile only: Android first, then iOS. No public web version.
- **Online (2026-11-02):** the panels' look and wording (§10.6). **2026-11-04:** the terms and safety wording stay temporary; the owner is fine with them for now.
- **Ads (2026-11-03):** the checks before real ads, and all the temporary values, in §13b.
- **Custom climbs (2026-11-12):** the owner's player-made worlds, reshaped as custom climbs; the owner had them built phase by phase (2026-11-12): Phase 0 (treat counts), Phase 1 (the recovery code, the treat wallet) and Phase 2 (custom climbs in the API, with the owner's review in the admin app) are built. Phase 3, the maker (owner, 2026-11-13), is built in the game: world selection's **CUSTOM CHALLENGE** tile opens its own screen (owner, 2026-11-13): `<` top left back to world selection, **FIND** and **CREATE** top right, then tabs **MINE** (the player's pinned climbs in this world first, then their own), **NEW**, **MOST CLEARED** and **TOP RATED** (this world's public climbs, TOP RATED only those with 5 ratings or more, by average; MORE for the next page) over a list of cards that scrolls by dragging (the world's art, the name, floors; the player's own: public or private with the pass and the state with clears, "Play it to the top to publish it", "Waiting for review", "Live · 3 clears"; others': the creator and clears; ★ before a pinned one); the banner at the bottom. Phase 4 (owner, 2026-11-14) is built: tapping a card opens the climb's page (the creator, floors, clears; **PLAY**, sometimes after a video like picking ATLAS or ENDLESS: the creator plays the version waiting for their clear or the live one, others the live one; **ENTER** for a public climb not entered yet, 25 treats or the day's free entry, then unlimited plays; a private one asks for its pass; ☆ PIN; **LEADERBOARD**, the live version's board). The creator's own page shows the **climb code** and pass to share, **NEW PASS** and **MAKE PUBLIC** / **MAKE PRIVATE** (going public sends it to review: nobody can play it until approved; going private gives a new pass). **FIND** searches public climbs by the start of their name (2 letters or more) and opens a private climb by its climb code and pass (owner, 2026-11-14: no QR; links later, they need `assetlinks.json` on the owner's domain). **CREATE** opens the maker, **MAKE A CLIMB** (up to 3 drafts on the device: a name, who can play it, floors and treats per stage; GENERATE, GENERATE AGAIN, REGENERATE FLOORS from–to; TEST-PLAY from any floor as practice, back to the draft afterwards; CREATE asks for the terms if needed, then confirms the 1,500 and the balance). A custom climb's top, its HOME and a test-play return to that screen (a test-play to its draft in the maker; no atlas book); its run goes on the version's own board and touches no official best or atlas; the game-over card's leaderboard button opens the version's board. Phase 5, ratings and reactions (owner, 2026-11-14), is built: reaching a climb's top (a player, not its creator) goes back to that climb's page with the rating sheet, **HOW WAS IT?**: 1–5 stars and one preset reaction or none, SEND; **RATE IT** (or CHANGE YOUR RATING) stays on the page for a player who cleared any version, and rating again replaces the old one. The page shows "★ 4.6 · 5 ratings" from 5 ratings ("3 of 5 ratings so far" before), each reaction's count, most first, and the player's own stars. The creator can't rate their own climb; reactions are a fixed list, so nothing to report. The list (`game/content/reactions.json`, OK'd by the owner, 2026-11-14): WOW!, HAHA!, PHEW!, SO HARD!, LOVED IT! and lines from Adventure 1 by Boba, Baggus, Joji, Coral, Espi and Choco (20). Phrases and touch edits come later; until the game shows phrases, a downloaded climb plays without its texts (temporary). Defaults, look and words temporary (`CUSTOM_CLIMBS`). Decided by the owner: safe for all ages (no age screen), creating in a world unlocked by clearing that world's atlas, typed names through the filter and terms, the owner's review for public climbs only, the creator's clear as the proof a climb can be finished, texts only from a preset phrase list (`game/content/phrases.json`, written from the lore, awaiting the owner's OK). Plan and what's still open: `docs/CUSTOM_CLIMBS_PLAN.md`. §13's "online features beyond §2" makes an exception for them.
- **Recovery code (owner, 2026-11-12):** implemented (§2 "Online"); its wording and the 5 tries an hour are temporary.
- **Rating and sharing (2026-11-12):** the rating card and sharing under the Families policy; the buttons' and share message's wording and the card's 0.8 s (§2 "Rating and sharing").
- **Round 7 (2026-10-31):** an anywhere cloud or bees keeping a platform for its triggers, and the storm still moving over that platform to strike (not striking from where it waits).

## 15. Instructions for Development

Read the sections a task touches here, in `TECH_STACK.md` and `DEVELOPMENT_PLAN.md` (and the archive only when asked to look back). Inspect the repo and assets first; verify sheet layouts; keep visuals apart from physics, collision, timers and state; build incrementally; keep tuning in config; document decisions; no unapproved features; never overwrite assets.
