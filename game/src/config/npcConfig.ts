// NPCs on the climb (owner, 2026-11-03; GAME_DESIGN §1). Owner's: the first on platforms 1–10, then
// every 50–80 floors, a line 1.5 s after an NPC comes into view, spoken word by word, gone 1.5 s after the last word.
// TEMPORARY: every other value here.
export const NPCS = {
  placement: { first: [1, 10] as const, minGap: 50, maxGap: 80, minWidthPx: 170 },
  speakAfterVisibleMs: 1500,
  wordMs: 200,
  holdMs: 1500,
  pageHoldMs: 700, // a page's last word, before a long line's next page
  fadeMs: 150,
  petReplyDelayMs: 150,
  // The pet's own lines (owner, 2026-11-03): now and then, and by chance at these moments.
  petTalk: { randomEveryMs: [25000, 60000] as const, chance: { reward: 0.35, momentum: 0.5, skill: 0.25, ultimate: 0.6, ultimateAfter: 0.6 }, minGapMs: 8000 },
  standingHeightPx: 134, // sized like the pet; each NPC's npc.json sizeScale on top
  bakeHeightPx: 340,
  talkFps: 6,
  depth: 2.9, // on its platform, behind the pet and effects
  bubble: { depth: 120, fontSize: 22, maxWidth: 400, maxRows: 2, padding: 12, radius: 16, tail: 10, gap: 12, edge: 8, fill: 0xfff6e6, fillAlpha: 0.6, line: 0x4f7d63, lineAlpha: 0.7, color: '#2b1d14' },
} as const;
