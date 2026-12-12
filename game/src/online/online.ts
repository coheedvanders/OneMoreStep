import type { MyChange } from './leaderboardPages';
import { AcceptTermsDTO, CreateReportDTO, RecoverGuestDTO, RegisterGuestDTO, UpdateAssistMessageDTO, UpdateCelebrationMessageDTO, UpdateProfileDTO, UpdateProfilePictureDTO, UpdateUsernameDTO, UserClient, type GuestProfileModel } from '../../../shared/src/services/GuestService.ts';
import { LeaderboardClient, RunClient, SubmitRunDTO, type LeaderboardModel, type RunHistoryModel, type RunModel, CreateIssueDTO, IssueClient, WalletClient, ImportWalletDTO, WalletEventsDTO, WalletEventDTO, ClimbClient, CustomClimbClient, CreateCustomClimbDTO, EnterCustomClimbDTO, FavoriteClient, UpdateCustomClimbDTO, RateCustomClimbDTO, GiftClient, SendTreatsDTO, HelpClient, AskForHelpDTO, type HelpListModel, type HelpRequestModel, type MyHelpModel, type TreatGiftsModel, type SentTreatsModel, type CustomClimbModel, type ClimbVersionModel } from '../../../shared/src/services/OperationService.ts';
import type { CardLook } from '../state/cardColors';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig.ts';
import { isCustomBoard } from '../custom/myClimbs.ts';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { randomProfilePicture } from '../../../shared/src/content/schema.ts';
import { ONLINE } from '../config/apiConfig.ts';
import { GAME } from '../content/content.ts';
import { callApi, type ApiResult } from './apiCall.ts';
import { nativeFetch } from './nativeFetch.ts';
import { loadGuest, loadOrCreateDeviceId, saveGuest } from './guestStore.ts';
import { countryFromLocales, newUuid } from './identity.ts';
import { OnlineSync, type SyncApi } from './onlineSync.ts';
import { makeRun, RunQueue, treatFields, type WorldType } from './runQueue.ts';
import { loadRecoveryCode, normalizeRecoveryCode, saveRecoveryCode } from './recoveryStore.ts';
import { WalletQueue } from './walletQueue.ts';
import { addTreats, setTreatBalance, spendTreats, treatBalance } from '../state/treatStore.ts';
import type { TreatSnapshot } from '../state/treatStats.ts';
import { guardedFetch, isLimited } from '../state/limitedPlay.ts';

// The game's one door to the API (owner, 2026-11-02; GAME_DESIGN.md §13). The game must
// play the same with no network, a failing API or no addresses set (then all of this is off):
// nothing here blocks a scene, throws into one, or runs per frame. main.ts starts it, so the
// World Builder, which has its own main.ts, never does.

const guestUrl = import.meta.env.VITE_GUEST_API_URL as string | undefined;
const operationUrl = import.meta.env.VITE_OPERATION_API_URL as string | undefined;

// The platform the API is told about: the Android app, the iOS app, or a browser.
const deviceTypeNow = (): string => {
  const platform = Capacitor.getPlatform();
  return platform === 'ios' ? ONLINE.deviceType.ios : platform === 'android' ? ONLINE.deviceType.android : ONLINE.deviceType.web;
};

// The one door to the network. The limited play mode refuses here, under every other check (owner, 2026-12-12).
// The apps send natively (no preflight, ./nativeFetch.ts); a browser build keeps fetch.
const send = guardedFetch(
  Capacitor.isNativePlatform()
    ? nativeFetch((options) => CapacitorHttp.request(options), ONLINE.requestTimeoutMs)
    : (url: RequestInfo, init?: RequestInit) => fetch(url, init),
);
const users = <T>(use: (client: UserClient) => Promise<T>) => callApi((http) => new UserClient(guestUrl, http), send, use);
const runs = <T>(use: (client: RunClient) => Promise<T>) => callApi((http) => new RunClient(operationUrl, http), send, use);
const boards = <T>(use: (client: LeaderboardClient) => Promise<T>) => callApi((http) => new LeaderboardClient(operationUrl, http), send, use);
const issues = <T>(use: (client: IssueClient) => Promise<T>) => callApi((http) => new IssueClient(operationUrl, http), send, use);
const wallets = <T>(use: (client: WalletClient) => Promise<T>) => callApi((http) => new WalletClient(operationUrl, http), send, use);
const climbs = <T>(use: (client: ClimbClient) => Promise<T>) => callApi((http) => new ClimbClient(operationUrl, http), send, use);
const myClimbsApi = <T>(use: (client: CustomClimbClient) => Promise<T>) => callApi((http) => new CustomClimbClient(operationUrl, http), send, use);
const gifts = <T>(use: (client: GiftClient) => Promise<T>) => callApi((http) => new GiftClient(operationUrl, http), send, use);
const helpApi = <T>(use: (client: HelpClient) => Promise<T>) => callApi((http) => new HelpClient(operationUrl, http), send, use);
const favorites = <T>(use: (client: FavoriteClient) => Promise<T>) => callApi((http) => new FavoriteClient(operationUrl, http), send, use);

