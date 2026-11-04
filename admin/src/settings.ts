// The owner's settings: stage, key, MAC address, actor. Temporary (handover, section A): kept
// in localStorage, in this browser only, until the forget button. Missing, invalid or blocked
// storage falls back to empty settings, kept in memory only. Never logged, and no message
// repeats a value.
import { ADMIN, type StageId } from './config.ts';

export const SETTINGS_KEY = 'one-more-step-admin:settings';

export interface AdminSettings {
  stage: StageId;
  key: string;
  mac: string;
  actor: string;
}

export interface SettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function emptySettings(): AdminSettings {
  return { stage: ADMIN.defaultStage, key: '', mac: '', actor: ADMIN.defaultActor };
}

const isStage = (value: unknown): value is StageId => value === 'dev' || value === 'prod';
// Header values: anything else makes fetch throw before the request leaves.
const isHeaderValue = (value: string) => /^[\x21-\x7e]+(?: +[\x21-\x7e]+)*$/.test(value);
// What the API takes for X-Admin-Actor.
export const isActor = (value: string) => /^[A-Za-z0-9 ._@-]{1,64}$/.test(value);

export function parseSettings(raw: string | null): AdminSettings {
  const empty = emptySettings();
  if (!raw) return empty;
  try {
    const data = JSON.parse(raw) as { v?: unknown; stage?: unknown; key?: unknown; mac?: unknown; actor?: unknown };
    if (data?.v !== 1) return empty;
    return {
      stage: isStage(data.stage) ? data.stage : empty.stage,
      key: typeof data.key === 'string' ? data.key : '',
      mac: typeof data.mac === 'string' ? data.mac : '',
      actor: typeof data.actor === 'string' && isActor(data.actor) ? data.actor : empty.actor,
    };
  } catch {
    return empty;
  }
}

export function settingsProblem(settings: AdminSettings): string | null {
  if (!settings.key) return 'Enter the admin key.';
  if (!isHeaderValue(settings.key)) return 'The admin key has characters that can’t be sent.';
  if (!settings.mac) return 'Enter the MAC address.';
  if (!isHeaderValue(settings.mac)) return 'The MAC address has characters that can’t be sent.';
  if (!isActor(settings.actor)) return 'The actor must be 1 to 64 letters, digits, spaces or . _ @ -';
  return null;
}

export const isComplete = (settings: AdminSettings) => settingsProblem(settings) === null;

export class SettingsStore {
  private current: AdminSettings;
  private readonly storage: SettingsStorage | null;

  constructor(storage: SettingsStorage | null) {
    this.storage = storage;
    let raw: string | null = null;
    try {
      raw = storage?.getItem(SETTINGS_KEY) ?? null;
    } catch {
      raw = null;
    }
    this.current = parseSettings(raw);
  }

  get(): AdminSettings {
    return { ...this.current };
  }

  // False when the browser wouldn't keep them: they still work until the app closes.
  save(settings: AdminSettings): boolean {
    this.current = { ...settings };
    try {
      if (!this.storage) return false;
      this.storage.setItem(SETTINGS_KEY, JSON.stringify({ v: 1, ...settings }));
      return true;
    } catch {
      return false;
    }
  }

  // False only when the browser wouldn't remove them.
  forget(): boolean {
    this.current = emptySettings();
    try {
      this.storage?.removeItem(SETTINGS_KEY);
      return true;
    } catch {
      return false;
    }
  }
}
