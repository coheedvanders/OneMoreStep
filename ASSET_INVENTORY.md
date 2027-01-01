# ONE MORE STEP — Asset Inventory (Milestone 0 audit)

Audited 2026-10-21. Measurements come from `tools/asset_audit.py` (Python + Pillow). Facing direction, frame meaning, and content checks were confirmed by looking at every image. The script never writes to `assets/`. No art was changed.

Since 2026-10-22 the game reads these measurements from the content files (`game/content/game.json`, `game/content/pets/*/pet.json`, `game/content/worlds/*/world.json`), which name each asset by its path. This inventory stays the record of how they were measured. Keep the two in step, and re-run the audit after any art change; `npm test` checks that every content frame box fits its image.

Re-run:

```bash
python -m pip install -r tools/requirements.txt
python tools/asset_audit.py --json audit.json --previews audit-previews
```

Conventions used below:
- All coordinates are source pixels from the canvas's top-left. Boxes are `[x0, y0, x1, y1)` with x1/y1 exclusive.
- **Visible** means alpha > 16, used for bounds and frames. **Solid** means alpha > 128, used for walkable tops and wall edges.
- **Frames** are separate blobs of visible pixels (8-connected). The script also tries splitting at fully transparent columns, which is what a strip slicer would do, and reports when that gives a different count.

## Summary

- **42 image files** under `assets/`: 10 pet sheets, Boba's carrot and rocket (2026-10-25, "Boba's skill and ultimate" below), 2 welcome images, the logo, 5 backgrounds, 7 platform images (with the store sheet and the pusher arm), 5 ambient sheets (with the storm cloud), 4 effect sheets, 3 item images, 3 combo aura sheets. (20 at the Milestone 0 audit; the two `-wallgrab` sheets were added 2026-10-21; the logo, ambient and effect sheets on 2026-10-22; the item images and the store sheet on 2026-10-23, and the aura sheets later that day, each audited the same day: see "Logo", "Ambient and effects", "Items and the store" and "Combo aura" below.)
- Also under `assets/`, not images: a `prompts.txt` (the generation prompts) in `pets/boba`, `pets/choco`, `welcome`, `item`, and each Sprout Trail folder, and `world/visual-art-direction-asset-style-guide.txt`. Read for context only; nothing in the game loads them.
- Every PNG is RGBA with real transparency. Every JPG is RGB.
- Every PNG and every background is **2752 × 1536** (43:24 ≈ 1.79, landscape), except the logo, two item icons (`mana-flask.png`, `double-jump.png`) and Boba's carrot (`boba-skill-carrot.png`), which are **2048 × 2048**. Both welcome images are **1536 × 2752** (24:43 ≈ 0.558, portrait).
- **Every sprite sheet is one horizontal row of 6 frames, not an equal grid.** 2752 / 6 = 458.67 px is not a whole number, frame sizes and spacing vary, and no sheet's frames all fit inside equal 458.67 px cells. Frames need explicit per-frame rectangles.
- All pet frames face **right**.
- The five moved background files are byte-identical to the previously committed copies (same git blob hashes). Only their folder changed: `the-sprout-trail/` → `the-sprout-trail/background/`.

## Pets

All pet files: PNG, RGBA, 2752 × 1536, alpha used, **6 frames in 1 row**, frames not equal-sized, face right, no stray pixels.

| File | Bytes | Visible bbox | Frame W range | Frame H range | Union frame (W×H) | Bottom (feet) y range | Gaps between frames (px) | Column-separable |
|---|---|---|---|---|---|---|---|---|
| `boba/boba-idle.png` | 1,657,656 | 113,453 → 2655,1034 | 384–394 | 537–581 | 394×581 | 1033–1034 | 49, 45, 37, 40, 39 | yes |
| `boba/boba-walk.png` | 1,794,585 | 64,405 → 2720,1062 | 433–454 | 564–651 | 454×651 | 1054–1062 | 14, 16, 4, **−19**, **−1** | **no** |
| `boba/boba-midair.png` | 1,509,120 | 131,378 → 2664,1082 | 362–389 | 528–636 | 389×636 | 978–1082 | 44, 42, 66, 48, 71 | yes |
| `boba/boba-wallgrab.png` | 1,496,456 | 86,408 → 2693,1080 | 277–427 | 482–639 | 427×639 | 1002–1080 | 26, 44, 96, 79, 32 | yes |
| `boba/boba-tricks.png` | 1,311,648 | 147,453 → 2632,1070 | 307–437 | 403–570 | 437×570 | 940–1070 | 77, 74, 29, 101, 65 | yes |
| `choco/choco-idle.png` | 1,002,092 | 59,556 → 2702,949 | 405–426 | 318–353 | 426×353 | 890–949 | 47, 38, 28, 26, 25 | yes |
| `choco/choco-walk.png` | 1,019,064 | 69,555 → 2697,927 | 388–448 | 319–347 | 448×347 | 897–927 | 31, 33, 14, 17, 24 | yes |
| `choco/choco-midair.png` | 1,121,996 | 77,488 → 2724,938 | 395–435 | 308–447 | 435×447 | 900–938 | 41, 30, 21, 39, 33 | yes |
| `choco/choco-wallgrab.png` | 1,073,048 | 79,498 → 2705,949 | 249–448 | 315–443 | 448×443 | 901–949 | 63, 53, 90, 76, 21 | yes |
| `choco/choco-tricks.png` | 1,189,057 | 86,491 → 2715,989 | 310–470 | 351–470 | 470×470 | 898–989 | 70, 107, 50, 15, 28 | yes |

Negative gap = neighbouring frames overlap horizontally.

### Pet frame order (visual)

| Sheet | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| boba-idle | standing, ears up | ears tilt back, eyes closed (smile/blink) | ears back, eyes open | blink | eyes open, smile | standing, ears up (≈ frame 1) |
| boba-walk | standing stance | step | step | step | leaping stride, ears flopped back | standing stance (≈ frame 1) |
| boba-midair | stretched leap | tucked, ears back | tucked, ears back | legs tucked, ears up | reaching down (descent) | stretched leap |
| boba-wallgrab | leap toward the wall | reaching | paws hit the wall | pressed flat, clinging (upright) | push-off | leaping away |
| boba-tricks | upright hop | crouched tuck | rotating, inverted sideways | upside down | upright, reaching to land | standing |
| choco-idle | standing | standing | standing, slight shift | **small hop, feet off ground (bottom 890 vs ~949)** | standing | standing |
| choco-walk | trot | trot | trot | trot | trot | trot |
| choco-midair | crouch / take-off | rising, ears up | airborne | airborne, stretched | landing crouch | standing |
| choco-wallgrab | leap toward the wall | reaching | paws hit the wall | pressed flat, clinging (upright) | push-off | leaping away |
| choco-tricks | upright leap | curled into ball | rotating, inverted | upside down | front paws down, rear up | standing |