const NOT_READY = { ok: false, failure: { kind: 'temporary' } } as const;

let sync: OnlineSync | null = null;
let wallet: WalletQueue | null = null;
let queue: RunQueue | null = null;
let deviceId: string | null = null;

const syncApi: SyncApi = {
  register: async (device, username, countryCode) => {
    const result = await users((c) => c.registerGuest(new RegisterGuestDTO({ deviceId: device, deviceType: deviceTypeNow(), countryCode, username, profilePictureRef: randomProfilePicture(GAME.profilePictures, Math.random) })));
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
  sync = new OnlineSync({ api: syncApi, allowed: () => !isLimited(), queue, wallet, treats: { get: treatBalance, set: (n) => void setTreatBalance(n) }, deviceId, country: () => countryFromLocales(navigator.languages ?? [navigator.language]) });
  window.addEventListener('online', () => sync?.online());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sync?.kick();
  });
  sync.kick();
}

// The full game starts (or, after the limited mode, resumes) the sync. Runs and treats from the
// limited mode wait in the on-device queues and go now.
export function resumeOnline(): void {
  startOnline();
  sync?.kick();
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

export function walletShare(): void {
  if (!wallet) return;
  wallet.addShare(newUuid(), Date.now());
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
  return userId && deviceId && !unusable && !isLimited() ? { userId, device: deviceId } : null;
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
export const onlineEnabled = () => sync !== null && !isLimited();
export const onlineState = () => (isLimited() ? 'off' : (sync?.state ?? 'off'));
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

// The message shown to someone this player helped (owner, 2026-12-11).
export async function changeAssistMessage(message: string | null): Promise<ApiResult<GuestProfileModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await users((c) => c.updateAssistMessage(me.userId, me.device, new UpdateAssistMessageDTO({ message }))));
  return noteMyChange(result.ok ? { ok: true, value: result.value?.result ?? null } : result);
}

// Reports a name or message (owner, 2026-11-04). The API keeps its own copy of the text. A 404
// here is about the target, so it doesn't count against this guest; only the 403 does.
export async function reportPlayer(targetUserId: string, reason: 'USERNAME' | 'CELEBRATION_MESSAGE' | 'ASSIST_MESSAGE'): Promise<ApiResult<unknown>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = await users((c) => c.createReport(me.userId, me.device, new CreateReportDTO({ targetUserId, reason })));
  if (!result.ok && result.failure.kind === 'mismatch') saveGuest({ ...loadGuest(), unusable: true });
  return result;
}

// Reports another player's climb for its name (owner, 2026-12-11). As above: a 404 is about the climb.
export async function reportClimbName(climbId: string, targetUserId: string): Promise<ApiResult<unknown>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = await users((c) => c.createReport(me.userId, me.device, new CreateReportDTO({ targetUserId, reason: 'CLIMB_NAME', climbId })));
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
  const deviceType = deviceTypeNow();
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

export async function createClimb(name: string, baseWorldId: string, visibility: 'public' | 'private', climb: unknown, cost: number, look: Partial<CardLook> = {}): Promise<ApiResult<CustomClimbModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await myClimbsApi((c) => c.createClimb(me.userId, me.device, new CreateCustomClimbDTO({ name, baseWorldId, visibility, climb, cardColor: look.cardColor || undefined, overlayColor: look.overlayColor || undefined, textColor: look.textColor || undefined, borderColor: look.borderColor || undefined }))));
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

