import type { GuestProfileModel } from '../../../shared/src/services/GuestService';
import { ONLINE } from '../config/apiConfig';
import { acceptTerms, getProfile } from '../online/online';
import { el, failureText, type OnlinePanel } from './OnlinePanel';

// The terms and the online-safety reminder, as a sheet over a panel (GAME_DESIGN.md §10.6): the
// profile asks before a typed name or message, the Custom panel before a climb's name. `profile`
// is the caller's copy, refreshed here when it's missing a version or out of date. True once
// they're accepted.
export function askTerms(panel: OnlinePanel, profile: { current: GuestProfileModel | null }): Promise<boolean> {
  const copy = ONLINE.copy.profile.terms;
  const say = (where: HTMLElement, text: string, bad = false) => {
    where.textContent = text;
    where.classList.toggle('bad', bad);
  };
  const refresh = async () => {
    const fresh = await getProfile();
    if (fresh.ok && fresh.value) profile.current = fresh.value;
  };
  return new Promise((done) => {
    const link = el('a', '', copy.read);
    link.href = ONLINE.termsUrl;
    link.target = '_blank';
    link.rel = 'noopener';
    const status = el('div', 'small');
    const accept = el('button', '', copy.accept);
    const notNow = el('button', 'plain', copy.notNow);
    const close = panel.sheet(copy.title, [el('p', '', copy.body), el('p', '', copy.safety), link, status, accept, notNow], () => done(false));
    notNow.addEventListener('click', () => {
      close();
      done(false);
    });
    accept.addEventListener('click', () => {
      void (async () => {
        accept.disabled = true;
        say(status, ONLINE.copy.loading);
        if (!profile.current?.currentTermsVersion) await refresh();
        const version = profile.current?.currentTermsVersion;
        const result = version ? await acceptTerms(version) : null;
        accept.disabled = false;
        if (result?.ok) {
          profile.current = result.value ?? profile.current;
          close();
          return done(true);
        }
        if (result?.failure.kind === 'termsOutdated') {
          await refresh();
          return say(status, copy.changed, true);
        }
        say(status, result ? failureText(result.failure) : ONLINE.copy.failure.offline, true);
      })();
    });
  });
}
