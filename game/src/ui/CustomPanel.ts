import { ADS } from '../config/adConfig';
import { TREATS } from '../config/abilityConfig';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig';
import type { GuestProfileModel } from '../../../shared/src/services/GuestService';
import type { CustomClimbModel } from '../../../shared/src/services/OperationService';
import type { WorldContent } from '../../../shared/src/content/schema';
import type { Climb } from '../../../shared/src/levels/climb';
import { adsEnabled } from '../ads/ads';
import type { CustomReturn } from '../custom/customTypes';
import { climbState, versionToPlay } from '../custom/myClimbs';
import { defaultRows, draftProblems, makeCustomClimb, makerStages, regenerateFloors, tidyName, totalFloors, uploadProblems, type MakeDeps } from '../custom/makeClimb';
import { climbReach, placementRules, reachParamsFromConfig } from '../levels/reachConfig';
import type { ApiFailure } from '../online/apiCall';
import { newUuid } from '../online/identity';
import { createClimb, getClimbVersion, getMyClimbs, getProfile } from '../online/online';
import { isTermsFailure, termsNeeded } from '../online/terms';
import type { ClimbSceneData } from '../scenes/ClimbScene';
import { ClimbDrafts, type ClimbDraft, type ClimbVisibility } from '../state/climbDrafts';
import { treatBalance } from '../state/treatStore';
import { el, failureText, OnlinePanel } from './OnlinePanel';
import { askTerms } from './termsSheet';

// Custom climbs on world selection (owner, 2026-11-13; docs/CUSTOM_CLIMBS_PLAN.md Phase 3): the
// selected world's own climbs (MY CLIMBS, each with PLAY) and the maker (MAKE A CLIMB): up to 3
// drafts on this device, each a name, who can play it, and floors and treats per stage, made into
// a layout by the shared generator (GENERATE, GENERATE AGAIN, REGENERATE FLOORS), test-played as
// practice, then created for its cost. The creator's clear of the created climb publishes it.
// Names and everything else from the API go in as text. Look and words TEMPORARY.

export interface CustomPanelHooks {
  onPlay(data: ClimbSceneData): void;
  onTyping?(typing: boolean): void;
  onClosed(): void;
}

const MINE = 0;
const MAKE = 1;
const newSeed = () => 1 + Math.floor(Math.random() * (2 ** 31 - 2));

export function failureWords(failure: ApiFailure): string {
  const code = 'code' in failure ? failure.code : undefined;
  return (code && CUSTOM_CLIMBS.copy.errors[code]) || failureText(failure);
}

export class CustomPanel {
  private readonly panel: OnlinePanel;
  private readonly drafts = new ClimbDrafts();
  private readonly deps: MakeDeps;
  private readonly profile: { current: GuestProfileModel | null } = { current: null };
  private readonly selectTab: (index: number) => void;
  private tab = MINE;

  constructor(
    private readonly world: WorldContent,
    back: CustomReturn | undefined,
    private readonly hooks: CustomPanelHooks,
  ) {
    const copy = CUSTOM_CLIMBS.copy;
    this.deps = { rules: placementRules(world), reach: climbReach(), treats: TREATS.placement, reachParams: reachParamsFromConfig() };
    this.panel = new OnlinePanel(copy.title, world.name, hooks.onClosed);
    if (adsEnabled) this.panel.leaveRoomBelow(ADS.bannerRoomPx);
    const isField = (event: Event) => event.target instanceof HTMLInputElement;
    this.panel.body.addEventListener('focusin', (event) => {
      if (isField(event)) hooks.onTyping?.(true);
    });
    this.panel.body.addEventListener('focusout', (event) => {
      if (isField(event)) hooks.onTyping?.(false);
    });
    this.tab = back?.tab === 'make' ? MAKE : MINE;
    this.selectTab = this.panel.tabs([copy.tabMine, copy.tabMake], (i) => {
      this.tab = i;
      if (i === MINE) void this.showMine();
      else this.showDrafts();
    }, this.tab);
    const draft = back?.draftId ? this.drafts.get(back.draftId) : null;
    if (this.tab === MAKE && draft) this.showEditor(draft);
    else if (this.tab === MAKE) this.showDrafts();
    else void this.showMine(back?.cleared ? copy.cleared : undefined);
  }

