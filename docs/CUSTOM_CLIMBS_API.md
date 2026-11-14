# Custom climbs: API design draft (2026-11-12)

**Status: Recommended draft**, for the `OneMoreStep_API` project to review and decide. The
feature and its phases: [`CUSTOM_CLIMBS_PLAN.md`](CUSTOM_CLIMBS_PLAN.md). Nothing here is built.
Route names, which service holds what, and storage are proposals; the API session owns them.

## Conventions (the same as today's API)

- Routes under `/v1/`; the player in the path (`/v1/users/{userId}/…`) and the device ID sent
  with each call, checked as now (`DEVICE_MISMATCH`, `USER_NOT_FOUND`, `DELETION_PENDING`).
- Bodies `…DTO`, answers `ResponseBaseModelOf…Model`; errors as 4xx with an `errorCode`.
- Lists: `pageSize` (1–100) and an opaque `cursor`, answered with `entries` and `nextCursor`
  (null on the last page).
- 429 with `Retry-After` for limits; cached reads may lag about 30 s, which is not an error.
- Text from players passes the existing word filter; links refused, as for messages.
- The game's clients are generated from the API (`shared/src/services/`), never hand-edited.

**Where it lives:** the wallet and custom climbs in the **Operation API** (owner, 2026-11-12;
beside runs and leaderboards, which they use); the admin routes in the admin service. The
recovery code's place is Open (registration and device claims are in the Guest API today).

**Known limits to change:** the API refuses bodies over 16 KB (`RequestSizeMiddleware`), so
climb uploads need a larger limit on their routes only, or a smaller climb. The Operation API's
AWS role allows only `GetItem`, `Query` and `PutItem` on the operation table; the wallet needs
updates and transactions (the owner changes the role).

## Data

| Record | Fields (main ones) | Notes |
|---|---|---|
| **Wallet** | `userId`, `balance`, `importedAt`, `updatedAt` | One per player. Never below 0. |
| **WalletEvent** | `eventId` (from the game, for safe retries), `userId`, `kind` (`run`, `gift`, `shop`, `create`, `entry`, `refund`, `import`, `admin`), `amount` (+/−), `refId` (run, climb), `at` | Append-only; the balance is their sum. A repeated `eventId` changes nothing. |
| **CustomClimb** | `climbId` (`u-` + random), `ownerId`, `baseWorldId`, `name`, `nameKey` (lowercased, for uniqueness and search), `visibility` (`public` / `private`), `state` (`draft`, `awaitingClear`, `published`, `hidden`, `removed`), `currentVersion`, `createdAt`, `lastPlayedAt` | The id doubles as the leaderboard's `worldId`. |
| **ClimbVersion** | `climbId`, `version`, `climb` (the JSON in `shared/src/levels/climb.ts` format), `floors`, `treatMax` (treats in it + skip-reward bound), `checkedAt`, `clearedByOwnerAt` | Only a version the owner cleared can be published. |
| **ClimbPass** | the `Pass` on the climb itself | Private climbs only. Regenerating replaces it. Stored as is (built 2026-11-12): it opens only this climb, tries are limited, and the owner sees it again. |
| **ClimbAccess** | `climbId`, `userId`, `via` (`owner`, `entry`, `pass`), `paid`, `at` | Unlimited attempts once present. Kept when the climb changes version or visibility. |
| **ClimbRating** | `climbId`, `userId`, `stars` 1–5, `reactionId` (optional), created and modified | Built 2026-11-14 (Phase 5): one item holds the stars and the reaction, in the player's partition. Only after a clear of any version, not by the creator; one per player, rating again replaces it. `reactionId` from the list the game ships (`game/content/reactions.json`). |
| **ClimbFavorite** | `userId`, `climbId`, `pinnedAt` | At most 20 per player (temporary limit, owner, 2026-11-12). |
| **ClimbStats** | on the climb itself: `clears`, `ratingsCount`, `ratingsSum`, `reactionCounts` | Kept up to date on each write; lists copy the clears and ratings. |

Leaderboard rows stay in today's leaderboard store, keyed by `worldId` = `climbId`.

## Visibility and passes (owner, 2026-11-12)

- **Public:** in search and lists, found by name, link or QR; entering costs the entry fee (25).
- **Private:** never in search or lists, and not found by name. Reached only by a link or QR
  that carries the climb, plus its **pass**. The owner always enters free.