// Today's free entries to public climbs, and whether sharing someone's climb has added to them;
// null when the server doesn't say.
export interface FreeEntries {
  left: number;
  shared: boolean;
}

const freeFrom = (wallet: { freeEntriesLeftToday?: number; isClimbShareTakenToday?: boolean } | null | undefined): FreeEntries | null =>
  typeof wallet?.freeEntriesLeftToday === 'number' ? { left: wallet.freeEntriesLeftToday, shared: !!wallet.isClimbShareTakenToday } : null;

export async function freeEntries(): Promise<FreeEntries | null> {
  const me = identity();
  if (!me) return null;
  const result = await wallets((c) => c.getWallet(me.userId, me.device));
  return result.ok ? freeFrom(result.value?.result) : null;
}

// Someone else's climb was shared (owner, 2026-12-11): more free entries today, once a day. Sent
// at once so they can be used straight away; null when nothing was given.
export async function claimClimbShare(): Promise<FreeEntries | null> {
  const me = identity();
  if (!me) return null;
  const body = new WalletEventsDTO({ events: [new WalletEventDTO({ eventId: newUuid(), kind: 'climbShare', earned: 0, spent: 0, floor: 0, custom: false, dateTimeOccurred: new Date() })] });
  const result = await wallets((c) => c.applyEvents(me.userId, me.device, body));
  const value = result.ok ? result.value?.result : null;
  return value?.results?.[0]?.outcome === 'Applied' ? freeFrom(value.wallet) : null;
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

// The creator's card colours; '' takes one off.
export async function setClimbLook(climbId: string, look: CardLook): Promise<ApiResult<CustomClimbModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await myClimbsApi((c) => c.updateClimb(me.userId, climbId, me.device, new UpdateCustomClimbDTO({ ...look }))));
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
  // A first rating paid on the server; the device's balance follows and the next sync settles it.
  const reward = result.ok ? (result.value?.result?.ratingReward ?? 0) : 0;
  if (reward > 0) {
    setTreatBalance(treatBalance() + reward);
    sync?.refreshWallet();
  }
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

// Treats between players (owner, 2026-12-11).
let myCode: { userId: string; code: string } | null = null;
let waitingGifts: { userId: string; count: number } | null = null;

// The gifts waiting for this player as last read, for the red counter.
export const waitingGiftCount = () => (waitingGifts && waitingGifts.userId === myUserId() ? waitingGifts.count : 0);

export async function getTreatCode(): Promise<ApiResult<string | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  if (myCode?.userId === me.userId) return { ok: true, value: myCode.code };
  const result = noteGuestFailure(await gifts((c) => c.getTreatCode(me.userId, me.device)));
  if (!result.ok) return result;
  const code = result.value?.result?.treatCode ?? null;
  if (code) myCode = { userId: me.userId, code };
  return { ok: true, value: code };
}

export async function getGifts(): Promise<ApiResult<TreatGiftsModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await gifts((c) => c.getGifts(me.userId, me.device)));
  if (!result.ok) return result;
  const value = result.value?.result ?? null;
  if (value) waitingGifts = { userId: me.userId, count: value.pendingCount ?? 0 };
  return { ok: true, value };
}

// Adds the waiting gifts to the balance. The device's balance follows at once, and the next
// sync takes the server's, which also covers an answer that never arrived.
export async function claimGifts(): Promise<ApiResult<{ claimed: number; remaining: number }>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await gifts((c) => c.claimGifts(me.userId, me.device)));
  const value = result.ok ? result.value?.result : null;
  if (value) {
    addTreats(value.claimed ?? 0);
    waitingGifts = { userId: me.userId, count: value.remaining ?? 0 };
  }
  sync?.refreshWallet();
  if (!result.ok) return result;
  return { ok: true, value: { claimed: value?.claimed ?? 0, remaining: value?.remaining ?? 0 } };
}

// The other player's name, before sending. A 404 here is about the code, not this guest.
export async function findTreatReceiver(code: string): Promise<ApiResult<string | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await gifts((c) => c.findTreatReceiver(me.userId, code, me.device)));
  return result.ok ? { ok: true, value: result.value?.result?.username ?? null } : result;
}

