# ONE MORE STEP — Sound Asset List

Every sound the game needs today, where each file goes, and how long it should be. Status: **Recommended**. 27 of these files are in place (measurements and problems: `ASSET_INVENTORY.md`, Sound); the game plays those (what plays when: `GAME_DESIGN.md` §2).

Seconds are target lengths, not hard limits. Quick sounds play many times a minute, so keep them short and let the tail fade naturally.

To generate a sound, copy its whole **Prompt** cell into the generator. Each prompt already has the style and the duration in it.

## How to generate them

- **Copy the whole Prompt cell** for a sound. Sound follows the art guide (`assets/world/visual-art-direction-asset-style-guide.txt`): cute, warm, toy-like and polished, never harsh or scary.
- **Duration:** if the tool has its own length setting, set it to match, because some tools ignore a duration in the text. If its shortest length is too long, generate at that length and trim the silence. Where a prompt gives a range, pick one number if the tool needs an exact length.
- **Footsteps:** generate the same prompt three times, for `move-step-01`, `-02` and `-03`.
- **Music:** those prompts are for a music generator.
- **Pick by ear:** generate a few versions and keep the one that sounds best on the phone's speaker.
- **Before the game ships:** check that the tool's plan allows commercial use.

## Naming rules

- **Lowercase with hyphens**, starting with what it belongs to, as in `platform-bouncy.png` and `boba-idle.png`.
- **Next to its art:** pet sounds in the pet's folder, world sounds in that world's folders.
- **Shared sounds** go in `assets/sfx/`, shared music in `assets/music/`.
- **Loops** end in `-loop` and must repeat without a gap. Their seconds are the length of one repeat.
- **Variations** end in `-01`, `-02`.
- **File type:** `.mp3` for one-shot sounds, `.ogg` for loops, because MP3 adds a small gap that spoils a loop. Check iPhone support for `.ogg` when there's an iOS build.

## Start with these 16

Items 1–4, 22, 32, 35, 36, 38, 42–46, 56, 58, 65 and 67. They cover most of what you hear in a normal run.

**Done:** 1–4, 32, 36 and 38. **Still needed:** 22, 35, 42–46, 56, 58, 65 and 67.

## In the game now

Items 1–6, 8, 9, 14 (the cast only), 15, 32–34, 36, 38–41, 47 and 82–85. Items 82 and 83 are `.mp3` for now, not the `.ogg` listed below. Replace a file at its path to change a sound; a new file also needs its path in the content and a line of code for its moment.

## Pet movement: `assets/sfx/`

| # | Item | File | Seconds | Prompt |
|---|---|---|---|---|
| 1 | Jump | `move-jump.mp3` | 0.3 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A quick light upward boing, like a small rubber toy springing up. Duration: 0.3 seconds. |
| 2 | Double jump | `move-double-jump.mp3` | 0.4 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A bright airy upward whoosh with a sparkling chime, a magical second hop. Duration: 0.4 seconds. |
| 3 | Land, soft | `move-land-soft.mp3` | 0.2 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft muffled pat, a small plush toy landing on moss. Duration: 0.2 seconds. |
| 4 | Land, heavy | `move-land-heavy.mp3` | 0.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A round satisfying thump with a small puff of dust, a chunky toy landing, not violent. Duration: 0.5 seconds. |
| 5 | Footsteps | `move-step-01.mp3`, `move-step-02.mp3`, `move-step-03.mp3` | 0.15 each | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. One tiny soft paw tap on moss, very quiet and quick. Duration: 0.15 seconds. |
| 6 | Wall grab | `move-wall-grab.mp3` | 0.2 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A small soft wooden tap with a tiny grip, little paws catching a tree trunk. Duration: 0.2 seconds. |
| 7 | Wall slide | `move-wall-slide-loop.ogg` | 1–2 (loop) | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, no music, no speech, no background noise, seamless loop, steady level from start to end, no fade in or fade out. Gentle continuous soft scratching on smooth bark, light and cartoony. Duration: 1–2 seconds. |
| 8 | Wall bounce | `move-wall-bounce.mp3` | 0.3 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A springy wooden boing pushing off a tree trunk, bouncy and light. Duration: 0.3 seconds. |
| 9 | Dizzy or exhausted | `move-dizzy.mp3` | 1.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. Cartoon dizzy twinkling, little stars circling with a wobbly falling pitch, funny and gentle. Duration: 1.5 seconds. |

