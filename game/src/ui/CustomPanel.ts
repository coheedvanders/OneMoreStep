import { ADS } from '../config/adConfig';
import { TREATS } from '../config/abilityConfig';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig';
import type { GuestProfileModel } from '../../../shared/src/services/GuestService';
import type { WorldContent } from '../../../shared/src/content/schema';
import type { Climb } from '../../../shared/src/levels/climb';
import { adsEnabled } from '../ads/ads';
import { draftProblems, emptyClimb, makeCustomClimb, makerStages, regenerateFloors, splitFloors, tidyName, totalFloors, uploadProblems, type MakeDeps } from '../custom/makeClimb';
import { climbReach, placementRules, reachParamsFromConfig } from '../levels/reachConfig';
import type { ApiFailure } from '../online/apiCall';
import { newUuid } from '../online/identity';
import { createClimb, getMyClimbs, getProfile } from '../online/online';
import { climbState } from '../custom/myClimbs';
import type { CustomClimbModel } from '../../../shared/src/services/OperationService';
import { isTermsFailure, termsNeeded } from '../online/terms';
import { ClimbDrafts, type ClimbDraft, type ClimbVisibility } from '../state/climbDrafts';
import { treatBalance } from '../state/treatStore';
import { layoutKey } from '../custom/editClimb';
import { openClimbBuilder } from './ClimbBuilder';
import { cardLookPicker } from './cardLook';
import { assetUrl } from '../content/content';
import { withWords } from '../custom/phrases';
import { SCENE_KEYS } from '../config/sceneKeys';
import type { ClimbScene, ClimbSceneData } from '../scenes/ClimbScene';
import { el, failureText, OnlinePanel } from './OnlinePanel';
import { askTerms } from './termsSheet';
import { panelGuide, type PanelStep } from './panelGuide';
import { HOME } from '../config/homeConfig';
import { noteTour, tourSeen, type Tour } from '../state/homeStore';
import { treatShortButtons, type TreatShortHooks } from './treatShort';

// The climb maker (owner, 2026-11-13; docs/CUSTOM_CLIMBS_PLAN.md Phase 3), opened by CREATE on the
// Custom Challenge screen: up to 3 drafts on this device, each a name, who can play it, and floors
// and treats per stage, made into a layout by the shared generator (GENERATE, GENERATE AGAIN,
// REGENERATE FLOORS), test-played as practice, then created for its cost. The creator's clear of
// the created climb publishes it. Names and everything from the API go in as text. Look and words
// TEMPORARY.

export interface CustomPanelHooks extends TreatShortHooks {
  // The treat's picture, for the count at the top.
  treatIcon: string | null;
  // A climb already made, picked under MY CLIMBS: its page.
  onOpenClimb(climb: CustomClimbModel): void;
  // A test-play.
  onPlay(data: ClimbSceneData): void;
  onCreated(): void;
  onTyping?(typing: boolean): void;
  onClosed(): void;
}

const newSeed = () => 1 + Math.floor(Math.random() * (2 ** 31 - 2));
const pick = <T>(from: readonly T[]): T => from[Math.floor(Math.random() * from.length)];

