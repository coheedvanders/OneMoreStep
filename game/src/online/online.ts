import type { MyChange } from './leaderboardPages';
import { AcceptTermsDTO, CreateReportDTO, RecoverGuestDTO, RegisterGuestDTO, UpdateCelebrationMessageDTO, UpdateProfileDTO, UpdateProfilePictureDTO, UpdateUsernameDTO, UserClient, type GuestProfileModel } from '../../../shared/src/services/GuestService.ts';
import { LeaderboardClient, RunClient, SubmitRunDTO, type LeaderboardModel, type RunHistoryModel, type RunModel, CreateIssueDTO, IssueClient, WalletClient, ImportWalletDTO, WalletEventsDTO, WalletEventDTO, ClimbClient, CustomClimbClient, CreateCustomClimbDTO, EnterCustomClimbDTO, FavoriteClient, UpdateCustomClimbDTO, RateCustomClimbDTO, type CustomClimbModel, type ClimbVersionModel } from '../../../shared/src/services/OperationService.ts';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig.ts';
import { isCustomBoard } from '../custom/myClimbs.ts';
import { Capacitor } from '@capacitor/core';
import { randomProfilePicture } from '../../../shared/src/content/schema.ts';
import { ONLINE } from '../config/apiConfig.ts';
import { GAME } from '../content/content.ts';
import { callApi, type ApiResult } from './apiCall.ts';
import { loadGuest, loadOrCreateDeviceId, saveGuest } from './guestStore.ts';
import { countryFromLocales, newUuid } from './identity.ts';
import { OnlineSync, type SyncApi } from './onlineSync.ts';
import { makeRun, RunQueue, treatFields, type WorldType } from './runQueue.ts';
import { loadRecoveryCode, normalizeRecoveryCode, saveRecoveryCode } from './recoveryStore.ts';
import { WalletQueue } from './walletQueue.ts';
import { setTreatBalance, treatBalance } from '../state/treatStore.ts';
import type { TreatSnapshot } from '../state/treatStats.ts';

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
const issues = <T>(use: (client: IssueClient) => Promise<T>) => callApi((http) => new IssueClient(operationUrl, http), send, use);
const wallets = <T>(use: (client: WalletClient) => Promise<T>) => callApi((http) => new WalletClient(operationUrl, http), send, use);
const climbs = <T>(use: (client: ClimbClient) => Promise<T>) => callApi((http) => new ClimbClient(operationUrl, http), send, use);
const myClimbsApi = <T>(use: (client: CustomClimbClient) => Promise<T>) => callApi((http) => new CustomClimbClient(operationUrl, http), send, use);
const favorites = <T>(use: (client: FavoriteClient) => Promise<T>) => callApi((http) => new FavoriteClient(operationUrl, http), send, use);

const NOT_READY = { ok: false, failure: { kind: 'temporary' } } as const;

let sync: OnlineSync | null = null;
let wallet: WalletQueue | null = null;
let queue: RunQueue | null = null;
let deviceId: string | null = null;

const syncApi: SyncApi = {
  register: async (device, username, countryCode) => {
    const result = await users((c) => c.registerGuest(new RegisterGuestDTO({ deviceId: device, deviceType: Capacitor.isNativePlatform() ? ONLINE.deviceType.native : ONLINE.deviceType.web, countryCode, username, profilePictureRef: randomProfilePicture(GAME.profilePictures, Math.random) })));
    return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
  },
  createRecoveryCode: async (device, userId) => {
    const result = await users((c) => c.createRecoveryCode(userId, device));
    return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
  },
  getWallet: async (device, userId) => {
    const result = await wallets((c) => c.getWallet(userId, device));
    return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
  },
  importWallet: async (device, userId, balance) => {
    const result = await wallets((c) => c.importBalance(userId, device, new ImportWalletDTO({ balance })));
    return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
  },
  sendWalletEvents: async (device, userId, events) => {
    const body = new WalletEventsDTO({ events: events.map((e) => new WalletEventDTO({ eventId: e.eventId, kind: e.kind, earned: e.earned, spent: e.spent, floor: e.floor, custom: !!e.custom, dateTimeOccurred: new Date(e.at) })) });
    const result = await wallets((c) => c.applyEvents(userId, device, body));
    return result.ok ? { ok: true, value: result.value?.result?.wallet ?? null } : result;
  },
  submitRun: (device, userId, run) =>
    runs((c) =>
      c.submitCompleted(
        device,
        new SubmitRunDTO({ runId: run.runId, userId, worldId: run.worldId, worldType: run.worldType, durationMilliseconds: run.durationMilliseconds, floor: run.floor, dateTimeCompleted: new Date(run.completedAt), ...treatFields(run) }),
      ),
    ),
};