## Pet voices: `assets/pets/<pet>/`

One set for each pet.

| # | Item | File | Seconds | Prompt |
|---|---|---|---|---|
| 10 | Jump or effort (Choco) | `assets/pets/choco/choco-voice-jump.mp3` | 0.3 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A tiny effort "hup" from a small cute cartoon dachshund puppy, a very short soft yip. Duration: 0.3 seconds. |
| 10 | Jump or effort (Boba) | `assets/pets/boba/boba-voice-jump.mp3` | 0.3 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A tiny high squeak of effort from a small cute cartoon bunny, very short. Duration: 0.3 seconds. |
| 11 | Happy (Choco) | `assets/pets/choco/choco-voice-happy.mp3` | 0.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A small cute cartoon dachshund puppy giving two happy little barks, joyful and sweet. Duration: 0.8 seconds. |
| 11 | Happy (Boba) | `assets/pets/boba/boba-voice-happy.mp3` | 0.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A small cute cartoon bunny giving happy little squeaks, delighted and sweet. Duration: 0.8 seconds. |
| 12 | Hurt or stung (Choco) | `assets/pets/choco/choco-voice-hurt.mp3` | 0.4 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A small cute cartoon puppy's short surprised yelp, soft and not distressing. Duration: 0.4 seconds. |
| 12 | Hurt or stung (Boba) | `assets/pets/boba/boba-voice-hurt.mp3` | 0.4 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A small cute cartoon bunny's short surprised squeak, soft and not distressing. Duration: 0.4 seconds. |
| 13 | Falling or game over (Choco) | `assets/pets/choco/choco-voice-fall.mp3` | 1 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A small cute cartoon puppy's falling "aww" whine that drops in pitch, sad but funny. Duration: 1 second. |
| 13 | Falling or game over (Boba) | `assets/pets/boba/boba-voice-fall.mp3` | 1 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A small cute cartoon bunny's falling squeak that drops in pitch, sad but funny. Duration: 1 second. |

## Skills and ultimates

| # | Item | Path | Seconds | Prompt |
|---|---|---|---|---|
| 14 | Pawquake: cast | `assets/pets/choco/choco-skill-pawquake-cast.mp3` | 0.3 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A quick rising wind-up before a stomp, cartoon and punchy. Duration: 0.3 seconds. |
| 14 | Pawquake: burst | `assets/pets/choco/choco-skill-pawquake-burst.mp3` | 0.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A small playful ground-shaking paw stomp with cracking pieces and a soft shockwave, more cute than powerful. Duration: 0.8 seconds. |
| 15 | Carrot: pop in | `assets/pets/boba/boba-skill-carrot-pop.mp3` | 0.3 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A crisp cheerful pop with a crunchy carrot snap, a carrot appearing by magic. Duration: 0.3 seconds. |
| 16 | Carrot: shake and drop | `assets/pets/boba/boba-skill-carrot-drop.mp3` | 0.6 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A wobbly shake, then a soft falling whistle as a carrot drops away. Duration: 0.6 seconds. |
| 17 | Skill failed, no mana | `assets/sfx/skill-no-mana.mp3` | 0.3 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft empty fizzle with two gentle low notes, "not yet", not an error buzz. Duration: 0.3 seconds. |
| 18 | Ultimate ready | `assets/sfx/ultimate-ready.mp3` | 1 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A rising magical shimmer ending in a bright triumphant chime, exciting and warm. Duration: 1 second. |
| 19 | Boba's rocket: start | `assets/pets/boba/boba-ultimate-rocket-start.mp3` | 0.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A cute toy rocket igniting with a cheerful fizzing whoosh, not realistic or loud. Duration: 0.8 seconds. |
| 19 | Boba's rocket: loop | `assets/pets/boba/boba-ultimate-rocket-loop.ogg` | 2 (loop) | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, no music, no speech, no background noise, seamless loop, steady level from start to end, no fade in or fade out. A small toy rocket's steady fizzing, soft and bubbly. Duration: 2 seconds. |
| 20 | Choco's ultimate: start | `assets/pets/choco/choco-ultimate-start.mp3` | 0.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A big soft gust of magical wind swelling upward with sparkles. Duration: 0.8 seconds. |
| 20 | Choco's ultimate: each use | `assets/pets/choco/choco-ultimate-use.mp3` | 0.4 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A very quick airy whoosh upward, a puff of wind carrying a small pet. Duration: 0.4 seconds. |
| 21 | Ultimate ends | `assets/sfx/ultimate-end.mp3` | 0.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. Magic winding down, a falling shimmer that fades gently. Duration: 0.8 seconds. |