  close(): void {
    this.panel.close();
  }

  // ---- MY CLIMBS ----

  private async showMine(message?: string): Promise<void> {
    const copy = CUSTOM_CLIMBS.copy;
    this.panel.note(copy.loading);
    const result = await getMyClimbs();
    if (this.panel.isClosed || this.tab !== MINE) return;
    if (!result.ok) return this.panel.note(failureWords(result.failure), () => void this.showMine(message));
    const climbs = (result.value ?? []).filter((c) => c.baseWorldId === this.world.id);
    const parts: HTMLElement[] = [];
    if (message) parts.push(el('div', 'note', message));
    if (climbs.length === 0) parts.push(el('div', 'note', copy.noClimbs));
    for (const climb of climbs) parts.push(this.climbRow(climb));
    this.panel.body.replaceChildren(...parts);
  }

  private climbRow(climb: CustomClimbModel): HTMLElement {
    const copy = CUSTOM_CLIMBS.copy;
    const row = el('div', 'row');
    const who = el('div', 'who');
    who.append(el('div', 'name', climb.name ?? ''));
    const facts = [climb.visibility === 'public' ? copy.public : copy.private, copy.floors(climb.floors ?? 0)];
    if (climb.pass) facts.push(copy.pass(climb.pass));
    who.append(el('div', 'small', facts.join(' · ')), el('div', 'small', copy.states[climbState(climb)]));
    row.append(who);
    const version = versionToPlay(climb);
    if (version !== null && climb.climbId) {
      const status = el('div', 'small');
      const play = el('button', '', copy.play);
      play.addEventListener('click', () => void this.play(climb.climbId!, version, play, status));
      row.append(play);
      who.append(status);
    }
    return row;
  }

  private async play(climbId: string, version: number, button: HTMLButtonElement, status: HTMLElement): Promise<void> {
    button.disabled = true;
    status.textContent = CUSTOM_CLIMBS.copy.loading;
    const result = await getClimbVersion(climbId, version);
    if (this.panel.isClosed) return;
    button.disabled = false;
    if (!result.ok) return this.say(status, failureWords(result.failure), true);
    const climb = result.value?.climb as Climb | undefined;
    const board = result.value?.boardWorldId;
    // The API checked its format when it was uploaded; checked again here, as anything from outside.
    if (!climb || !board || uploadProblems(climb, this.world.id).length) return this.say(status, CUSTOM_CLIMBS.copy.badClimb, true);
    this.hooks.onPlay({ mode: 'atlas', climb, custom: { climbId, version, boardWorldId: board } });
  }

  // ---- MAKE A CLIMB: the drafts ----

  private showDrafts(): void {
    const copy = CUSTOM_CLIMBS.copy;
    const parts: HTMLElement[] = [];
    const add = el('button', '', copy.newDraft);
    const full = el('div', 'small', this.drafts.canAdd() ? '' : copy.draftsFull);
    add.disabled = !this.drafts.canAdd();
    add.addEventListener('click', () => this.newDraft());
    const top = el('div', 'note');
    top.append(full, add);
    parts.push(top);
    for (const draft of this.drafts.list().filter((d) => d.world === this.world.id)) {
      const row = el('div', 'row');
      const who = el('div', 'who');
      who.append(el('div', 'name', draft.name.trim() || copy.untitled), el('div', 'small', copy.draftLine(totalFloors(draft.floors), draft.seed !== 0)));
      const edit = el('button', '', copy.edit);
      edit.addEventListener('click', () => this.showEditor(draft));
      row.append(who, edit);
      parts.push(row);
    }
    this.panel.body.replaceChildren(...parts);
  }

  private newDraft(): void {
    if (!this.drafts.canAdd()) return this.showDrafts();
    const rows = defaultRows(this.world.tiers);
    // Seed 0: no layout yet (GENERATE makes one).
    const draft: ClimbDraft = { id: newUuid(), world: this.world.id, name: '', visibility: 'private', floors: rows.floors, treats: rows.treats, seed: 0, regenerated: [], updatedAt: Date.now() };
    if (this.drafts.save(draft)) this.showEditor(draft);
    else this.showDrafts();
  }

