# Home screen (world selection) for all ages — proposal

Status: layout **Confirmed** by the owner from the mockup and **implemented** (2026-12-11; GAME_DESIGN §10.3 is the current rule). Kept for the research behind it; the policy point and the try with a child are still **Open**.

## What was wrong before
Measured from a screenshot of the owner's phone (1080 px wide, about 71 mm):
- About 11 things to tap, and no single "play".
- The corner buttons are about 7 mm and the treat chip about 6 mm tall. Nielsen Norman Group suggests at least 20 × 20 mm for children 3–5.
- The loudest element is SHARE THE GAME, which is not for the child.
- The title, the lock messages and the tip need reading.
- One world exists, yet its card and "Coming soon" fill the middle.
- The climb tiles sit just above the ad, at the bottom edge.

## The layout
1. Top left: the treat counter with its red number, larger.
2. Top right: a normal **Menu** button that opens at once, with six large picture tiles: Share, My profile, Leaderboard, How to play, Settings, More (Rate, Ideas and issues, About, What's new, Privacy). Share, My profile, Rate, Ideas and issues and Privacy carry a padlock and open only after a 2-second hold, so a young child doesn't open them by accident. This replaces the first idea of one "grown-ups" button over everything.
3. At the top, left of Menu: a **Share** button (+50, opened by a 2-second hold, shown until the day's reward is taken) and a **gift** button, shown only when something can be collected.
4. Middle: the player's picture (hold to open the profile) and username side by side (owner, 2026-12-11), the picture the same size as the switch-pet button and on the same left edge as it and the treat counter, then the chosen pet, large, on the world's art, with a switch-pet button (a picture of the other pet) on its left, level with it. The pet shrinks to fit shorter screens. Tapping either changes the pet.
5. Below the pet: Atlas, Endless and Challenge as picture tiles that only choose what PLAY starts. Once found, ATLAS shows the best time (owner, 2026-12-11) and ENDLESS the best floor. Locked ones show a padlock; while only Atlas is open, a bubble above them says "Complete the ATLAS to unlock" (owner, 2026-12-11).
6. Under them, one large **PLAY** (reduced a little at the owner's request: 98 CSS px, about 18.5 mm, on this phone; 86 on short screens). It starts the highlighted climb: Atlas until found, then the last one played.
7. The world's name sits above the climb tiles as a chip (▾); tapping it opens a popup with every world as a large picture card, "Coming soon" greyed with a padlock. This replaces the world cards on the screen (owner, 2026-12-11; a separate round world button was tried and dropped).
8. The gaps above and below PLAY are equal (owner, 2026-12-11), about 7.5 mm in the mockup, to keep the ad away from it.

## Open
- Whether the ad stays on this screen at all.
- Share is behind a hold, so fewer shares are likely.

The approved mockup (HTML, not part of the game): `docs/poc/home-navigation.html`.

## Policy point to settle before release
The audience includes children under 13 (Confirmed). Google Play's Families policy asks for adult action before children can use features that exchange personal information, and forbids ad placement that invites accidental taps. Treat gifting shows a player's name to another player, and sharing leaves the app; whether either counts needs checking against the full policy text (only search summaries were read).

## Still to check
Try it with the owner's 5-year-old: "Start the game", "Change your pet", "Find your treats". Watch, don't help.

## Sources
- https://www.nngroup.com/articles/children-ux-physical-development/
- https://developers.google.com/building-for-kids/designing-engaging-apps
- https://joanganzcooneycenter.org/?p=19607
- https://support.google.com/googleplay/android-developer/answer/9893335