## Platforms: `assets/world/the-sprout-trail/platform/`

These use the art's own names, so the leaf is `platform-temporary`. The wall pusher's are shortened from its art's `platform-pusher-blocker`.

| # | Item | File | Seconds | Prompt |
|---|---|---|---|---|
| 22 | Mushroom bounce | `platform-bouncy-bounce.mp3` | 0.4 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A squishy rubbery mushroom bounce, a big happy boing rising in pitch. Duration: 0.4 seconds. |
| 23 | Leaf: rustle | `platform-temporary-rustle.mp3` | 0.4 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A short soft rustle of one large leaf. Duration: 0.4 seconds. |
| 24 | Leaf: collapse | `platform-temporary-collapse.mp3` | 0.6 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A leaf tearing softly and fluttering away. Duration: 0.6 seconds. |
| 25 | Falling platform: shake | `platform-falling-shake.mp3` | 0.6 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A small wooden rattle with light creaking, a warning, cute rather than tense. Duration: 0.6 seconds. |
| 26 | Falling platform: drop | `platform-falling-drop.mp3` | 0.6 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft falling whistle with a light wooden tumble. Duration: 0.6 seconds. |
| 27 | Fading platform: out | `platform-fading-out.mp3` | 0.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft descending magical shimmer, something gently disappearing. Duration: 0.5 seconds. |
| 27 | Fading platform: in | `platform-fading-in.mp3` | 0.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft ascending magical shimmer, something gently appearing. Duration: 0.5 seconds. |
| 28 | Collapse wave | `platform-collapse-rumble.mp3` | 1.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A low soft cartoon rumble with small wooden creaks, platforms sinking, not scary. Duration: 1.5 seconds. |
| 29 | Side anchor: rustle | `platform-side-anchor-rustle.mp3` | 0.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A small branch bending with leaves rustling, soft and natural. Duration: 0.5 seconds. |
| 30 | Side anchor: nothing here | `platform-side-anchor-nothing.mp3` | 0.4 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A tiny comic "nope": one small leaf shake and a soft falling note. Duration: 0.4 seconds. |
| 31 | Wall pusher: out | `platform-pusher-out.mp3` | 0.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft wooden slide outward ending in a padded thud. Duration: 0.5 seconds. |
| 31 | Wall pusher: back | `platform-pusher-back.mp3` | 0.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft wooden slide back in, lighter than the push out. Duration: 0.5 seconds. |

## Pickups and rewards: `assets/sfx/`

