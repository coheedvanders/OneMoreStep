import { CreateProfilePictureUploadDTO, RegisterGuestDTO, UpdateCelebrationMessageDTO, UpdateProfileDTO, UpdateProfilePictureDTO, UpdateUsernameDTO, UserClient, type GuestProfileModel } from '../../../shared/src/services/GuestService.ts';
import { LeaderboardClient, RunClient, SubmitRunDTO, type LeaderboardModel, type RunHistoryModel, type RunModel } from '../../../shared/src/services/OperationService.ts';
import { ONLINE } from '../config/apiConfig.ts';
import { callApi, type ApiResult } from './apiCall.ts';
import { loadGuest, loadOrCreateDeviceId, saveGuest } from './guestStore.ts';
import { countryFromLocales } from './identity.ts';
import { OnlineSync, type SyncApi } from './onlineSync.ts';
import { uploadPicture, type PictureApi, type PictureOutcome } from './picture.ts';
import { makeRun, RunQueue, type WorldType } from './runQueue.ts';

// The game's one door to the API (owner, 2026-11-02; GAME_DESIGN.md §13). The game must
// play the same with no network, a failing API or no addresses set (then all of this is off):
// nothing here blocks a scene, throws into one, or runs per frame. main.ts starts it, so the
// World Builder, which has its own main.ts, never does.

const guestUrl = import.meta.env.VITE_GUEST_API_URL as string | undefined;
const operationUrl = import.meta.env.VITE_OPERATION_API_URL as string | undefined;

const send = (url: RequestInfo, init?: RequestInit) => fetch(url, init);
const users = <T>(use: (client: UserClient) => Promise<T>) => callApi((http) => new UserClient(guestUrl, http), send, use);
const runs = <T>(use: (client: RunClient) => Promise<T>) => callApi((http) => new RunClient(operationUrl, http), send, use);
const boards = <T>(use: (client: LeaderboardClient) => Promise<T>) => callApi((http) => new LeaderboardClient(operationUrl, http), send, use);

const NOT_READY = { ok: false, failure: { kind: 'temporary' } } as const;

let sync: OnlineSync | null = null;
let queue: RunQueue | null = null;
let deviceId: string | null = null;

const syncApi: SyncApi = {
  register: async (device, username, countryCode) => {
    const result = await users((c) => c.registerGuest(new RegisterGuestDTO({ deviceId: device, deviceType: ONLINE.deviceType, countryCode, username })));
    return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
  },
  submitRun: (device, userId, run) =>
    runs((c) =>
      c.submitCompleted(
        device,
        new SubmitRunDTO({ runId: run.runId, userId, worldId: run.worldId, worldType: run.worldType, durationMilliseconds: run.durationMilliseconds, floor: run.floor, dateTimeCompleted: new Date(run.completedAt) }),
      ),
    ),
};

export function startOnline(): void {
  if (sync || !guestUrl || !operationUrl) return;
  deviceId = loadOrCreateDeviceId();
  queue = new RunQueue();
  sync = new OnlineSync({ api: syncApi, queue, deviceId, country: () => countryFromLocales(navigator.languages ?? [navigator.language]) });
  window.addEventListener('online', () => sync?.online());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sync?.kick();
  });
  sync.kick();
}

// A run that really ended (GAME_DESIGN.md §13). Runs outside the API's limits are left out.
export function reportRun(worldId: string, worldType: WorldType, durationMs: number, floor?: number): void {
  if (!sync || !queue) return;
  const run = makeRun(worldId, worldType, durationMs, floor, Date.now());
  if (!run) return;
  queue.add(run);
  sync.kick();
}

function identity(): { userId: string; device: string } | null {
  const { userId, unusable } = loadGuest();
  return userId && deviceId && !unusable ? { userId, device: deviceId } : null;
}

