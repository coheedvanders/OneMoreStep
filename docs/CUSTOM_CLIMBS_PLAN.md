# Custom climbs: plan (2026-11-12)

**Status: Recommended.** The owner asked for player-made worlds; this is the agreed reshaping
of that ask, not yet approved to build. To start **after the Play launch**. Each phase is its
own milestone in `DEVELOPMENT_PLAN.md`, built and tested one at a time. The API side:
[`CUSTOM_CLIMBS_API.md`](CUSTOM_CLIMBS_API.md).

## What it is

Players make their own **climbs** in an existing world (The Sprout Trail first) and publish
them. Others find them by name or link, pay a small entry fee, play as often as they like,
rate them, react with preset lore phrases and race a leaderboard for each climb.

"Custom world" means a custom climb: a world is art (backgrounds, platforms, music, measured
sizes) and players can't upload art (no uploads, owner, 2026-11-04).

## Decided with the owner (2026-11-12)

| Item | Decision |
|---|---|
| Custom world = a custom climb in an existing world | Agreed |
| Creating costs **1,500 treats** | Agreed as the starting price; to confirm with real earning data (Phase 0) |
| The creator must **clear their own climb** before it goes public, besides the automatic finishability check | Agreed |
| **No 100-treats-a-day upkeep.** A climb nobody plays for 30 days is hidden from discovery (link and name still work), never deleted | Agreed (replaces the daily upkeep) |
| **Treat trading left out of the first version.** Later, if at all: QR only (in person), with a daily cap, never by username | Agreed |
| **Entering costs 25 treats**, then unlimited attempts | Agreed |
| Reactions are **preset only** (emotes and lore phrases), no typed text | Agreed |
| Rating: one per player, **only after clearing**, average shown from 5 ratings | Agreed |
| Daily treat gift stays **+10** | Agreed (owner, 2026-11-12: "keep it 10 for now") |
| **Visibility:** the owner sets public or private. Private climbs aren't listed or searchable and need a **pass**; the owner always enters free | Owner, 2026-11-12. Recommended: the pass is a code the game generates (not typed), the owner can regenerate it, players already in keep access |
| **Favourites:** players pin climbs, shown first on the Custom card | Owner, 2026-11-12. Recommended: up to 20 |
| **Audience: safe for all ages** (option A): no age screen; the game's all-ages setup and child-directed ads stay | Owner, 2026-11-12 |
| **Creating unlocks once the player has cleared the atlas** | Owner, 2026-11-12: **per world**, creating in a world needs that world's atlas cleared. Recommended: playing others' climbs isn't locked. The server checks it from the player's Atlas board entry for that world (kept until deletion), answering `ATLAS_NOT_CLEARED` |
| **Climb names:** typed by the creator, through the word filter and the terms (as usernames), and seen in the owner's review | Owner, 2026-11-12 |
| **Review:** a climb going **public** waits for the owner's review in the admin app; a **private** one goes live after the creator's clear | Owner, 2026-11-12 |
| **Endpoints** for the wallet and custom climbs in the **Operation API** | Owner, 2026-11-12 |
| **Recovery code:** every player gets a unique alphanumeric code that recovers their account permanently if the device loses it; saving it is up to the player (the game shows it, nothing forces a save) | Owner, 2026-11-12. Built first in Phase 1, before the wallet, in the **Guest API**. 8 characters from an unambiguous set (no 0/O, 1/I/l), shown `XXXX-XXXX`, made by the server and stored hashed. Recovering moves the guest to the new device; the old one stops sending (as `DEVICE_MISMATCH`) and still plays offline. Shown in Profile any time; NEW CODE replaces it and the old one stops working. 5 tries an hour per IP and per device (temporary); a wrong code only says it didn't match. Delete my data ends it with the account |

## Decisions still open (needed before building)