export function startOnline(): void {
  if (sync || !guestUrl || !operationUrl) return;
  deviceId = loadOrCreateDeviceId();
  queue = new RunQueue();
  wallet = new WalletQueue();
  // Climbs the last session left open ended with it.
  wallet.closeAllOpen();
  sync = new OnlineSync({ api: syncApi, queue, wallet, treats: { get: treatBalance, set: (n) => void setTreatBalance(n) }, deviceId, country: () => countryFromLocales(navigator.languages ?? [navigator.language]) });
  window.addEventListener('online', () => sync?.online());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sync?.kick();
  });
  sync.kick();
}

// The treat wallet (owner, 2026-11-12). A real climb (not a test-play or the random run) opens its
// event when it starts, updates it as treats come and go, and closes it when it ends; the sync
// sends closed ones. All do nothing while the online features are off.
export function walletClimbStart(custom = false): string | null {
  if (!wallet) return null;
  const eventId = newUuid();
  wallet.openClimb(eventId, Date.now(), custom);
  return eventId;
}

export function walletClimbUpdate(eventId: string | null, counts: { earned: number; spent: number; floor: number }): void {
  if (wallet && eventId) wallet.updateClimb(eventId, counts);
}

export function walletClimbEnd(eventId: string | null): void {
  if (!wallet || !eventId) return;
  wallet.closeClimb(eventId);
  sync?.kick();
}

export function walletGift(): void {
  if (!wallet) return;
  wallet.addGift(newUuid(), Date.now());
  sync?.kick();
}

// A run that really ended (GAME_DESIGN.md §13). Runs outside the API's limits are left out.
// `treats` is the run's treat snapshot (custom climbs' Phase 0), sent with it for measuring.
export function reportRun(worldId: string, worldType: WorldType, durationMs: number, floor?: number, treats?: TreatSnapshot): void {
  if (!sync || !queue) return;
  const run = makeRun(worldId, worldType, durationMs, floor, Date.now(), treats);
  if (!run) return;
  queue.add(run);
  sync.kick();
}

function identity(): { userId: string; device: string } | null {
  const { userId, unusable } = loadGuest();
  return userId && deviceId && !unusable ? { userId, device: deviceId } : null;
}

// A 403 on the stored guest: stop for good (owner, 2026-11-02). A 404 USER_NOT_FOUND: it's gone,
// deleted through the web page, so start again as a new guest (owner, 2026-11-04). getRun's 404
// isn't about the guest, nor is a report's, so those two don't come through here.
function noteGuestFailure<T>(result: ApiResult<T>): ApiResult<T> {
  if (!result.ok && result.failure.kind === 'mismatch') saveGuest({ ...loadGuest(), unusable: true });
  if (!result.ok && result.failure.kind === 'notFound' && result.failure.code === 'USER_NOT_FOUND') sync?.startOver();
  return result;
}