### Pet per-frame boxes (source px)

| Sheet | F1 | F2 | F3 | F4 | F5 | F6 |
|---|---|---|---|---|---|---|
| boba-idle | 113,453,503,1034 | 552,496,936,1033 | 981,488,1375,1033 | 1412,493,1800,1033 | 1840,480,2229,1034 | 2268,453,2655,1034 |
| boba-walk | 64,415,499,1062 | 513,415,951,1062 | 967,415,1400,1062 | 1404,405,1850,1056 | 1831,490,2285,1054 | 2284,415,2720,1062 |
| boba-midair | 131,421,508,1024 | 552,475,941,1004 | 983,450,1363,978 | 1429,378,1791,1014 | 1839,480,2215,1082 | 2286,418,2664,1021 |
| boba-wallgrab | 86,539,513,1021 | 539,506,966,1043 | 1010,432,1364,1071 | 1460,408,1737,1003 | 1816,486,2242,1002 | 2274,557,2693,1080 |
| boba-tricks | 147,455,454,1019 | 531,536,893,940 | 967,567,1404,970 | 1433,533,1804,1070 | 1905,453,2218,1023 | 2283,505,2632,1049 |
| choco-idle | 59,619,485,949 | 532,620,942,948 | 980,595,1385,948 | 1413,556,1822,890 | 1848,631,2253,949 | 2278,619,2702,949 |
| choco-walk | 69,581,517,922 | 548,600,972,926 | 1005,555,1403,897 | 1417,587,1850,922 | 1867,608,2285,927 | 2309,569,2697,916 |
| choco-midair | 77,587,512,925 | 553,488,953,935 | 983,501,1381,908 | 1402,536,1825,900 | 1864,630,2259,938 | 2292,591,2724,935 |
| choco-wallgrab | 79,584,525,901 | 588,566,989,949 | 1042,506,1390,949 | 1480,498,1729,940 | 1805,597,2236,949 | 2257,624,2705,939 |
| choco-tricks | 86,508,525,978 | 595,547,905,898 | 1012,523,1360,953 | 1410,491,1761,919 | 1776,534,2217,984 | 2245,626,2715,989 |

Pet notes:
- **Facing:** every frame of all 10 sheets faces right. Leftward movement needs a horizontal flip. In the wallgrab sheets the wall is on the pet's right (frames 3–4 press against it), so a wall on the left needs the flip.
- **Tricks sheets:** used since 2026-10-22 for the momentum-jump flip. Frames 1–5 play (leap, tuck, spin, upside down, reaching to land); frame 6 (standing) is unused. Checked by eye against the measured boxes: both sheets show the same flip in the listed order.
- **Wallgrab sheets** (added 2026-10-21, audited the same day): 6 separable frames each, no overlaps, no strays. Frames 3–4 have their front paws within ~3–7 source px of the frame's right edge, which is used as the wall-contact edge. The art has no wall drawn in it.
- **Baselines:** idle and walk frames sit on a nearly constant baseline, except choco-idle frame 4 (the hop) and boba-walk frames 4–5 (≤ 8 px). Midair and tricks frames drift vertically by up to ~130 px. The art has motion baked into frame position, so frame origins must be chosen deliberately to avoid jitter.
- **Relative size:** Boba frames are ~390 × 540–650 px. Choco frames are ~410–450 × 320–350 px. At equal scale Boba is about 1.7× taller than Choco.
- **boba-walk overlap:** frame 4 [1404–1850) and frame 5 [1831–2285) overlap by 19 columns, and **1,809 visible pixels** sit inside both rectangles. Frames 5 and 6 share 1 column (12 px). A rectangle cut from bounding boxes would show a sliver of the neighbouring frame. No transparent column separates frames 4/5/6, so strip slicing finds only 4 frames.

### Parts cut from Choco's art (derived, 2027-01-02)

`art-3d/choco/parts.png` (1024 × 309, 247 KiB on disk, 1.21 MiB decoded), cut by `art-3d/cut_layers.py` from frame 1 of `choco-idle.png` (side view, box [59,609,489,955]) and of `choco-selection.png` (front view, box [72,624,508,1000]); hidden areas are filled in by the script, the front view has a painted closed-eyes head, and the side view an open-mouthed head: its own chin turned down 21° about the mouth's corner, with the mouth's inside and a hanging tongue painted by the script (a mouth borrowed from the celebration sheet was drawn from another angle and did not match). Joints and soles, in pixels of those boxes at 4×: `game/content/pets/choco/parts.json`. Nothing under `assets/` changed.

## Platforms

All platform files: PNG, RGBA, 2752 × 1536, alpha used, no stray pixels.

| File | Bytes | Kind | Frames | Visible bbox | Frame size(s) W×H | Bottom y | Gaps | Walkable top (solid) |
|---|---|---|---|---|---|---|---|---|
| `platform-standard.png` | 1,791,523 | single image | 1 | 174,519 → 2578,1075 | 2404×556 | 1075 | — | **y = 647, flat** (min = max = 647 across the central 60%). 128 px below bbox top. Solid surface spans x 243–2511. |
| `platform-moving.png` | 2,116,141 | single image | 1 | 190,450 → 2576,1077 | 2386×627 | 1077 | — | **y ≈ 532–534** (grass edge). ~82 px below bbox top; small sprouts/moss rise to y 453. Surface spans x 269–2499. |
| `platform-bouncy.png` | 1,229,255 | sprite sheet, 1 row | 6 | 72,556 → 2681,971 | 394–424 × 209–415 (not equal) | **971 for every frame** | 40, 36, 28, 36, 38 | **Domed cap.** Apex vs cap rim per frame below. |
| `platform-temporary.png` | 713,365 | sprite sheet, 1 row | 6 | 46,619 → 2687,886 | 274–506 × 112–267 (not equal) | 848–886 | 38, 41, 48, 38, 66 | Gentle arc on the resting frame. Per frame below. |
| `platform-wallbounce.png` | 988,118 | single image (vertical) | 1 | 1072,160 → 1576,1375 | 504×1215 | 1375 | — | Not a walkable platform. Rounded top cap at y ≈ 162–178. Edges below. |

### Bouncy mushroom — frames vs design sequence

| Frame | Box | W×H | Cap apex y | Cap rim y (widest row) | Matches design step |
|---|---|---|---|---|---|
| 1 | 72,557,474,971 | 402×414 | 559 | 646 | 1. Resting — yes |
| 2 | 514,600,908,971 | 394×371 | 603 | 680 | 2. Initial compression — yes |
| 3 | 944,666,1368,971 | 424×305 | 669 | 725 | 3. Deep compression — yes |
| 4 | 1396,762,1804,971 | 408×209 | 765 | 809 | 4. Maximum squash — yes |
| 5 | 1840,567,2240,971 | 400×404 | 570 | 655 | 5. Rebound — near-rest pose, 10 px shorter than rest (no over-stretch) |
| 6 | 2278,556,2681,971 | 403×415 | 559 | 646 | 6. Return to rest — yes, near-identical to frame 1 (mean abs pixel difference 2.9/255) |

