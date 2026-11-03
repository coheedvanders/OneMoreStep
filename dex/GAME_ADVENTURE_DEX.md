# ONE MORE STEP — Adventure Dex: build prompt

You are building the **Adventure Dex**, a player-facing guide to the mobile game ONE MORE STEP, as a web page. Everything you need is in this file and in the `screenshots/` folder beside it. Use this file as your only source of facts about the game.

## 1. What to build

A single, self-contained, mobile-first HTML page: `index.html` with inline CSS and JavaScript.

Put the screenshots in the web project like this, and link them with relative paths:

```
index.html
screenshots/<file name>.jpg      for example  screenshots/run-hud-start.jpg
```

**Technical requirements**
- It will open inside the game, in an **iframe**, on a phone about 360–430 px wide. It can also open in a normal browser tab, so it must also look right on desktop, with content centred at no more than about 960 px wide. No horizontal scrolling at any width.
- Don't break out of the iframe: no `target="_top"`, and no pop-ups. In-page navigation must work with anchors (`#momentum`) and must not depend on the parent page.
- No build step, framework, sign-in, cookies, analytics or ads. Avoid external requests other than one web font. Fall back to a system rounded font.
- Add `loading="lazy"`, plus the width and height from the manifest, to every screenshot so the page doesn't jump while loading.
- Tap targets at least 44 px. Respect `prefers-reduced-motion`, keep text contrast readable, and use semantic headings, so screen readers can follow the page. Every image needs meaningful `alt` text.

**Do not invent anything.** No mechanics, characters, numbers, items, release dates, prices in real money, company names or credits that aren't in this file. If something is missing, leave it out.

## 2. Tone and look

**Tone:** warm, playful and encouraging, for players of all ages. Short sentences. Talk to the player as "you". It should feel like a charming field guide written by someone who loves the game, not a technical manual.

**Look:** match the game's soft, premium, toy-like 3D pastel art, with rounded shapes and gentle shadows.

| Colour | Hex | Use |
|---|---|---|
| Cream | `#FFF6E6` | Cards, page base |
| Forest green | `#3F7A5A` | Headings, buttons, card edges |
| Mint | `#7FF0C8` | Accents, Skip chain level 2–3 |
| Soft sky blue | `#BFE6FF` | Section tints |
| Coral | `#E8806C` | Highlights, NEW BEST |
| Sunny gold | `#FFC93C` | Rewards, top Skip chain rewards |
| Cocoa | `#3B2A1E` | Body text |

Use a rounded bold font such as **Nunito**. Cards have large rounded corners and thick soft green borders, like the game's own panels (see `screen-menu.jpg`, `screen-store-panel.jpg`). Take your palette and shapes from the screenshots, and prefer real screenshots to decoration.

**Showing screenshots:** they're tall portrait phone captures, at 720 px wide. Show them small in rounded frames, in responsive grids (2 across on phones, 3–4 on desktop), each with a short caption. Tapping one opens it larger in a simple lightbox that closes on tap or Esc. Many screenshots have their most important part in one area, and the manifest tells you which. You may crop with CSS (`object-fit` and `object-position`) to focus on it, but keep the full image in the lightbox.

## 3. Page structure

Sticky top navigation with short anchor links that scroll sideways on phones. Use the sections below, in this order, with these ids. Keep each one scannable: a sentence or two, then cards, tables or screenshots.

| # | id | Title |
|---|---|---|
| 1 | `welcome` | Welcome to the Lands Above |
| 2 | `basics` | How to play |
| 3 | `pets` | Your companions |
| 4 | `moves` | Moves: jump, double jump, walls |
| 5 | `momentum` | Momentum |
| 6 | `combo` | Combos and skipping floors |
| 7 | `rewards` | Rewards and treats |
| 8 | `ultimate` | Ultimates |
| 9 | `platforms` | Platform field guide |
| 10 | `dangers` | Dangers |
| 11 | `world` | World 1: The Sprout Trail |
| 12 | `climbs` | Atlas and Endless |
| 13 | `people` | People you'll meet |
| 14 | `shop` | The Sprout Trail Shop |
| 15 | `tips` | Tips |

## 4. The facts, section by section