// For the UI: whether this build has an API at all, and how the guest stands.
export const onlineEnabled = () => sync !== null;
export const onlineState = () => sync?.state ?? 'off';
export const isDeletionPending = () => sync?.deletionPending ?? false;
export const isGuestUnusable = () => loadGuest().unusable;
export const myUserId = () => identity()?.userId ?? null;
export const pendingRuns = () => queue?.pending(Date.now()) ?? [];
// The player asked to try now (a 429's wait still holds).
export const retryNow = () => sync?.online();

// The player's latest change, in memory. A board can hold the old details for a while (the API
// caches its pages), so the player's own row and rank bar lay this over them.
let myChange: MyChange | null = null;
export const myRecentChange = () => myChange;

function noteMyChange(result: ApiResult<GuestProfileModel | null>): ApiResult<GuestProfileModel | null> {
  if (result.ok && result.value) myChange = { details: result.value, at: Date.now() };
  return result;
}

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
  return noteMyChange(result.ok ? { ok: true, value: result.value?.result ?? null } : result);
}

export async function changeCountry(countryCode: string): Promise<ApiResult<GuestProfileModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await users((c) => c.updateProfile(me.userId, me.device, new UpdateProfileDTO({ countryCode }))));
  return noteMyChange(result.ok ? { ok: true, value: result.value?.result ?? null } : result);
}

// The name always comes from the game's own list (ui/ProfilePanel.ts).
export async function changeProfilePicture(profilePictureRef: string): Promise<ApiResult<GuestProfileModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await users((c) => c.updateProfilePicture(me.userId, me.device, new UpdateProfilePictureDTO({ profilePictureRef }))));
  return noteMyChange(result.ok ? { ok: true, value: result.value?.result ?? null } : result);
}

// Accepting the same version again keeps the first date.
export async function acceptTerms(termsVersion: string): Promise<ApiResult<GuestProfileModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await users((c) => c.acceptTerms(me.userId, me.device, new AcceptTermsDTO({ termsVersion }))));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

// A null or blank message removes it. It never touches rank, score or the best run.
export async function changeCelebrationMessage(message: string | null): Promise<ApiResult<GuestProfileModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await users((c) => c.updateCelebrationMessage(me.userId, me.device, new UpdateCelebrationMessageDTO({ message }))));
  return noteMyChange(result.ok ? { ok: true, value: result.value?.result ?? null } : result);
}

// Reports a name or message (owner, 2026-11-04). The API keeps its own copy of the text. A 404
// here is about the target, so it doesn't count against this guest; only the 403 does.
export async function reportPlayer(targetUserId: string, reason: 'USERNAME' | 'CELEBRATION_MESSAGE'): Promise<ApiResult<unknown>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = await users((c) => c.createReport(me.userId, me.device, new CreateReportDTO({ targetUserId, reason })));
  if (!result.ok && result.failure.kind === 'mismatch') saveGuest({ ...loadGuest(), unusable: true });
  return result;
}

// A private message to the owner (owner, 2026-11-04). It needs a guest, but no terms; nothing
// reads it back in the game.
export async function sendIssue(text: string): Promise<ApiResult<unknown>> {
  if (loadGuest().unusable) return { ok: false, failure: { kind: 'mismatch' } };
  const me = identity();
  if (!me) return NOT_READY;
  return noteGuestFailure(await issues((c) => c.createIssue(me.userId, me.device, new CreateIssueDTO({ text }))));
}

// Delete my data (owner, 2026-11-04): online data only, game progress stays on the device. Once
// the API has it (or already has no such guest) this device starts as a new guest, without the
// stored guest or waiting runs. It can't be undone.
export async function deleteMyData(): Promise<ApiResult<unknown>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = await users((c) => c.deleteData(me.userId, me.device));
  if (result.ok) sync?.startOver();
  return noteGuestFailure(result);
}

// The player's runs, newest first. Pass back nextCursor; null means the last page.
// The recovery code (owner, 2026-11-12). The API sends a code only when it makes one, so this
// device's copy is what Profile shows; null until the background sync has one.
export const myRecoveryCode = () => loadRecoveryCode(myUserId());