All six frames share bottom y = 971, so a bottom-anchored origin keeps the stem still. The cap is a dome: in the resting frame the top is y 559 at the centre and drops to ~650 at 10% / 90% of the width. The flat collision line (apex, rim, or between) is a tuning choice.

### Temporary leaf — frames vs design sequence

| Frame | Box | W×H | Top surface (mode y; profile at 10/25/50/75/90% width) | Matches design step |
|---|---|---|---|---|
| 1 | 46,711,552,857 | 506×146 | 714; 768 / 724 / 714 / 734 / 738 | 1. Resting, flat and stable — yes (broad, slightly arched; stem at left end) |
| 2 | 590,709,1038,868 | 448×159 | 762; 726 / 726 / 762 / 746 / 725 | 2. Initial bend — yes (dips in the middle) |
| 3 | 1079,619,1503,848 | 424×229 | 674; 777 / 687 / 677 / 668 / 640 | 3. Warning shake — yes (tilted, right end up, motion lines) |
| 4 | 1551,619,1968,886 | 417×267 | 642; 633 / 643 / 679 / 749 / 804 | 4. Intense shake — yes (tilted the opposite way, left end up, motion lines; 1 detached motion-line mark) |
| 5 | 2006,703,2347,879 | 341×176 | 706; 749 / 710 / 728 / 774 / 770 | 5. Collapse — yes (folded) |
| 6 | 2413,751,2687,863 | 274×112 | 754; 764 / 754 / 760 / 783 / 811 | 6. Disappearing — yes (small crumpled pose) |

The frame count (6) and order match the documented sequence. Frames are not bottom-aligned (bottoms 848–886) and shrink from 506 to 274 px wide.

### Wall-bounce surface

| Edge | Median x | Range | Std. dev. |
|---|---|---|---|
| Right | 1572 | 1572–1573 | 0.2 px (straight vertical line) |
| Left | 1141 | 1075–1202 | 36.8 px (bulging bark, moss tufts) |

Only the **right** side is a clean vertical boundary as drawn. The left side is irregular, so a collision line there would need to sit inside the art.

### Relative scale

At source resolution a pet is ~400 px wide, a mushroom ~400 px, a leaf ~500 px, the standard platform ~2400 px, and the wall ~1215 px tall. Each asset is drawn at its own implied scale, so in-game display scale has to be set per asset.

## Welcome images

| File | Format | Size | Aspect | Bytes | Content check |
|---|---|---|---|---|---|
| `welcome/welcome-splash.jpg` | JPEG RGB | 1536×2752 | 24:43 ≈ 0.558 (≈ 9:16) | 1,993,888 | No pets, characters, buttons, menus, or gameplay UI. **Contains a baked-in `ONE MORE STEP` title logo** at roughly x 27–76%, y 19–43%. See discrepancies. |
| `welcome/welcome-home.jpg` | JPEG RGB | 1536×2752 | 24:43 ≈ 0.558 (≈ 9:16) | 1,945,443 | No text, logo, title, characters, buttons, or UI. Corners checked at full resolution: no watermark. |

### Empty interface space in `welcome-home.jpg`

The tree and its platform route fill the central column, about x 2–70% and y 8–92%. There is **no large, centred empty band**. The calmest areas, confirmed by eye and by a 6 × 10 edge-detail grid, are:

| Zone | Approx. region (x%, y%) | Contents |
|---|---|---|
| A — top cloud band | x 0–100%, y 0–8% | Soft cream clouds. The spiral tree-top starts just below, around x 27–60%, y 8–25%. |
| B — right sky strip | x 70–100%, y 30–58% | Open blue sky, soft cloud, hazy hills. Lowest-detail cells in the image. |
| C — lower-right meadow | x 60–82%, y 75–88% | Plain hazy meadow. Distant tree clusters at x 82–100%, y 58–75%. |
| D — foreground grass | x 20–80%, y 88–100% | Low-detail lawn with small flowers. Bushes in both bottom corners. |

Viewport fit, scaling to cover without stretching:
- 16:9 phones (0.5625): essentially the full image is visible.
- Tall phones around 9:19.5 (0.46): about 83% of the width is visible, roughly 8.6% cropped from each side. That cuts into zone B.
- 3:4 tablets: about 74% of the height is visible.

## Logo

| File | Format | Size | Bytes | Visible bbox | Content |
|---|---|---|---|---|---|
| `logo.png` | PNG RGBA, alpha used (69% transparent) | 2752×1536 | 2,261,982 | 743,196 → 2036,1344 (1293×1148, aspect ≈ 1.13) | `ONE MORE STEP` stacked on three lines (cream / coral / cream) on a soft green rounded backing with leaves. Fully transparent around it, no border or watermark. The art sits roughly centred in a large transparent canvas, so it must be placed by its visible box, not by the canvas. |

## World backgrounds — The Sprout Trail

All five: JPEG RGB, **2752 × 1536, landscape** (43:24 ≈ 1.79).

| Tier | File | Bytes | Matches design description? |
|---|---|---|---|
| 1 Starting | `background/background-starting.jpg` | 2,166,266 | Yes. Giant tree base with roots, distant rounded trees, hills, sky, clouds. |
| 2 Lower | `background/background-lower.jpg` | 1,908,119 | Yes. Framing branches, rounded treetops below, more sky. |
| 3 Mid | `background/background-mid.jpg` | 1,880,390 | Mostly. Sea of treetops below, hills, open sky. A large tree trunk and canopy also stand at the left. |
| 4 Higher | `background/background-higher.jpg` | 1,706,991 | Yes. Clouds dominate; forest only as a small patch at the bottom. |
| 5 Peak | `background/background-peak.jpg` | 1,503,030 | Yes. Clouds and twisting green vines with small leaves. **No trees, trunks, branches, forest, hills, or ground** (checked by eye). |

Notes:
- All five share the same sky and cloud placement near the top centre, which should help blending between tiers.
- Foliage frames the lower corners of starting, lower and mid. The lower-middle of lower and mid is busy treetop texture, not open space.

## Ambient and effects — The Sprout Trail

Added 2026-10-22. All PNG RGBA, 2752 × 1536, alpha used, one horizontal row. The prompts ask for **six equal frames**; only `falling` and `floating` come close (six poses, each inside its 458.67 px cell). The rest have fewer poses, packed toward the left, and some poses cross cell lines, so every sheet is cut from explicit rectangles (`game/src/effects/effectSheets.ts`).