// A 403 or 404 on the stored guest: stop for good (owner, 2026-11-02). getRun's 404 isn't one.
function noteGuestFailure<T>(result: ApiResult<T>): ApiResult<T> {
  if (!result.ok && (result.failure.kind === 'mismatch' || result.failure.kind === 'notFound')) saveGuest({ ...loadGuest(), unusable: true });
  return result;
}

// For the UI: whether this build has an API at all, and how the guest stands.
export const onlineEnabled = () => sync !== null;
export const onlineState = () => sync?.state ?? 'off';
export const isGuestUnusable = () => loadGuest().unusable;
export const myUserId = () => identity()?.userId ?? null;
export const pendingRuns = () => queue?.pending(Date.now()) ?? [];
// The player asked to try now (a 429's wait still holds).
export const retryNow = () => sync?.online();

// The profile. Its picture link expires after an hour: fetch it again, never keep it.
export async function getProfile(): Promise<ApiResult<GuestProfileModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await users((c) => c.getGuest(me.userId, me.device)));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

export async function changeUsername(username: string): Promise<ApiResult<GuestProfileModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await users((c) => c.updateUsername(me.userId, me.device, new UpdateUsernameDTO({ username }))));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

export async function changeCountry(countryCode: string): Promise<ApiResult<GuestProfileModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await users((c) => c.updateProfile(me.userId, me.device, new UpdateProfileDTO({ countryCode }))));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

// A null or blank message removes it. It never touches rank, score or the best run.
export async function changeCelebrationMessage(message: string | null): Promise<ApiResult<GuestProfileModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await users((c) => c.updateCelebrationMessage(me.userId, me.device, new UpdateCelebrationMessageDTO({ message }))));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

export async function changePicture(file: File): Promise<PictureOutcome> {
  const me = identity();
  if (!me) return 'failed';
  const api: PictureApi = {
    createUpload: async (contentType) => {
      const result = await users((c) => c.createProfilePictureUploadUrl(me.userId, me.device, new CreateProfilePictureUploadDTO({ contentType })));
      return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
    },
    queuePicture: (objectKey) => users((c) => c.updateProfilePicture(me.userId, me.device, new UpdateProfilePictureDTO({ objectKey }))),
    pictureVersion: async () => {
      const result = await users((c) => c.getGuest(me.userId, me.device));
      if (!result.ok) return result;
      const profile = result.value?.result;
      return { ok: true, value: profile?.profilePictureKey ? `${profile.profilePictureKey} ${profile.dateTimeModified?.getTime()}` : null };
    },
  };
  const outcome = await uploadPicture(api, file, send as typeof fetch, (ms) => new Promise((done) => setTimeout(done, ms)));
  if (outcome === 'unusable') saveGuest({ ...loadGuest(), unusable: true });
  return outcome;
}

// The player's runs, newest first. Pass back nextCursor; null means the last page.
export async function getRunHistory(cursor?: string | null): Promise<ApiResult<RunHistoryModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await runs((c) => c.getUserRuns(me.userId, me.device, ONLINE.pageSize.history, cursor)));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

// Completed or Rejected; a notFound failure means pending or unknown, which isn't an error.
export async function getRunStatus(runId: string): Promise<ApiResult<RunModel | null>> {
  if (!deviceId) return NOT_READY;
  const device = deviceId;
  const result = await runs((c) => c.getRun(runId, device));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

// The public leaderboards, first page only: each world has its own Atlas and Endless board.
export async function getLeaderboard(type: WorldType, worldId: string): Promise<ApiResult<LeaderboardModel | null>> {
  if (!operationUrl) return NOT_READY;
  const { leaderboard } = ONLINE.pageSize;
  const result = await boards((c) => (type === 'Atlas' ? c.getAtlas(worldId, leaderboard) : c.getEndless(worldId, leaderboard)));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

// Dev-server-only hook for checks in the browser (never in builds).
if (import.meta.env.DEV) (window as unknown as { __online?: unknown }).__online = { getProfile, changeUsername, changeCountry, changePicture, getRunHistory, getRunStatus, getLeaderboard, reportRun, pendingRuns, onlineState };
