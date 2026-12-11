// The links that carry a climb (owner, 2026-12-11: a share button and a QR): the Dex page's
// address, shared and shown as a QR, and the app's own scheme, which that page's "Open in game"
// uses. A private climb's pass rides after '#', which is never sent to the website's server.
// No game imports, so it can be unit-tested.
import { climbCode, readClimbCode } from '../custom/myClimbs.ts';

export interface ClimbLink {
  climbId: string;
  pass: string | null;
}

export function climbShareUrl(linkBase: string, climbId: string, pass: string | null): string {
  return `${linkBase}${climbCode(climbId)}${pass ? `#${encodeURIComponent(pass)}` : ''}`;
}

// The climb in `onemorestep://climb/CODE#PASS` or `<linkBase>CODE#PASS`; null for any other address.
export function climbFromUrl(url: string, cfg: { appScheme: string; linkBase: string }): ClimbLink | null {
  for (const prefix of [`${cfg.appScheme}://climb/`, cfg.linkBase]) {
    if (!url.startsWith(prefix)) continue;
    const [path, pass] = url.slice(prefix.length).split('#');
    const climbId = readClimbCode(path.split(/[?/]/)[0]);
    return climbId ? { climbId, pass: pass && /^[A-Za-z0-9]{1,16}$/.test(pass) ? pass : null } : null;
  }
  return null;
}

// A shared request for help with a world's atlas: `<base><world>`, or the app's own
// `onemorestep://help/<world>`.
export function helpShareUrl(linkBase: string, world: string, code: string | null = null): string {
  return `${linkBase}${encodeURIComponent(world)}${code ? `#${encodeURIComponent(code)}` : ''}`;
}

export interface HelpLink {
  world: string;
  // A private request's code, if the link carries one.
  code: string | null;
}

export function helpFromUrl(url: string, links: { appScheme: string; linkBase: string }): HelpLink | null {
  const prefix = [`${links.appScheme}://help/`, links.linkBase].find((p) => url.startsWith(p));
  if (!prefix) return null;
  const [path, hash = ''] = url.slice(prefix.length).split('#');
  const world = path.split('?')[0].replace(/\/$/, '');
  if (!/^[a-z0-9-]{1,60}$/.test(world)) return null;
  return { world, code: /^[A-Z0-9]{6}$/.test(hash) ? hash : null };
}
