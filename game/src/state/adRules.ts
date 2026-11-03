// When ads may play (owner's plan, 2026-11-03; GAME_DESIGN §13b), and the record of them kept on
// the device. Pure, no imports (tests/adRules.test.ts). The rule behind it: no ad buys an
// advantage in a ranked run, nothing plays during a climb, and a retry is never always an ad.

export const ADS_KEY = 'one-more-step:ads';
const VERSION = 1;

export interface AdRecord {
  sessions: number; // times the game has started, this one included
  firstSeenAt: number | null; // when this device first ran the game with ads (ms since 1970)
  lastAdAt: number | null; // when the last full-screen ad played (ms since 1970)
  runsSinceAd: number; // runs ended since then
  picksSinceAd: number; // climb types picked since then
  giftDay: string | null; // the local day the daily treat gift was last taken
}

export interface VideoRules {
  minGapMs: number; // since the last full-screen ad of any kind
  minRuns: number; // before a retry video
  minPicks: number; // before a climb-pick video
  newPlayerMs: number; // no climb-pick video until a player is this old
}

export const NO_ADS_YET: AdRecord = { sessions: 0, firstSeenAt: null, lastAdAt: null, runsSinceAd: 0, picksSinceAd: 0, giftDay: null };

export function parseAdRecord(raw: string | null): AdRecord | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { v, sessions, firstSeenAt = null, lastAdAt, runsSinceAd, picksSinceAd = 0, giftDay } = value as Record<string, unknown>;
    if (v !== VERSION || !isCount(sessions) || !isCount(runsSinceAd) || !isCount(picksSinceAd)) return null;
    if (lastAdAt !== null && !isCount(lastAdAt)) return null;
    if (firstSeenAt !== null && !isCount(firstSeenAt)) return null;
    if (giftDay !== null && typeof giftDay !== 'string') return null;
    return { sessions, firstSeenAt, lastAdAt, runsSinceAd, picksSinceAd, giftDay };
  } catch {
    return null;
  }
}

export function serializeAdRecord(record: AdRecord): string {
  return JSON.stringify({ v: VERSION, ...record });
}

function isCount(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0;
}

// Sometimes, not always: never in a first session or after a new best, and only with both
// enough time and enough runs since the last ad, so that quick falls don't bring more ads.
// A last ad "in the future" (the device's clock moved back) doesn't hold ads off for good.
export function retryVideoDue(record: AdRecord, now: number, rules: VideoRules, newBest: boolean): boolean {
  if (newBest || record.runsSinceAd < rules.minRuns) return false;
  return videoAllowed(record, now, rules);
}

// After picking ATLAS or ENDLESS: sometimes too, counted in picks. Players usually pick once a
// session, so time alone would put an ad at the start of nearly every session. A new player gets
// none (owner, 2026-11-03). A first-seen time "in the future" (a clock moved back) isn't new.
export function climbPickVideoDue(record: AdRecord, now: number, rules: VideoRules): boolean {
  const seen = record.firstSeenAt;
  if (seen === null || (seen <= now && now - seen < rules.newPlayerMs)) return false;
  return record.picksSinceAd >= rules.minPicks && videoAllowed(record, now, rules);
}

function videoAllowed(record: AdRecord, now: number, rules: VideoRules): boolean {
  if (record.sessions <= 1) return false;
  if (record.lastAdAt === null || record.lastAdAt > now) return true;
  return now - record.lastAdAt >= rules.minGapMs;
}

// The device's local day, like 2026-11-03.
export function dayOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function giftAvailable(record: AdRecord, today: string): boolean {
  return record.giftDay !== today;
}