  // ---- MAKE A CLIMB: the editor ----

  private showEditor(start: ClimbDraft): void {
    const copy = CUSTOM_CLIMBS.copy;
    const draft: ClimbDraft = { ...start, floors: [...start.floors], treats: [...start.treats], regenerated: [...start.regenerated] };
    let made: Climb | null = draft.seed !== 0 ? makeCustomClimb(draft, this.world.tiers, this.deps) : null;
    const status = el('div', 'status');
    const save = () => {
      draft.updatedAt = Date.now();
      this.drafts.save(draft);
    };

    // The name and who can play it.
    const name = el('input');
    name.maxLength = CUSTOM_CLIMBS.nameMax;
    name.placeholder = copy.namePlaceholder;
    name.value = draft.name;
    name.addEventListener('input', () => {
      draft.name = name.value;
      save();
    });
    const nameField = el('label', 'field');
    nameField.append(el('span', '', copy.name), name);
    const visibility = el('select');
    for (const [value, label] of [['private', copy.private], ['public', copy.public]] as const) {
      const option = el('option', '', label);
      option.value = value;
      visibility.append(option);
    }
    visibility.value = draft.visibility;
    visibility.addEventListener('change', () => {
      draft.visibility = visibility.value as ClimbVisibility;
      save();
    });
    const visibilityField = el('label', 'field');
    visibilityField.append(el('span', '', copy.visibility), visibility);

    // The stage table. Changing it means a new layout: the old one is dropped.
    const total = el('div', 'small', copy.total(totalFloors(draft.floors)));
    const table = el('div', 'field');
    table.append(el('span', '', copy.stages));
    const head = el('div', 'line small');
    head.append(el('span', 'who', ''), el('span', 'who', copy.stageFloors), el('span', 'who', copy.stageTreats));
    table.append(head);
    makerStages(this.world.tiers).forEach((stage, i) => {
      const line = el('div', 'line');
      const floors = this.numberInput(draft.floors[i] ?? 0, 0, CUSTOM_CLIMBS.maxFloors);
      const treats = this.numberInput(draft.treats[i] ?? 0, 0, CUSTOM_CLIMBS.maxFloors);
      const changed = () => {
        draft.floors[i] = this.readNumber(floors, 0, CUSTOM_CLIMBS.maxFloors);
        draft.treats[i] = Math.min(draft.floors[i], this.readNumber(treats, 0, CUSTOM_CLIMBS.maxFloors));
        draft.seed = 0;
        draft.regenerated = [];
        made = null;
        save();
        total.textContent = copy.total(totalFloors(draft.floors));
        refresh();
      };
      floors.addEventListener('change', changed);
      treats.addEventListener('change', changed);
      line.append(el('span', 'who', stage.name), floors, treats);
      table.append(line);
    });
    table.append(total);

    // GENERATE / GENERATE AGAIN: a new seed for the whole layout.
    const generate = el('button');
    generate.addEventListener('click', () => {
      const problems = draftProblems(draft, false);
      if (problems.length) return this.say(status, problems.join(' '), true);
      draft.seed = newSeed();
      draft.regenerated = [];
      made = makeCustomClimb(draft, this.world.tiers, this.deps);
      save();
      refresh();
      this.say(status, copy.generated);
    });

    // REGENERATE FLOORS from–to: a new seed for that stretch only.
    const from = this.numberInput(1, 1, CUSTOM_CLIMBS.maxFloors);
    const to = this.numberInput(10, 1, CUSTOM_CLIMBS.maxFloors);
    const regenerate = el('button', 'plain', copy.regenerate);
    regenerate.addEventListener('click', () => {
      if (!made) return this.say(status, copy.notGenerated, true);
      const a = this.readNumber(from, 1, made.platforms.length);
      const b = this.readNumber(to, 1, made.platforms.length);
      if (a >= b) return this.say(status, copy.regenerateRule, true);
      const seed = newSeed();
      made = regenerateFloors(made, a, b, seed, this.world.tiers, this.deps);
      draft.regenerated.push({ from: a, to: b, seed });
      save();
      this.say(status, copy.generated);
    });
    const stretch = el('div', 'line');
    stretch.append(el('span', 'small', copy.regenerateFrom), from, el('span', 'small', copy.regenerateTo), to);

    // TEST-PLAY from floor N: practice, back here afterwards.
    const startAt = this.numberInput(0, 0, CUSTOM_CLIMBS.maxFloors);
    const test = el('button', 'plain', copy.testPlay);
    test.addEventListener('click', () => {
      if (!made) return this.say(status, copy.notGenerated, true);
      this.hooks.onPlay({ mode: 'atlas', climb: made, trial: { draftId: draft.id }, startAt: this.readNumber(startAt, 0, made.platforms.length - 1) });
    });
    const testLine = el('div', 'line');
    testLine.append(test, el('span', 'small', copy.testFrom), startAt);

    // CREATE: checked here first, then the terms, then the price.
    const create = el('button', '', copy.create(CUSTOM_CLIMBS.createCost));
    create.addEventListener('click', () => void this.create(draft, made, create, status));

    const remove = el('button', 'danger', copy.deleteDraft);
    remove.addEventListener('click', () => {
      const yes = el('button', 'danger', copy.deleteYes);
      const keep = el('button', 'plain', copy.keep);
      const close = this.panel.sheet(copy.deleteConfirm, [yes, keep]);
      keep.addEventListener('click', close);
      yes.addEventListener('click', () => {
        close();
        this.drafts.remove(draft.id);
        this.showDrafts();
      });
    });
    const backButton = el('button', 'plain', copy.back);
    backButton.addEventListener('click', () => this.showDrafts());

    const refresh = () => {
      generate.textContent = made ? copy.generateAgain : copy.generate;
      for (const b of [regenerate, test, create]) b.disabled = !made;
    };
    refresh();

    const column = (...parts: HTMLElement[]) => {
      const box = el('div', 'field');
      box.append(...parts);
      return box;
    };
    this.panel.body.replaceChildren(
      nameField,
      visibilityField,
      table,
      column(generate),
      column(stretch, regenerate),
      column(testLine),
      column(create, status),
      column(backButton, remove),
    );
  }