Frames below are **poses as cut for the game**: runs of visible columns (alpha > 16), with runs less than 12 px apart joined (a pose's detached specks). Every pose has at least 26 fully empty columns on each side, so plain rectangles cut them with no neighbour bleed. Boxes are `[x0, y0, x1, y1)`.

| File | Bytes | Poses | Frame boxes (source px) | What the frames show (by eye) |
|---|---|---|---|---|
| `ambient/falling.png` | 824,989 | 6 | [149,577,433,954] [594,608,905,911] [1093,577,1259,959] [1451,592,1718,924] [1867,595,2159,917] [2320,577,2605,954] | One rounded green leaf turning as it falls. Frame 6 ≈ frame 1, so it loops. |
| `ambient/falling-collide.png` | 867,313 | 6 | [177,547,420,905] [601,690,996,954] [1052,577,1333,959] [1442,566,1745,925] [1840,595,2223,918] [2319,576,2605,954] | The same leaf: descends, hits, tilts away, sheds tiny leaf bits, sparkles, settles. Frame 2's motion wisps cross the cell line. The last pose is a whole leaf, not a fade. |
| `ambient/floating.png` | 605,488 | 6 | [187,788,358,954] [625,695,804,887] [1034,584,1264,917] [1445,439,1728,729] [1940,586,2126,758] [2363,786,2556,955] | A glowing golden-green pollen mote; it rises inside its cells (frame 4 highest, with sparkles) and returns, so it loops. |
| `ambient/floating-collide.png` | 423,020 | 4 + a speck | [205,560,364,858] [657,673,796,840] [1013,622,1299,904] [1466,627,1729,883] [1971,816,1978,825] | Mote with a trail → small starburst → large soft flash → ring of scattered sparkles. Pose 5 is a single 7 × 9 px speck; frame 6 is empty. |
| `effects/landing.png` | 496,714 | 4 | [174,777,312,892] [480,713,801,901] [884,673,1404,906] [1489,654,1914,884] | Cream dust puff: small → medium → wide with leaf bits → dispersing. The prompt's frames 4–6 overlap horizontally in the sheet; together they read as one dispersing cloud, so they are cut as one pose. |
| `effects/walking.png` | 479,932 | 4 | [174,777,311,892] [480,713,801,903] [884,673,1403,906] [1488,655,1912,884] | **Near-copy of `landing.png`** (see discrepancy 13). |
| `effects/landing-multiplier.png` | 841,024 | 5 | [125,665,463,901] [489,622,896,909] [985,529,1555,922] [1646,582,1979,908] [2091,625,2388,889] | Bright flash with golden flecks → mint and cream burst → largest bright burst → separating puffs → a few mint wisps. Frame 6 ("clean finish") is missing. |
| `effects/running.png` | 478,875 | 3 | [186,745,383,894] [431,673,792,901] [828,643,1557,900] | Small burst → plume trailing left → long, wide plume trailing left. The densest part is at each pose's right edge, as the prompt asks. Frames 4–6 are missing; the right half of the sheet is empty. |

Notes:
- Pose bottoms sit within about 30 px of each other on every effect sheet (dust lies on one ground line).
- `running.png` faces right: plume trails left from a right-hand origin. The game mirrors it for leftward running.

## Items and the store (2026-10-23)

Added 2026-10-23. All PNG RGBA with real transparency. Python isn't installed on the development machine, so these were measured in the browser (canvas pixel reads, alpha > 16 for visible) instead of with `tools/asset_audit.py`; re-run the audit when Python is available. The game reads the boxes from `game/content/game.json` `items` and world.json `platforms.store`; `npm test` checks they fit.

| File | Size | Bytes | What it is | Boxes used by the game (source px) |
|---|---|---|---|---|
| `item/treats.png` | 2752 × 1536 | 1,277,011 | One row of six poses of a treat turning (a spin). | Six equal 400 × 380 boxes on y 552–932: x from 113, 555, 984, 1394, 1805, 2244. Played as a loop at 9 fps (temporary). |
| `item/mana-flask.png` | 2048 × 2048 | 2,313,217 | One icon: a mana flask. | Visible box [451, 215, 1598, 1816]. |
| `item/double-jump.png` | 2048 × 2048 | 1,618,475 | One icon: the double-jump badge. | Visible box [493, 371, 1559, 1713]. |
| `world/the-sprout-trail/platform/platform-store.png` | 2752 × 1536 | 2,188,900 | One long grass-and-soil platform across the sheet with six shop stalls standing on it (discrepancy 17). Stalls by eye: closed doors → shutter opening → open, dark → open and lit with potions → shutter closing → closed. | Six equal 400 × 370 stall boxes on y 470–840: x from 91, 529, 966, 1404, 1840, 2278. The stalls' floor (the grass line) is at y 838 (`base`). Opening plays 1 → 4 and holds 4; closing plays 5 → 6 (10 fps, temporary). |

Each image is cut to these boxes and baked once into a small texture (96 px tall for the items, 400 px for the stalls), and the 2752 × 1536 or 2048 × 2048 source is freed.

## Combo aura (2026-10-23)

Added 2026-10-23 in `assets/aura/` (the owner's names `aura-min`, `aura-mid`, `aura-max`; the first request named `assets/world/the-sprout-trail/effects/*-aura.png`, corrected by the owner). All 2752 × 1536, PNG RGBA with real transparency, no prompts file. Python isn't installed, so they were measured with a Node script that decodes the PNGs (alpha ≥ 16 for visible; each ring's centre is the centroid of its hole, found by flood-filling the transparent pixels inside it). The game reads the boxes from `game/content/game.json` `aura`; `npm test` checks they fit.

| File | Bytes | What it is | Measured | Boxes used by the game (source px) |
|---|---|---|---|---|
| `aura/aura-min.png` | 1,393,508 | One row of six poses of a mint-and-cream energy ring, a loop: thin ring → swirling → wilder swirl → brightest swirl → swirl → ring. | Ring centres x 232, 686, 1147, 1605, 2066, 2519, y 765–767; hole ~220 px across; reaches 180–244 px above and below its centre. Neighbours touch in two places (≤ 58 px on the midline). | Equal 458 × 490 boxes centred on each ring (y from 520–522). |
| `aura/aura-mid.png` | 959,967 | The same loop, a fuller ring with more swirl. | Ring centres x 232, 686, 1147, 1604, 2065, 2521, y 765–767; hole ~225 px; reaches 157–195 px above and below. Poses fully separate. | Equal 458 × 400 boxes centred on each ring (y from 565–567). |
| `aura/aura-max.png` | 2,461,570 | The same loop, a blazing swirl with flames and sparkle trails. | Ring centres x 232, 687, 1147, 1605, 2071, 2519, y 766–767; hole ~215 px; flames reach up to 455 px above and 448 below the centre. Poses overlap heavily (up to 474 visible px on a midline) and pose 6 runs to the image's right edge (discrepancy 18). | Equal 458 × 920 boxes centred on each ring (y from 306–307). |

The boxes are 458 px wide, the spacing between ring centres, so each box's sides are the midlines between neighbours. Each sheet is baked once into a small texture (at most the source's size: 2436 px wide, 355–815 px tall), each frame's sides faded over 14% of its width so a cut never shows as a hard line, and the source is freed. Played as a loop at 10 fps (temporary).

## High-floor hazards (2026-10-24)

Added 2026-10-24 for the high-floor progression (GAME_DESIGN "High-floor progression"); not used by the game yet (phases C and D). Both 2752 × 1536, PNG RGBA with real transparency (87% of the pixels clear). Measured with the Node PNG decoder (alpha ≥ 16 for visible); Python isn't installed.

| File | Bytes | What it is | Measured (source px) |
|---|---|---|---|
| `world/the-sprout-trail/ambient/punisher.png` | 1,176,701 | One row of six poses of the same dark gray storm cloud (glossy, rounded puffs); only the lightning changes: a spark at the upper left → a small arc → a bright arc across the top → sparks at both sides → bolts all round, striking **down** below the cloud (pose 5) → a fading spark. Matches its prompt. | Poses (cleanly separated): [31, 603, 472, 889], [480, 603, 925, 889], [931, 589, 1379, 889], [1380, 603, 1821, 889], [1827, 603, 2272, 947], [2279, 603, 2721, 894]. The cloud is ~441 × 286 in every pose; pose 3's arc reaches 14 px higher and pose 5's bolts 58 px lower. The game uses equal 446 × 358 boxes centred on each pose's cloud and sharing the top 589 and bottom 947 (world.json `storm`), so the cloud never shifts between poses: [29, 589, 475, 947], [480, 589, 926, 947], [932, 589, 1378, 947], [1378, 589, 1824, 947], [1827, 589, 2273, 947], [2277, 589, 2723, 947] (pose 3's and pose 4's boxes clip the outermost pixel or two of its neighbours' faint edges). |
| `world/the-sprout-trail/platform/platform-pusher-blocker.png` | 1,114,277 | One horizontal **arm**: a long wooden beam with stone-gray bands and moss vines, a plain insertion end on the left and one rounded bumper head on the right (discrepancies 19 and 20). | Visible box [150, 484, 2602, 1050] (2452 × 566, about 4.3 : 1); the beam is about 130 px tall, the head about 400 px tall at the right end. |

## Boba's skill and ultimate (2026-10-25)

Added 2026-10-25 for Boba's carrot skill and rocket ultimate (GAME_DESIGN §3). Both PNG RGBA with real transparency. Measured with the Node PNG decoder (alpha ≥ 16 for visible); Python isn't installed. The game reads the boxes from `game/content/pets/boba/pet.json` (`skillArt`, `ultimateArt`); `npm test` checks they fit.

| File | Size | Bytes | What it is | Measured (source px) | Used by the game |
|---|---|---|---|---|---|
| `pets/boba/boba-skill-carrot.png` | 2048 × 2048 | 1,105,213 | One image (not a sheet): a carrot lying on its side, mint leaves on the left, the tip to the right, the top cut flat and lighter, with a little star and sparkles; a thin white outline. | Visible box [116, 762, 1932, 1285) (leaves from x 116, the orange body x 552–1928). The body's top edge: y 970 at the stem end, 829–850 over the left half, then sloping down to 885 at x 1592 and 942 near the tip (discrepancy 21). | `box` [116, 762, 1932, 1285]; a flat walkable line at `walkableTop` 855 across `surfaceX` 640–1720. Baked once at twice its on-screen size (the walkable stretch 120 px wide: about 202 × 58 px on screen), the source freed. Mirrored when Boba faces left, so the tip points the way she faces. |
| `pets/boba/boba-ultimate-rocket.png` | 2752 × 1536 | 894,739 | One row of six poses of the same upright carrot rocket (leaf fins, a metal nozzle): pose 1 no flame, poses 2–6 a flame growing from a small spark to a long plume with sparks. Matches the owner's description (2–6 the boost). | Poses cleanly separated, each 308 px wide: x 87–394, 542–849, 995–1302, 1449–1756, 1903–2210, 2358–2664 (centres 241, 696, 1149, 1603, 2057, 2511). The rocket's top is at y 242–243 and its nozzle's bottom at about y 757–760 in every pose; the flame reaches y 779 (pose 1, the nozzle rim), 889, 1043, 1224, 1355, 1417. | Equal 324 × 1188 boxes centred on each pose and sharing the top 236 and bottom 1424, so the rocket never shifts between poses: [79, 236, 403, 1424], [534, …, 858], [987, …, 1311], [1441, …, 1765], [1895, …, 2219], [2349, …, 2673]; `top` 242, `nozzle` 760. Baked once (the rocket's body 110 px tall on screen), the source freed. |