### 1. Welcome to the Lands Above
ONE MORE STEP is a cosy climbing game about going a little higher than last time. Choco was asleep at home when a strange light in the garden opened a way to the Lands Above. Now Choco and Boba, a rabbit with strong opinions about carrots, climb the giant tree of Alvatar in search of the Atlas. Fall, tap, and try again. It only ever takes one more step.

Keep the story light and **avoid spoilers**: do not describe what happens after the Atlas is found, the ending, or anything about the north.

Screenshots: `screen-splash.jpg`, `screen-home.jpg`.

### 2. How to play
- **The goal:** climb as high as you can. Your score is the number of the platform you land on, so skipped platforms count.
- **Falling:** the camera only moves up. Fall below the bottom of the screen and the run ends. Tap **ONE MORE STEP!** to try again straight away.
- **Controls:** `<` and `>` at the lower left move you. **JUMP** is at the lower right. Your pet's skill button sits just left of JUMP. The ultimate button appears at the screen's edge on JUMP's side. **SHOP** appears while you stand on a store. The pause button is at the top right. A **Controls** setting mirrors the buttons for left-handed play.
- **On screen:** your floor at the top left, treats at the top centre, your run's time at the top right (it starts on your first move), and mana and double jumps above the buttons. A small bubble under your floor shows how many floors are left to your best.
- **Holding a direction while you jump works,** and you'll want to.
- **Every run is fresh:** the climb is rebuilt, and each run picks a climb at random.

Screenshots: `run-hud-start.jpg`, `screen-pet-select-choco.jpg`, `screen-world-select.jpg`, `run-game-over.jpg`, `screen-pause-menu.jpg`, `screen-loading-choco.jpg`.

### 3. Your companions
Both pets move and jump exactly the same. Only their looks, skill and ultimate differ. Each skill costs **5 mana**, works **only in the air**, and isn't a jump.

| | Choco | Boba |
|---|---|---|
| Who | A chocolate-brown dachshund with tan paws, long body, short legs and floppy ears. Curious and grounded. | A cream bunny with pink inner ears. Full of energy, and always thinking about carrots. |
| Skill | **Pawquake** (button `QUAKE`): a strong stomp that sends you straight up, cracking the air below. Once per time in the air. | **Carrot** (button `CARROT`): a carrot appears under your feet. Stand on it for 2 seconds, then it shakes and drops. Once per real landing, so no carrot staircases. It isn't a floor and doesn't earn anything by itself. |
| Ultimate | **Wind:** a pale-blue gust. Each tap carries you instantly onto a platform 1–4 floors up, at most one dash every 0.3 s. About 29 floors per ultimate on average. | **Rocket:** a carrot rocket on your back. Each tap boosts you up towards a platform 1–4 floors up. You steer, and you can miss. About 20–30 floors. |

**Mana** is one shared pool: up to 100, and each run starts full. It doesn't refill by itself. Get it from falling leaves (+3), pollen motes (+2), big skips and the shop. Without enough, the skill won't fire and the counter warns you.

Screenshots: `screen-pet-select-choco.jpg`, `screen-pet-select-boba.jpg`, `pet-choco-skill-pawquake.jpg`, `pet-boba-skill-carrot.jpg`, `pet-choco-ultimate-wind.jpg`, `pet-boba-ultimate-rocket.jpg`, `pet-boba-climbing.jpg`, `hud-no-mana.jpg`.

### 4. Moves: jump, double jump, walls
- **Jump:** platforms are one-way. You jump up through them from below and land on top. A meter shows your height above where you took off (100 px is shown as 1 m).
- **The earned double jump:** you earn it. **5 charges = 1 double jump** (the five dots by the counter).
  - Earn a charge with a jump from the ground that lands on a higher platform. Each height pays only once per run, so going back down and up earns nothing until you pass it.
  - Also: +2 charges for a Big Jump, +2 for outrunning a bee. Shops sell whole double jumps.
  - **JUMP turns green** when a tap in the air would be a double jump. Use one per time in the air. You get the next after landing on a real platform (not the carrot).
- **Wall bounce:** while in the air, touch a tree trunk to hold on, then slide down. Press JUMP to bounce off. A bounce adds +1 to your combo, or starts a combo. Trunks' tops can be stood on.
- **Resting on a wall:** hold or slide on a trunk for 0.6 s and it gives back a double jump you've used, once per grab. The word **Rested** appears.