| # | Item | File | Seconds | Prompt |
|---|---|---|---|---|
| 32 | Treat collected | `item-treat.mp3` | 0.2 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A tiny crisp bubbly pop with a bright sparkle, very satisfying, pleasant to hear hundreds of times. Duration: 0.2 seconds. |
| 33 | Mana collected | `item-mana.mp3` | 0.3 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft liquid bloop with a light magical chime, a little potion being collected. Duration: 0.3 seconds. |
| 34 | Ultimate orb collected | `item-ultimate-orb.mp3` | 0.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A warm glowing rising chime, a magic orb absorbed. Duration: 0.5 seconds. |
| 35 | Double jump charging | `double-jump-charging.mp3` | 0.2 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. One very quiet soft tick with a small sparkle, subtle and quick. Duration: 0.2 seconds. |
| 36 | +1 JUMP gained | `double-jump-gained.mp3` | 0.6 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A cheerful three-note rising chime, "level up" but tiny. Duration: 0.6 seconds. |
| 37 | Big jump reward | `reward-big-jump.mp3` | 0.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A bright rising marimba flourish with sparkles, proud and joyful. Duration: 0.8 seconds. |
| 38 | Combo tick (one sound; the game raises the pitch) | `combo-tick.mp3` | 0.15 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. One clean soft marimba note, short and round, easy to raise in pitch. Duration: 0.15 seconds. |
| 39 | Combo ended | `combo-end.mp3` | 0.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft two-note falling chime, gentle and not punishing. Duration: 0.5 seconds. |
| 40 | Aura levels up: min | `aura-min.mp3` | 0.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft warm shimmer swelling up, small magical energy. Duration: 0.8 seconds. |
| 40 | Aura levels up: mid | `aura-mid.mp3` | 0.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A brighter fuller shimmer swelling up, growing magical energy. Duration: 0.8 seconds. |
| 40 | Aura levels up: max | `aura-max.mp3` | 0.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A big sparkling radiant swell with a chime on top, full magical energy, still soft. Duration: 0.8 seconds. |
| 41 | Skip reward | `reward-skip.mp3` | 0.4 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A quick bright coin-like sparkle, cute rather than metallic. Duration: 0.4 seconds. |

## Skip rewards: `assets/sfx/`

The banner shows for about 1.9 s, so these should finish within it. A new reward can replace a running one.

| # | Item | File | Seconds | Prompt |
|---|---|---|---|---|
| 42 | DOUBLE SKIP! | `skip-double.mp3` | 0.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A short cheerful two-note marimba and chime hit, encouraging, "nice!". Duration: 0.8 seconds. |
| 43 | TRIPLE SKIP! | `skip-triple.mp3` | 1 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A rising three-note marimba and bells flourish, excited, "great!". Duration: 1 second. |
| 44 | SUPER SKIP! | `skip-super.mp3` | 1.2 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A fast rising run on marimba and bells ending in a bright sparkling hit, thrilling. Duration: 1.2 seconds. |
| 45 | POWER SURGE! | `skip-power-surge.mp3` | 1.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A surging magical energy rise ending in a big warm chime and sparkles, powerful but still cute. Duration: 1.5 seconds. |
| 46 | MOMENTUM BURST! | `skip-momentum-burst.mp3` | 1.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A big whoosh rising into a triumphant burst of bells, sparkles and a soft cymbal shimmer, the most exciting sound in the game. Duration: 1.8 seconds. |
| 47 | Skip lightning, on a landing of +5 floors or more | `skip-lightning.mp3` | 1.2 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise. A hugely satisfying cartoon lightning strike that hits instantly with no wind-up: a crisp electric zap-crack and a punchy, rounded low thump in the very first moment, then a bright cascade of sparkling bells and crackling electric sparkles quickly fading out. Powerful and rewarding, like a jackpot, but playful and not realistic, no harsh noise, no scary thunder. Duration: 1.2 seconds. |

## Dangers: `assets/world/the-sprout-trail/ambient/`

These sit next to `punisher.png` and `ambient-bee.png`. The storm's warning lasts 1.5 s in the game.

| # | Item | File | Seconds | Prompt |
|---|---|---|---|---|
| 48 | Storm: warning | `punisher-warn.mp3` | 1.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A grumpy little cartoon storm cloud growling softly, a low round rumble that builds. Duration: 1.5 seconds. |
| 49 | Storm: strike | `punisher-strike.mp3` | 1 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A small comic lightning crackle with a soft puff, not a loud thunderclap. Duration: 1 second. |
| 50 | Storm: rain | `punisher-rain-loop.ogg` | 3 (loop) | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, no music, no speech, no background noise, seamless loop, steady level from start to end, no fade in or fade out. Light soft pattering rain, gentle and cartoony. Duration: 3 seconds. |
| 51 | Bees: buzz | `ambient-bee-buzz-loop.ogg` | 2 (loop) | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, no music, no speech, no background noise, seamless loop, steady level from start to end, no fade in or fade out. A small comic angry bee buzz, rounded and funny, not unpleasant. Duration: 2 seconds. |
| 52 | Bee sting | `ambient-bee-sting.mp3` | 0.3 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A tiny comic "zip" poke, quick and funny, not painful. Duration: 0.3 seconds. |
| 53 | Bees flee | `ambient-bee-flee.mp3` | 0.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A comic buzz zooming away and fading quickly. Duration: 0.8 seconds. |