// NEW CODE: the old one stops working at once.
export async function newRecoveryCode(): Promise<ApiResult<string | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await users((c) => c.createRecoveryCode(me.userId, me.device)));
  if (!result.ok) return result;
  const code = result.value?.result?.recoveryCode ?? null;
  // Shown either way; if storage is blocked the copy just isn't kept for next time.
  if (code) saveRecoveryCode(me.userId, code);
  return { ok: true, value: code };
}

// Moves the player's own guest to this device. This device's guest until now is deleted by
// the API; runs still waiting here are sent as the recovered player. A code that isn't one
// fails here as the API would, without a request.
export async function recoverWithCode(typed: string): Promise<ApiResult<GuestProfileModel | null>> {
  const code = normalizeRecoveryCode(typed);
  if (!code) return { ok: false, failure: { kind: 'invalid', message: null, code: 'RECOVERY_CODE_INVALID' } };
  if (!deviceId || !guestUrl) return NOT_READY;
  const device = deviceId;
  const deviceType = Capacitor.isNativePlatform() ? ONLINE.deviceType.native : ONLINE.deviceType.web;
  const result = await users((c) => c.recover(new RecoverGuestDTO({ deviceId: device, deviceType, recoveryCode: code })));
  if (!result.ok) return result;
  const profile = result.value?.result ?? null;
  if (profile?.userId) {
    saveGuest({ userId: profile.userId, pendingUsername: null, unusable: false });
    saveRecoveryCode(profile.userId, code);
    myChange = null;
    sync?.kick();
  }
  return { ok: true, value: profile };
}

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

// The public leaderboards: each world has its own Atlas and Endless board. Pass back nextCursor
// for the next page; null means the last page. Only on the player's asking: each page costs reads.
export async function getLeaderboard(type: WorldType, worldId: string, cursor?: string | null): Promise<ApiResult<LeaderboardModel | null>> {
  if (!operationUrl) return NOT_READY;
  const { leaderboard } = ONLINE.pageSize;
  // A private custom climb's board answers only players who can open the climb.
  const me = isCustomBoard(worldId) ? identity() : null;
  const result = await boards((c) => (type === 'Atlas' ? c.getAtlas(worldId, leaderboard, cursor, me?.userId, me?.device) : c.getEndless(worldId, leaderboard, cursor, me?.userId, me?.device)));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

// Custom climbs (owner, 2026-11-13; docs/CUSTOM_CLIMBS_PLAN.md Phase 3): the player's own climbs,
// creating one (the server takes its cost from the wallet), and a version's climb to play.
export async function getMyClimbs(): Promise<ApiResult<CustomClimbModel[] | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await myClimbsApi((c) => c.getMyClimbs(me.userId, me.device)));
  return result.ok ? { ok: true, value: result.value?.result?.climbs ?? null } : result;
}

export async function createClimb(name: string, baseWorldId: string, visibility: 'public' | 'private', climb: unknown, cost: number): Promise<ApiResult<CustomClimbModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await myClimbsApi((c) => c.createClimb(me.userId, me.device, new CreateCustomClimbDTO({ name, baseWorldId, visibility, climb }))));
  if (!result.ok) return result;
  // The server took the cost from its balance; the device's follows, and the next sync settles it.
  setTreatBalance(Math.max(0, treatBalance() - cost));
  return { ok: true, value: result.value?.result ?? null };
}

export async function getClimbVersion(climbId: string, version: number): Promise<ApiResult<ClimbVersionModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = await climbs((c) => c.getClimbVersion(climbId, version, me.userId, me.device));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

// Finding and playing other players' climbs (owner, 2026-11-14; Phase 4). The lists and search
// are public; the rest need the guest. Pass back nextCursor; null means the last page.
export type ClimbPage = { climbs: CustomClimbModel[]; nextCursor: string | null };

