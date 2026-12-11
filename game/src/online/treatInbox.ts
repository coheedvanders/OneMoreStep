import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { TREATS } from '../config/treatConfig';
import { treatCodeFromUrl } from './treatLink';
import { CUSTOM_CLIMBS } from '../config/customClimbConfig';
import { climbFromUrl, helpFromUrl, type ClimbLink, type HelpLink } from './climbLink';
import { HELP } from '../config/helpConfig';

// A treat link that opened the app (owner, 2026-12-11). The code waits here until world
// selection is on screen, which opens the send view for it. Nothing is sent without the
// player pressing SEND.

let waiting: string | null = null;
// A climb's link or QR waits the same way (owner, 2026-12-11).
let climb: ClimbLink | null = null;
// So does a shared request for help.
let help: HelpLink | null = null;
let listener: (() => void) | null = null;

function receive(url: string | undefined): void {
  if (!url) return;
  const code = treatCodeFromUrl(url, TREATS);
  const linked = code ? null : climbFromUrl(url, CUSTOM_CLIMBS.link);
  const asked = code || linked ? null : helpFromUrl(url, HELP.link);
  if (code) waiting = code;
  else if (linked) climb = linked;
  else if (asked) help = asked;
  else return;
  listener?.();
}

export function startTreatLinks(): void {
  // Dev-server-only hook for checks in the browser (never in builds).
  if (import.meta.env.DEV) (window as unknown as { __treatLink?: (url: string) => void }).__treatLink = receive;
  if (!Capacitor.isNativePlatform()) return;
  void App.addListener('appUrlOpen', ({ url }) => receive(url)).catch(() => undefined);
  void App.getLaunchUrl()
    .then((launch) => receive(launch?.url))
    .catch(() => undefined);
}

// Called when a code arrives while the screen that listens is up. Pass null on leaving it.
export function onTreatLink(heard: (() => void) | null): void {
  listener = heard;
}

export function takeTreatCode(): string | null {
  const code = waiting;
  waiting = null;
  return code;
}

export function takeClimbLink(): ClimbLink | null {
  const link = climb;
  climb = null;
  return link;
}

export function takeHelpLink(): HelpLink | null {
  const link = help;
  help = null;
  return link;
}