Screenshots: `move-jump-meter.jpg`, `move-double-jump-ready.jpg`, `move-double-jump-cast.jpg`, `world-platform-trunk.jpg`.

### 5. Momentum
This is the heart of skilled play. Give it room, and explain it in steps. A small chart or simple diagram drawn in CSS or SVG is welcome.

1. **Build speed.** Hold a direction on the ground and your walk ramps into a run.
2. **Run, then jump.** A faster run jumps higher, up to **+50%**. With no momentum you get exactly the normal jump, and every climb can be finished without momentum.
3. **Chain it.** Momentum jumps in a row multiply: **1.5× → 1.75× → 2×** height. 2× is the cap.
4. **Keep it through the air.** Momentum carries while you fly. Near-full momentum jumps play a special flip.
5. **Mind the landing.** A landing cuts momentum down, but running rebuilds it in about 0.2 s.
6. **What loses it:** stopping, turning or hitting something resets you to walking. One exception: during a combo you can turn in mid-air and keep your momentum, and you steer harder too (1.5× rising to 3× at 50 floors).
7. **Walls keep it.** Momentum stays while you hold a trunk and carries through the bounce, now away from the wall. The landing after a wall bounce keeps it whole. The next jump counts as one momentum jump (up to 1.5×), not a chained 2×.
8. **Why it matters:** the world's edges don't bounce you, and full speed needs most of the screen's width, so it mostly comes from several hops in one direction. Momentum jumps can skip platforms, and skipping is where the rewards are.

Screenshots: there's no dedicated momentum shot (section 6 of this file). Use `skip-plus3-flame-trail.jpg` for what a big momentum jump looks like when it lands, and `move-jump-meter.jpg` for the height meter.

### 6. Combos and skipping floors

**The floor combo:** land on consecutive platforms, each higher than the last. You have about **1 second** to land higher again. The window drains on the ground, and 90% slower in the air, so it can still run out mid-air. Landing on the same or a lower floor ends it. Every wall bounce adds +1. A combo of 10 or more shows its total when it ends.

| Combo | Label | Aura around your pet |
|---|---|---|
| from 5 floors | `NICE!` | Small |
| from 25 floors | `MOMENTUM!` | Medium |
| from 50 floors | `SKY HIGH!` | Big |

**Skipping floors:** when one landing climbs several floors, the game celebrates. "+7 FLOORS!" appears from a skip of 2, and turns gold from 4.

| Skip | What you see |
|---|---|
| +2 | A dust trail along your flight |
| +3 and +4 | A flame trail |
| +5 or more | Flames, plus lightning bolts striking the platform |

**Skip chains:** skip the same number of floors on combo landings in a row. Shown at the top of the screen on a dark ribbon, with its encouraging line. The count joins from the third landing, such as `DOUBLE SKIP! x3`.

| Reward | How to earn it | Line |
|---|---|---|
| `DOUBLE SKIP!` | 2+ landings of exactly +2 | Keep going! |
| `TRIPLE SKIP!` | 2+ landings of exactly +3 | You're flying! |
| `SUPER SKIP!` | 2+ landings of exactly +4 | Unstoppable! |
| `POWER SURGE!` | A +3 or +4, right after 2+ landings of +2 | Unstoppable! |
| `MOMENTUM BURST!` | A +5 or more, right after 2+ landings of +2 | Unstoppable! |

A different skip breaks a chain, a failed jump resets it, and wall bounces don't count or break it. Landings during an ultimate don't count and reset it.

Screenshots: `combo-nice-aura-min.jpg`, `combo-momentum-aura-mid.jpg`, `combo-sky-high-aura-max.jpg`, `skip-plus2-dust-trail.jpg`, `skip-plus3-flame-trail.jpg`, `skip-plus6-lightning.jpg`, `skipchain-double-skip.jpg`, `skipchain-triple-skip.jpg`, `skipchain-super-skip.jpg`, `skipchain-power-surge.jpg`, `skipchain-momentum-burst.jpg`.

### 7. Rewards and treats
Make this a clear "what earns what" table.