## Atlas, chaser, side anchor, pet selection and celebration (2026-10-26)

Added 2026-10-26 for the atlas and endless climbs, the chaser bees, the side anchor platform and the pet screens (GAME_DESIGN §1 "Atlas and endless climbs", §7.7, §8, §10.3). All PNG RGBA with real transparency. Measured with the Node PNG decoder (blobs at alpha ≥ 128, boxes at alpha ≥ 16); Python isn't installed. The game reads the boxes from `game/content/worlds/the-sprout-trail/world.json` (`atlas`, `chaser`, `platform.side-anchor`) and the pets' `pet.json` (`celebration`, `selection`); `npm test` checks they fit. The World Builder's world editor measures the same way when an image is picked (it found the same frame counts and the side anchor's box and walkable top).

| File | Bytes | Size | What it is | Measured |
|---|---|---|---|---|
| `world/the-sprout-trail/ambient/atlas.png` | 1,384,921 | 2752 × 1536 | One row of eight poses of the atlas book opening, closed to open. | Boxes `[44,600,340,1016]`, `[368,600,668,1016]`, `[692,600,992,1016]`, `[1020,600,1268,1016]`, `[1308,600,1536,1016]`, `[1584,600,1880,1016]`, `[1924,600,2280,1016]`, `[2324,600,2712,1016]` (shared top and bottom). The game opens with 1 → 6 (owner: "play to 6th frame"), closes 6 → 1, and shows 1 at the top of the atlas climb. |
| `world/the-sprout-trail/ambient/ambient-bee.png` | 1,314,795 | 2752 × 1536 | One row of six poses of an angry bee flying, facing right. | Runs x 122–473, 519–907, 961–1365, 1423–1800, 1886–2235, 2278–2680, all y 436–956 (shared). Played as a loop at 14 fps, mirrored to face the way it flies. |
| `world/the-sprout-trail/platform/platform-side-anchor.png` | 1,473,167 | 2048 × 2048 | One branch growing from the left, its bare cut end on the left. | Box `[141,529,1945,1475]`, walkable top y 920, walkable stretch x 520–1290 (sets scale and place), solid x 141–1826 (`solidX`: bare end to where art stops within 20 px of the top, alpha ≥ 128, 2026-11-02), root column x 195 (`rootX`: just inside the cut end, whose outline runs x 142–182; set by hand, the World Builder keeps it when an image is re-measured). Wood top droops up to 134 px below y 920 toward the bare end and forks upward past x 1290. Mirrored for the right edge. |
| `pets/boba/boba-celebration.png` | 1,837,546 | 2752 × 1536 | Six poses of Boba celebrating (a jump for joy). | `[124,584,480,1180]`, `[580,660,960,1180]`, `[988,440,1400,1136]`, `[1372,300,1836,956]`, `[1860,528,2216,1124]`, `[2284,704,2656,1180]`; played once at 9 fps. |
| `pets/boba/boba-selection.png` | 1,627,719 | 2752 × 1536 | Six poses of Boba waving or posing for the selection screen. | `[88,456,484,1112]`, `[536,452,928,1112]`, `[968,376,1368,1068]`, `[1396,468,1804,1112]`, `[1788,424,2244,1112]`, `[2288,456,2688,1112]`; looped at 6 fps. |
| `pets/choco/choco-celebration.png` | 1,143,710 | 2752 × 1536 | Six poses of Choco celebrating. | `[108,588,508,924]`, `[552,632,968,928]`, `[1020,540,1396,924]`, `[1452,436,1824,852]`, `[1860,560,2276,928]`, `[2292,592,2696,928]`; played once at 9 fps. |
| `pets/choco/choco-selection.png` | 1,437,988 | 2752 × 1536 | Six poses of Choco for the selection screen. | `[72,624,508,1000]`, `[544,616,1012,1000]`, `[992,540,1404,980]`, `[1396,636,1800,1000]`, `[1840,612,2260,1000]`, `[2268,624,2696,1000]`; looped at 6 fps. |