const STYLE = `
.online-panel .maker-treats { display: flex; align-items: center; justify-content: center; gap: 10px; margin: 12px 4px; font-size: 26px; font-weight: 700; }
.online-panel .maker-treats img { width: 36px; height: 36px; }
.online-panel .maker-treats small { font-size: 15px; color: #7a6a55; }
.online-panel .maker-bar { height: 14px; margin: -6px 18px 12px; border-radius: 7px; background: #e3d3b6; overflow: hidden; }
.online-panel .maker-bar div { height: 100%; background: #e9a82b; }
.online-panel .maker-step { margin: 12px 2px; padding: 12px; border-radius: 22px; background: #fff; border: 4px solid #e3d3b6; display: flex; flex-direction: column; gap: 10px; }
.online-panel .maker-step.done { border-color: #46a566; }
.online-panel .maker-step h4 { margin: 0; display: flex; align-items: center; gap: 10px; font-size: 20px; color: #3f2a1a; }
.online-panel .maker-step h4 i { flex: none; width: 34px; height: 34px; border-radius: 50%; background: #e9a82b; color: #fff; font-style: normal; display: flex; align-items: center; justify-content: center; font-size: 18px; }
.online-panel .maker-step.done h4 i { background: #46a566; }
.online-panel .maker-step.now { border-color: #e9a82b; box-shadow: 0 0 0 4px rgba(233, 168, 43, 0.35); }
.online-panel .maker-step.locked { opacity: 0.4; filter: grayscale(1); }
.online-panel .maker-step.locked > * { pointer-events: none; }
.online-panel .maker-cards { display: flex; gap: 8px; }
.online-panel .maker-cards button { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 4px; min-height: 104px; padding: 8px 2px; border-radius: 18px; background: #f3e6cd; color: #3f2a1a; border: 4px solid transparent; font-size: 15px; }
.online-panel .maker-cards button.picked { background: #fff7d6; border-color: #e9a82b; }
.online-panel .maker-cards button span.note { font-size: 11px; font-weight: 600; color: #7a6a55; margin: 0; }
.online-panel .maker-cards svg { width: 48px; height: 56px; }
.online-panel button.maker-big { min-height: 60px; border-radius: 20px; background: #46a566; font-size: 22px; }
.online-panel button.maker-big:disabled { background: #c9c2b2; }
.online-panel button.maker-big img { width: 30px; height: 30px; vertical-align: middle; margin: 0 4px 0 10px; }
.online-panel .maker-price { margin: 10px 2px; padding: 10px 6px; border-radius: 20px; background: #fff7d6; border: 4px solid #e9a82b; text-align: center; }
.online-panel .maker-price b.head-line { display: block; font-size: 17px; margin-bottom: 8px; }
.online-panel .maker-price .sum { display: flex; align-items: center; justify-content: center; gap: 4px; }
.online-panel .maker-price .sum > i { font-style: normal; font-size: 26px; color: #7a6a55; }
.online-panel .maker-price .box { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 2px; border-radius: 14px; background: #fff; }
.online-panel .maker-price .box img { width: 34px; height: 34px; }
.online-panel .maker-price .box strong { font-size: 24px; }
.online-panel .maker-price .box small { font-size: 12px; color: #7a6a55; }
.online-panel .maker-price .box.pay { background: #ffe3d6; }
.online-panel .maker-price .box.pay strong { color: #b4472f; }
.online-panel .maker-price.short { border-color: #e8684a; }
.online-panel .maker-price .need { margin-top: 8px; color: #b4472f; }
.online-panel .maker-price .maker-bar { margin: 6px 12px 2px; }
.online-panel .maker-good { color: #2f7d4a; text-align: center; }
.online-panel button.maker-dice { flex: none; width: 56px; font-size: 26px; padding: 0; border-radius: 16px; background: #e9a82b; }
.online-panel details.maker-more { margin: 12px 4px; }
.online-panel details.maker-more summary { font-weight: 700; color: #7a6a55; padding: 10px 0; }
.online-panel .head button.maker-help { flex: none; width: 48px; height: 48px; min-height: 48px; padding: 0; margin-right: 8px; border-radius: 50%; background: #e9a82b; margin-left: auto; font-size: 24px; }
`;

// Two faces or a globe for who.
const FRIENDS = '<svg viewBox="0 0 48 56"><circle cx="16" cy="20" r="10" fill="#e9a82b"/><circle cx="32" cy="20" r="10" fill="#46a566"/><path d="M2 48c0-20 28-20 28 0zM18 48c0-20 28-20 28 0z" fill="#3f7a5a"/></svg>';
const GLOBE = '<svg viewBox="0 0 48 56"><circle cx="24" cy="28" r="21" fill="#6fc8ff"/><path d="M12 14c8 2 14 0 13 8s-14 4-13 12c1 7-6 4-8-3zM32 24c6-2 12 2 10 8s-4 12-9 9c-3-3 3-6-1-9s-4-6 0-8z" fill="#46a566"/></svg>';

export function failureWords(failure: ApiFailure): string {
  const code = 'code' in failure ? failure.code : undefined;
  return (code && CUSTOM_CLIMBS.copy.errors[code]) || failureText(failure);
}

export class CustomPanel {
  private readonly panel: OnlinePanel;
  // Only the latest MY CLIMBS answer is drawn.
  private shown = 0;
  private readonly drafts = new ClimbDrafts();
  private readonly deps: MakeDeps;
  private readonly profile: { current: GuestProfileModel | null } = { current: null };

