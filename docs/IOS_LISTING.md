# One More Step: App Store listing text (draft)

**Status: Recommended, not Confirmed.** Every wording below is a proposal for the owner to change (plan decision D10 and §7.1). Nothing here is entered anywhere yet; App Store Connect needs an active Apple Developer membership and the app record first. Limits checked by script on 2026-12-12: name and subtitle 30 characters, promotional text 170, keywords 100 (commas, no spaces), description 4000.

Facts used come from `GAME_DESIGN.md` and the store screenshot captions (`tools/ios_store_shots.mjs`): two pets (Choco the dachshund, Boba the bunny), Atlas and Endless modes, Wind and carrot-rocket ultimates, combos and treats, leaderboards, treat gifts, asking for help, reporting, and deleting data. Not claimed anywhere: "no ads", "for kids", offline play, other worlds.

## Name and subtitle (D10, owner to choose)

| | Option A | Option B | Length |
|---|---|---|---|
| Name | One More Step: Atlas | One More Step: Cosy Climb | 20 / 25 |
| Subtitle | Climb with Choco and Boba | A cosy tree-climbing pet game | 25 / 29 |

App Store names are unique: "One More Step" alone may be taken (Apple tells you when the app record is created). The name is what players search, so keep "One More Step" in it.

## Promotional text (124 of 170; can be changed at any time without a new build)

> Take one more step! Climb a giant magic tree with Choco the dachshund or Boba the bunny. Find the Atlas, then climb forever.

## Keywords (93 of 100)

`platformer,climbing,cute,pets,dog,bunny,cosy,jump,adventure,casual,endless,treats,leaderboard`

Apple already indexes the name and subtitle, so words in them are not repeated here. Words like "kids" and "family" are left out on purpose: they would tie the listing to the Kids Category question (D3, plan §5).

## Description (1224 of 4000)

```
Take one more step. Then another. And another.

ONE MORE STEP is a cosy climbing adventure. Pick a pet, hop short gaps, bounce off trunks, launch from mushrooms and climb a giant magic tree up to the clouds.

TWO HEROES
Choose Choco the dachshund or Boba the bunny. Both climb the same way, but each has its own signature skill and its own ultimate: Choco's Wind leaps whole floors, Boba rides a carrot rocket.

CLIMB YOUR WAY
- Atlas: climb the tree to find the Atlas, then race your best time and the leaderboard.
- Endless: no top, just your highest floor. Beat your record and earn a NEW BEST!
- Build momentum: skip floors, chain combos and collect treats.
- A tree full of surprises: wobbly leaves, falling ledges, storm clouds and buzzing bees.

MADE FOR SHORT SESSIONS
Instant retries, one-thumb controls and a quick "just one more try" feel.

PLAY WITH OTHERS
Compare floors on the leaderboards, send treats to other players and ask for help on a tricky climb. You can report anything that does not belong, and delete your data from the Profile screen at any time.

The game is free to play and shows ads.

Privacy policy: https://migslab.com/onemorestep/privacy
Terms of use: https://migslab.com/onemorestep/terms
```

## What's new (first version)

> Welcome to the App Store! Climb the giant magic tree with Choco or Boba.

## Other fields (owner)

| Field | Value | Tag |
|---|---|---|
| Category | Games > Adventure (primary), Action or Casual as the secondary; Kids Category is D3 and is **not** chosen | [DECIDE] |
| Price | Free | Confirmed (D2) |
| Privacy policy URL | `https://migslab.com/onemorestep/privacy` | [OWNER] |
| Terms of Use URL | `https://migslab.com/onemorestep/terms` (also in the description) | [OWNER] |
| Support URL | Needs a page with a contact address (D12) | [OWNER] |
| Marketing URL | `https://migslab.com` (optional) | [OWNER] |
| Copyright | `2026 <the owner's name or company>` | [OWNER] |
| Age rating, privacy label | Answers drafted in `IOS_RELEASE_PLAN.md` §7.2 and §7.3; the owner enters them | [OWNER] / D13 |
| Screenshots | `assets/store-screenshots/ios-iphone-6.9/` (8) and `ios-ipad-13/` (6); `python tools/ios_assets.py screenshots` checks them | done |

## Notes for App Review (paste into the "Notes" box; the contact name, email and phone are the owner's)

```
No sign-in is needed: the game creates an anonymous guest player on first launch and everything can be tried at once.
Online features: leaderboards, treat gifts, help requests and custom climbs. Content players type (name, a short celebration message, climb names) can be reported from inside the game, and players can be blocked. Players can delete all their data in Profile > Delete my data.
Ads: Google AdMob, set up for a general audience with child-directed treatment and a General content rating. The app does not track users and does not ask for the advertising identifier.
Purchases: none.
```

Before pasting, confirm in a real build: that Profile > Delete my data is where the notes say, that "report" is reachable wherever another player's content is shown (App Review rule 1.2 looks for it; a report button exists in the climb page, help panel and leaderboard code), and that the word filter described in `GAME_DESIGN.md` is active. I have not verified the filter in the code, so the notes above do not mention it.