1. **Audience:** decided (option A, above). Still before release: the privacy policy, terms and Play's Data safety form updated for player-made climbs.
2. **Entry fee:** decided (owner, 2026-11-14, replacing the removal of 2026-11-12): a public climb **still costs 25 treats** to enter, or the player's one free entry a day, as the API does; none to the creator. Private climbs: free with the pass.
3. **New climbs:** decided (owner, 2026-11-12): **one free entry a day** per player, on any climb. Recommended: by the server's UTC day, not used up on a climb the player already entered or owns.
4. **Text objects:** decided (owner, 2026-11-12): **preset phrases only**, from a fixed list the game ships, stored by id, in three types. The owner asked for a list from the lore; this draft is mine, for the owner's OK:

   | Encouraging | Challenging | Neutral |
   |---|---|---|
   | `enc-01` One more step! | `chl-01` Bet you can't make this one. | `neu-01` Welcome to my climb! |
   | `enc-02` You're nearly there! | `chl-02` Only the bravest pass here. | `neu-02` Halfway up. |
   | `enc-03` Keep climbing, friend! | `chl-03` Mind the leaves. They drop. | `neu-03` Mushrooms ahead. |
   | `enc-04` Even Boba made it this far! | `chl-04` Faster than Boba? Prove it. | `neu-04` Rest stop. |
   | `enc-05` Rest here. Baggus would. | `chl-05` The bees are watching. | `neu-05` The Lands Above, this way. |
   | `enc-06` The Atlas believes in you. | `chl-06` No carrots for slowpokes! | `neu-06` Roru Town is far below. |
   | `enc-07` Nice jump! Keep going! | `chl-07` Not for the timid. | `neu-07` Smells like WoodSun soup. |
   | `enc-08` Higher than last time! | `chl-08` Can you beat my time? | `neu-08` Ask Espi about the unknown. |
   | `enc-09` The tree is cheering for you. | `chl-09` Hold on. It gets harder. | `neu-09` Joji passed by here once. |
   | `enc-10` Breathe. Then jump. | `chl-10` The clouds are restless here. | `neu-10` The top is near. |
5. **Limits:** decided as starting values (owner, 2026-11-12; temporary, in config): 50–500 floors, 3 published climbs per creator at once, names 3–24 characters, 20 favourites, 5 creates a day, 10 pass tries an hour.
6. **Custom endless climbs:** decided (owner, 2026-11-12): **atlas only** in the first version.
7. **Private climbs:** decided (owner, 2026-11-12): a pass holder enters **free**; the creator **can't remove** a player's access (regenerating the pass only stops new players).
8. **Editing a published climb:** decided (owner, 2026-11-12): **free**; the new version needs the creator's clear again (and the owner's review if public), and its **leaderboard starts fresh**.
9. **Deleting a climb or its creator:** decided (owner, 2026-11-12): the climb is removed, **no refunds** for entrants (a climb the owner hides in moderation still refunds, as planned).
10. **Wallet import cap:** decided (owner, 2026-11-12): set **after Phase 0**, from real earning data.

## Phases

### Phase 0: measure the treat economy (counting built 2026-11-12, Milestone 9z32; waits for production data)
- Add treats earned and spent to each submitted run (game + API field), and the daily gift.
- After 2–4 weeks: treats per run and per day for casual, regular and skilled players. Confirm or change 1,500 and 25.
- Done when: a report from real players, and the two prices confirmed by the owner.

### Phase 1: the recovery code, then the treat wallet on the server (API + game)
First the recovery code (owner, 2026-11-12), so a player who loses the device keeps their guest and, with it, their wallet. Built 2026-11-12 (Milestone 9z33), then the wallet (9z34).
Today the balance lives only on the device (`:treats`), so anyone could edit it. Paying for a climb or an entry needs the server to hold the balance.
- API: a wallet per player; earn and spend events; each run's earnings capped by what its climb can give (its treats plus skip rewards); the daily gift once a day by the server's date.
- Game: the device keeps a copy for offline play and the shop; earn and spend events queue like runs and sync; custom-climb purchases need the network and the server's yes.
- Moving existing players over: their device balance imported once, with a cap set from Phase 0's data.
- Delete my data removes the wallet.
- Done when: balances survive a reinstall with the same guest, an edited save can't raise the server balance, offline play still works, unit and API tests pass.