## Run flow

| # | Item | Path | Seconds | Prompt |
|---|---|---|---|---|
| 54 | Run start | `assets/sfx/run-start.mp3` | 0.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A bright short upward flourish on marimba, "let's go!", welcoming. Duration: 0.8 seconds. |
| 55 | New stage | `assets/sfx/run-stage.mp3` | 1.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A warm magical chime rising into a soft sparkling swell, reaching somewhere new. Duration: 1.5 seconds. |
| 56 | Fall or game over | `assets/sfx/run-game-over.mp3` | 1.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft comic falling slide whistle ending in a gentle plop, playful, makes you want to retry. Duration: 1.5 seconds. |
| 57 | Score count-up | `assets/sfx/run-count-tick.mp3` | 0.05 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. An extremely short soft wooden tick, for fast repeating. Duration: 0.05 seconds. |
| 58 | NEW BEST | `assets/sfx/run-new-best.mp3` | 2 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A joyful short fanfare on bells and marimba with sparkles, proud and celebratory. Duration: 2 seconds. |
| 59 | Near miss | `assets/sfx/run-near-miss.mp3` | 0.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft hopeful two-note rise, "so close!", encouraging. Duration: 0.8 seconds. |
| 60 | Retry | `assets/sfx/run-retry.mp3` | 0.4 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A quick eager upward pop with a little chime, ready to go again. Duration: 0.4 seconds. |
| 61 | Atlas found | `assets/world/the-sprout-trail/ambient/atlas-found.mp3` | 2.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A wondrous rising harp and bells swell ending in a warm radiant chime, a magical discovery. Duration: 2.5 seconds. |
| 62 | Book opening | `assets/world/the-sprout-trail/ambient/atlas-open.mp3` | 1 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. An old storybook opening, soft paper and a gentle magical shimmer. Duration: 1 second. |
| 63 | Book closing | `assets/world/the-sprout-trail/ambient/atlas-close.mp3` | 0.8 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A storybook closing softly with a padded thump. Duration: 0.8 seconds. |

## Store

| # | Item | Path | Seconds | Prompt |
|---|---|---|---|---|
| 64 | Stall opens | `assets/world/the-sprout-trail/platform/platform-store-open.mp3` | 0.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A small wooden shop stall opening with a tiny welcoming bell. Duration: 0.5 seconds. |
| 65 | Purchase | `assets/sfx/store-buy.mp3` | 0.5 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A cute little cash jingle made of small bells and a soft pop, happy. Duration: 0.5 seconds. |
| 66 | Can't buy | `assets/sfx/store-denied.mp3` | 0.3 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft low wooden double knock, gentle "no", not a buzzer. Duration: 0.3 seconds. |

## Menus and UI: `assets/sfx/`

