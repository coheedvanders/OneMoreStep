# Handoff: custom climbs, the phone checks (2026-12-10)

Give this file to Claude on the PC with the phone. It continues the work started on the other PC; everything it needs is in the repo and the docs.

## Where things stand

- Both repos are on `dev`, pushed, not merged to `main`:
  - Game `OneMoreStep`: `d6b8a40` "Cache played custom climb versions on the device" (on top of `8d7df77`, `62bd7da`).
  - API `OneMoreStep_API`: `7a28965` "Add ratings and reactions for custom climbs (Phase 5)", deployed to AWS dev and checked there.
- Built, tested and checked in the browser and on AWS dev; **only the phone is left**:
  - Milestone 9z37 (Phase 3, the maker): a real climb played to the top on the phone.
  - Milestone 9z38 (Phase 4, finding and playing): the phone (touch scrolling, the on-screen keyboard in FIND, the pass).
  - Milestone 9z39 (Phase 5, ratings and reactions): the phone.
  - Milestone 9z40 (played versions cached on the device): the phone.
- Read first: `CLAUDE.md`, `DEVELOPMENT_PLAN.md` milestones 9z37–9z40 and the decision log's top rows, `docs/CUSTOM_CLIMBS_PLAN.md` Phases 3–5, `TECH_STACK.md` §3 (Android build, storage keys).

## Setup on this PC

1. `git pull` on `dev` in both repos (`OneMoreStep`, and `OneMoreStep_API` only if the API is needed locally; the phone uses AWS dev).
2. `npm install` at the root of `OneMoreStep`.
3. `game/.env` (git-ignored): copy `game/.env.example`; it points at the **AWS dev** API.
   **Make sure `game/.env.local` does not exist**: it overrides `.env` with `localhost`, and the phone can't reach that.
4. `npm run build` and `npm test` should pass (417 tests at `d6b8a40`).
5. The debug app ("OMS Dev", `com.onemorestepatlas.game.debug`, on the dev API): `npm run android:build`, then `npm run android:install` (USB phone, `adb -d`; needs JDK 21, see `TECH_STACK.md` §3).

## What to check on the phone

The owner plays; Claude installs, watches the dev API's answers when useful, and records the results. Use a **private** climb for the rating checks: a public one needs the owner's approval in the admin app, and its average needs 5 ratings.

1. **Make and publish (9z37):** in Custom Challenge, CREATE a climb (needs the world's atlas cleared and 1,500 treats on the server), play it to the top; it should publish (private: at once).
2. **Find and enter (9z38):** the phone can't rate its own climb, so it needs one made by someone else: a throwaway creator guest made through the dev API (a private climb from the game's maker, published by that guest's run; the earlier dev checks did this with a small node script using `makeCustomClimb` and the shared clients, run with `node --experimental-strip-types`), or the owner's other device. On the phone, open it in FIND by climb code and pass (the on-screen keyboard), scroll the lists by touch, ENTER and PLAY.
3. **Rate (9z39):** the phone plays that climb to the top; back on the Custom Challenge screen, the climb's page opens with HOW WAS IT?; pick stars and a reaction (Choco's lines are rx-16 to rx-20), SEND; the page shows "1 of 5 ratings so far", the reaction count and "Your rating"; CHANGE YOUR RATING; the creator's own page offers no RATE IT. If SEND says "Your clear is still on its way", wait a moment and send again (the run reaches the server through a queue). Also look at the four tabs (MOST / CLEARED and TOP / RATED on two lines) and that the sheet fits the screen with the safe areas.
4. **Cache (9z40):** PLAY the same climb twice; the second start should be quicker, with no `GET /v1/climbs/{id}/versions/{n}` request (Chrome's `chrome://inspect` on the debug app's WebView shows the network). The keys are `oms-climb-cache:*` in localStorage, and must **not** appear in the native saves (`one-more-step:` keys only).

## Rules for this work

- Never touch prod or the owner's admin key. The debug app and checks use AWS dev only.
- Throwaway guests made for checks are deleted at the end (`DELETE /v1/users/{userId}` with their device id).
- Commit and push only when the owner asks; commit only the files you changed (`docs/prompts/` is not part of this work).
- Ask before downloading images (Docker) or anything else.
- Record each result in `DEVELOPMENT_PLAN.md` (tick a milestone's phone box only for what was really seen, with one line of evidence) and in `docs/CUSTOM_CLIMBS_PLAN.md`'s "Built" lines; delete this handoff file when the checks are recorded.

## Temporary values the owner may want to change

The rating sheet's look and words, "No reaction", the "still on its way" message, and keeping 20 cached versions are mine (temporary).
