# API handover and owner's decisions (2026-11-04)

Work brief for Milestone 9z28, Parts 2 and 2b (`DEVELOPMENT_PLAN.md`). Section A is the owner's answers and overrides section C wherever they differ. Delete this file when both parts are done.

## A. Owner's decisions (2026-11-04)

- **Pictures:** dummies for now, using all six characters: choco, boba, baggus, coral, espi, joji. The art is already PNG, each on a background. Build them from content JSON (`game.json` `profilePictures`: the existing image path, a measured frame box and a background colour), drawn in the game. No new files under `assets/` and no copies of art. Values are temporary, until the owner's own asset. Each name is an exact, case-sensitive key into this map only, never into the pets list. Names must be at most 64 characters, with no comma, `/`, `\` or `:`.
- **Choosing a picture:** auto-assigned first, then players can choose from the available pictures. The API has no route for choosing yet: the owner sends the API session a request. Build the automatic picture now; add the chooser when that route is live.
- **No adult check.** This replaces "an adult check" and "an adult can turn them off" in section C. Every player still starts on a generated name and no message, and terms (with the online-safety reminder) come before a typed name or message. The owner was told this needs the legal check before public release.
- **Terms link:** `https://migslab.com/onemorestep/terms`, in config. The page isn't up yet.
- **Terms for a new player:** every player starts with a generated name, so they have a profile, and `currentTermsVersion`, before they can type. The game doesn't send `acceptedTermsVersion` at registration.
- **Blocked players:** device-only. Keep the row and rank, show "Blocked player", with no message and the fallback picture.
- **Delete my data:** online data only; game progress on the device stays. It clears the stored guest, the Android native copy of it and queued runs, then starts as a new guest. A stored guest that gets a 404 `USER_NOT_FOUND` (deleted through the web page) also starts again as a new guest; this changes the owner's earlier 404 rule (`GAME_DESIGN.md` §2). 403 `DEVICE_MISMATCH` stays as it is.
- **Web deletion link:** no address yet; hidden in config until there is one.
- **Admin icons:** `assets/admin-icon/` (PWA-ready, by the owner). Reference them from there; don't copy them into the repo.
- **Admin key storage and report email:** not answered. Temporary default: `localStorage` in this browser, with the forget button, and no email (the app is the only alert). Tell the owner the risk.

Traps found while checking the handover against the code:
- `guestStore` has a native copy on Android that restores the guest, so delete must clear it.
- A 404 on any panel call marks the guest unusable today. A report's 404 is about the target, so it must not.
- `classifyFailure` treats every 409 except `USERNAME_TAKEN` as temporary. Add the new codes, and never treat `DELETION_PENDING` as a taken name.
- `tools/asset_audit.py` needs Python, which wasn't on this PC's PATH on 2026-11-03.
- The API repo was at `351b929`, past the deployed `eff7472`. Check the generated files match when copying them.

## B. Plans the owner approved

**Part 2, the game, in order:** (1) copy the generated clients and remove upload code together; (2) error handling; (3) character pictures; (4) terms before typed names and messages; (5) report and block on the leaderboard; (6) delete my data; (7) explain hidden content; (8) test against dev, then update docs.

**Part 2b, the admin app:** a new `admin/` workspace in plain TypeScript and Vite, no new dependencies, hand-written manifest and service worker. (1) app, `npm run dev:admin`, local build on port 4175 with a strict port, strict content security policy; (2) `AdminService.ts` and tests that the game and World Builder can't import it, and that no secrets reach the build output; (3) settings; (4) summary and report list; (5) actions and audit; (6) test: PWA install and caching, then dev with throwaway guests only, the owner typing the key and MAC address.

## C. The API session's handover (as received, 2026-11-04)

The OneMoreStep API changes are finished and live on dev. This repo now needs two pieces of work: update the game to match, and create a separate admin PWA.

### Environment