  // draftId: back from a test-play, so that draft's editor opens again.
  constructor(
    private readonly world: WorldContent,
    draftId: string | undefined,
    private readonly hooks: CustomPanelHooks,
    // …straight into its builder (a test-play left before the top).
    build = false,
    private readonly back?: { certificate?: { floors: number; time: string } },
  ) {
    this.deps = { rules: placementRules(world), reach: climbReach(), treats: TREATS.placement, reachParams: reachParamsFromConfig() };
    if (!document.getElementById('maker-style')) {
      const style = el('style', '', STYLE);
      style.id = 'maker-style';
      document.head.append(style);
    }
    this.panel = new OnlinePanel(CUSTOM_CLIMBS.copy.title, world.name, () => {
      this.closeBuilder?.();
      hooks.onClosed();
    });
    const help = el('button', 'maker-help', CUSTOM_CLIMBS.copy.guideButton);
    help.setAttribute('aria-label', CUSTOM_CLIMBS.copy.guideLabel);
    help.addEventListener('click', (event) => {
      event.stopPropagation();
      this.runTour();
    });
    this.panel.head.insertBefore(help, this.panel.head.lastElementChild);
    if (adsEnabled) this.panel.leaveRoomBelow(ADS.bannerRoomPx);
    const isField = (event: Event) => event.target instanceof HTMLInputElement;
    this.panel.body.addEventListener('focusin', (event) => {
      if (isField(event)) hooks.onTyping?.(true);
    });
    this.panel.body.addEventListener('focusout', (event) => {
      if (isField(event)) hooks.onTyping?.(false);
    });
    this.panel.tabs([...CUSTOM_CLIMBS.copy.makerTabs], (i) => (i ? this.showMine() : this.showCreate()), 0);
    const draft = draftId ? this.drafts.get(draftId) : null;
    if (draft) this.showEditor(draft, build);
    else this.showCreate();
  }

  private closeBuilder: (() => void) | null = null;

  close(): void {
    this.closeBuilder?.();
    this.panel.close();
  }

  // ---- MAKE A CLIMB: CREATE and MY CLIMBS ----

  // The wisp's tour of what is on screen: by itself the first time, and from ? GUIDE.
  private tour: { name: Tour; steps: PanelStep[]; after?: () => void } | null = null;
  private endTour: (() => void) | null = null;

  private offerTour(name: Tour, steps: PanelStep[], after?: () => void): void {
    this.tour = { name, steps, after };
    if (!tourSeen(name)) this.runTour();
  }

  private runTour(): void {
    const tour = this.tour;
    const host = this.panel.head.closest<HTMLElement>('.online-panel');
    if (!tour || !host) return;
    this.endTour?.();
    this.endTour = panelGuide(host, tour.steps, HOME.guide, () => {
      noteTour(tour.name);
      tour.after?.();
    });
  }

  // Marks CREATE or MY CLIMBS without redrawing it.
  private markTab(index: number): void {
    this.endTour?.();
    this.shown++;
    this.panel.head.parentElement?.querySelectorAll('.tabs button').forEach((b, i) => b.classList.toggle('on', i === index));
  }

  private showCreate(): void {
    const copy = CUSTOM_CLIMBS.copy;
    this.markTab(0);
    const add = el('button', 'maker-big', copy.newClimb);
    // An untouched draft is opened again, so empty ones never fill the 3 places.
    const full = !this.drafts.canAdd() && !this.blankDraft();
    // No new climb without the treats to create it (owner, 2026-12-11).
    add.disabled = full || treatBalance() < CUSTOM_CLIMBS.createCost;
    add.addEventListener('click', () => this.newDraft());
    const top = el('div', 'note');
    top.append(add);
    // Why the button is off, where it can't be missed.
    if (full) {
      const see = el('button', '', copy.seeDrafts);
      see.addEventListener('click', () => this.showMine());
      top.append(el('div', '', copy.draftsFull), see);
    }
    const price = this.priceCard();
    this.panel.body.replaceChildren(price, ...this.shortWarning(), top);
    this.offerTour('maker', [
      { target: price, text: CUSTOM_CLIMBS.guide.maker.treats },
      { target: add, text: CUSTOM_CLIMBS.guide.maker.create },
    ]);
  }

