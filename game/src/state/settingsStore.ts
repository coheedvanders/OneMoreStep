// The menu's switches (owner, 2026-10-24): sound, screen shake, the counter warnings
// (the mana and double-jump bubbles), the "floors to best" bubble, and left-handed
// controls (off: right-handed). Saved on the
// device like the selected pet: one namespaced key, a versioned JSON value, validated
// on read; a missing or broken value falls back to everything on, and blocked storage
// never crashes (the choice then lasts the session). No imports, so it can be
// unit-tested (tests/settingsStore.test.ts).

export const SETTING_IDS = ['sound', 'shake', 'warnings', 'bestBadge', 'leftHanded', 'showNpcs', 'showDialogues'] as const;
export type SettingId = (typeof SETTING_IDS)[number];
export type GameSettings = Record<SettingId, boolean>;

// Which switches each menu lists, in its order (owner, 2026-11-03: the two new ones only on world selection).
export const MENU_SETTINGS: readonly SettingId[] = ['sound', 'shake', 'warnings', 'showNpcs', 'showDialogues', 'bestBadge', 'leftHanded'];
export const PAUSE_SETTINGS: readonly SettingId[] = ['sound', 'shake', 'warnings', 'bestBadge', 'leftHanded'];

export const DEFAULT_SETTINGS: GameSettings = { sound: true, shake: true, warnings: true, bestBadge: true, leftHanded: false, showNpcs: true, showDialogues: true };
export const SETTINGS_KEY = 'one-more-step:settings';
const VERSION = 1;

// The settings in a stored value: each switch saved as true or false, anything else
// (a missing or new switch) its default. Null when the value isn't ours at all.
export function parseSettings(raw: string | null): GameSettings | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null || (value as { v?: unknown }).v !== VERSION) return null;
    const out = { ...DEFAULT_SETTINGS };
    for (const id of SETTING_IDS) {
      const on = (value as Record<string, unknown>)[id];
      if (typeof on === 'boolean') out[id] = on;
    }
    return out;
  } catch {
    return null;
  }
}

export function serializeSettings(s: GameSettings): string {
  return JSON.stringify({ v: VERSION, ...Object.fromEntries(SETTING_IDS.map((id) => [id, s[id]])) });
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStorage(): KeyValueStorage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export function loadSettings(storage: KeyValueStorage | null = defaultStorage()): GameSettings {
  try {
    return parseSettings(storage?.getItem(SETTINGS_KEY) ?? null) ?? { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

// Returns false if it could not be saved.
export function saveSettings(s: GameSettings, storage: KeyValueStorage | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SETTINGS_KEY, serializeSettings(s));
    return true;
  } catch {
    return false;
  }
}

// The settings for this session: loaded once, kept in memory too.
let now: GameSettings | null = null;

export function getSettings(): GameSettings {
  now ??= loadSettings();
  return now;
}

export function setting(id: SettingId): boolean {
  return getSettings()[id];
}

// Flip a switch and save straight away. Returns the new settings.
export function setSetting(id: SettingId, on: boolean): GameSettings {
  now = { ...getSettings(), [id]: on };
  saveSettings(now);
  return now;
}
