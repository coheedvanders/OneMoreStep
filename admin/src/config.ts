// The admin app's settings that aren't secret. The key and MAC address are never here:
// the owner types them in at runtime (settings.ts).

export type StageId = 'dev' | 'prod';

export const ADMIN = {
  // The API allows this exact origin only, so the port can't change.
  port: 4175,
  stages: {
    dev: { label: 'dev', baseUrl: 'https://mer3etxsg3.execute-api.ap-southeast-1.amazonaws.com/dev-v1' },
    prod: { label: 'PROD (real players)', baseUrl: 'https://6j0m247bmd.execute-api.ap-southeast-1.amazonaws.com/prod-v1' },
  } satisfies Record<StageId, { label: string; baseUrl: string }>,
  defaultStage: 'dev' as StageId,
  defaultActor: 'owner',
  // Temporary (handover, section C): how often the summary is asked for while the app is open.
  pollIntervalMs: 60_000,
  // Temporary: the wait after a 429 when Retry-After can't be read.
  rateLimitWaitMs: 60_000,
  pageSize: 50,
  // Temporary (2026-11-04): the player delete route existed for requests through a web
  // deletion page, and the owner has since decided on no such page. Shown until they decide.
  showPlayerDelete: true,
};

// No script, style or connection except this app's own and the API's, because any script on
// the page could read the key.
export function contentSecurityPolicy(): string {
  const apis = Object.values(ADMIN.stages).map((stage) => new URL(stage.baseUrl).origin);
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    `connect-src 'self' ${apis.join(' ')}`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
}
