# ONE MORE STEP — Phone Test Checklist

For each playtest on a real phone (Milestone 11). Tick what works, and write a short note for anything that doesn't: what you did, what you expected, what happened, and the floor if it matters. Hand the notes back for fixing.

## Before you start

1. On the PC, build the latest game and serve it on the network:

   ```bash
   npm run build
   ```

   ```bash
   npx vite preview game --host
   ```

   (Use `npx vite preview game`, not `npm run … -- --host`: PowerShell drops the `--`.)
2. Open the "Network" address it prints (for example `http://192.168.1.5:4173`) in Safari on the phone, on the same Wi-Fi.
3. Write down: phone model, iOS version, the commit tested (`git log --oneline -1`), and the date.

| Phone | iOS | Commit | Date | Tester |
|---|---|---|---|---|
| | | | | |

## 1. Start flow

- [ ] The splash shows, then fades to the home screen within about 3 s (a tap skips it).
- [ ] The logo and TAP TO START sit clear of the notch and the home bar.
- [ ] A tap goes to CHOOSE YOUR PET. A first-time player sees Choco selected.
- [ ] Picking a pet and START opens the run as that pet.
- [ ] After closing Safari and opening the page again, the last pet is pre-selected.
- [ ] Nothing looks stretched or squashed on any screen.

## 2. Touch controls

- [ ] `<` and `>` move the pet while held and stop the moment you lift your finger.
- [ ] Holding a direction and tapping JUMP at the same time works (a running jump).
- [ ] The skill button (CARROT / QUAKE) works in the air while holding a direction; Boba can stand on her carrot and jump off it.
- [ ] The ultimate button (wind or rocket icon) fills with combos, turns gold when full, and rapid taps dash (Choco) or boost (Boba, steering to land) for 5 s.
- [ ] A quick tap on JUMP always jumps, even during busy moments (banners, combos, impacts).
- [ ] Slide a finger off a button: the pet stops (no stuck movement).
- [ ] Pull down Control Center or let a notification arrive mid-run, come back: the controls still work and the pet isn't running on by itself.
- [ ] Buttons are big enough to hit without looking, and don't cover the pet or the next platform.
- [ ] The SHOP button appears on a store platform and opens the shop; closing it never fires a jump.

## 3. Screen and orientation

- [ ] Portrait: the floor counter, timer and treats are inside the safe area (not under the notch or the clock).
- [ ] The buttons and the mana / double-jump counters are above the home bar.
- [ ] Rotate to landscape: the game still shows, but very small (known, see "Open questions"). Note how it feels.
- [ ] Rotate back to portrait: everything is back in place.

## 4. Smoothness (watch for hitches or stutters)

Note the floor and what was happening if anything stutters.

- [ ] Normal climbing: smooth.
- [ ] A combo of 10+: the counter, aura, "+n" floats and landing dust stay smooth.
- [ ] Landing impacts: +2 (dust trail), +3 (flame trail), +5 (lightning) look good and don't freeze the game.
- [ ] The screen shake on big skips: noticeable but not sickening or stuttery.
- [ ] Every 100 floors: the "100 FLOORS!" banner doesn't hitch.
- [ ] From #300 the collapse wave (platforms falling behind you) stays smooth.
- [ ] Background changes between tiers (around #100, #300, #600, #1000) are smooth.
- [ ] Game over appears quickly; TAP TO RETRY starts a new run in under a second.

Reaching #300, #800 and #1000 by playing takes a long time; note how far you got. The storm cloud (#800+) and wall pushers (#1000+) may need a long session.

## 5. Bubbles and prompts

- [ ] Tutorial tips appear once each (treats, skill, mana, charge, double jump, shop, combo), are readable, and go away by themselves or on a tap.
- [ ] "Out of mana!" appears when mana drops below the skill's cost, pointing at the mana counter.
- [ ] "No double jumps!" appears when they run out.
- [ ] "Only 2 double jumps left!" appears after having 5 or more and dropping to 2.
- [ ] "+n FLOORS!" appears on skips of 2 or more and is easy to read.

## 6. Feel (rate 1–5, with a word or two)

| What | 1–5 | Note |
|---|---|---|
| Movement and jumping | | |
| Momentum and combo jumps | | |
| Landing impacts (dust, shake, prompt) | | |
| Flame / lightning effects | | |
| Collapse wave speed (#300+) | | |
| Store stay time (6 s) | | |
| Difficulty overall | | |
| Pet size on screen | | |

## Open questions to answer while playing

- Should landscape show "Turn your phone upright" instead of the tiny game? (Not built; a new screen needs your OK.)
- Is the shake too much or too little on the phone?
- Do the warning bubbles appear too often?