- Status: LIVE on dev at API commit eff7472. You can test against dev.
- Prod is not deployed and waits for this game update.
- Dev base URLs: Guest https://0uminkc762.execute-api.ap-southeast-1.amazonaws.com/dev-v1, Operation https://dg9ymfk0lb.execute-api.ap-southeast-1.amazonaws.com/dev-v1, Admin https://mer3etxsg3.execute-api.ap-southeast-1.amazonaws.com/dev-v1
- Prod Admin base URL, for the admin app only, not live yet: https://6j0m247bmd.execute-api.ap-southeast-1.amazonaws.com/prod-v1

### Generated files

Replace or add these in shared/src/services/. They are generated, so never edit them by hand.
- C:\xrising\project-g\OneMoreStep_API\API\OneMoreStep.Guest.API\GeneratedTypes\TypeScript\GuestService.ts -> shared/src/services/GuestService.ts
- C:\xrising\project-g\OneMoreStep_API\API\OneMoreStep.Operation.API\GeneratedTypes\TypeScript\OperationService.ts -> shared/src/services/OperationService.ts
- C:\xrising\project-g\OneMoreStep_API\API\OneMoreStep.Admin.API\GeneratedTypes\TypeScript\AdminService.ts -> shared/src/services/AdminService.ts

All three were generated from API commit 7eebb0f and are unchanged at eff7472, the deployed commit. API builds only copy them here when run with -p:CopyClientToGame=true.
AdminService.ts is for the admin app only. The game and World Builder must never import it. Add a check that fails if they do.

### Part 1: update the game

**Routes.** All JSON is camelCase. Every response is { isSuccess, message, result }. On failure, result is { errorCode }. Routes marked "device" need the X-Device-Id header.

Removed:
- POST /v1/users/{userId}/profile-picture/upload-url (createProfilePictureUploadUrl)
- PATCH /v1/users/{userId}/profile-picture (updateProfilePicture)
- Fields removed from responses: profilePictureKey and profilePictureUrl on the profile, profilePictureUrl on leaderboard entries.

New (all on UserClient in GuestService.ts):
- PUT /v1/users/{userId}/terms, device, acceptTerms. Request { termsVersion }. Returns 200 with a profile. Accepting the same version again keeps the first date.
- POST /v1/users/{userId}/reports, device, createReport. {userId} is the player making the report. Request { targetUserId, reason }, where reason is USERNAME or CELEBRATION_MESSAGE. Returns 202 with { status: "Received" }. The API saves its own copy of the reported text, so never send it. A repeated report gets the same answer.
- DELETE /v1/users/{userId}, device, deleteData. No body. Returns 202 with { operationId, status: "Accepted" }. It cannot be undone. The player's own routes stop working at once, they leave leaderboards within moments, and the data is removed shortly after from a queue.

Changed:
- POST /v1/users/guest, registerGuest. Request { deviceId, deviceType, countryCode?, username, acceptedTermsVersion? }. Returns 201 with a profile. acceptedTermsVersion is required for a typed username. A generated name needs no terms: exactly Climber_ plus 6 characters from abcdefghijkmnpqrstuvwxyz23456789, which is what newUsername already produces. A device that already registered gets its existing guest back.
- PATCH /v1/users/{userId}/username. A typed name needs the current terms accepted.
- PUT /v1/users/{userId}/celebration-message. A non-empty message needs the current terms accepted. Clearing it (null, empty or whitespace) does not.
- Profile, from all guest routes: userId, userType, username, countryCode, profilePictureRef (text or null), deviceType, usernameHistory, celebrationMessage, isUsernameHidden, isCelebrationMessageHidden, petPlayedCount, termsVersionAccepted (string or null), dateTimeTermsAccepted (date or null), currentTermsVersion, dateTimeCreated, dateTimeModified.
- Leaderboard entries: rank, runId, userId, username, countryCode, profilePictureRef (text or null), celebrationMessage, durationMilliseconds, floor, dateTimeCompleted.
- A leaderboard entry's username can be null, including for a moment after a player deletes their data. Show a fallback instead of failing.
- Hidden content: reported content can be hidden until it is reviewed. A hidden message is null. A hidden name is a generated Climber_ name that stays the same. In the player's own profile the is...Hidden flag is true. Setting a new name or message that passes the usual checks shows it straight away. Sending the same text again keeps it hidden.
- Other routes keep the same shape.