  // The drafts on this device, then the climbs already made here.
  private showMine(): void {
    const copy = CUSTOM_CLIMBS.copy;
    this.markTab(1);
    this.tour = null;
    const no = this.shown;
    const row = (name: string, line: string, label: string, onPress: () => void) => {
      const box = el('div', 'row');
      const who = el('div', 'who');
      who.append(el('div', 'name', name), el('div', 'small', line));
      const button = el('button', '', label);
      button.addEventListener('click', onPress);
      box.append(who, button);
      return box;
    };
    const drafts = this.drafts.list().filter((d) => d.world === this.world.id);
    const parts: HTMLElement[] = drafts.length ? [el('div', 'note', copy.draftsHead)] : [];
    for (const draft of drafts) parts.push(row(draft.name.trim() || copy.untitled, copy.draftLine(draft.edited?.platforms.length ?? totalFloors(draft.floors), draft.seed !== 0), copy.edit, () => this.showEditor(draft)));
    const made = el('div', 'note', copy.loading);
    this.panel.body.replaceChildren(...parts, made);
    void getMyClimbs().then((result) => {
      if (this.panel.isClosed || no !== this.shown) return;
      if (!result.ok) return void (made.textContent = failureWords(result.failure));
      const climbs = (result.value ?? []).filter((c) => c.baseWorldId === this.world.id);
      made.textContent = climbs.length ? copy.madeHead : drafts.length ? '' : copy.noDrafts;
      made.after(
        ...climbs.map((c) => {
          const state = climbState(c);
          const line = state === 'live' ? `${copy.states.live.replace(/\.$/, '')} · ${copy.clears(c.clears ?? 0)}` : copy.states[state];
          const waiting = state === 'pending';
          const box = row(c.name ?? '', line, waiting ? copy.publishButton : copy.openMade, () => this.hooks.onOpenClimb(c));
          if (waiting) box.querySelector<HTMLElement>('.small')!.style.cssText = 'color:#c0392b;font-weight:700;';
          return box;
        }),
      );
    });
  }

  // The treats there are, against what creating costs.
  private treatCount(): HTMLElement[] {
    const have = treatBalance();
    const line = el('div', 'maker-treats');
    if (this.hooks.treatIcon) {
      const icon = el('img');
      icon.alt = '';
      icon.src = this.hooks.treatIcon;
      line.append(icon);
    }
    line.append(el('span', '', String(have)), el('small', '', `/ ${CUSTOM_CLIMBS.createCost}`));
    const bar = el('div', 'maker-bar');
    const fill = el('div');
    fill.style.width = `${Math.min(100, (have / CUSTOM_CLIMBS.createCost) * 100)}%`;
    bar.append(fill);
    return [line, bar];
  }

  // What there is, what it costs and what is left, as a picture of a sum.
  private priceCard(): HTMLElement {
    const copy = CUSTOM_CLIMBS.copy;
    const have = treatBalance();
    const cost = CUSTOM_CLIMBS.createCost;
    const short = have < cost;
    const box = (label: string, n: number, className = '') => {
      const node = el('div', `box${className}`);
      if (this.hooks.treatIcon) {
        const icon = el('img');
        icon.alt = '';
        icon.src = this.hooks.treatIcon;
        node.append(icon);
      }
      node.append(el('strong', '', String(n)), el('small', '', label));
      return node;
    };
    const card = el('div', `maker-price${short ? ' short' : ''}`);
    const sum = el('div', 'sum');
    sum.append(box(copy.priceHave, have), el('i', '', short ? '' : '−'), box(copy.priceCost, cost, ' pay'));
    if (!short) sum.append(el('i', '', '='), box(copy.priceLeft, have - cost));
    card.append(el('b', 'head-line', copy.priceHead(cost)), sum);
    if (short) {
      const bar = el('div', 'maker-bar');
      const fill = el('div');
      fill.style.width = `${(have / cost) * 100}%`;
      bar.append(fill);
      card.append(el('div', 'need', copy.priceNeed(cost - have)), bar);
    }
    return card;
  }