| You do this | You get |
|---|---|
| A combo landing of +4 or more | 1 treat |
| A combo landing of +5 | 3 mana, and 1 more mana per floor past 5 |
| Every 50 floors within one combo | 1 treat |
| Big Jump: a jump from the ground landing 7 m or more above take-off, higher than your last Big Jump this run | +2 double-jump charges, +1 mana |
| Landing on a higher platform (see section 4) | 1 double-jump charge |
| Outrunning a bee | +2 mana, +2 double-jump charges (`OUTRAN!`) |
| A combo landing skipping +2 to +4 | +1 ultimate charge |
| A combo landing of +5 or more | +10 ultimate charge |
| Every 100 floors | A big "100 FLOORS!" banner |

**Treats** are collectibles placed along the climb. Touch one to collect it. Some sit on the route, and others are out of normal reach, needing momentum, a double jump or a skill. Your balance is kept between runs and spent at shops. There's also a **daily treat gift** on the world selection screen.

**New best:** pass your best floor and the count turns gold, with a NEW BEST! ribbon, confetti and treats, rays, and your pet celebrating.

Screenshots: `reward-big-jump.jpg`, `run-new-best.jpg`, `run-game-over.jpg`.

### 8. Ultimates
- **Charge it:** the meter goes from 0 to 75. Skips of +2 to +4 add 1, skips of +5 or more add 10, and the shop sells 25. Side branches can also drop a +10 orb.
- **Ready:** the button turns gold and shows "TAP TO DASH" or "TAP TO BOOST". You can keep it for later.
- **Fire it:** tap the button. It lasts **5 seconds**. **Every tap of it or of JUMP** fires your pet's ultimate towards a platform 1 floor up, or by chance 2, 3 or 4 floors. Tap fast! If you stop for half a second, a ring and `TAP TAP!` remind you. Your skill rests in the meantime, and left and right still work.
- **Afterwards:** you're **dizzy for 3 seconds**, moving and jumping 25% less. So pick a safe moment to use it.

Screenshots: `ultimate-charging.jpg`, `ultimate-ready.jpg`, `pet-choco-ultimate-wind.jpg`, `pet-boba-ultimate-rocket.jpg`, `ultimate-tap-tap-prompt.jpg`, `ultimate-dizzy.jpg`.

### 9. Platform field guide
Present these as collectible "dex" cards: name, screenshot, description, and a one-line tip. Use these exact names.

| Name | Description | Screenshot |
|---|---|---|
| **Grassy ledge** | A sturdy ledge of grass and soil. Safe to land on and jump from. | `world-platform-standard.jpg` |
| **Drifting ledge** | A ledge that glides side to side or up and down. Ride it and jump off at the right moment. | `world-platform-moving.jpg` |
| **Bouncy mushroom** | A springy mushroom cap. Land on it and it launches you high into the air. | `world-platform-mushroom.jpg` |
| **Wobbly leaf** | A broad leaf that bends, shakes and drops about a second after you land. Keep moving! Leaves don't come back during a run. | `world-platform-leaf.jpg` |
| **Tree trunk** | Grab its side, slide down, and press JUMP to bounce off. Two trunks side by side make a climbable shaft. | `world-platform-trunk.jpg` |
| **Shop stall** | A safe stop with a little shop. Spend treats on mana, double jumps and ultimate charge. | `world-platform-store.jpg`, `world-store-shop-button.jpg` |
| **Side branch** | A branch growing from the side of the giant tree. Land on it and it may shake loose a leaf, a mote or a little ultimate charge. | `world-platform-side-anchor.jpg` |
| **Falling platform** (from floor 100) | A cracked ledge that shakes after you land, then drops. The warning gets shorter the higher you climb. | `world-platform-falling.jpg` |
| **Fading platform** (from floor 500) | Fades out and in on a timer, with a flicker first. It's only solid while visible, and fades even under you. | `world-platform-fading.jpg` |

**Interactive ambients**, shown on `atlas-page-ambients.jpg`:
- **Falling leaf:** a soft leaf drifting down from the canopy. Bump into it for a little mana (+3).
- **Pollen mote:** a glowing mote of pollen rising on the breeze. Touch it for a little mana (+2).

### 10. Dangers
Sleeping dangers wait until something wakes them. Each one fires once per run, except the pusher, which keeps going.