**Status and error codes.**
- 400 VALIDATION_FAILED: invalid input or a missing device header.
- 400 TERMS_NOT_ACCEPTED: show the terms, accept them, then retry the name or message.
- 409 TERMS_VERSION_MISMATCH: the version sent is not current. Show the current terms again. A profile's currentTermsVersion is the source.
- 400 USERNAME_NOT_ALLOWED: the name contains a blocked word.
- 400 MESSAGE_INVALID_CHARACTERS, MESSAGE_TOO_LONG, MESSAGE_CONTAINS_LINK, MESSAGE_NOT_ALLOWED: each needs its own message to the player. The link check runs before the word filter, so some disguised words, such as ones with a dot in the middle, return MESSAGE_CONTAINS_LINK.
- 400 CANNOT_REPORT_SELF: a player reported themselves. The UI should prevent this.
- 403 DEVICE_MISMATCH: this device does not own the user.
- 404 USER_NOT_FOUND: no such player, or they have been deleted or are being deleted. This also covers a report target who has just been deleted.
- 404 RUN_NOT_FOUND: pending, failed in the queue, or unknown.
- 409 NOTHING_TO_REPORT: the target has a generated name or no message. Hide the report option in those cases, and treat this as "nothing to do".
- 409 DELETION_PENDING: registering from a device whose player is still being deleted. Wait and retry. Do not treat it as a taken name, and do not pick a new name for it.
- 409 USERNAME_TAKEN: the name belongs to someone else.
- 409 CONFLICT: the profile changed during the request. Try again.
- 413 REQUEST_TOO_LARGE: body over 16 KB.
- 429 RATE_LIMITED: wait for the Retry-After seconds. API Gateway's own throttling also returns 429, without this body and without CORS headers, so browser code can see it as a network failure.
- 503 SERVICE_UNAVAILABLE: temporary, with Retry-After.
- 500 INTERNAL_ERROR: unexpected.
- OBJECT_NOT_FOUND and INVALID_IMAGE no longer exist. Remove any handling for them.

**What the game UI needs.**
1. Remove picture upload from Profile and all upload code: game/src/online/online.ts, game/src/ui/ProfilePanel.ts, game/src/ui/OnlineButtons.ts, game/src/ui/LeaderboardPanel.ts. Check for others.
2. Add the profile-picture asset (see section A).
3. Draw every avatar from profilePictureRef, with a fallback for a null or unknown value. Treat it as an exact, case-sensitive lookup key into the content JSON. Never build a URL or path from it.
4. Give the owner the final list of names to set on the API. The API picks one at random for each player and only returns names on the list.
5. Add reporting a name or celebration message on the leaderboard. Hide the name option for generated names and the message option when there is no message. Don't offer it on the player's own entry. Show the same "thanks" message for every 202, without revealing how it was counted.
6. Add accepting the terms before a typed name or message (section A). Call acceptTerms. Ask again when termsVersionAccepted differs from currentTermsVersion. Names and messages the player already has stay until they change them.
7. Add delete my data, in account settings, with a clear warning and confirmation. On 202, forget the stored user ID and show that the data is being removed. A new guest can then register from this device; handle DELETION_PENDING while the old one is being removed.
8. Show the right message for each error above, and explain a hidden name or message to its owner using the is...Hidden flags.

Also approved by the owner: a device-only block list on the leaderboard, with no API work; a link to the web deletion page, once it exists.