| # | Item | File | Seconds | Prompt |
|---|---|---|---|---|
| 67 | Button tap | `ui-tap.mp3` | 0.1 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft rounded button pop, tiny and tactile, like pressing a toy button. Duration: 0.1 seconds. |
| 68 | Back or close | `ui-close.mp3` | 0.15 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft lower-pitched pop, slightly falling. Duration: 0.15 seconds. |
| 69 | Pet or world selected | `ui-select.mp3` | 0.3 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A bright friendly two-note pluck, confirming a choice. Duration: 0.3 seconds. |
| 70 | Locked item | `ui-locked.mp3` | 0.25 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A small soft wooden knock with a tiny padlock click. Duration: 0.25 seconds. |
| 71 | Pause | `ui-pause.mp3` | 0.2 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft falling two-note pluck. Duration: 0.2 seconds. |
| 72 | Resume | `ui-resume.mp3` | 0.2 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft rising two-note pluck. Duration: 0.2 seconds. |
| 73 | Tab switch | `ui-tab.mp3` | 0.1 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A very light paper flick with a soft tap. Duration: 0.1 seconds. |
| 74 | Tip bubble | `ui-tip.mp3` | 0.3 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A friendly tiny bubble pop with one soft chime, gets attention gently. Duration: 0.3 seconds. |
| 75 | Warning bubble | `ui-warning.mp3` | 0.4 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. Two soft mid-pitched plucks, attentive but not alarming. Duration: 0.4 seconds. |
| 76 | Message pop-up | `ui-message.mp3` | 0.2 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A small cute bubble pop, a speech bubble appearing. Duration: 0.2 seconds. |
| 77 | Saved | `ui-saved.mp3` | 0.3 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft pleasant single chime, done. Duration: 0.3 seconds. |
| 77 | Error | `ui-error.mp3` | 0.3 | Cute cozy mobile game sound effect, soft rounded toy-like tone, warm and playful, clean and polished, single isolated sound, no music, no speech, no background noise, no reverb tail. A soft low muted pluck, gentle "try again". Duration: 0.3 seconds. |

## Ambient loops: `assets/world/the-sprout-trail/ambient/`

These use the same stage names as the backgrounds. The `starting` stage can reuse the lower canopy sound, or add `ambience-starting-loop.ogg` for its own.

| # | Item | File | Seconds | Prompt |
|---|---|---|---|---|
| 78 | Forest or lower canopy | `ambience-lower-loop.ogg` | 30–60 (loop) | Cozy pastel fantasy forest game ambience, soft and calm, sits quietly under gameplay, no music, no speech, seamless loop, steady level with no fade. Gentle birdsong, light breeze through leaves, distant soft insects. Duration: 30–60 seconds. |
| 79 | High canopy | `ambience-mid-loop.ogg` | 30–60 (loop) | Cozy pastel fantasy forest game ambience, soft and calm, sits quietly under gameplay, no music, no speech, seamless loop, steady level with no fade. Higher in a giant tree: leaves rustling, fewer birds, a soft breeze. Duration: 30–60 seconds. |
| 80 | Cloudline | `ambience-higher-loop.ogg` | 30–60 (loop) | Cozy pastel fantasy forest game ambience, soft and calm, sits quietly under gameplay, no music, no speech, seamless loop, steady level with no fade. Among the clouds: airy soft wind, faint high bird calls, a light magical shimmer. Duration: 30–60 seconds. |
| 81 | Peak | `ambience-peak-loop.ogg` | 30–60 (loop) | Cozy pastel fantasy forest game ambience, soft and calm, sits quietly under gameplay, no music, no speech, seamless loop, steady level with no fade. The very top: wide calm wind, soft sparkling chimes, peaceful and wondrous. Duration: 30–60 seconds. |

## Music

For one climb theme per stage, use `music-lower-loop.ogg`, `music-mid-loop.ogg` and so on.

| # | Item | Path | Seconds | Prompt |
|---|---|---|---|---|
| 82 | Home and menu theme | `assets/music/music-home-loop.ogg` | 60–90 (loop) | Cozy whimsical instrumental for a cute mobile game menu: ukulele, marimba, soft flute, gentle plucks, warm and welcoming, around 90 BPM, seamless loop, no vocals. Duration: 60–90 seconds. |
| 83 | Climb theme | `assets/world/the-sprout-trail/music/music-climb-loop.ogg` | 90–180 (loop) | Bouncy cheerful instrumental for a cute climbing game: ukulele, marimba, pizzicato strings, light percussion, hopeful and motivating, not distracting, around 110 BPM, seamless loop, no vocals. Duration: 90–180 seconds. |
| 84 | Game-over sting | `assets/music/music-game-over.mp3` | 2–3 | Short gentle playful sting: marimba and soft flute falling, a warm little "aww" with a hopeful last note, makes you want to try again, no vocals. Duration: 2–3 seconds. |
| 85 | Atlas-found or NEW BEST sting | `assets/music/music-celebration.mp3` | 3–5 | Short joyful sting: bells, marimba and bright strings rising to a happy finish, proud and magical, no vocals. Duration: 3–5 seconds. |