const asPage = (value: { result?: { climbs?: CustomClimbModel[]; nextCursor?: string | null } } | null | undefined): ClimbPage => ({ climbs: value?.result?.climbs ?? [], nextCursor: value?.result?.nextCursor ?? null });

export async function listClimbs(sort: 'new' | 'cleared' | 'rated', cursor?: string | null): Promise<ApiResult<ClimbPage>> {
  if (!operationUrl) return NOT_READY;
  const result = await climbs((c) => c.listClimbs(sort, CUSTOM_CLIMBS.listPageSize, cursor));
  return result.ok ? { ok: true, value: asPage(result.value) } : result;
}

export async function searchClimbs(name: string, cursor?: string | null): Promise<ApiResult<ClimbPage>> {
  if (!operationUrl) return NOT_READY;
  const result = await climbs((c) => c.searchClimbs(name, CUSTOM_CLIMBS.listPageSize, cursor));
  return result.ok ? { ok: true, value: asPage(result.value) } : result;
}

// One climb as this player sees it (access, favourite, and the pass if theirs).
export async function getClimb(climbId: string): Promise<ApiResult<CustomClimbModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await climbs((c) => c.getClimb(climbId, me.userId, me.device)));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

// Public: 25 treats, or the day's free entry, taken by the server; private: the pass, free. The
// device reads the server's balance again afterwards (it can't know which one was used).
export async function enterClimb(climbId: string, pass?: string | null): Promise<ApiResult<CustomClimbModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await myClimbsApi((c) => c.enterClimb(me.userId, climbId, me.device, new EnterCustomClimbDTO({ pass: pass ?? null }))));
  if (!result.ok) return result;
  sync?.refreshWallet();
  return { ok: true, value: result.value?.result ?? null };
}

export async function getFavoriteClimbs(): Promise<ApiResult<CustomClimbModel[]>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await favorites((c) => c.getFavorites(me.userId, me.device)));
  return result.ok ? { ok: true, value: result.value?.result?.climbs ?? [] } : result;
}

export async function setFavoriteClimb(climbId: string, pinned: boolean): Promise<ApiResult<unknown>> {
  const me = identity();
  if (!me) return NOT_READY;
  return noteGuestFailure(await favorites((c) => (pinned ? c.pinClimb(me.userId, climbId, me.device) : c.unpinClimb(me.userId, climbId, me.device))));
}

// The owner's own: a new pass (private only), or public/private (public goes to review).
export async function newClimbPass(climbId: string): Promise<ApiResult<CustomClimbModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await myClimbsApi((c) => c.newPass(me.userId, climbId, me.device)));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

export async function setClimbVisibility(climbId: string, visibility: 'public' | 'private'): Promise<ApiResult<CustomClimbModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await myClimbsApi((c) => c.updateClimb(me.userId, climbId, me.device, new UpdateCustomClimbDTO({ visibility }))));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

// Phase 5 (owner, 2026-11-14): 1–5 stars and a preset reaction (or none), after a clear; rating
// again replaces it. Answers the climb with its new counts.
export async function rateClimb(climbId: string, stars: number, reactionId: string | null): Promise<ApiResult<CustomClimbModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await myClimbsApi((c) => c.rateClimb(me.userId, climbId, me.device, new RateCustomClimbDTO({ stars, reactionId }))));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

// Dev-server-only hook for checks in the browser (never in builds).
if (import.meta.env.DEV) (window as unknown as { __online?: unknown }).__online = { getProfile, changeProfilePicture, changeUsername, changeCountry, changeCelebrationMessage, acceptTerms, reportPlayer, deleteMyData, getRunHistory, getRunStatus, getLeaderboard, reportRun, pendingRuns, onlineState, getMyClimbs, getClimbVersion, listClimbs, searchClimbs, getClimb, enterClimb, getFavoriteClimbs, setFavoriteClimb, newClimbPass, setClimbVisibility, rateClimb };