| Name | What it does | How to handle it |
|---|---|---|
| **Storm cloud** (from floor 800) | Marks a platform with rain, then strikes it, leaving a crackling trap for about 5 seconds. Landing there either holds you still for 1.5 s (`HOLD`) or zaps you for 20 mana and freezes you for 1 s (`ZAP`). | Stay off a marked platform, and off the trap. |
| **Angry bee** | Buzzes after you, faster the higher you climb, and gives up after 9 s. A sting costs a 1 s freeze and 15 mana. | Keep climbing! Outrun it off the screen for +2 mana and +2 double-jump charges (`OUTRAN!`). |
| **Wall pusher** (from floor 1000) | A wooden arm slides out of the wall and shoves you off the platform beside it. | Watch the rhythm, and go when it pulls back. |
| **The collapse wave** (from floor 300) | Platforms below you shake and fall away, like dominoes, up to the one you're on. It gets faster the higher you go. | Keep moving up. A message warns when it begins. |

Screenshots: `danger-storm-warning.jpg`, `danger-storm-strike.jpg`, `danger-bee-sleeping.jpg`, `danger-bee-chasing.jpg`, `atlas-page-dangers.jpg` (this page shows the Wall pusher's art; section 6 of this file explains why there's no in-play shot).

### 11. World 1: The Sprout Trail
*A cozy pastel forest that winds up a giant magical tree, from its roots and canopy, through the clouds, to the vine-wrapped peak.*

Show a five-stage climbing strip, from bottom to top in order:

| Stage | Screenshot |
|---|---|
| 1. The Starting Tree | `stage-starting-tree.jpg` |
| 2. The Lower Canopy | `stage-lower-canopy.jpg` |
| 3. The High Canopy | `stage-high-canopy.jpg` |
| 4. The Cloudline | `stage-cloudline.jpg` |
| 5. The Vinebound Peak | `stage-vinebound-peak.jpg` |

In Endless these run about 1–100, 101–300, 301–600 and 601–999, then the Peak from 1000 on. Soft pastel tints also change about every 100 floors, and they don't affect play. The higher you go, the more leaves, moving platforms, walls and falling or fading platforms appear.

### 12. Atlas and Endless
Two ways to climb each world.

**Atlas: the introduction.** A fixed number of floors, with the Atlas book at the top. Reach it and the climb ends with **ATLAS FOUND!**, a celebration, and the book itself. After that, try to beat your time. The leaderboard ranks the fastest time.

**Endless: the competitive climb.** It opens once you've found the Atlas. Hand-made floors, then random floors from 1000 with no top. Go as high as you can. The leaderboard ranks the highest floor, then the time.

**The Atlas book** is your world guide. Open it from the found card, or from the pause menu once found. Inside: Story, Characters, Platforms, Store, Interactive ambients and Dangers.

Screenshots: `screen-world-select.jpg`, `atlas-book-at-the-top.jpg`, `atlas-found.jpg`, `atlas-directory.jpg`, `atlas-page-characters.jpg`, `atlas-page-platforms.jpg`, `atlas-page-ambients.jpg`, `atlas-page-dangers.jpg`, `atlas-page-store.jpg`.

### 13. People you'll meet
You'll meet travellers along the climb. They appear now and then on plain platforms, and speak in a bubble, word by word, shortly after you see them. Your pet will answer, and also chats when something exciting happens. Players can turn these off in the menu, with **Show NPC** and **Show Dialogues**.

Use these exact words, the same as the Atlas's Characters page:

| Name | Who | Screenshot |
|---|---|---|
| **Choco** | A curious dog from another world, pulled through a strange light in the garden, and now seeking the Atlas. | `pet-choco-skill-pawquake.jpg` |
| **Boba** | A talkative rabbit from Tisak Forest who joined the journey uninvited. Loves carrots and telling a good story. | `pet-boba-climbing.jpg` |
| **Baggus** | A big, kind bear who runs The WoodSun inn. Says a warm meal and a soft bed can solve most problems. | `npc-baggus.jpg` |
| **Joji** | A wizard from Elbar, bound by an oath, who grants gifts by the Oracle's blessing and speaks in mysteries. | `npc-joji.jpg` |
| **Coral** | A travelling frog merchant on the road through Bajak Farmland. Trades in goods and stories, and knows the way to Alvatar. | `npc-coral.jpg` |
| **Espi** | The gatekeeper outside Roru Town, and a guide to those who seek knowledge of the unknown. | `npc-espi.jpg` |

