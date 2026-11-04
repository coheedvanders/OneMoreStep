import type { ApiFailure } from './apiCall.ts';

// Terms come before a typed name or message (owner, 2026-11-04). The version is always the
// profile's own currentTermsVersion, never a value kept here. Names and messages a player
// already has stay until they change them, so this is only asked when they type a new one.

export function termsNeeded(profile: { termsVersionAccepted?: string | null; currentTermsVersion?: string | null }): boolean {
  return !!profile.currentTermsVersion && profile.termsVersionAccepted !== profile.currentTermsVersion;
}

// The API refused because of the terms: show the current ones, accept them, then try again.
export function isTermsFailure(failure: ApiFailure): boolean {
  return failure.kind === 'termsOutdated' || (failure.kind === 'invalid' && failure.code === 'TERMS_NOT_ACCEPTED');
}