## App icon (2026-11-02)

`assets/app-icon/`: the owner's Icon Kitchen export (51 files, 5.2 MB): `android/res/mipmap-*` (layered icon with monochrome, copied into the Android project at build time), `android/play_store_512.png`, `ios/`, `web/`. Not in the game's bundle.

### Parts cut from Boba's and the NPCs' art (derived, 2027-01-02)

- `art-3d/boba/parts.png` (1024 × 292, 193 KiB, 1.14 MiB decoded), cut by `art-3d/cut_boba.py` from frame 1 of `boba-idle.png` (box [113,453,503,1034], at 2.5×) and of `boba-selection.png` (box [88,456,484,1112]); hidden areas filled and closed eyes painted by the script.
- `art-3d/<npc>/parts.png` (1024 × about 275, 1.07 MiB decoded each), cut by `art-3d/cut_npcs.py` from poses 1–4 of each `-standing` sheet: heads from poses 1–3, bodies from 1, 3 and 4; the neck under a head is filled by the script, and bits of a neighbouring pose inside a box are dropped. Their sheets baked at 340 px were 0.8–1.3 MiB, so this is no memory saving for the NPCs.

## NPCs (2026-11-03)

`assets/npc/<id>/<id>-standing.png`, PNG RGBA, 2752 × 1536, six poses. Measured with a Node PNG decoder (alpha ≥ 16; Python isn't installed, so `tools/asset_audit.py` was not re-run). Pose boundaries are the column profile's narrowest points. The game reads these from `game/content/npcs/<id>/npc.json`; `npm test` checks they fit.

| NPC | Frames [x0, y0, x1, y1) |
|---|---|
| Baggus | [54,429,490,984] [515,428,942,984] [947,429,1389,984] [1389,428,1835,984] [1845,429,2267,984] [2278,428,2710,984] |
| Coral | [84,501,509,1126] [531,500,957,1126] [957,501,1390,1126] [1390,501,1847,1126] [1847,504,2261,1128] [2271,501,2696,1128] |
| Espi | [120,326,547,1262] [547,325,1006,1262] [1006,325,1436,1261] [1436,325,1861,1261] [1861,326,2282,1262] [2282,326,2725,1262] |
| Joji | [66,435,557,1065] [557,435,992,1065] [992,437,1417,1065] [1417,436,1842,1064] [1842,435,2270,1065] [2270,435,2720,1065] |

**Discrepancy:** in Coral, Espi and Joji neighbouring poses overlap by a few rows of pixels (narrowest columns hold 32–105 visible pixels), so a sliver of a neighbour can show in a frame; not seen at game size.

## Store screenshots (2026-11-04)

`assets/store-registration/` (and `assets/store-screenshots/`, 2026-11-12): not game art, kept out of the game's build by the glob in `game/src/content/content.ts`. Eight JPEGs per folder, 9:16, for Google Play: `phone/` and `tablet-7in/` 1080 × 1920, `tablet-10in/` 1440 × 2560. Captured from the game on the dev server in headless Chrome: its dev buttons hidden, no ads (the browser shows none), climbs started partway with the run timer set by script, so floors and times are illustrative. No feature graphic yet.

## Profile pictures (2026-11-04)

`assets/profile-pictures/`, the owner's art, read by the game from `game.json` `profilePictures`: six JPEGs, all measured 512 × 512: `baggus-1.JPG`, `boba-1.JPG`, `choco-1.JPG`, `coral-1.JPG`, `espi-1.JPG`, `joji-1.JPG`. The owner's stated format is `.jpg`; the files' extension is capitals, so the game's paths and asset glob use `.JPG`, keeping the files as they are.

## Sound (2026-11-03)

27 of the listed files are in place and played by the game (paths in `game/content`). The list of files, paths and target lengths: `SFX_ASSET_LIST.md`. Measured with ffprobe and ffmpeg `volumedetect`; all stereo.

`assets/sfx/`, 44.1 kHz:

| File | Seconds | Peak dB |
|---|---|---|
| `aura-min.mp3` | 0.80 | -1.1 |
| `aura-mid.mp3` | 0.80 | -3.3 |
| `aura-max.mp3` | 0.80 | -4.3 |
| `combo-end.mp3` | 0.48 | -29.7 |
| `combo-tick.mp3` | 0.48 | -20.4 |
| `double-jump-gained.mp3` | 0.60 | -8.7 |
| `item-mana.mp3` | 0.48 | -8.1 |
| `item-treat.mp3` | 0.48 | -50.8 |
| `item-ultimate-orb.mp3` | 0.48 | -1.7 |
| `move-dizzy.mp3` | 1.48 | -0.4 |
| `move-jump.mp3` | 0.48 | -7.7 |
| `move-double-jump.mp3` | 0.48 | 0.0 |
| `move-land-heavy.mp3` | 0.48 | -28.9 |
| `move-land-soft.mp3` | 0.48 | 0.0 |
| `move-step-01.mp3` | 0.48 | -33.3 |
| `move-step-02.mp3` | 0.48 | -29.3 |
| `move-step-03.mp3` | 0.48 | -35.3 |
| `move-wall-bounce.mp3` | 0.48 | -32.7 |
| `move-wall-grab.mp3` | 0.48 | -51.4 |
| `reward-skip.mp3` | 0.48 | -9.2 |
| `skip-lightning.mp3` (48 kHz) | 1.00 | -15.1 |

Skills, one per pet (pet.json `skillSound`):

| File | Seconds | Peak dB |
|---|---|---|
| `assets/pets/boba/boba-skill-carrot-pop.mp3` | 1.54 | -14.6 |
| `assets/pets/choco/choco-skill-pawquake-cast.mp3` | 0.98 | -16.3 |

Music, 48 kHz:

| File | Seconds | Peak dB |
|---|---|---|
| `assets/music/music-home-loop.mp3` | 75 | -0.5 |
| `assets/music/music-game-over.mp3` | 3 | -2.1 |
| `assets/music/music-celebration.mp3` | 6 | -2.1 |
| `assets/world/the-sprout-trail/music/music-climb-loop.mp3` | 120 | -9.4 |

Discrepancies with the list:
- **Nearly silent:** `item-treat` and `move-wall-grab` peak near -51 dB, so they would be inaudible on a phone. `combo-end`, `move-land-heavy`, `move-wall-bounce` and the three steps peak between -29 and -35 dB, far quieter than the rest (`move-land-heavy` is much quieter than `move-land-soft`).
- **Format:** the two music loops are `.mp3`; the list asks for `.ogg`, because MP3 adds a small gap at the loop point.
- **Length:** most of the 0.48 s files are longer than their 0.15–0.4 s targets. The seven checked for silence (`combo-end`, `item-mana`, `item-treat`, `move-land-heavy`, `move-step-01`, `move-wall-bounce`, `move-wall-grab`) all end in 0.14–0.46 s of it. `music-celebration` is 6 s against a 3–5 s target.
- **Skill sounds' length:** the carrot pop is 1.54 s and the Pawquake cast 0.98 s; the list asks for 0.3 s each. Both play in full.
- **Not supplied from the list's "Start with these" items:** 22 `platform-bouncy-bounce`, 35 `double-jump-charging`, 42–46 the `skip-*` sounds, 56 `run-game-over`, 58 `run-new-best`, 65 `store-buy`, 67 `ui-tap`.

## Assets needed (owner, 2026-10-23)

Art that gameplay already uses a temporary stand-in for. Nothing here exists yet.

- **Pawquake burst** (Choco's skill effect). Suggested `assets/world/the-sprout-trail/effects/pawquake.png`, or under `assets/pets/choco/` if it should belong to the pet: a radial paw-print shockwave, 5–6 frames in one row on a transparent background, roughly the size of `landing-multiplier.png`'s poses. Soft mint, cream and warm gold, in the style guide's look. Stand-in: a paw print, ring and sparks drawn in code (`game/src/effects/pawBurst.ts`).
- **Pawquake crack** (optional, 2026-10-25: "a quake impact mid air, like cracking"): a short sheet of the air cracking around a point, transparent, in the style guide's look. Stand-in: jagged cracks, a flash and shards drawn in code (`game/src/pets/choco/quakeCrack.ts`).
- **Ultimate icons** (optional, 2026-10-25): a wind icon (Choco's ultimate) and a rocket icon (Boba's), round-button size. Stand-ins: drawn in code (`game/src/ui/ultimateIcons.ts`), on the ultimate button and the store's ultimate card.
- **Wind ultimate and dizzy stars** (optional): Choco's wind dash look and the exhaustion's dizzy stars are drawn in code (`game/src/pets/choco/windFx.ts`, `game/src/effects/DizzyStars.ts`).
- **Choco stomp pose** (optional). 2–4 frames of a midair paw stomp, like the other pet sheets. Stand-in: his midair frames (the `tricks` sheet is reserved for the momentum flip).
- **Pusher wall base** (2026-10-24): the fixed wall-mounted base with an empty socket the arm slides out of (the spec's two-part pusher; only the arm exists, discrepancy 19). Suggested `assets/world/the-sprout-trail/platform/platform-pusher-base.png`, in the same style as the arm. Stand-in (phase D, built 2026-10-24): a stone block with a dark socket drawn in code (`PUSHER.base`); adding the art as world.json `pusher.base` with its box replaces it without code changes.
- **Falling and fading platforms** (optional, 2026-10-24): a cracked or crumbling variant of the standard platform (and, if wanted, 3–4 frames of it breaking apart), and a misty or translucent variant for the fading one. Stand-in: the standard art with a dusty tint and drawn cracks; the fading one is the standard art faded by code.
- ~~Double-jump icon~~ and ~~Treat~~: delivered 2026-10-23 (`assets/item/`, "Items and the store" above); the drawn stand-ins are gone.

## Discrepancies and questions

Mismatches are reported, not fixed. The art is unchanged.

1. ~~**File count: 20, not 22.**~~ **Resolved 2026-10-21:** 20 files is the complete set. **Later the same day** the owner added `boba-wallgrab.png` and `choco-wallgrab.png`, so there are now 22.
2. ~~**Splash has a baked-in title logo.**~~ **Resolved 2026-10-21:** the logo is accepted as-is; GAME_DESIGN §10.1 and §13 were amended.
3. **No sheet is an equal grid.** The design said not to assume equal cells, and that is confirmed: 458.67 px cells, uneven spacing, and frames that cross cell boundaries. Animation setup needs explicit per-frame rectangles, plus per-frame origins where baselines drift.
4. **`boba-walk.png` frames overlap horizontally.** Frames 4/5 overlap by 19 px with 1,809 visible pixels in the shared area; frames 5/6 by 1 px. Cutting rectangles straight from the source shows slivers of the neighbouring frame. **Resolved 2026-10-21:** frames are cut at runtime from explicit rectangles, and blobs that intrude from a neighbour are cleared (`game/src/pets/petAtlas.ts`). Verified in the game: no cropping, no bleed.
5. **Bouncy frame 5 ("rebound") is not an over-stretch.** It is a near-rest pose, 10 px shorter than rest, so frames 5 and 6 read almost the same. This is not a frame-count mismatch, but the rebound will look subtle.
6. **choco-idle frame 4 is a hop.** The feet lift ~59 px off the baseline. In a looping idle, Choco will hop periodically. Boba's idle has no hop. The hop is kept as authored (idle loop 1–5 at a temporary 6 fps, so roughly one hop per 0.8 s); flag it if it reads as too busy.
7. **Midair sheets mix take-off, airborne and landing poses.** Most clearly choco-midair: crouch → air → landing crouch → standing. There are no separate rising and falling sets. **Resolved 2026-10-21** (GAME_DESIGN §3): on closer inspection both sheets do have distinct poses. Boba: 1 take-off, 2–3 rising, 4 apex (ears-up float), 5 falling, 6 ≈ copy of 1 (unused). Choco: 1 crouched push-off, 2–3 rising, 4 apex (stretched glide), 5 falling (paws reaching down), 6 standing settle (unused). Rise plays 1→3 once; apex and fall are chosen from vertical velocity.
8. **Only one side of the wall is a clean vertical edge.** The right edge is straight; the left bulges. Which contact side(s) are valid is already Open (GAME_DESIGN §7.5). The art favours a pet approaching from the right unless it is flipped. **Resolved 2026-10-21:** both sides are bounce faces (GAME_DESIGN §7.5); the bulging side uses a straight line at its median, x 1141. The rounded top settles at about y 176 (solid from x ≈ 1199 to the straight edge by y 196), which is where the standable top sits.
9. **Pets differ greatly in source size** (Boba ~1.7× taller). **Resolved 2026-10-21:** each pet is scaled from its median idle height to a target share of the 1280 logical height (Boba 13.2%, Choco 10.8%, so they read as comparable), over one shared 72 × 116 collision body.

Also found during Milestone 2: frame 6 is a near-copy of frame 1 (silhouette difference 1.5–4 out of 255) in boba-idle, boba-walk, boba-midair and choco-idle, so those loops play frames 1–5. choco-walk frame 6 is distinct.
10. **Backgrounds are landscape (1.79) for a portrait-first game.** Covering a 9:16 portrait screen with one background shows only ~31% of its width. How tiers map onto a portrait view (cropping, fit-width with vertical stacking, parallax layers) belongs with the Open camera and logical-resolution decision. Portrait-first was **confirmed 2026-10-21**.
11. **Texture memory and download size.** Each 2752 × 1536 image decodes to ~16.9 MB of RGBA; all 22 ≈ 372 MB if loaded at source size, and the download is ~29 MB. Mobile builds will likely need downscaled derivatives produced by a build step into a separate output folder. **Approved 2026-10-21** (TECH_STACK.md §4); not implemented yet. The 2026-10-22 ambient and effect sheets are cut into one small runtime atlas and their sources freed, like the pet sheets.
12. **Ambient and effect sheets are not six equal frames** (2026-10-22). Only `falling` and `floating` have six poses that fit equal cells. Pose counts: `falling-collide` 6, `floating-collide` 4 (plus a speck), `landing` 4, `walking` 4, `landing-multiplier` 5, `running` 3. The game plays the poses that exist; nothing was padded, duplicated, or redrawn. Shorter sheets play their poses at a slightly lower frame rate so the effect lasts about as long as intended.
13. **`walking.png` is a near-copy of `landing.png`.** Same composition and frame positions; the files differ (re-encoded: mean difference ~3/255 per channel, ~2.6% of content pixels by more than 40). The prompts describe them as different effects. Until a distinct walking sheet exists, walking dust uses `walking.png` as delivered, drawn smaller and more transparent than the landing puff so the two still read differently. Question for the owner: is a separate walking sheet coming?
14. **`running.png` has three poses, not six.** The plume never reaches the prompt's "stretched trail", "dispersal" and "disappearance" frames; it ends at its widest pose. The game fades the last pose out instead of cutting it off.
15. **`landing.png` frames 4–6 overlap** in one column span, so they are one dispersing pose in the game.
16. **`landing-multiplier.png` lacks frame 6** and **`floating-collide.png` lacks frames 5–6** (a single speck and an empty cell). Both end on a fade of their last pose.
17. **`platform-store.png` is not six self-contained frames** (2026-10-23). It is one continuous platform the width of the sheet with six stalls on it, so a frame can't be a platform with a stall. The game cuts the stalls only (equal boxes aligned on the stall's body, so swapping frames doesn't shift it) and stands them on the standard platform art, scaled to the store platform's width. The sheet's own platform strip is unused. Question for the owner: is that the intended use, or should a store platform look different from a standard one?
18. **`aura-max.png`'s poses overlap** (2026-10-23). Its swirls and flames run into the neighbouring poses (up to 474 visible px on the midline between two), and pose 6 reaches the image's right edge. The game cuts each pose at the midlines and fades the cut, so each keeps its own flames up to the midline; tips of a neighbour's flames that cross into a pose's box still show faintly at its sides. `aura-min.png` touches lightly in two places; `aura-mid.png` is clean. Question for the owner: can the max poses be delivered with space between them (or as separate images)?
19. **The pusher has no wall base** (2026-10-24). The high-floor spec's pusher is two parts, a fixed wall-mounted base with an empty socket and an arm that slides out of it; `platform-pusher-blocker.png` is only the arm (its prompt asks for the arm alone). Owner's answer: the base will be provided (see "Assets needed"); until then a simple drawn stand-in.
20. **The pusher arm's style differs a little** (2026-10-24). It has clean dark outlines and cel shading (as its prompt asks), while the style guide asks to avoid heavy outlines and favours soft, dimensional shading, so it may read flatter than the rest of the art. Reported only; the art is unchanged.
21. **The carrot's top isn't flat** (2026-10-25). The cut face slopes about 56 px down from the stem half to the tip across the body (y 829 → 885 by x 1592, 942 near the tip), and the stem end curves away. The game stands Boba on one flat line at y 855 across x 640–1720 (on screen the slope is about 6 px across the 120 px walkable stretch, so her feet stay on the art). Reported only; the art is unchanged.
22. **How the rocket attaches to Boba** (2026-10-25). The sheet is the rocket alone, with no straps or rider. The game draws it behind her back, its nozzle near her feet, tilted with her sideways speed. Question for the owner: is that the intended look, or should she ride on top of it?
23. **The atlas has one sheet, not three** (2026-10-26). The owner named `atlas-display`, `atlas-opening` and `atlas-closing`; `atlas.png` holds only the opening (eight poses). As the owner said, the display is its first pose (bobbing) and the closing is the opening played back (6 → 1). Poses 7 and 8 (fully open) are unused. Reported only.
24. **The bee faces right, not up-right** (2026-10-26). Its prompt asks for a bee flying diagonally up and to the right; the poses fly level, facing right. The game mirrors it to the way it flies. Reported only.
25. **The pet celebration and selection poses overlap their neighbours slightly** in a few places (boba-selection 4 and 5 share x 1788–1804; choco-selection 2 and 3 share x 992–1012). The game cuts them with the same blob clean-up as the walk sheets (`petAtlas.ts`). Reported only.