### Phase 2: custom climbs in the API (2a and 2b built 2026-11-12, Milestones 9z35 and 9z36)

Decided (owner, 2026-11-12): **the creator's clear is the proof** a climb can be finished; the server checks format, size, limits and what the base world allows, and the game runs its own checker before upload (no server copy of the jump model). **Built in slices:** 2a private climbs end to end (create, the creator's clear, passes, entering, playing, a board per version, edits, delete); 2b public climbs (the owner's review in the admin app, lists, search, a climb's page, favourites). Ratings, reactions and reports stay in Phases 5 and 6.

Decided for 2b (owner, 2026-11-12): lists **new** and **most cleared** now (top rated with ratings in Phase 5); a climb the owner **rejects goes back to private** (still playable by its creator and pass holders, not listed, the creator told it wasn't approved); **favourites** for any climb the player can open; a public climb unplayed for 30 days leaves the lists and **any run brings it back**.
- Climb storage: the climb JSON (`shared/src/levels/climb.ts` format), size-limited; id `u-<random>` so it never clashes with official worlds; the base world id; a unique, word-filtered name.
- Validation on the server: the schema and the finishability checker from `shared/` (if the API can't run TypeScript, the checker is ported and both are tested on the same climbs).
- States: draft, waiting for the creator's clear, public, hidden (moderation), inactive (30 days unplayed).
- Creating takes 1,500 treats from the wallet; publishing needs a clear submitted by the creator on that exact version.
- Entries: 25 treats, kept per player and climb version family (an edit doesn't charge again); refunded if moderation hides the climb.
- Counts: players who cleared. Ratings (after a clear) and preset reactions by id.
- Leaderboards: the existing per-`worldId` boards with the climb's id (fastest clear).
- Visibility and passes: public or private per climb; a generated pass for private ones, regenerated by the owner, attempts rate-limited; private pages and boards only for players with access.
- Favourites: pin and unpin, per player.
- Reports on a climb's name; the admin app gets a Climbs tab (hide, restore, rename, refund).
- Done when: every route tested on dev with throwaway guests, as in Milestone 9z28.

### Phase 3: the climb maker in the game (touch)

Decided (owner, 2026-11-13): a **CUSTOM CHALLENGE** tile on world selection beside ATLAS and ENDLESS, locked until that world's atlas is found, opening its own screen: back, **CREATE** (the maker) and a card per climb of the player's (title, floors, state and clears; a video sometimes on picking one, the banner at the bottom; Phase 4 adds other players' climbs); the maker sets **floors and treats per stage** (the world's stages; platform and danger types from each stage's own lists), with GENERATE, GENERATE AGAIN and REGENERATE FLOORS; **phrases and touch edits come later**; **3 drafts** on the device; treats collected in a custom climb **count, with a lower cap** than official climbs (temporary value).

The World Builder stays the owner's desktop tool. Players get a simpler maker built on the same shared generator and placement rules.
- Pick the base world, then a stage table (floors per stage, from the world's own platform and danger lists), Generate, Generate again for a new layout, regenerate a floor range.
- Test-play from any floor (the existing test-play, no cheats counted).
- Simple edits by touch, a later step if needed: remove or move a platform, place a treat.
- Drafts saved on the device; Create pays 1,500 and uploads; then the creator plays it for real to publish.
- Done when: a climb made, test-played, created, cleared and published on the phone.
- Built (2026-11-13, Milestone 9z37; committed on dev): everything above except touch edits and phrases, checked locally in the browser and on AWS dev (the creator's clear published by the real Lambda). Left for "done": a climb played to the top on the phone.

### Phase 4: finding and playing custom climbs
- The Custom Challenge screen (Phase 3) gets: search by name, lists (top rated, most cleared, new), the player's own climbs.
- A climb's page: name, creator, base world, floors, clears, rating, reactions, its leaderboard, ENTER (25) or PLAY (already entered), and a pin to favourite it.
- Private climbs: opened by their climb code and pass (owner, 2026-11-14: no QR; links later); the owner's page shows the pass with REGENERATE and a public/private switch.
- Favourites first on the Custom card.
- Share: the existing Share button's sheet with a link (no QR). Links open the app at the climb (Android App Links, which needs `assetlinks.json` on the owner's domain).
- Playing: `ClimbScene` loads the climb from the API (kept on the device after the first load), atlas rules: reaching the top is a clear.
- Done when: found by name and link on the phone; entry charged once; unlimited retries; a clear counted on the board.
- Built (2026-11-14, Milestone 9z38; committed on dev): tabs MINE, NEW, MOST CLEARED and FIND; a climb's page (PLAY, ENTER, the pass, PIN, its board; the creator's code, pass, NEW PASS, public/private); private climbs by climb code and pass; the game over's board; checked locally in the browser and on AWS dev. A private climb's board answers only players with access (API, 2026-11-14; checked on dev). Left: links (`assetlinks.json` on the owner's domain), the phone.

### Phase 5: reactions and ratings
- After a clear: rate 1–5 and pick a reaction (emotes and lore phrases such as a line from Baggus or Joji; the list is the owner's to write).
- The climb's page shows the counts of each reaction and the average rating (from 5 ratings).
- Done when: on the phone and by API test.
- Decided (owner, 2026-11-14, "go now" on the recommended answers): the rating sheet opens on the climb's page after a clear (the screen goes back to that page), and RATE IT stays there; a rating can be changed any time (it replaces the old one); the creator can't rate their own climb; reactions aren't reported (a fixed list); a **TOP RATED** tab now, climbs with 5 ratings or more. The reaction list: 20 (`game/content/reactions.json`, `rx-01`–`rx-20`): five emotes as words (no emote art) and lines from Adventure 1 by Boba, Baggus, Joji, Coral, Espi and Choco (Choco's added at the owner's ask).
- Built (2026-11-14, Milestone 9z39; committed on dev): the API's rating route, `sort=rated`, the climb's rating, counts and the reader's own rating; the game's rating line, reactions, RATE IT sheet and TOP RATED tab. Checked locally in the browser and on AWS dev (API 7a28965). Left: the phone.

### Phase 6: safety and release
- The audience decision applied (open decision 1).
- Reports and the admin app's Climbs tab in use; the owner's review flow for new climbs if option A.
- Privacy policy, terms and Play's Data safety form updated; legal check done.
- Done when: the owner signs it off for production.

### Later, only if wanted
- QR treat gifts between players in person, with a daily cap.
- A creator's share of entries (not in the first version, owner, 2026-11-12).
- "Boost": spend treats to feature a climb for a week.
- Custom endless climbs.

## What is reused

The climb format, generator, placement rules and finishability checker (`shared/src/levels/`), the test-play in `ClimbScene`, the per-world leaderboards and run submission, the word filter, reports, block and the admin app, the Share button (`game/src/rating/rating.ts`).

## Risks

- **Children and strangers:** the main risk; open decision 1 decides the shape of the feature.
- **Cheating the economy:** without the server wallet (Phase 1), prices and fees can be bypassed by editing a save.
- **Empty discovery:** with a fee and few players, new climbs get no plays; open decision 3.
- **Private climbs and safety:** private climbs shared among friends meet fewer strangers, which suits the audience; a pass shared widely makes it public in practice, so it still needs reports.
- **Size:** Phases 1, 2 and 6 are mostly in the separate `OneMoreStep_API` project; the whole feature is several milestones.