  // At the top of the maker while the treats are short, so nobody builds a climb unaware.
  private shortWarning(): HTMLElement[] {
    if (treatBalance() >= CUSTOM_CLIMBS.createCost) return [];
    const box = el('div', 'field');
    box.style.cssText = 'background:#fff0d6;border:4px solid #e8684a;border-radius:16px;padding:10px 12px;font-weight:700;';
    box.append(el('div', '', `⚠ ${CUSTOM_CLIMBS.copy.shortTitle}`), el('div', 'small', CUSTOM_CLIMBS.copy.short(CUSTOM_CLIMBS.createCost, treatBalance())), treatShortButtons(this.hooks));
    return [box];
  }

  // A draft with no name and no layout yet, in this world.
  private blankDraft(): ClimbDraft | undefined {
    return this.drafts.list().find((d) => d.world === this.world.id && !d.name.trim() && d.seed === 0);
  }

  private newDraft(): void {
    const blank = this.blankDraft();
    if (blank) return this.showEditor(blank);
    if (!this.drafts.canAdd()) return this.showCreate();
    const rows = splitFloors(this.world.tiers, CUSTOM_CLIMBS.defaultFloors);
    // Seed 0: no layout yet (GENERATE makes one).
    const draft: ClimbDraft = { id: newUuid(), world: this.world.id, name: '', visibility: 'private', floors: rows.floors, treats: rows.treats, seed: 0, regenerated: [], updatedAt: Date.now() };
    if (this.drafts.save(draft)) this.showEditor(draft);
    else this.showCreate();
  }

  // What the way back from a test-play carries, used once.
  private backUsed = false;
  private takeBack() {
    if (this.backUsed) return undefined;
    this.backUsed = true;
    return this.back;
  }

  // TRY IT cleared from the bottom (owner, 2026-12-12): the certificate that lets it be published.
  private showCertificate(name: string, result: { floors: number; time: string }, publish: () => void): void {
    const copy = CUSTOM_CLIMBS.copy;
    const words = el('div', 'maker-good', copy.certificate(name, result.floors, result.time));
    words.style.cssText = 'white-space:pre-line;text-align:center;font-size:22px;padding:18px;border:6px double #e9a82b;border-radius:18px;background:#fff6e6;';
    const go = el('button', 'maker-big', copy.certificatePublish);
    const later = el('button', 'plain', copy.certificateLater);
    const close = this.panel.sheet('', [words, go, later]);
    later.addEventListener('click', close);
    go.addEventListener('click', () => {
      close();
      publish();
    });
  }

  // ---- MAKE A CLIMB: the editor ----