// `giftId` is the same for a retry of one send, so the treats are taken once.
export async function sendTreats(giftId: string, treatCode: string, amount: number): Promise<ApiResult<SentTreatsModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await gifts((c) => c.sendTreats(me.userId, me.device, new SendTreatsDTO({ giftId, treatCode, amount }))));
  if (result.ok) spendTreats(amount);
  sync?.refreshWallet();
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

// Dev-server-only hook for checks in the browser (never in builds).
if (import.meta.env.DEV) (window as unknown as { __online?: unknown }).__online = { getProfile, changeProfilePicture, changeUsername, changeCountry, changeCelebrationMessage, acceptTerms, reportPlayer, deleteMyData, getRunHistory, getRunStatus, getLeaderboard, reportRun, pendingRuns, onlineState, getMyClimbs, getClimbVersion, listClimbs, searchClimbs, getClimb, enterClimb, getFavoriteClimbs, setFavoriteClimb, newClimbPass, setClimbVisibility, rateClimb };

// ---- Help with a world's atlas (owner, 2026-12-11) ----
// The server takes and gives the treats; the device's balance follows at once and the next sync
// settles it.

export async function myHelp(): Promise<ApiResult<MyHelpModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await helpApi((c) => c.getMyHelp(me.userId, me.device)));
  if (!result.ok) return result;
  const value = result.value?.result ?? null;
  if (value?.request?.status === 'expired') {
    addTreats(value.cost ?? 0);
    sync?.refreshWallet();
  }
  return { ok: true, value };
}

export async function askForHelp(worldId: string, isPrivate = false): Promise<ApiResult<MyHelpModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await helpApi((c) => c.askForHelp(me.userId, me.device, new AskForHelpDTO({ worldId, isPrivate }))));
  if (!result.ok) return result;
  setTreatBalance(Math.max(0, treatBalance() - (result.value?.result?.cost ?? 0)));
  sync?.refreshWallet();
  return { ok: true, value: result.value?.result ?? null };
}

// `refund`: the treats the caller knows will come back (an open request taken back). Otherwise
// the next sync brings whatever the server returned.
export async function closeMyHelp(refund = 0): Promise<ApiResult<MyHelpModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await helpApi((c) => c.closeMyHelp(me.userId, me.device)));
  if (!result.ok) return result;
  addTreats(refund);
  sync?.refreshWallet();
  return { ok: true, value: result.value?.result ?? null };
}

export async function helpRequests(worldId: string): Promise<ApiResult<HelpListModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = noteGuestFailure(await helpApi((c) => c.getHelpRequests(me.userId, worldId, me.device)));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

// The players helped, for the profile; null when it can't be read.
export async function assistCount(): Promise<number | null> {
  const me = identity();
  if (!me) return null;
  const result = await wallets((c) => c.getWallet(me.userId, me.device));
  return result.ok ? (result.value?.result?.assistsTotal ?? 0) : null;
}

export async function findHelp(worldId: string, key: string): Promise<ApiResult<HelpRequestModel | null>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = await helpApi((c) => c.findHelpRequest(me.userId, worldId, key, me.device));
  return result.ok ? { ok: true, value: result.value?.result ?? null } : result;
}

// A 404 on one of these is about the request, not this guest, so only the list's answers go
// through noteGuestFailure.
export async function claimHelp(seekerId: string): Promise<ApiResult<unknown>> {
  const me = identity();
  if (!me) return NOT_READY;
  return helpApi((c) => c.claimHelpRequest(me.userId, seekerId, me.device));
}

export async function releaseHelp(seekerId: string): Promise<ApiResult<unknown>> {
  const me = identity();
  if (!me) return NOT_READY;
  return helpApi((c) => c.releaseHelpRequest(me.userId, seekerId, me.device));
}

export interface HelpDone {
  reward: number;
  seekerPictureRef: string | null;
}

export async function completeHelp(seekerId: string): Promise<ApiResult<HelpDone>> {
  const me = identity();
  if (!me) return NOT_READY;
  const result = await helpApi((c) => c.completeHelpRequest(me.userId, seekerId, me.device));
  if (!result.ok) return result;
  const done = result.value?.result;
  const reward = done?.reward ?? 0;
  addTreats(reward);
  sync?.refreshWallet();
  return { ok: true, value: { reward, seekerPictureRef: done?.seekerPictureRef ?? null } };
}
