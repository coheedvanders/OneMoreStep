// Run loop (GAME_DESIGN.md §2 Core loop, Confirmed 2026-10-21, revised 2026-10-22):
// the camera only rises, a fall below the screen ends the run, one tap retries, the
// best platform number is saved, and tier banners mark milestones. The run is
// endless; the score is the highest platform number stood on. Values and wording
// marked TEMPORARY are development defaults for details that are still Open.
export const RUN = {
  // TEMPORARY: the run ends once the pet's body is wholly this far below the
  // screen's bottom edge (0 = as soon as it has left the screen).
  fallOutMargin: 0,
  doubleJumpGainedSize: 46, // "+1 JUMP" by the counter, larger than the other pops
  // TEMPORARY: the game-over screen appears this long after the fall (≤ 1 s total,
  // Confirmed), and taps are ignored for a moment after it appears, so a tap that
  // was meant as a jump can't skip it.
  endScreenDelayMs: 350,
  // The game-over screen (owner, 2026-10-27: "make it satisfying; if a new best was
  // reached, an animation that makes the player want to beat their highest more";
  // ui/GameOverPanel.ts). Only this run's floor and time; the floor counts up; a near
  // miss says how close the best was; a new best stamps a ribbon, bursts pastel confetti
  // and treats, turns sun rays behind the card and has the pet celebrate on it. Sizes in
  // logical px, times in ms. TEMPORARY look and values.
  gameOver: {
    card: { width: 600, height: 660, radius: 40 },
    countMs: { min: 450, perFloor: 2, max: 1300 }, // the floor's count-up
    nearMiss: { floors: 10, share: 0.1 }, // within this many floors (or share of the best): "SO CLOSE!"
    confetti: { count: 46, speed: [420, 900], gravity: 1100, lifeMs: 1700, size: [8, 16] },
    treats: { count: 10, speed: [520, 820], gravity: 1500, size: 46, lifeMs: 1500 },
    rays: { count: 14, radius: 560, alpha: 0.22, turnMs: 14000 },
    petScale: 1.15, // the pet standing on the card, × its in-run size
    // The play-again pill (its centre below the card's) and its label, shrunk to fit
    // inside `padX` from each end when a phone's font draws it wider (owner, 2026-10-31).
    pill: { dy: 138, width: 460, height: 104, labelSize: 52, padX: 34 },
    // VIEW LEADERBOARD under it, smaller (owner, 2026-11-04), and the line under them.
    boards: { dy: 232, width: 320, height: 68, labelSize: 30, padX: 24 },
    sublineDy: { withBoards: 298, alone: 228 },
    colors: { confetti: [0x9be3c4, 0xfff3d6, 0xff8fa3, 0x9fd0ff, 0xf6c453, 0xc9b6ff], ribbon: 0xff8fa3, ribbonTail: 0xe86a82, rays: 0xffe08a, pill: 0x3f7a5a },
  },
  retryGuardMs: 300,
  // TEMPORARY: tier banner timing.
  bannerFadeMs: 250,
  bannerHoldMs: 1400,
  // The Falling start and stop lines' notice (owner, 2026-10-30/31): text size, its height
  // on the screen (share of it, under the tier banner), colour, fade and hold. TEMPORARY look.
  fallNotice: { size: 36, at: 0.3, color: '#ffd9a0', fadeMs: 250, holdMs: 1500 },
  // The floor counter's number size, and the banner every `every` floors (2026-10-23
  // feedback: reaching a hundred floors went unnoticed). TEMPORARY.
  floorCounterSize: 48,
  // The "floors to best" bubble under the floor number (owner, 2026-10-24): text size,
  // padding, background alpha, the arrow's size and its distance from the bubble's left
  // edge, where its tip sits against the number's text box bottom, and how long NEW BEST! shows
  // once the old record is passed. TEMPORARY.
  bestBadge: { size: 24, padX: 12, padY: 5, alpha: 0.82, arrowPx: 9, arrowInsetPx: 22, belowNumberPx: -4, newBestMs: 2000 },
  // Tutorial tips (playtest feedback, 2026-10-23), each shown once per device: how long a
  // bubble stays, its look, and when mana counts as low (share of the max). TEMPORARY.
  // Warnings by the counters (owner, 2026-10-24; state/hudWarnings.ts, ui/WarnBubble.ts):
  // the "fewer double jumps" one arms at `lowArmAt` and fires at `lowAt` or fewer. The
  // bubble: dark with an amber edge, the HUD font, `showMs` on screen. TEMPORARY.
  warnings: { lowArmAt: 5, lowAt: 2, showMs: 2600, fadeMs: 250, gapMs: 250, maxQueued: 2, fontSize: 26, maxWidth: 440, padding: 16, arrow: 16, gap: 10, fill: 0x3a2a1f, fillAlpha: 0.93, edge: 0xffb347, textColor: '#fff1c9' },
  // The run's menu (owner, 2026-10-24; ui/PauseMenu.ts): the pause button's size and its
  // gap from the top-right corner. TEMPORARY.
  menu: { buttonSize: 64, margin: 16 },
  // The atlas (owner, 2026-10-26; ui/AtlasBook.ts): the book baked at bakeHeight; drawn
  // bookHeight tall in the book view, its centre bookDy from the screen's centre, the
  // pages' panel from pagesDy, pagesHeight tall; panelBookHeight in the found panel. At
  // the top of an atlas climb it floats displayHeight tall, hoverPx above the platform,
  // bobbing bobPx over bobMs; the found panel comes celebrateMs after the pet finds it.
  atlas: { bakeHeight: 360, bookHeight: 200, bookDy: -500, pagesDy: -370, pagesHeight: 940, panelBookHeight: 170, displayHeight: 96, hoverPx: 90, bobPx: 10, bobMs: 1400, pickupPx: 70, celebrateMs: 1600,
    // The celebration on reaching the top (ui/atlasTriumph.ts): how long the pet cheers
    // first, then the book's rise, the floor count (with `ticks` sounds), a breath, the
    // banner; a tap goes on `tapAfterMs` after it lands, or it goes on by itself after
    // `holdMs`. Positions from the screen's middle. TEMPORARY.
    triumph: { depth: 230, afterMs: 600, riseMs: 700, countMs: 1500, ticks: 18, breathMs: 350, tapAfterMs: 400, holdMs: 2600, bookHeight: 300, bookY: -200, floorsY: 80, timeY: 175, titleY: 300 },
    // Beating your own time instead (ui/timeTriumph.ts). TEMPORARY.
    timeTriumph: { streaks: 26, spinMs: 1300, ticks: 14, watchY: -250, timeY: 20, fasterY: 130, titleY: 280 },
    // Each entry's picture on its page (owner, 2026-10-27; ui/atlasPreviews.ts): baked
    // previewBakeHeight px tall, drawn in a previewW × previewH slot left of its words.
    previewBakeHeight: 160, previewW: 120, previewH: 84,
    // The atlas as an open book (owner, 2026-12-11: "atlas is a book so make it feel like it"):
    // a leather cover, a stitched spine, parchment pages that turn, and a contents page whose
    // chapters each have a stamp. TEMPORARY.
    book: {
      font: 'Georgia, "Times New Roman", serif',
      ink: '#4a2f17', faded: '#8a6a45', cover: 0x6b3f1f, spine: 0x4d2c14, gold: 0xe2b452, paper: 0xf6e8c8, edge: 0xdcc596, ribbon: 0xb8362c,
      rowFirstDy: 214, rowStep: 100, stampRadius: 37, turnMs: 380,
      stamps: {
        story: { icon: '📖', color: 0xd9663b },
        characters: { icon: '🐾', color: 0xd9528a },
        platforms: { icon: '🪵', color: 0x3f9b57 },
        store: { icon: '🛍️', color: 0xd99a1e },
        ambients: { icon: '🦋', color: 0x2f86c9 },
        dangers: { icon: '⚡', color: 0x7a52b8 },
      } as Record<string, { icon: string; color: number }>,
    },
    // The found card (owner, 2026-10-31: "worth it, like the new best"; ui/AtlasBook.ts
    // AtlasFoundPanel, with the new best's confetti, treats, rays and ribbon from
    // RUN.gameOver): its size; the ribbon's centre below its top; the book's centre (from
    // the card's centre), its glow (× the book's height, alpha), when it spins in and for
    // how long; when the ribbon stamps; the title, the unlocked line and the buttons
    // (from the card's centre); how long the words take to come in. TEMPORARY look.
    found: { card: { width: 600, height: 600, radius: 40 }, ribbonBelowTop: 78, bookDy: -60, glowScale: 0.62, glowAlpha: 0.45, bookDelayMs: 150, bookMs: 520, stampAtMs: 750, titleDy: 92, unlockedDy: 168, buttonsDy: 240, revealMs: 260,
      // OPEN and CLOSE: each button's size, its centre this far either side of the card's
      // middle, the label's size, shrunk to fit inside `padX` from each end (owner, 2026-10-31).
      button: { width: 220, height: 64, apart: 130, labelSize: 28, padX: 20 } } },
  // SHARE under a finished climb's card, showing the score.
  scorePill: { width: 560, height: 84, labelSize: 34, padX: 28, color: 0xd9920f },
  tips: { showMs: 4500, fadeMs: 250, gapMs: 400, maxQueued: 2, fontSize: 28, maxWidth: 470, padding: 18, arrow: 18, gap: 8, manaLowShare: 0.5 },
  floorMilestone: { every: 100, size: 84, popMs: 260, holdMs: 1300, fadeMs: 400 },
  // TEMPORARY: how long a pop-up (+1, MAX) takes to rise and fade.
  popMs: 900,
  // A cast's name where it was cast (owner, 2026-10-28): the skill's name or "Double
  // jump!", just above the pet's head, in the world; it stays where it was cast (no rise)
  // and fades (owner, 2026-10-30: "fixed to that location, smaller"). TEMPORARY look.
  // "Rested" (a double jump back after resting on a wall, owner 2026-10-30) shows the same way.
  castPop: { size: 24, above: 24, rise: 0, ms: 1200, edge: 8, skillColor: '#9fd0ff', doubleJumpColor: '#ffd34d', restedColor: '#9be3c4' },
  // TEMPORARY: after the store closes, jump and skill presses are ignored this long,
  // so the tap that closed it can't fire one.
  storeResumeGuardMs: 150,
  // TEMPORARY: the SHOP prompt's centre, this far above the screen's bottom (above the
  // double-jump and mana counters over the control row).
  shopButtonAboveBottom: 330,
  // The floor combo (owner, 2026-10-23): after each qualifying landing the player has
  // `windowMs` to land higher again (TEMPORARY 1 s), spent at full speed on the ground and
  // at `airRate` in the air (owner, 2026-10-31: 90% slower, so 0.1; was half). The combo shows from
  // `showFrom` floors (TEMPORARY), so ordinary single hops don't flash it. Every
  // `treatEvery` floors within one combo earn `treats` treats (owner, 2026-10-23).
  // `wallBounce`: floors each bounce off a trunk adds to the combo (owner, 2026-10-31: +1,
  // starting a combo, refilling the window).
  combo: { windowMs: 1000, airRate: 0.1, showFrom: 2, treatEvery: 50, treats: 1, wallBounce: 1 },
  // The jump meter above the combo (owner, 2026-10-30: "jump distance meter from the launch
  // platform"): from a jump off the ground, the pet's height above the platform it left,
  // live in the air; on landing it shows the landing's height for `holdMs`, then hides.
  // In metres of `pxPerMetre`; `abovePx` over the COMBO label. TEMPORARY unit and look.
  jumpMeter: { pxPerMetre: 100, holdMs: 1000, size: 30, abovePx: 44, color: '#cfeee0' },
  // A big jump (owner, 2026-10-31; state/skipRewards.ts bigJump): landing on a platform at
  // least `metres` above the take-off (in the jump meter's metres) gives `charges`
  // double-jump charges and `mana` mana, within their caps (the owner's values).
  jumpReward: { metres: 7, charges: 2, mana: 1 },
  // Tier names (banners, game-over panel) come from the world's world.json tiers.
  // TEMPORARY wording, except `retry` (Confirmed: TAP TO RETRY).
  copy: {
    // The game-over screen (2026-10-27): its headline by how the run went, the floor and
    // time labels, the call to play again (the game's name, owner: "more engaging words
    // than tap to retry") and the line under it.
    over: {
      nice: 'NICE CLIMB!',
      close: 'SO CLOSE!',
      first: 'FIRST CLIMB!',
      floor: 'FLOOR',
      time: 'TIME',
      again: 'ONE MORE STEP!',
      toBeat: (floors: number, close: boolean) => `${close ? 'Just ' : ''}${floors} floor${floors === 1 ? '' : 's'} to beat your best!`,
      higher: 'Can you climb even higher?',
      boards: 'VIEW LEADERBOARD',
    },
    platform: 'PLATFORM',
    best: 'BEST',
    newBest: 'NEW BEST!',
    bestLine: 'BEST',
    treats: 'TREATS',
    treatPlus: '+1',
    charging: 'Charging',
    doubleJumpGained: '+1 JUMP',
    doubleJumpMax: 'MAX',
    doubleJumpCast: 'Double jump!',
    rested: 'Rested',
    // Passing a Falling start line (owner, 2026-10-30, the owner's words), and a Falling
    // stop line (owner, 2026-10-31; TEMPORARY wording).
    fallStart: 'Platforms starting falling. . .',
    fallStop: 'Platforms stopped falling. . .',
    skillCast: { carrot: 'Carrot!', pawquake: 'Pawquake!' } as Record<string, string>,
    noMana: 'OUT OF MANA',
    manaSpent: (cost: number) => `−${cost}`,
    manaGained: (amount: number) => `+${amount} mana`,
    // The storm cloud's traps (phase C): the label over a trap, and what pops when one is sprung.
    storm: { hold: 'HOLD', lightning: 'ZAP', held: 'HELD!', zapped: (mana: number) => (mana > 0 ? `ZAP! -${mana} mana` : 'ZAP!') },
    floor: 'FLOOR',
    combo: 'COMBO',
    jumpMeter: (metres: number) => `${metres.toFixed(1)} m`,
    comboEnded: (floors: number) => `${floors}!`,
    // Shown once when a combo reaches each aura stage (COMBO_FEEDBACK.stageFrom).
    comboStage: { min: 'NICE!', mid: 'MOMENTUM!', max: 'SKY HIGH!' },
    floorMilestone: (n: number) => `${n} FLOORS!`,
    floorsToBest: (n: number) => `${n} best`,
    bestTied: 'Best tied!',
    newBestBadge: 'NEW BEST!',
    comboFinish: (floors: number) => `COMBO ${floors}!`,
    comboGain: (floors: number) => `+${floors}`,
    // A combo landing that skipped floors (2 or more gained): the big prompt above the pet.
    floorsSkipped: (floors: number) => `+${floors} FLOORS!`,
    // The ultimate (owner, 2026-10-24 as fast play; per pet since 2026-10-25), by the pet's
    // ultimate: the pop when it starts and the notice beside its button when it is ready.
    ultimate: {
      ready: 'ULTIMATE READY!',
      exhausted: 'DIZZY!',
      tapPrompt: 'TAP TAP!',
      start: { wind: 'WIND DASH!', rocket: 'ROCKET!' } as Record<string, string>,
      tap: { wind: 'TAP TO DASH', rocket: 'TAP TO BOOST' } as Record<string, string>,
    },
    // Every tip, for the menu's Tips page and the loading screen (owner, 2026-11-03). TEMPORARY wording.
    tipList: [
      'Treats! Spend them at shops for mana and double jumps.',
      'Tap SHOP on a store platform to spend your treats.',
      'Tap your skill button in the air for a boost. It costs mana.',
      'Low on mana? Touch falling leaves and floating motes to refill it.',
      'Landing on a higher platform charges your double jump. 5 dots = 1 double jump.',
      'JUMP is green: tap it in the air to double jump!',
      'Combo! Keep landing higher, quickly, to keep it going.',
      'Skip floors in a jump: +2 lights your path, and from +4 you earn treats and mana.',
      'Skip the same number of floors twice in a row for a skip chain reward.',
      'Land 7 m or more above your take-off for a BIG JUMP: mana and double-jump charges.',
      'Mushrooms bounce you high. Aim before you land.',
      'Grab a trunk, slide down, and press JUMP to bounce off the wall.',
      'Leaves bend, shake and drop. Don\'t stand on one for long.',
      'Skips charge your ultimate. When its button turns gold, it\'s ready.',
      'During your ultimate, tap as fast as you can. Every tap carries you higher.',
      'Your ultimate leaves you dizzy for a moment. Pick a safe place to use it.',
      'High up, the climb starts falling away beneath you. Keep moving.',
      'Bees chase you and sting your mana. Keep climbing to lose them.',
    ] as readonly string[],
    // Tutorial tips (TEMPORARY wording).
    tips: {
      treat: () => 'Treats! Spend them at shops for mana and double jumps.',
      skill: (button: string, cost: number) => `Tap ${button} in the air for a boost. It costs ${cost} mana.`,
      mana: () => 'Low on mana? Touch falling leaves and floating motes to refill it.',
      charge: () => 'Landing on a higher platform charges your double jump. 5 dots = 1 double jump.',
      doubleJump: () => 'JUMP is green: tap it in the air to double jump!',
      shop: () => 'Tap SHOP to spend your treats.',
      combo: () => 'Combo! Keep landing higher, quickly, to keep it going.',
      // The controls (owner, 2026-11-12): at the first run's start, and the first grab of a trunk.
      move: () => 'Hold < or > to run.',
      jump: () => 'Tap JUMP to hop up through platforms. Hold a direction to jump further.',
      wall: () => 'Hanging on! Tap JUMP to bounce off the trunk.',
    },
    // The run's menu (owner, 2026-10-24). TEMPORARY wording.
    // A chaser bee's sting, a side anchor's ultimate charge, and an empty side anchor
    // (owner, 2026-10-26; the HUD font).
    stung: (mana: number) => `STUNG! -${mana} mana`,
    // A bee outrun (owner, 2026-10-30), and the charges it gave by the double-jump counter.
    outran: 'OUTRAN!',
    // A big jump's reward (owner, 2026-10-31; TEMPORARY wording).
    bigJump: 'BIG JUMP!',
    chargesGained: (n: number) => `+${n}`,
    ultimateGained: (n: number) => `+${n} ultimate`,
    nothingHere: 'nothing here',
    // The atlas (owner, 2026-10-26).
    atlas: {
      found: (world: string) => `You obtained ${world} Atlas!`,
      // The ribbon stamped on the found card (owner, 2026-10-31; TEMPORARY wording).
      foundRibbon: 'ATLAS FOUND!',
      // The celebration before the card, and after a custom climb (TEMPORARY wording).
      triumph: 'YOU MADE IT!',
      cleared: 'CLEARED!',
      beaten: 'NEW BEST TIME!',
      faster: (seconds: string) => `${seconds}s faster!`,
      floors: (n: number) => `${n} FLOORS`,
      unlocked: 'Endless climbs are now open in this world.',
      open: '📖 OPEN',
      close: '✖️ CLOSE',
      back: '◀ BACK',
      closeBook: '📕 CLOSE BOOK',
      contents: '◀ CONTENTS',
      contentsHeading: '~ Contents ~',
      pageNumber: (n: number) => `- ${n} -`,
      title: (world: string) => `${world} Atlas`,
      soon: 'soon',
      comingSoon: 'Coming soon.',
      // The Story page: the world's manga, read inside the game (owner, 2026-10-27; ui/StoryReader.ts).
      story: { close: 'CLOSE', newTab: 'Open in a new tab', loading: 'Opening the story…' },
      sections: { directory: '', story: 'Story', characters: 'Characters', platforms: 'Platforms', store: 'Store', ambients: 'Interactive ambients', dangers: 'Dangers' } as Record<string, string>,
    },
    menu: {
      title: 'PAUSED',
      actions: { resume: 'RESUME', openAtlas: 'OPEN ATLAS', restart: 'RESTART', changePet: 'CHANGE PET', home: 'HOME', builder: 'BACK TO BUILDER' },
      switches: { sound: 'Sound', shake: 'Screen shake', warnings: 'Tips messages', showNpcs: 'Show NPC', showDialogues: 'Show Dialogues', bestBadge: 'Floors to best', leftHanded: 'Controls' },
      on: 'ON',
      off: 'OFF',
      // Asked before leaving a climb that has started (owner, 2026-11-03).
      leave: { title: 'Leave this climb?', body: "You'll lose your progress on this climb.", stay: 'KEEP CLIMBING' },
      // The Controls switch: which hand JUMP is under.
      hands: { left: 'LEFT', right: 'RIGHT' },
    },
    // The counter warnings' wording (HUD font: letters, digits and + - ! ? : . , % / ' only).
    warnings: {
      manaShort: () => 'Out of mana!',
      doubleJumpsOut: () => 'No double jumps!',
      doubleJumpsLow: (left: number) => `Only ${left} double jump${left === 1 ? '' : 's'} left!`,
    },
    comboTreats: (count: number) => `+${count} treat${count === 1 ? '' : 's'}`,
    time: 'TIME',
    shopButton: 'SHOP',
    shop: {
      treats: 'Treats',
      mana: 'Mana',
      doubleJumps: 'Double jumps',
      buy: 'BUY',
      close: 'CLOSE',
      full: 'FULL',
      soldOut: 'SOLD OUT',
      left: (n: number) => `${n} left`,
      tooPoor: 'NEED',
      items: { mana: 'Mana refill', doubleJump: 'Double jump', ultimate: 'Ultimate charge' } as Record<string, string>,
      restores: {
        mana: (n: number) => `+${n} mana`,
        doubleJump: (n: number) => `+${n} double jump${n === 1 ? '' : 's'}`,
        ultimate: (n: number) => `+${n} ultimate charge`,
      } as Record<string, (n: number) => string>,
    },
    skillButton: { carrot: 'CARROT', pawquake: 'QUAKE' } as Record<string, string>,
  },
} as const;