**Values the game depends on.**
- Picture names: currently choco and pawquake on the API. Both are TEMPORARY placeholders until the owner sets the final names, so nothing may depend on these two. Unknown names must use the fallback.
- Terms version: 2026-11-draft, a TEMPORARY placeholder. Read currentTermsVersion from the profile and don't hard-code it.
- Usernames: 3 to 16 letters, digits or underscores, unique ignoring case.
- Messages: at most 60 characters as users see them, one line, no links. Display them as plain text.
- Rate limits: run submission 10 per 10 seconds per user; username change 10 per 10 seconds per user; profile update, terms and celebration message share 20 per 10 seconds per user; registration 20 per 60 seconds per IP; reports 10 per hour per user and 30 per hour per IP; data deletion 3 per hour per user.
- Content is hidden after 3 different players with at least 1 completed run report it. This is TEMPORARY and server-side, so the game must not rely on the number.

**What to test against dev.**
- A new guest gets a generated name, no terms and a picture name, and can play.
- An avatar shows for a known name, and the fallback shows for null and unknown values. Older dev guests may have a null picture until the owner runs a backfill.
- Terms acceptance, then a typed name and a message. Refusal with TERMS_NOT_ACCEPTED before it.
- Reporting a name and a message, repeated reports, and the hidden state for a target reported by 3 different players with runs.
- Delete my data: the player leaves the leaderboard within moments, the game forgets the ID, DELETION_PENDING is handled, and a new guest can then register.
- Every error message above, including 429 and offline behaviour.
- No picture upload code or calls remain.

Keep test runs in a clearly named test world.

### Part 2: create a separate admin PWA

A separate PWA web app for the owner to monitor and act on player reports. It is its own app, entirely separate from the game. It is NOT going to be deployed. It is only ever built and run locally.

**Rules.**
- Its own npm workspace folder, alongside game/ and world-builder/. Like World Builder, it is never published.
- The game must never import from it, and it must not import from game/. It may use shared/, including shared/src/services/AdminService.ts.
- No deployment: no hosting, no deploy script, no CI publish step, and nothing added to the game's build output or Android project. Root scripts may add a local command, such as dev:admin.
- It must run with a local build at exactly http://localhost:4175, using a strict port that fails rather than picking another. The API only allows this exact origin, so a different port fails with a CORS error.
- Installable as a PWA with a manifest and service worker. localhost counts as a secure context.
- The service worker caches the app's own files only. It must never cache API requests or responses, because they hold player text and access headers.

**Secrets.**
- Never put the key, its hash or the MAC address in the repo, build output, environment files, logs or error messages. Never ask the owner to paste the key into a chat.
- A settings screen chooses the stage (dev by default, prod clearly marked) and takes the key, MAC address and actor label at runtime.
- A browser cannot read this computer's MAC address, so it is typed in. It is a value the API compares, like a second password.
- Store them only in this browser on this computer, with a "forget" button. Load no third-party scripts, fonts or analytics, and use a strict content security policy, because any script on the page could read the key.
- Treat all player text as untrusted. Always render it as plain text, never as HTML.

**Access.** Every request needs the headers X-Admin-Key and X-Admin-Mac. X-Admin-Actor is optional on decision routes: 1 to 64 letters, digits, spaces or . _ @ -, defaulting to owner. It goes in the audit record, and the API cannot verify it. The generated clients take these as arguments: x_Admin_Key, x_Admin_Mac and actor.

**Routes.** Client ReportClient unless noted. {reportId} is <targetUserId>.<reason>.<contentHash>, as the list returns it.
- GET /v1/reports/summary, getSummary. Returns { openCount, hiddenCount, dateTimeOldestOpen }.
- GET /v1/reports?pageSize=&cursor=, getReports. pageSize is 1 to 100, default 50. Returns { reports: [...], nextCursor }, open reports oldest first. Each report: { reportId, targetUserId, targetUsername, reason, snapshot, status, isCurrentContent, isHidden, reporterCount, countedReporterCount, dateTimeFirstReported, dateTimeLastReported }.
  - snapshot is the reported text, kept even if the player changes it.
  - targetUsername is their real current name, or null.
  - isCurrentContent is false once the player has moved on from that text.
  - reporterCount is everyone who reported it. countedReporterCount is those with enough completed runs to count toward hiding.