- **The pass:** a code the API generates (6 characters from an unambiguous set, such as
  `K7P-2QX`), not typed by the owner, so it can't hold a name, phone number or rude word. The
  owner sees it on their climb's page and can **regenerate** it; the old one stops working for
  new players. Players who already got in keep their access.
- A pass attempt is rate-limited per player and per climb (for example 10 a hour) so codes
  can't be guessed; stored as is (built 2026-11-12), so the owner can always see it.
- **Open:** whether a pass holder also pays the 25 (recommended: no, a private climb is for
  friends), and whether the owner can remove a player's access.
- Changing visibility: public to private hides it from lists at once, existing access kept;
  private to public needs the published state (the owner's clear) and, under audience option
  A, the owner's review.
- A private climb is never marked inactive or hidden for 30 days unplayed (it isn't listed).
- Its leaderboard and its page are readable only by players with access.

## Routes

### Wallet (Phase 1)

| Route | What it does | Errors |
|---|---|---|
| `GET /v1/users/{userId}/wallet` | Balance, whether imported, whether today's gift was taken. | — |
| `POST /v1/users/{userId}/wallet/import` | Once per player: the device's balance before the wallet, up to the cap (5,000, temporary); a raised cap tops up. | — |
| `POST /v1/users/{userId}/wallet/events` | Up to 25 `climb` (earned, spent, floor) and `gift` events; earnings capped at 50 + 2 per floor (temporary), never below 0, a repeated event changes nothing. | outcomes per event, `GIFT_ALREADY_TAKEN` |
| Daily gift | A `gift` event from the game, credited once per UTC day (owner, 2026-11-12, while real ads aren't live); AdMob's server-side verification later. | — |

**Built (2026-11-12, Milestone 9z34):** the API's `api-contract.md` "Treat wallet" is the contract now; this table summarises it.

Spends for creating and entering are made by the climb routes below in one step with their
action, so a failure never takes treats without giving the thing.

### Custom climbs (Phases 2–4)

| Route | What it does | Errors |
|---|---|---|
| `POST /v1/users/{userId}/climbs` | Create: `name`, `baseWorldId`, `visibility`, `climb` JSON. Checks the schema, the finishability checker, size and limits, then takes **1,500** treats. State `awaitingClear`. Needs the terms, and the player's Atlas board entry for `baseWorldId` (that world's atlas cleared; owner, 2026-11-12). | `ATLAS_NOT_CLEARED`, `NAME_TAKEN`, `NAME_NOT_ALLOWED`, `CLIMB_INVALID` (with the checker's reasons), `CLIMB_TOO_LARGE`, `TOO_MANY_CLIMBS`, `INSUFFICIENT_TREATS`, `TERMS_NOT_ACCEPTED` |
| `PUT /v1/users/{userId}/climbs/{climbId}/version` | A new version (the owner's edit); free (owner, 2026-11-12). Back to `awaitingClear` for that version (and review if public); the old one stays playable until the new one is cleared. The new version gets a fresh board. | `CLIMB_INVALID`, `NOT_OWNER` |
| `PATCH /v1/users/{userId}/climbs/{climbId}` | `name`, `visibility`. | `NAME_TAKEN`, `NAME_NOT_ALLOWED`, `NOT_PUBLISHED` (public before the owner's clear) |
| `POST /v1/users/{userId}/climbs/{climbId}/pass` | Private only: make or regenerate the pass; answers it. | `NOT_PRIVATE`, `NOT_OWNER` |
| `DELETE /v1/users/{userId}/climbs/{climbId}` | The owner removes it. No refunds (owner, 2026-11-12). | `NOT_OWNER` |
| `GET /v1/users/{userId}/climbs` | The player's own climbs, with state, pass and stats. | — |
| `GET /v1/climbs?sort=new|cleared|rated&pageSize&cursor` | Public, published climbs for lists; inactive ones (30 days unplayed) left out. | — |
| `GET /v1/climbs/search?name=&pageSize&cursor` | Public climbs by name (prefix of `nameKey`). | — |
| `GET /v1/climbs/{climbId}?userId=` | A climb's page: name, owner's name and picture, base world, floors, stats, average rating (from 5), reaction counts, and the player's own access, rating, reaction and favourite. Private: only with access, else 404. | `CLIMB_NOT_FOUND` |
| `GET /v1/climbs/{climbId}/versions/{version}` | The climb JSON for playing (cacheable; versions never change). Needs access. | `NO_ACCESS` |
| `POST /v1/users/{userId}/climbs/{climbId}/enter` | Public: takes **25** treats once (removed from the game, owner, 2026-11-12), or uses the player's **one free entry a day** (owner, 2026-11-12), and gives access. Private: needs `pass`. The owner and players with access get a 200 with nothing taken. | `INSUFFICIENT_TREATS`, `PASS_REQUIRED`, `PASS_WRONG`, `CLIMB_NOT_FOUND`, 429 |
| `PUT /v1/users/{userId}/climbs/{climbId}/rating` | `stars` 1–5 and `reactionId` (or none), one call (built 2026-11-14). | `NOT_CLEARED`, `OWN_CLIMB`, `REACTION_UNKNOWN`, `CLIMB_NOT_FOUND` |
| `PUT` / `DELETE /v1/users/{userId}/favorites/{climbId}` | Pin or unpin. | `TOO_MANY_FAVORITES`, `NO_ACCESS` |
| `GET /v1/users/{userId}/favorites` | Pinned climbs (ones the player lost access to show as gone). | — |

### Runs and boards on custom climbs

- `POST /v1/runs/completed` as today, with `worldId` = `climbId`, `worldType` `custom`, and
  `climbVersion`. Accepted only with access. A clear (the top reached) adds the player to
  `clears` once, and sets `clearedByOwnerAt` when it is the owner's on the pending version, which
  publishes it (or sends it to review under option A).
- `GET /v1/leaderboards/atlas?worldId={climbId}` as today: fastest clear. Private: access only.
- `lastPlayedAt` updated on each run, for the 30-day rule.

### Reports and admin (Phase 6)

- `POST /v1/users/{userId}/reports` gains `targetType: climbName` (and later `climb`), as for
  names and messages.
- Admin: list climbs waiting for review (option A), hide, restore, rename, remove, refund
  entries; wallet look-up and adjustment (`admin` events, with the audit trail).
- A hidden climb: its page 404 for everyone but the owner (told why); entries refunded.

### Delete my data

Removes the wallet and its events, the player's ratings (with their reactions; the climbs' anonymous counts stay), favourites and access. Their
climbs are removed, with no refunds (owner, 2026-11-12). Their recovery code stops working.

## Limits (starting values, owner, 2026-11-12; temporary, in config)

Climb JSON 300 KB; 50–500 floors; 3 climbs per player at once; name 3–24 characters; 20
favourites; 10 pass attempts an hour per player; create 5 a day; entries and reactions within
the existing per-player limits.

## Testing

As Milestone 9z28: every route on dev with throwaway guests, the error codes above, retries with
the same `eventId`, two devices racing for the last treats, a wrong pass ten times, visibility
switched both ways with access kept, a clear publishing a version, delete my data.

## Open (for the owner and the API)

Decided (owner, 2026-11-12): a pass holder enters free; an owner can't remove a player's
access; editing is free and a new version gets a fresh board (so the board's `worldId` is per
version, for example `<climbId>-v<n>`: the API's choice); the starting limits above.

Also decided (owner, 2026-11-12): deleting a climb, or its creator deleting their data, removes
the climb with **no refunds** (a moderation hide still refunds); the import cap is set after
Phase 0; the recovery code (below) lives in the Guest API.

Still the API's choice: the storage and which service holds what beyond the above.

## Recovery code (Phase 1, Guest API; owner, 2026-11-12)

- One per player, made by the server: 8 characters from an unambiguous set (no 0/O, 1/I/l),
  shown `XXXX-XXXX`, stored hashed (looked up by its hash, so it must be unique).
- Shown to its player any time (Profile); a new code replaces it, and the old one stops working.
- Recovering on another device moves the guest there (the device claim changes); the old device
  then gets `DEVICE_MISMATCH` and stops sending, as today.
- 5 tries an hour per IP and per device (temporary); a wrong code answers only that it didn't
  match. Delete my data ends the code with the account.
- The server keeps only a keyed hash, so it can't show a code again: the game keeps a copy on
  the device (and the Android native copy) when a code is made or used, and Profile shows that.
  A lost copy means NEW CODE (owner, 2026-11-12).
- Every player gets one: the game asks for it in the background right after registering.
  Profile has a RECOVERY CODE section (the code, NEW CODE with a confirm, a "keep it somewhere
  safe" note) and "Have a recovery code?" to recover (owner, 2026-11-12; wording temporary).
- Recovering on a device that already made a fresh guest deletes that fresh guest (queued, as
  delete my data); runs still waiting on the device are sent as the recovered player (owner,
  2026-11-12).
- Route names are the API's to propose (for example `GET`/`POST /v1/users/{userId}/recovery-code`
  and `POST /v1/users/recover`).