  private async create(draft: ClimbDraft, made: Climb | null, button: HTMLButtonElement, status: HTMLElement): Promise<void> {
    const copy = CUSTOM_CLIMBS.copy;
    if (!made) return this.say(status, copy.notGenerated, true);
    const problems = [...draftProblems(draft, true), ...uploadProblems(made, this.world.id).map(() => copy.errors.CLIMB_INVALID)];
    if (problems.length) return this.say(status, [...new Set(problems)].join(' '), true);
    const name = tidyName(draft.name)!;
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
    let result = await createClimb(name, this.world.id, draft.visibility, made, CUSTOM_CLIMBS.createCost);
    if (!result.ok && isTermsFailure(result.failure) && !this.panel.isClosed) {
      const fresh = await getProfile();
      if (fresh.ok) this.profile.current = fresh.value;
      if (await askTerms(this.panel, this.profile)) result = await createClimb(name, this.world.id, draft.visibility, made, CUSTOM_CLIMBS.createCost);
      else return this.say(status, '');
    }
    if (this.panel.isClosed) return;
    button.disabled = false;
    if (!result.ok) return this.say(status, failureWords(result.failure), true);
    this.drafts.remove(draft.id);
    this.tab = MINE;
    this.selectTab(MINE);
    void this.showMine(copy.created);
  }

  private confirmCost(): Promise<boolean> {
    const copy = CUSTOM_CLIMBS.copy;
    return new Promise((done) => {
      const yes = el('button', '', copy.createYes);
      const no = el('button', 'plain', copy.cancel);
      const close = this.panel.sheet(copy.create(CUSTOM_CLIMBS.createCost), [el('p', '', copy.createConfirm(CUSTOM_CLIMBS.createCost, treatBalance())), yes, no], () => done(false));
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