- GET /v1/reports/{reportId}/audit, getAudit. Returns { entries: [{ action, actor, sourceIp, correlationId, dateTimeActed }] }. Records hold no name, message or player ID, and expire after 1 year.
- POST /v1/reports/{reportId}/dismiss, dismiss. No action against the player. Shows the content again if it was hidden.
- POST /v1/reports/{reportId}/replace-name, replaceName. USERNAME reports only. Gives the player a generated name and frees the old one.
- POST /v1/reports/{reportId}/clear-message, clearMessage. CELEBRATION_MESSAGE reports only. Removes the message.
- POST /v1/reports/{reportId}/restore, restore. The content must be hidden. Shows it again, and more reports of it can't hide it.
  Each of these four has no body, returns 200 with the report in the shape above and closes it. Later reports of the same content are received but not counted, so a decision stands.
- POST /v1/users/{userId}/delete, PlayerClient.deletePlayer. Deletes a player's data after a request through the web deletion page. Returns 202 with { operationId, status }. Anyone could ask to delete someone else's guest, so the screen must remind the owner to check the request first, and must confirm. It cannot be undone.
- GET /v1/users/{userId}/audit, PlayerClient.getPlayerAudit. Same shape as the report audit. Still works after the player is gone.

**Errors.** Same { isSuccess, message, result: { errorCode } } shape.
- 400 VALIDATION_FAILED: bad report ID, page size, cursor or actor, or an action that doesn't match the report's reason.
- 401 UNAUTHORIZED: the key or MAC address is missing or wrong. It doesn't say which. Send the owner to settings and stop polling.
- 404 REPORT_NOT_FOUND: no such report. 404 USER_NOT_FOUND: no such player, on the delete route.
- 409 REPORT_CLOSED: a decision has already been made. Refresh the list.
- 409 REPORT_CONTENT_CHANGED: the player no longer has the reported text. Offer dismiss instead.
- 409 REPORT_NOT_HIDDEN: nothing to restore.
- 429 RATE_LIMITED: more than 10 failed attempts in 15 minutes from this IP. Wait for Retry-After. The right values keep working.
- 503 SERVICE_UNAVAILABLE and 500 INTERNAL_ERROR: as in the game.
- A browser network failure can mean a CORS problem, API Gateway throttling or being offline. Say so rather than showing a blank screen.

**What the admin UI needs.**
- Settings: stage, key, MAC address, actor, forget.
- A summary with open count, hidden count and the oldest open report. There is no email or push alert, so this app is how the owner finds out. Poll while the app is open, with a TEMPORARY interval in configuration. Stop on 401 so a wrong key doesn't use up the failed-attempt limit.
- A list of open reports with paging, showing the evidence and hidden state. Show the reason, snapshot, current name and counts clearly.
- Actions per report, offering only those that fit its reason and state, with confirmation for replace name, clear message and delete.
- The audit history of a report and a player.
- A clear banner when the stage is prod.

**What to test.**
- Without AWS: unit tests for the settings, error mapping and which actions a report offers, a check that no secrets end up in build output, and a check that the game cannot import the admin app or AdminService.ts. Build and run it at http://localhost:4175, and check it installs as a PWA and the service worker doesn't cache API calls.
- Against dev: a wrong key or MAC gets 401, the summary and list load, and the owner can dismiss, replace a name, clear a message and restore. Check the audit records. Confirm these on throwaway test guests only, and never against prod. The owner enters the key and MAC themselves.

### What the API session tested

- 548 API tests pass locally: unit tests, plus integration tests against DynamoDB Local and the real HTTP pipelines, including browser preflight for http://localhost:4175.
- The dev smoke test ran against AWS: the player-facing checks pass, and so do the Admin API's access check, report list, restore and replace name, using a real key. The preflight for http://localhost:4175 succeeded on dev.
- Not tested on AWS: rejected-run processing, and the admin dismiss, clear message and player delete routes running to completion.