  private showEditor(start: ClimbDraft, build = false): void {
    this.markTab(0);
    const copy = CUSTOM_CLIMBS.copy;
    const draft: ClimbDraft = { ...start, floors: [...start.floors], treats: [...start.treats], regenerated: [...start.regenerated], done: { ...start.done } };
    const done = draft.done!;
    let made: Climb | null = draft.seed !== 0 ? makeCustomClimb(draft, this.world.tiers, this.deps) : null;
    const save = () => {
      draft.updatedAt = Date.now();
      this.drafts.save(draft);
    };

    // 1. The name: typed, or the dice picks one.
    const name = el('input');
    name.maxLength = CUSTOM_CLIMBS.nameMax;
    name.placeholder = copy.namePlaceholder;
    name.value = draft.name;
    const nameHint = el('div', 'small');
    const named = () => {
      draft.name = name.value;
      save();
    };
    // No following while typing: the next step must not pull the field away.
    name.addEventListener('input', () => {
      named();
      refresh(false);
    });
    const dice = el('button', 'maker-dice', '🎲');
    dice.setAttribute('aria-label', copy.dice);
    dice.addEventListener('click', () => {
      name.value = `${pick(CUSTOM_CLIMBS.nameFirst)} ${pick(CUSTOM_CLIMBS.nameLast)}`;
      named();
      refresh();
    });
    const nameLine = el('div', 'line');
    nameLine.append(name, dice);

    const card = (picture: string, words: string, note: string, onPress: () => void) => {
      const button = el('button');
      button.innerHTML = picture;
      button.append(el('span', '', words), el('span', 'note', note));
      button.addEventListener('click', onPress);
      return button;
    };

    // 3. Who can play it.
    const who = (visibility: ClimbVisibility) => () => {
      draft.visibility = visibility;
      done.who = true;
      save();
      refresh();
    };
    const friends = card(FRIENDS, copy.whoFriends, copy.whoFriendsNote, who('private'));
    const everyone = card(GLOBE, copy.whoAll, copy.whoAllNote, who('public'));
    const whoCards = el('div', 'maker-cards');
    whoCards.append(friends, everyone);

    // REGENERATE FLOORS from–to: a new seed for that stretch only.
    const from = this.numberInput(1, 1, CUSTOM_CLIMBS.maxFloors);
    const to = this.numberInput(10, 1, CUSTOM_CLIMBS.maxFloors);
    const regenerate = el('button', 'plain', copy.regenerate);
    const moreStatus = el('div', 'status');
    regenerate.addEventListener('click', () => {
      if (!made) return this.say(moreStatus, copy.notGenerated, true);
      const a = this.readNumber(from, 1, made.platforms.length);
      const b = this.readNumber(to, 1, made.platforms.length);
      if (a >= b) return this.say(moreStatus, copy.regenerateRule, true);
      const seed = newSeed();
      made = regenerateFloors(made, a, b, seed, this.world.tiers, this.deps);
      draft.regenerated.push({ from: a, to: b, seed });
      if (draft.edited) draft.edited = made;
      save();
      refresh(false);
      this.say(moreStatus, copy.generated);
    });
    const stretch = el('div', 'line');
    stretch.append(el('span', 'small', copy.regenerateFrom), from, el('span', 'small', copy.regenerateTo), to);

    // 5. BUILD: the builder, with TRY IT inside; reaching the top there finishes the step.
    // Under the options, practice from floor N (which never counts).
    const startAt = this.numberInput(0, 0, CUSTOM_CLIMBS.maxFloors);
    const trial = (floor: number): ClimbSceneData => {
      const layout = floor === 0 ? layoutKey(made!) : undefined;
      return { mode: 'atlas', climb: withWords(made!), trial: { draftId: draft.id, layout }, startAt: Math.min(floor, made!.platforms.length - 1) };
    };
    const play = (floor: number) => {
      if (made) this.hooks.onPlay(trial(floor));
    };
    const cleared = () => !!made && done.cleared === layoutKey(made);
    // The builder is the climb itself, running (owner, 2026-12-12: "the testing is live").
    const openBuilder = () => {
      this.endTour?.();
      let askFirst = !made;
      if (!made) {
        draft.seed = newSeed();
        made = makeCustomClimb(draft, this.world.tiers, this.deps);
        save();
      }
      const attach = (scene: ClimbScene) => {
        const close = openClimbBuilder({
        scene,
        askFirst: askFirst && !draft.edited,
        world: this.world,
        climb: made,
        stageNames: makerStages(this.world.tiers).map((stage) => stage.name),
        floors: draft.floors,
        treats: draft.treats,
        edited: !!draft.edited,
        // A new seed for the whole layout, in place of any hand-made one.
        generate: (floors, treats) => {
          draft.floors = [...floors];
          draft.treats = [...treats];
          draft.seed = newSeed();
          draft.regenerated = [];
          delete draft.edited;
          made = makeCustomClimb(draft, this.world.tiers, this.deps);
          save();
          refresh(false);
          return made;
        },
        empty: () => {
          draft.seed = newSeed();
          draft.regenerated = [];
          delete draft.edited;
          made = emptyClimb(draft, this.world.tiers);
          draft.edited = made;
          save();
          return made;
        },
        reachParams: this.deps.reachParams,
        clearedKey: done.cleared,
        treatIcon: this.hooks.treatIcon,
        onChange: (climb) => {
          made = climb;
          draft.edited = climb;
          save();
        },
        onTry: () => scene.scene.restart(trial(0)),
        onDone: () => scene.scene.start(SCENE_KEYS.customClimbs, { draftId: draft.id }),
      });
        // Once: not again after a reset.
        askFirst = false;
        scene.events.once('shutdown', close);
      };
      this.hooks.onPlay({ mode: 'atlas', climb: withWords(made), trial: { draftId: draft.id, test: true }, attach });
    };
    const builder = el('button', 'maker-big', `🔨 ${copy.build}`);
    builder.addEventListener('click', openBuilder);
    const buildNote = el('div', 'small', copy.buildNote);
    const testFrom = el('button', 'plain', copy.testPlay);
    testFrom.addEventListener('click', () => play(this.readNumber(startAt, 0, CUSTOM_CLIMBS.maxFloors)));
    const testLine = el('div', 'line');
    testLine.append(testFrom, el('span', 'small', copy.testFrom), startAt);

    // 6. CREATE: checked here first, then the terms, then the price.
    const create = el('button', 'maker-big', copy.createWord);
    if (this.hooks.treatIcon) {
      const icon = el('img');
      icon.alt = '';
      icon.src = this.hooks.treatIcon;
      create.append(icon);
    }
    create.append(String(CUSTOM_CLIMBS.createCost));
    const createStatus = el('div', 'status');
    create.addEventListener('click', () => void this.create(draft, made, create, createStatus));

    const remove = el('button', 'danger', copy.deleteDraft);
    remove.addEventListener('click', () => {
      const yes = el('button', 'danger', copy.deleteYes);
      const keep = el('button', 'plain', copy.keep);
      const close = this.panel.sheet(copy.deleteConfirm, [yes, keep]);
      keep.addEventListener('click', close);
      yes.addEventListener('click', () => {
        close();
        this.drafts.remove(draft.id);
        this.showMine();
      });
    });
    const backButton = el('button', 'plain', copy.back);
    backButton.addEventListener('click', () => this.showMine());

    const step = (n: number, title: string, ...parts: HTMLElement[]) => {
      const box = el('div', 'maker-step');
      const heading = el('h4');
      heading.append(el('i', '', String(n)), el('span', '', title));
      box.append(heading, ...parts);
      return box;
    };
    const look = cardLookPicker(assetUrl(this.world.tiers[0].background), draft.name || copy.title, { cardColor: draft.cardColor ?? '', overlayColor: draft.overlayColor ?? '', textColor: draft.textColor ?? '', borderColor: draft.borderColor ?? '' }, (chosen) => {
      Object.assign(draft, chosen);
      save();
    });
    const steps = [
      step(1, copy.stepName, nameLine, nameHint),
      step(2, copy.stepWho, whoCards),
      step(3, copy.stepBuild, builder, buildNote),
      step(4, copy.stepCreate, el('div', 'maker-good', copy.shareReady), el('div', 'small', copy.lookTitle), look, this.priceCard(), create, createStatus),
    ];
    // One step at a time (owner, 2026-12-11): the first one not done is lit, the rest greyed
    // until it is. `follow` scrolls on to a newly lit step.
    let active = -1;
    // The last step is taller than the screen: shown from its heading.
    const blockFor = (i: number): ScrollLogicalPosition => (i === steps.length - 1 ? 'start' : 'center');
    const refresh = (follow = true) => {
      for (const b of [regenerate, testFrom]) b.disabled = !made;
      const topped = cleared();
      create.disabled = !topped;
      const what = made ? copy.madeLine(made.platforms.length) : '';
      buildNote.textContent = [what, topped ? copy.reachedTop : copy.buildNote].filter(Boolean).join(' · ');
      buildNote.className = topped ? 'maker-good' : 'small';
      const chosen = done.who || !!made;
      friends.classList.toggle('picked', chosen && draft.visibility === 'private');
      everyone.classList.toggle('picked', chosen && draft.visibility === 'public');
      nameHint.textContent = draft.name.trim() && !tidyName(draft.name) ? copy.nameRule : '';
      const next = [!!tidyName(draft.name), chosen, topped, false].indexOf(false);
      steps.forEach((box, i) => {
        box.classList.toggle('done', i < next);
        box.classList.toggle('now', i === next);
        box.classList.toggle('locked', i > next);
        box.inert = i > next;
      });
      if (follow && active >= 0 && next > active) steps[next].scrollIntoView({ block: blockFor(next), behavior: 'smooth' });
      active = next;
    };
    refresh();

    const column = (...parts: HTMLElement[]) => {
      const box = el('div', 'field');
      box.append(...parts);
      return box;
    };
    const more = el('details', 'maker-more');
    more.append(el('summary', '', copy.more_options), column(stretch, regenerate, moreStatus), column(testLine));
    this.panel.body.replaceChildren(...this.treatCount(), ...this.shortWarning(), ...steps, more, column(backButton, remove));
    // Opens on the lit step (a draft part made); the tour, if it runs, comes back to it.
    const toActive = () => {
      if (active > 0) steps[active].scrollIntoView({ block: blockFor(active) });
      else this.panel.body.scrollTop = 0;
    };
    toActive();
    if (build) return void setTimeout(openBuilder, 0);
    const certificate = this.takeBack()?.certificate;
    if (certificate) return this.showCertificate(draft.name.trim() || copy.untitled, certificate, () => create.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    this.offerTour('editor', steps.map((target, i) => ({ target, text: CUSTOM_CLIMBS.guide.editor[i] })), toActive);
  }

  private async create(draft: ClimbDraft, made: Climb | null, button: HTMLButtonElement, status: HTMLElement): Promise<void> {
    const copy = CUSTOM_CLIMBS.copy;
    if (!made) return this.say(status, copy.notGenerated, true);
    // Only a climb that has been reached the top of, as it is now.
    if (draft.done?.cleared !== layoutKey(made)) return this.say(status, copy.buildNote, true);
    const problems = [...draftProblems(draft, true), ...uploadProblems(made, this.world.id).map(() => copy.errors.CLIMB_INVALID)];
    if (problems.length) return this.say(status, [...new Set(problems)].join(' '), true);
    const name = tidyName(draft.name)!;
    if (treatBalance() < CUSTOM_CLIMBS.createCost) {
      const ok = el('button', '', copy.ok);
      ok.className = 'plain';
      const close = this.panel.sheet(copy.shortTitle, [el('p', '', copy.short(CUSTOM_CLIMBS.createCost, treatBalance())), treatShortButtons(this.hooks), ok]);
      ok.addEventListener('click', close);
      return;
    }
    button.disabled = true;
    this.say(status, copy.loading);
    if (!this.profile.current) {
      const fresh = await getProfile();
      if (fresh.ok) this.profile.current = fresh.value;
    }
    button.disabled = false;
    if (this.panel.isClosed) return;
    this.say(status, '');
    if (this.profile.current && termsNeeded(this.profile.current) && !(await askTerms(this.panel, this.profile))) return this.say(status, '');
    if (!(await this.confirmCost())) return this.say(status, '');
    button.disabled = true;
    this.say(status, copy.loading);
    let result = await createClimb(name, this.world.id, draft.visibility, made, CUSTOM_CLIMBS.createCost, draft);
    if (!result.ok && isTermsFailure(result.failure) && !this.panel.isClosed) {
      const fresh = await getProfile();
      if (fresh.ok) this.profile.current = fresh.value;
      if (await askTerms(this.panel, this.profile)) result = await createClimb(name, this.world.id, draft.visibility, made, CUSTOM_CLIMBS.createCost, draft);
      else return this.say(status, '');
    }
    if (this.panel.isClosed) return;
    button.disabled = false;
    if (!result.ok) return this.say(status, failureWords(result.failure), true);
    this.drafts.remove(draft.id);
    this.close();
    this.hooks.onCreated();
  }

  private confirmCost(): Promise<boolean> {
    const copy = CUSTOM_CLIMBS.copy;
    return new Promise((done) => {
      const yes = el('button', '', copy.payYes(CUSTOM_CLIMBS.createCost));
      const no = el('button', 'plain', copy.cancel);
      const close = this.panel.sheet(copy.create(CUSTOM_CLIMBS.createCost), [this.priceCard(), el('p', '', copy.payNote), yes, no], () => done(false));
      no.addEventListener('click', () => {
        close();
        done(false);
      });
      yes.addEventListener('click', () => {
        close();
        done(true);
      });
    });
  }

  private numberInput(value: number, min: number, max: number): HTMLInputElement {
    const input = el('input');
    input.type = 'number';
    input.inputMode = 'numeric';
    input.min = String(min);
    input.max = String(max);
    input.step = '1';
    input.value = String(value);
    return input;
  }

  // The field's whole number, kept within min–max (and written back, so the field shows it).
  private readNumber(input: HTMLInputElement, min: number, max: number): number {
    const n = Math.round(Number(input.value));
    const kept = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
    input.value = String(kept);
    return kept;
  }

  private say(where: HTMLElement, text: string, bad = false): void {
    where.textContent = text;
    where.classList.toggle('bad', bad);
  }
}