Also use `atlas-page-characters.jpg` and `dialogue-pet-bubble.jpg`. Avoid "he" and "she" for all characters: write around pronouns.

### 14. The Sprout Trail Shop
Stand on a Shop stall and tap **SHOP**. The run pauses while it's open. Treats are the only currency, and no real money is involved.

| Item | Price | What it does |
|---|---|---|
| **Mana refill** | 10 treats | Restores 50 mana for your skill. |
| **Double jump** | 15 treats | One whole double jump, ready to use in the air. |
| **Ultimate charge** | 25 treats | Fills 25 of the ultimate meter's 75. |

Screenshots: `world-store-shop-button.jpg`, `screen-store-panel.jpg`, `atlas-page-store.jpg`.

### 15. Tips
Show these as a friendly list. Use this wording exactly, as it matches the game's own Tips page.

1. Treats! Spend them at shops for mana and double jumps.
2. Tap SHOP on a store platform to spend your treats.
3. Tap your skill button in the air for a boost. It costs mana.
4. Low on mana? Touch falling leaves and floating motes to refill it.
5. Landing on a higher platform charges your double jump. 5 dots = 1 double jump.
6. JUMP is green: tap it in the air to double jump!
7. Combo! Keep landing higher, quickly, to keep it going.
8. Skip floors in a jump: +2 lights your path, and from +4 you earn treats and mana.
9. Skip the same number of floors twice in a row for a skip chain reward.
10. Land 7 m or more above your take-off for a BIG JUMP: mana and double-jump charges.
11. Mushrooms bounce you high. Aim before you land.
12. Grab a trunk, slide down, and press JUMP to bounce off the wall.
13. Leaves bend, shake and drop. Don't stand on one for long.
14. Skips charge your ultimate. When its button turns gold, it's ready.
15. During your ultimate, tap as fast as you can. Every tap carries you higher.
16. Your ultimate leaves you dizzy for a moment. Pick a safe place to use it.
17. High up, the climb starts falling away beneath you. Keep moving.
18. Bees chase you and sting your mana. Keep climbing to lose them.

Screenshots: `screen-menu.jpg`, `screen-menu-tips.jpg`, `screen-menu-about.jpg`, `screen-menu-about-dedication.jpg`.

## 5. Keeping numbers easy to change

The game is still being tuned, so **many values above may change**, including prices, chances, timings and mana amounts. Don't scatter them through the markup. Keep every number that appears on the page in one clearly named JavaScript object or a `data-` driven block at the top of the file, so they can be updated in one place. Near the bottom of the page, add one small line: "Numbers may change as the game is tuned."

## 6. Honest notes about the screenshots

Keep these in mind so captions stay truthful.

- **All captions must describe what's in the image,** using the manifest's descriptions. Don't describe anything an image doesn't show.
- **Staged moments.** They come from the real game on a real phone, but were triggered on demand for capture. So the timer often reads `0:00.0`, and the floor number can be low in shots such as `skipchain-momentum-burst.jpg` or `skip-plus6-lightning.jpg`. Don't draw attention to those numbers, and crop them if they look odd. In particular, `run-new-best.jpg` shows an example score (floor 612, time 12:34.3), so don't present it as anyone's real score.
- **Which pet:** combo shots, the skill and rocket shots of Boba, and the NPC or bubble shots vary by pet, as listed in the manifest. Both pets behave the same except for skills and ultimates, so this doesn't matter elsewhere.
- **Personal data removed:** no player's name or picture appears. Leaderboard and Profile screens are **intentionally not included**, because they show real players' data. Describe leaderboards in words only, and don't fake a table of names.
- **No screenshot exists for these, so don't substitute a misleading image:**
  - the momentum flip (`momentum` section: words and a diagram)
  - holding on to a wall (`world-platform-trunk.jpg` shows standing on top of a trunk)
  - the Wall pusher in play (use `atlas-page-dangers.jpg`)
  - the collapse wave (words only)
  - the daily treat gift button
  - the pet's reward and momentum lines, other than the example bubble

  More shots may be added later. Put a clearly marked HTML comment where each would go.
- **Not for this page:** ads, settings for ads, how the game is built, developer tools and the World Builder. Don't mention them.

