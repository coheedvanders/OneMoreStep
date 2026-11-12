# Custom climbs: plan (2026-11-12)

**Status: Recommended.** The owner asked for player-made worlds; this is the agreed reshaping
of that ask, not yet approved to build. To start **after the Play launch**. Each phase is its
own milestone in `DEVELOPMENT_PLAN.md`, built and tested one at a time. The API side:
[`CUSTOM_CLIMBS_API.md`](CUSTOM_CLIMBS_API.md).

## What it is

Players make their own **climbs** in an existing world (The Sprout Trail first) and publish
them. Others find them by name, link or QR, pay a small entry fee, play as often as they like,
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

## Decisions still open (needed before building)

1. **Audience (blocks everything public).** The game is for all ages, under 13 included, with no age screen (GAME_DESIGN §13b), so Google's Families rules and COPPA apply to content made by players and seen by strangers. Choose:
   - **A. Child-safe for everyone:** preset text only, generated or filtered names, every new climb checked before it is public (the owner's review in the admin app, or a trust step).
   - **B. Age screen:** creating and publishing only for players 13 and over. Changes the audience decision and the ad setup.
   Either way: a legal check, then the privacy policy, terms and Play's Data safety form updated.
2. **Where the 25-treat entry goes:** removed from the game (a treat sink), or split (for example 10 to the creator, 15 removed). A share to creators needs the server wallet (Phase 1) and counts as a transfer between players.
3. **Helping new climbs get played:** one free entry a day, or free while a climb has fewer than 5 ratings, or neither.
4. **Text objects** in player climbs: none (recommended), or preset phrases only.
5. **Limits:** floors per climb (recommended 50–500), climbs per creator (recommended 3 published at once), name length and rules.
6. **Custom endless climbs:** recommended not in the first version (atlas only, so "cleared" has a meaning).
7. **Private climbs:** does a pass holder also pay 25 (recommended: no)? Can the owner remove a player's access? (More API questions at the end of [`CUSTOM_CLIMBS_API.md`](CUSTOM_CLIMBS_API.md).)

## Phases

### Phase 0: measure the treat economy (small; can start during the production rollout)
- Add treats earned and spent to each submitted run (game + API field), and the daily gift.
- After 2–4 weeks: treats per run and per day for casual, regular and skilled players. Confirm or change 1,500 and 25.
- Done when: a report from real players, and the two prices confirmed by the owner.

### Phase 1: the treat wallet on the server (API + game)
Today the balance lives only on the device (`:treats`), so anyone could edit it. Paying for a climb or an entry needs the server to hold the balance.
- API: a wallet per player; earn and spend events; each run's earnings capped by what its climb can give (its treats plus skip rewards); the daily gift once a day by the server's date.
- Game: the device keeps a copy for offline play and the shop; earn and spend events queue like runs and sync; custom-climb purchases need the network and the server's yes.
- Moving existing players over: their device balance imported once, with a cap (to set).
- Delete my data removes the wallet.
- Done when: balances survive a reinstall with the same guest, an edited save can't raise the server balance, offline play still works, unit and API tests pass.

### Phase 2: custom climbs in the API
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
The World Builder stays the owner's desktop tool. Players get a simpler maker built on the same shared generator and placement rules.
- Pick the base world, then a stage table (floors per stage, from the world's own platform and danger lists), Generate, Generate again for a new layout, regenerate a floor range.
- Test-play from any floor (the existing test-play, no cheats counted).
- Simple edits by touch, a later step if needed: remove or move a platform, place a treat.
- Drafts saved on the device; Create pays 1,500 and uploads; then the creator plays it for real to publish.
- Done when: a climb made, test-played, created, cleared and published on the phone.

### Phase 4: finding and playing custom climbs
- World selection gets a **Custom** card: search by name, lists (top rated, most cleared, new), the player's own climbs.
- A climb's page: name, creator, base world, floors, clears, rating, reactions, its leaderboard, ENTER (25) or PLAY (already entered), and a pin to favourite it.
- Private climbs: opened by their link or QR, then the pass (a QR can carry both); the owner's page shows the pass with REGENERATE and a public/private switch.
- Favourites first on the Custom card.
- Share: the existing Share button's sheet with a link; a QR shown on the climb's page. Links open the app at the climb (Android App Links, which needs `assetlinks.json` on the owner's domain).
- Playing: `ClimbScene` loads the climb from the API (kept on the device after the first load), atlas rules: reaching the top is a clear.
- Done when: found by name, link and QR on the phone; entry charged once; unlimited retries; a clear counted on the board.

### Phase 5: reactions and ratings
- After a clear: rate 1–5 and pick a reaction (emotes and lore phrases such as a line from Baggus or Joji; the list is the owner's to write).
- The climb's page shows the counts of each reaction and the average rating (from 5 ratings).
- Done when: on the phone and by API test.

### Phase 6: safety and release
- The audience decision applied (open decision 1).
- Reports and the admin app's Climbs tab in use; the owner's review flow for new climbs if option A.
- Privacy policy, terms and Play's Data safety form updated; legal check done.
- Done when: the owner signs it off for production.

### Later, only if wanted
- QR treat gifts between players in person, with a daily cap.
- A creator's share of entries (open decision 2).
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