## 7. Screenshot manifest

Every file is a JPEG in `screenshots/`. Unless noted, each is **720 px wide and about 1402 px tall**. The menu shots are 720 × 1300. Check real sizes when adding `width` and `height`.

| File | Section | What it shows | Focus |
|---|---|---|---|
| `screen-splash.jpg` | welcome | Game logo over the giant tree | Whole image |
| `screen-home.jpg` | welcome | Home screen, TAP TO START | Whole image |
| `screen-loading-choco.jpg` | basics | Loading screen: Choco walks a platform eating treats, with a tip and percent | Lower half |
| `screen-loading-boba.jpg` | pets | The same loading screen with Boba | Lower half |
| `screen-pet-select-choco.jpg` | basics, pets | Choose your pet, Choco selected | Cards |
| `screen-pet-select-boba.jpg` | pets | Choose your pet, Boba selected | Cards |
| `screen-world-select.jpg` | basics, climbs | Choose your world: The Sprout Trail, with Atlas and Endless tiles | Whole image |
| `screen-pause-menu.jpg` | basics | Pause menu and its switches | Panel |
| `screen-menu.jpg` | tips | World screen menu: Tips, About and switches | Panel |
| `screen-menu-tips.jpg` | tips | Tips page, with the View Adventure Dex link | Panel |
| `screen-menu-about.jpg` | tips | About page: what the game is | Panel |
| `screen-menu-about-dedication.jpg` | tips | About page, scrolled: the dedication to Choco and the memorial link | Panel |
| `screen-store-panel.jpg` | shop | Sprout Trail Shop: three items and prices | Panel |
| `run-hud-start.jpg` | basics | A run starting: floor, best bubble, treats, timer, buttons | Whole image |
| `run-game-over.jpg` | basics, rewards | Game over: NICE CLIMB!, floor, time, ONE MORE STEP! | Card |
| `run-new-best.jpg` | rewards | NEW BEST! ribbon, gold floor, rays (example score) | Card |
| `move-jump-meter.jpg` | moves, momentum | Pet in a jump, with the height meter (left side) | Pet and meter |
| `move-double-jump-ready.jpg` | moves | In the air, with JUMP lit green | Lower half |
| `move-double-jump-cast.jpg` | moves | "Double jump!" just cast (Choco) | Centre |
| `pet-choco-skill-pawquake.jpg` | pets | Choco's Pawquake: cracks in the air below, "Pawquake!" | Right side |
| `pet-boba-skill-carrot.jpg` | pets | Boba standing on a carrot, "Carrot!" | Centre |
| `pet-boba-climbing.jpg` | pets | Boba on a climb | Pet |
| `pet-choco-ultimate-wind.jpg` | pets, ultimate | Choco as a gust, WIND DASH!, with a flight trail | Centre |
| `pet-boba-ultimate-rocket.jpg` | pets, ultimate | Boba with the carrot rocket, ROCKET! | Centre left |
| `hud-no-mana.jpg` | pets | The mana counter flashing OUT OF MANA | Lower half |
| `combo-nice-aura-min.jpg` | combo | Combo 7, NICE!, small aura (Boba) | Left and pet |
| `combo-momentum-aura-mid.jpg` | combo | Combo 27, MOMENTUM!, medium aura (Boba) | Left and pet |
| `combo-sky-high-aura-max.jpg` | combo | Combo 57, SKY HIGH!, big aura (Boba) | Left and pet |
| `skip-plus2-dust-trail.jpg` | combo | +2 FLOORS! with a dust trail (Choco) | Right side |
| `skip-plus3-flame-trail.jpg` | combo, momentum | +3 FLOORS! with a flame trail (Choco) | Right side |
| `skip-plus6-lightning.jpg` | combo | +6 FLOORS! with lightning and flames (Choco) | Right side |
| `skipchain-double-skip.jpg` | combo | DOUBLE SKIP! x3 banner | Top |
| `skipchain-triple-skip.jpg` | combo | TRIPLE SKIP! banner | Top |
| `skipchain-super-skip.jpg` | combo | SUPER SKIP! banner | Top |
| `skipchain-power-surge.jpg` | combo | POWER SURGE! banner | Top |
| `skipchain-momentum-burst.jpg` | combo | MOMENTUM BURST! banner | Top |
| `reward-big-jump.jpg` | rewards | BIG JUMP! at the pet | Pet |
| `ultimate-charging.jpg` | ultimate | The ultimate button's meter part filled | Right edge |
| `ultimate-ready.jpg` | ultimate | Gold ultimate button, TAP TO DASH | Right edge |
| `ultimate-tap-tap-prompt.jpg` | ultimate | Pulsing ring and TAP TAP! | Right edge |
| `ultimate-dizzy.jpg` | ultimate | Dizzy stars and draining bar over the pet | Pet |
| `world-platform-standard.jpg` | platforms | Grassy ledges | Centre |
| `world-platform-moving.jpg` | platforms | A Drifting ledge above the pet | Centre |
| `world-platform-mushroom.jpg` | platforms | A Bouncy mushroom on a ledge | Left of centre |
| `world-platform-leaf.jpg` | platforms | A Wobbly leaf | Upper right |
| `world-platform-trunk.jpg` | platforms, moves | Boba standing on a Tree trunk's top | Lower left |
| `world-platform-store.jpg` | platforms | A Shop stall on a ledge | Centre |
| `world-store-shop-button.jpg` | platforms, shop | Standing at a stall, with the SHOP button | Lower half |
| `world-platform-side-anchor.jpg` | platforms | A Side branch growing from the edge, on a leaf-covered branch end | Left |
| `world-platform-falling.jpg` | platforms | A cracked Falling platform | Upper right |
| `world-platform-fading.jpg` | platforms | A part-faded Fading platform | Above the pet |
| `danger-storm-warning.jpg` | dangers | Storm cloud gathering over a platform, and a sleeping bee above | Centre |
| `danger-storm-strike.jpg` | dangers | The struck platform: ZAP trap | Centre |
| `danger-bee-sleeping.jpg` | dangers | A sleeping bee by a branch | Centre left |
| `danger-bee-chasing.jpg` | dangers | A bee flying at the pet | Centre right |
| `stage-starting-tree.jpg` | world | The Starting Tree | Whole image |
| `stage-lower-canopy.jpg` | world | The Lower Canopy | Whole image |
| `stage-high-canopy.jpg` | world | The High Canopy | Whole image |
| `stage-cloudline.jpg` | world | The Cloudline | Whole image |
| `stage-vinebound-peak.jpg` | world | The Vinebound Peak | Whole image |
| `atlas-book-at-the-top.jpg` | climbs | The Atlas book above the last platforms | Centre |
| `atlas-found.jpg` | climbs | ATLAS FOUND! card, with OPEN and CLOSE | Card |
| `atlas-directory.jpg` | climbs | The Atlas's contents page | Panel |
| `atlas-page-characters.jpg` | climbs, people | Atlas page: Characters, the two pets and four NPCs with their descriptions | Panel |
| `atlas-page-platforms.jpg` | climbs | Atlas page: Platforms | Panel |
| `atlas-page-ambients.jpg` | climbs, platforms | Atlas page: Interactive ambients | Panel |
| `atlas-page-dangers.jpg` | climbs, dangers | Atlas page: Dangers | Panel |
| `atlas-page-store.jpg` | climbs, shop | Atlas page: Store | Panel |
| `npc-baggus.jpg` | people | Baggus with a speech bubble | Upper centre |
| `npc-joji.jpg` | people | Joji with a speech bubble | Upper centre |
| `npc-coral.jpg` | people | Coral with a speech bubble | Upper centre |
| `npc-espi.jpg` | people | Espi with a speech bubble | Upper centre |
| `dialogue-pet-bubble.jpg` | people | Boba's speech bubble: "Whatever I'm doing, it's working." | Pet |

## 8. Before you finish, check

- [ ] Every screenshot link matches a file name in the manifest, with no broken images.
- [ ] All 15 sections are present, with the ids above.
- [ ] Works at 360 px wide, inside an iframe, with no horizontal scrolling. Also check on desktop.
- [ ] The lightbox works by tap and keyboard, and closes on Esc.
- [ ] All numbers are in one place, and match this file.
- [ ] No spoilers beyond finding the Atlas, no invented facts, no ads, developer tools or real player data.
- [ ] Reduced-motion is respected, and every image has `alt` text.
