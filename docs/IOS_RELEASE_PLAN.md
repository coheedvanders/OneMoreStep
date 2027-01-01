# ONE MORE STEP: iOS Release Plan

**Status: planning only (written 2026-12-12). Nothing here is built, installed, signed or uploaded.** Every line below is **Recommended** or **Open** until the owner decides; nothing is **Implemented**. Model: [`RELEASE_GUIDE.md`](RELEASE_GUIDE.md) (Android). Data answers: [`PLAY_DATA_SAFETY.md`](PLAY_DATA_SAFETY.md).

Owner's direction (2026-12-12): build and sign on a **GitHub-hosted macOS runner**. This PC is Windows 11 with no Mac and no iPhone, so Xcode never runs here.

**Never put in chat, the repo or a log:** the App Store Connect API key (`.p8`), its key ID and issuer ID, any certificate or its password, the AdMob real ad unit IDs, the admin key. They go only into GitHub Actions secrets, typed by the owner.

Tags on every item: **[OWNER]** an action only the owner can do; **[CODE]** a change in this repo (made only after the owner says go; the owner commits); **[DECIDE]** an Open decision, listed in §10 with a recommendation.

## 0. What could not be checked from here

- **Nothing iOS was run.** There is no Mac, no Xcode and no iPhone on this PC. Every "works on iOS" below is a reading of the code and of Capacitor's and Apple's pages (searched 2026-12-12; Apple's pages change, so re-read the live one before acting on a number).
- The game has been seen on iOS Safari before (DEVELOPMENT_PLAN, "Everything on the iPhone" is still unverified: touch, HUD hitches, notch, left-handed play). It has **never** run inside Capacitor's iOS web view.
- Whether `npx cap add ios` works on Windows is unknown; the plan does not depend on it (§4.1).

## 1. Where to begin (in this order)

| # | Step | Who | Needs Apple? |
|---|---|---|---|
| 1 | Settle the first decisions in §10 (D1–D5, D8, D9). | [DECIDE] | no |
| 2 | The GitHub repo `coheedvanders/OneMoreStep` is **private** (owner, 2026-12-12), so macOS minutes are billed (§6.3). Still to check: the GitHub plan's included minutes, and set a small spending limit. | [OWNER] | no |
| 3 | Enrol in the Apple Developer Program (US$99 a year; identity checks can take days, so start now). | [OWNER] | yes |
| 4 | While 3 is pending: create the iOS project and a **simulator-only** workflow that builds and runs the game in the iOS Simulator on the runner and takes screenshots. No secrets, no Apple account. This proves the game starts inside Capacitor on iOS. | [CODE] | no |
| 5 | After 3: register the bundle ID, create the App Store Connect app, make the API key, add the GitHub secrets. | [OWNER] | yes |
| 6 | Signed archive and **TestFlight** upload from the runner. | [CODE] | yes |
| 7 | Test on a real iPhone through TestFlight (D9). | [OWNER] | yes |
| 8 | Store listing, review, release. | [OWNER] | yes |

Steps 1, 2 and 4 can happen before Apple has approved anything.

## 2. What the owner must provide

| Item | Notes | Tag |
|---|---|---|
| Apple ID with two-factor sign-in | A new one for the business is cleaner; the owner's choice. | [OWNER] |
| Apple Developer Program membership | US$99 a year. **Individual** shows the owner's own name as the seller; **organization** needs a legal entity and a D-U-N-S number. The Play account is personal (MigsLab). | [OWNER] / D1 |
| App Store Connect: Agreements, Tax, Banking | The free-apps agreement is enough while the game is free with no in-app purchase. | [OWNER] |
| Bundle ID | Registered under Certificates, Identifiers and Profiles. Cannot change once the app exists. Recommended: `com.onemorestepatlas.game`, the same as Android. | [OWNER] / D2 |
| App Store Connect app record | Name, primary language, bundle ID, SKU. The Play name is "OneMoreStep: Atlas"; the App Store name must be free and at most 30 characters. | [OWNER] / D10 |
| App Store Connect API key | Users and Access, Integrations: role App Manager (or Admin). The `.p8` downloads **once**. Used by CI to sign and upload. | [OWNER] |
| Signing | Recommended: Apple's cloud-managed signing through that API key (no certificate files to keep). Fallback: a distribution certificate (`.p12`) and a provisioning profile in secrets. See §6. | [OWNER] / D6 |
| GitHub: Actions enabled, an `ios-release` environment holding the secrets, the owner as required reviewer | The owner adds secrets in GitHub's own page. | [OWNER] |
| A real iPhone (or iPad) for testing | See D9. TestFlight needs a device; the simulator on the runner cannot test touch feel, performance, memory or ads. | [OWNER] / D9 |
| TestFlight testers | Internal: up to 100 people in the team, no review. External: up to 10,000 by email or public link, **the first build needs Beta App Review**. | [OWNER] |
| Public pages | Privacy policy (`https://migslab.com/onemorestep/privacy`, live since 2026-12-12), terms (`.../terms`, version `2026-12`), and a **support URL** with a way to reach the owner (does not exist yet; D12). | [OWNER] / D12 |
| App-ads.txt | Already at `https://migslab.com/app-ads.txt`. The iOS app's store page must list `migslab.com` as its website before AdMob can link it. Only matters once ads are on (D3). | [OWNER] |
| A Mac, occasionally | Not needed for the plan. A rented cloud Mac for an hour fixes things CI cannot show (§6). | [OWNER] / D8 |

## 3. What the game uses natively, and what iOS needs for each

Read from `game/package.json`, `game/src/`, `game/android/` (2026-12-12).

| Piece | Today (Android) | iOS | Tag |
|---|---|---|---|
| Capacitor | 8.6.0, `@capacitor/android`, `game/capacitor.config.json` (`appId com.onemorestepatlas.game`, `webDir dist`) | Add `@capacitor/ios` 8.6.0 (pinned). Capacitor 8 needs **Xcode 26** and **iOS 15** minimum, Node 22+, and creates the project with **Swift Package Manager** by default (no CocoaPods, no Ruby). Sources: [environment setup](https://capacitorjs.com/docs/v8/getting-started/environment-setup), [8.0 update guide](https://capacitorjs.com/docs/v8/updating/8-0). | [CODE] |
| AdMob `@capacitor-community/admob` 8.3.0 | Test mode, `tagForChildDirectedTreatment true`, `MaxAdContentRating.General`; Android app ID in `strings.xml`; ad IDs in `adConfig.ts` are Android's | iOS needs its **own** AdMob app and ad unit IDs and `GADApplicationIdentifier` in `Info.plist`; `SKAdNetworkItems` (the plugin's README lists them); Google's iOS test IDs while `testing` (Google's documented public ones, not the owner's). The plugin brings Google's SDK itself through Capacitor's package manager, so the generic "add the Mobile Ads SDK in Xcode" steps are not ours to do; Google's quick start is still the reference for the plist entries. `adConfig.ts` must pick IDs by `Capacitor.getPlatform()`. If ads ship in the EU, UK or Switzerland, Google's consent step (UMP) applies there as on Android, which is why those regions stay out (D14). **No `NSUserTrackingUsageDescription`, no ATT prompt** (see §5). All gated by D3: if iOS ships without ads, none of this is needed in v1. | [CODE] / D3 |
| In-app review `@capacitor-community/in-app-review` 8.0.0 | Play's card, once after the first ATLAS FOUND! | Supports iOS (`SKStoreReviewController`). Apple limits the card to 3 asks a year and gives no answer; the game's "ask once ever" is within that. The menu's **Rate** tile opens `RATING.storeUrl` (a Play URL): iOS needs the App Store review URL, known only after the app record exists. | [CODE] |
| Share `@capacitor/share` 8.0.3 | Android sheet; the daily +50 treats when an app is picked | iOS sheet works. **Differences to test on a device:** a cancelled sheet rejects with an error (the code already treats a throw as 0), and iOS returns `activityType` only when completed, so the `!activityType` check in `rating/rating.ts` may behave differently. Share messages end in the **Play Store link**: they need the App Store link on iOS. | [CODE] |
| Deep links `@capacitor/app` 8.1.2 | Manifest filters for `onemorestep://treat`, `://climb`, `://help` | Add `CFBundleURLTypes` with scheme `onemorestep` to `Info.plist`; `treatInbox.ts` already reads `appUrlOpen`. The shared links are web pages on the Dex site (`onemorestep-adventurereader.pages.dev/treat/CODE`, `/climb/CODE`) whose **Open in game** button uses the custom scheme, and which show a Play Store button: they need an **App Store button** (a change in `OneMoreStep_AdventureReader`, not this repo). **Universal links** (`https://` links opening the app directly) need an `apple-app-site-association` file on the link's domain and the Associated Domains entitlement: not needed for parity (D5). | [CODE] / D5 |
| Saves `@capacitor/preferences` 8.0.1 + `savesMirror.ts` | Native copy of every `one-more-step:` key, restored at start | Works on iOS (UserDefaults). It survives an app update, goes with the device's iCloud/iTunes backup, and is deleted on uninstall. Needs a device check that a force-quit and a restart restore the keys. | [CODE] |
| API origin | The Android app's origin is `https://localhost`, allowed by the API's `Cors__AllowedOrigins__n` | Capacitor iOS serves from **`capacitor://localhost`** (iOS web views cannot use `https` for the app scheme). Each API (Guest, Operation; **dev and prod**) needs it added to its CORS list, in `OneMoreStep_Infrastructure` Terraform. **Done 2026-12-12 by the Terraform session** (`OneMoreStep_Infrastructure` dev `554d1f0`: defaults for dev and prod, the `deploy.mjs` origin check, README); the owner reports Setup Dev and Setup Prod applied. The owner added `capacitor://localhost` to the GitHub variables `DEV_GAME_ORIGINS` / `PROD_GAME_ORIGINS` (2026-12-12; they replace the defaults); the Setup run summaries were not read by me. Still to check: that the origin really is `capacitor://localhost` on a real iOS run. Confirm the real origin on a device the way Android's was read (TECH_STACK §7). | [CODE] in the API / Terraform repos, [OWNER] to apply |
| `deviceType` | `ONLINE.deviceType` is `{ web, native: 'Android' }` | The API's `ValidationConstants` already lists `"iOS"`. Make `native` follow `Capacitor.getPlatform()`. | [CODE] |
| Safe area and notch | `safeAreaInsets` reads `env(safe-area-inset-*)` through a probe; `viewport-fit=cover` is set; DOM panels use `env()` | Same code works in iOS web views when the web view runs edge to edge (set `ios.contentInset` to `never` in the Capacitor config, to confirm). Home indicator and Dynamic Island need a device check: the pause button under the notch, the banner (if any) and the controls near the home indicator. The Capacitor template also has a status bar setting: hide or style it (D11). | [CODE] |
| Orientation | `screenOrientation="portrait"` in the manifest | `UISupportedInterfaceOrientations` portrait only in `Info.plist`. If iPad is supported, portrait-only needs `UIRequiresFullScreen` (D4). | [CODE] |
| Audio | Phaser Web Audio, loops decoded into memory (~46 MB climb, ~29 MB home), paused on `Core.Events.HIDDEN`; the Android app plays the home loop with no touch | **Two known iOS web view traps, both unverified here:** (1) Web Audio starts only after a touch, so the home loop will wait for the first tap like in a browser; (2) Web Audio is silenced by the **ringer/silent switch** unless the page sets its audio session to playback (Safari's `navigator.audioSession.type = 'playback'`, to test). Memory: the five 2752 × 1536 backgrounds (~85 MB GPU) plus decoded audio are a risk on older iPhones (iOS kills a web view that uses too much). DEVELOPMENT_PLAN notes an earlier stall on an iPhone with Phaser Text; the HUD already uses a bitmap font. Needs a device. | [CODE] after a device test |
| Haptics, status bar plugin | Not used (no `@capacitor/haptics` or `@capacitor/status-bar` in `game/package.json`) | Nothing to port. | none |
| In-app purchase | None (GAME_DESIGN §13: no real money; treats are earned only) | None. No StoreKit, no IAP review. | none |
| Login | Guest account by device ID; recovery code; no third-party login | **Sign in with Apple is not required** (that rule applies only when a third-party or social login exists). | none |
| Keyboard | DOM inputs in panels; `leaveRoomBelow` for the keyboard | iOS keyboard resizing differs from Android; check Profile name entry and the Issues form on a device. | [CODE] after a device test |

## 4. What the code needs

### 4.1 Add the iOS platform

- **Recommended:** let the **runner create it**. A one-off manual workflow runs `npx cap add ios` and `npx cap sync ios` on macOS and uploads the generated `game/ios/` as an artifact; the owner downloads it and commits it. (If `cap add ios` also works on this PC, it can be made here and checked; unverified.) After that, CI only runs `cap sync ios`.
- Pin `@capacitor/ios` 8.6.0 beside the other Capacitor packages (exact versions, per CLAUDE.md). `package-lock.json` changes with it. [CODE]
- Commit `game/ios/` the way `game/android/` is kept: source in git, the copied web build and icons in git-ignored folders.
- Set in the Xcode project: display name, bundle ID, iOS 15 target (Capacitor's default), `TARGETED_DEVICE_FAMILY` (D4), `CFBundleShortVersionString` (matches `versionName` 1.0) and `CFBundleVersion` (a build number; Apple refuses a repeated one: use the run number, the same idea as `versionCode`).

### 4.2 `Info.plist` and the project

| Entry | Value | Why |
|---|---|---|
| `CFBundleURLTypes` | scheme `onemorestep` | treat, climb and help links |
| `ITSAppUsesNonExemptEncryption` | `false` | The game only uses HTTPS from the OS (exempt); answers the export-compliance question once |
| `UISupportedInterfaceOrientations` | portrait | The game is portrait only |
| `GADApplicationIdentifier` | the iOS AdMob app ID (the owner's, set 2026-12-12; test ads still show while `TESTING.ios` is true) | Required or the AdMob SDK crashes at start; only if ads ship (D3) |
| `SKAdNetworkItems` | the list from the AdMob plugin and Google's page | Ad attribution; only if ads ship |
| **Not added:** `NSUserTrackingUsageDescription` | none | No tracking: see §5 |
| `NSPhotoLibraryAddUsageDescription` | saving the shared picture | Save Image in the share sheet; iOS ends an app without it. Adding only |
| **Not added:** camera, reading photos, microphone, location | none | The game never asks; a stray usage string is a review question |

### 4.3 Privacy manifest `PrivacyInfo.xcprivacy`

Apple requires the app, and every SDK it links, to carry one. [CODE]
- The app's own: `NSPrivacyTracking` false, no tracking domains, collected data types matching §7's label (player name, user ID, device ID, product interaction, coarse location, crash and performance data, user content), and the **required-reason APIs** the app itself or Capacitor uses. Likely `UserDefaults` (Preferences plugin), file timestamps and disk space (Capacitor); the exact list and reason codes come from the build's warnings. Unverified.
- Google's Mobile Ads SDK and Capacitor's own plugins ship manifests; confirm in the archive's Privacy Report (needs Xcode to read; on the runner, read the upload step's warnings, "ITMS-91xxx").

### 4.4 Icons, launch screen, name

- **Icons:** `assets/app-icon/ios/` already holds the full set and its `Contents.json`, plus the 1024 × 1024 marketing icon (`AppIcon~ios-marketing.png`, RGBA: **Apple wants no transparency**, so check it; if it has an alpha channel the fix is a derived copy by the build step, never an edit of the asset). The build **copies** that folder into the project's `AppIcon.appiconset`, the way `tools/android.mjs` copies the Android icons. **Never move, rename or overwrite anything in `assets/`.** [CODE]
- **Launch screen:** the Capacitor template ships a splash storyboard with a placeholder image. The game's real loading screen starts as soon as the web view loads. Recommended: a plain colour matching the web page's `#1d3a2b` boot colour, so there is no flash of a foreign image; no new art needed. [CODE] / D11
- **App name** under the icon: "One More Step" (`appName` in the Capacitor config). [CODE]

### 4.5 Config and scripts (parallel to Android)

- `game/capacitor.config.json`: add an `ios` block (`contentInset`, scheme); no change to the Android keys. [CODE]
- `adConfig.ts`: IDs per platform; `ads/ads.ts` (`adsEnabled`) false on iOS if D3 says no ads, so the daily gift button and banner room vanish (they follow `adsEnabled`). [CODE]
- `ratingConfig.ts` and the Dex site: App Store links. [CODE]
- `apiConfig.ts`: `deviceType`. [CODE]
- `tools/ios.mjs` (new, like `tools/android.mjs`): `ios:check-release` that reads the built `.ipa` or the project and checks: bundle ID, version and build number, **no** `NSUserTrackingUsageDescription` and no ATT, prod API URLs and no others, test ad IDs while `testing`, `PrivacyInfo.xcprivacy` present, signed with a distribution identity. Runs on the runner (and the checks that only read text can run here). [CODE]
- `package.json`: nothing on this PC can run `ios:build`; the scripts are for the runner. [CODE]
- Docs move with code: `TECH_STACK.md` §15 (iOS packaging), `RELEASE_GUIDE.md` (a pointer to an iOS section), `GAME_DESIGN.md` §13b ("Only in the Android app" becomes platform-aware), `DEVELOPMENT_PLAN.md` (a milestone with one-line evidence per checkbox). Applied when the code is. [CODE]

## 5. App Tracking Transparency (ATT) and Kids rules

- The game does not track: ad requests are child-directed (`ADS.childDirected true`), no personalisation, **no advertising ID** (the Android build removes `AD_ID`). Apple's equivalent is the IDFA behind ATT. **Recommended: do not show the ATT prompt, do not add the usage string, and answer "No" to tracking in App Privacy.** Do not link `AppTrackingTransparency`.
- **From 2027-01-01 (GAME_DESIGN §13b):** an age screen; only players under 13 get child-directed requests. Still no advertising ID or ATT. Check the privacy labels and the policy before submitting.
- **Kids Category (guideline 1.3):** Apple's rule is that Kids Category apps should not include third-party analytics or advertising, with narrow exceptions (contextual ads from a service with documented Kids Category policies and human review of ads, analytics that send no identifiable data). I could not confirm that AdMob qualifies; the forum reports I found suggest reviewers often reject ad SDKs in Kids apps. Source: [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), [Kids Category thread](https://developer.apple.com/forums/thread/117320). So the Kids Category and AdMob are in tension. Also: once an app has been in the Kids Category, Apple expects it to keep meeting the rules in later updates even if the category is dropped, so it is not a casual first step.
- The audience is **everyone including under 13** (GAME_DESIGN §13b, Confirmed 2026-11-03). Apple still expects a general app that children use to respect children's privacy law (COPPA, GDPR-K): the privacy policy, no personal data collected from children beyond a generated guest and typed names behind terms, and the existing report/block/filter are the right shape.

This is D3, the most consequential decision.

## 6. Building on a GitHub macOS runner

### 6.1 What the workflow would be

A file `.github/workflows/ios.yml`: **drafted 2026-12-12, never run, not committed** (YAML parses; the Xcode steps are unverified, so the first run is the test). It has `bootstrap` (no longer needed: `game/ios` was made locally), `simulator` and `testflight` (written 2026-12-12, never run). `testflight` has inputs `api` (dev or prod) and `upload` (false = a dry run that builds, signs and checks without sending anything; true = also uploads), runs in the `ios-release` environment, and needs these secrets there: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8_BASE64`, `APPLE_TEAM_ID`; a dev build also needs the repository variables `DEV_GUEST_API_URL` and `DEV_OPERATION_API_URL` (public addresses). Cloud-managed signing through the API key is untested: the `-allowProvisioningUpdates` flags and the project's `CODE_SIGN_IDENTITY` setting may need a change after the first dry run. The Linux `precheck` job was removed at the owner's request (2026-12-12), so a failing build costs macOS minutes; the owner also left the GitHub spending limit unset for now. **Manual trigger only** (`workflow_dispatch`), so it never spends minutes by itself and never runs on someone else's pull request; every job has a timeout. The three GitHub actions are pinned by commit hash (looked up with `git ls-remote`, comment `# v4`). [CODE]

| Job | Does | Secrets | When |
|---|---|---|---|
| `bootstrap` (once) | `cap add ios`, upload `game/ios/` | none | first run only |
| `simulator` | `npm ci`, `npm run build` (dev API), `cap sync ios`, `xcodebuild` for the iOS Simulator, boot an iPhone Pro Max and an iPad 13-inch simulator in turn (D4), install, launch, take screenshots of each (`xcrun simctl io screenshot`), upload them | none | step 4, repeatable |
| `testflight` | `npm ci`, `npm run build:release` or the dev build (D7), `cap sync ios`, copy icons, set build number, archive, sign, export `.ipa`, run `ios:check-release`, upload to App Store Connect | `ios-release` environment, owner approval | step 6 |

Guards: pin each GitHub action to a commit (only GitHub's own `actions/*` where possible); use no third-party action that sees the secrets unless the owner agrees; secrets never printed; the environment needs the owner's approval; logs reviewed for leaks. **The prod API URLs are public; the AdMob real IDs are never in the workflow.**

### 6.2 Signing without a Mac

- **Changed 2026-12-12 after two real runs (owner has no cable, so no device UDID): the `testflight` job now signs manually with the owner's own Apple Distribution certificate and App Store profile.** Cloud-managed signing first failed at archive ("Your team has no devices", a development profile was requested); archiving unsigned and signing at export then built and exported, but Apple refused the upload (error 90035: Google's `GoogleMobileAds` and `UserMessagingPlatform` frameworks kept Google's signature). The job now needs the secrets `IOS_DIST_P12_BASE64`, `IOS_DIST_P12_PASSWORD`, `IOS_PROFILE_BASE64` (plus `APPLE_TEAM_ID`; the API key `ASC_*` only for the upload). `tools/ios_signing.py` switches the App target's Release configuration to manual signing on the runner (never committed); `tools/ios.mjs check-ipa` also checks that every embedded framework carries the team's distribution signature, so the free dry run catches this before an upload. Earlier text, kept for the record:
- **Was Recommended (D6): the App Store Connect API key with cloud-managed signing.** `xcodebuild archive` and `-exportArchive` with `-allowProvisioningUpdates` plus the key's ID, issuer and `.p8` let Apple create and hold the distribution certificate and profile. No `.p12` or profile is ever stored. Secrets: key ID, issuer ID, the `.p8` (base64), team ID.
- **Fallback:** create a certificate signing request with OpenSSL on this PC, make the distribution certificate in the developer portal, export a `.p12`, make an App Store provisioning profile, store both (base64) and the `.p12` password as secrets, and import them into a temporary keychain on the runner. More steps, more secrets to guard.
- Upload: `xcrun altool --upload-app` (API key) or `xcrun notarytool`-free equivalents; Apple's tooling names change, to re-check against Xcode 26.

### 6.3 Cost and the options

Data from GitHub's [billing page](https://docs.github.com/en/billing/concepts/product-billing/github-actions), as found 2026-12-12; the per-minute figures differ between cached copies, so check the live page.

| Option | Cost | Trade-offs |
|---|---|---|
| **GitHub-hosted macOS runner** (the owner's choice) | **Public repo: free.** Private repo: macOS minutes count 10 times against the plan's included minutes (Free plan 2,000 → about 200 macOS minutes a month; Pro 3,000 → 300), then about US$0.06–0.08 a real minute. A run of this project (52 MB of assets, `npm ci`, Vite, Xcode archive) is plausibly 15–25 real minutes, so a few dollars a run once the free minutes are gone; **estimate, not measured**. | Fully scripted, nothing to maintain, secrets in GitHub. No GUI: cannot open Xcode, read the Privacy Report, fix a stuck signing issue by looking. Simulator runs but no real iPhone. |
| **Codemagic** (hosted CI for mobile) | Has a free monthly allowance for personal use (check the live page), then per-minute. | Built for Capacitor/Flutter, signing UI made for people with no Mac. Another account and another place for secrets. |
| **Xcode Cloud** (Apple's own) | Included hours with the Developer Program (check). | Workflows are set up with Xcode or App Store Connect; signing is automatic. Setup may need a Mac; unverified. |
| **A rented cloud Mac** (MacinCloud and similar, by the hour) | Roughly a few dollars an hour. | A real desktop with Xcode: fixes anything CI cannot show. Slow remote screen; nobody maintains it for you. Best as a rescue for an hour or two, not for every build. |
| **The owner's own or a borrowed Mac** | Free if it exists. | Simplest for the first project and the Privacy Report; needs a Mac. |

**Recommended:** GitHub runner for every build, plus one short cloud-Mac session only if CI cannot explain a signing or privacy-manifest problem.

## 7. The App Store listing

### 7.1 Basics

| Field | Plan | Tag |
|---|---|---|
| Name, subtitle | Name at most 30 characters; "One More Step: Atlas" if free; subtitle at most 30. Wording is the owner's. | [OWNER] / D10 |
| Category | Games > Adventure or Action; **Kids Category or not is D3** | [DECIDE] |
| Price, availability | Free, no in-app purchase. Territories: all, or all but the EU, UK, Switzerland if ads need a consent step first (Android's first release leaves those out, Confirmed 2026-12-11). | [DECIDE] D14 |
| EU Digital Services Act | To distribute in the EU an individual developer must declare trader status; a trader's address, phone and email are shown publicly. Check Apple's current page. | [OWNER] / D14 |
| Privacy policy URL | `https://migslab.com/onemorestep/privacy` | [OWNER] |
| Support URL | Needs a page with a contact (D12) | [OWNER] / D12 |
| Marketing URL | `https://migslab.com`, optional | [OWNER] |
| Terms | The Play flow already links the terms; for Apple add a Terms of Use link in the description (or use Apple's standard EULA). | [OWNER] |
| Description, keywords, promotional text, what's new | Drafted in `docs/IOS_LISTING.md` (2026-12-12, Recommended; the repo holds no Play listing text to reuse). Keywords at most 100 characters. | [OWNER] |
| Copyright, contact details for App Review | The owner's. Phone number required for review contact. | [OWNER] |

### 7.2 Age rating

Apple's questionnaire is answered in App Store Connect (Apple moved to 4+, 9+, 13+, 16+, 18+; re-read the live questions). What the game has: cartoon characters, mild fantasy action (bee stings, storms, pushers; no blood), no gambling or contests (no real money), **user-generated content** (typed names, a celebration message, custom climbs with names and phrases from a preset list), online interaction through leaderboards and reactions, no chat, no web browsing (links open outside the game), ads (child-directed if on). Honest expectation: 4+ or 9+; the owner confirms in the form. [OWNER] / D13

### 7.3 App Privacy "nutrition label" (draft; mirrors `PLAY_DATA_SAFETY.md`)

Apple asks per data type: collected or not, **linked to the user's identity**, **used for tracking**, and the purposes. AWS processing for the game is not "sharing". Google's ads (if on) are a third party. The game has no email, phone, address, photos, precise location, contacts, payment or health data.

| Apple type | Collected | Linked to the player | Tracking | Purposes | What it is |
|---|---|---|---|---|---|
| Contact Info > Name | Yes | Yes | No | App functionality | The player name (a username, not a legal name; Android's form also lists it as Name; keep the two forms consistent) |
| Identifiers > User ID | Yes | Yes | No | App functionality | Player ID |
| Identifiers > Device ID | Yes | Yes | No | App functionality; third-party advertising and analytics only if ads ship | The game's random device ID (not the IDFA, never read) |
| Usage Data > Product Interaction | Yes | Yes | No | App functionality; third-party advertising/analytics if ads ship | Climbs opened and pinned; ad taps |
| Usage Data > Other Usage Data | Yes | Yes | No | App functionality | Runs, treats, stars, reactions |
| User Content > Other User Content | Yes | Yes | No | App functionality | Messages, climb names, issues and suggestions |
| User Content > Customer Support | Yes | Yes | No | App functionality | Issues and suggestions |
| Search History | Yes | No | No | App functionality | Searching climbs (kept only as the request) |
| Location > Coarse Location | Yes | No | No | App functionality; third-party advertising if ads ship | Country; the IP address used by AdMob |
| Diagnostics > Crash Data, Performance Data | Only if ads ship | No | No | Third-party advertising/analytics | AdMob's |

**Tracking: No.** To be reviewed with the owner, and with a lawyer if the owner wants (the "legal check before public release" is still Open in GAME_DESIGN §13b). If D3 chooses no ads on iOS, the Google-only rows go and the label is the smaller one. [OWNER]

### 7.4 Screenshots and previews

- `assets/store-screenshots/phone/` and `assets/store-registration/phone/` are **1080 × 1920**, which is not an iPhone display ratio; Apple wants 6.9-inch screenshots at **1320 × 2868 or 1290 × 2796** (one set is enough; Apple scales it down). iPad screenshots (13-inch, e.g. 2064 × 2752) only if iPad is supported (D4). Source: [Apple's screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications), to re-check live.
- **The store screenshot task:** the Android screenshots are staged by hand (`store-screenshots/_source`). For iOS, the runner's simulator can capture the real game at the right size with the existing dev hooks (`?dev`, `?room`), which gives exact 1320 × 2868 PNGs with no resizing. New files go to a **new** folder (for example `assets/store-screenshots/ios-phone/`, added, not replacing anything). Five to ten shots; the owner picks. [CODE] / [OWNER]
- App preview video: optional; skip for v1.

### 7.5 Review information

| Item | Plan |
|---|---|
| Sign-in | None needed: the game creates a guest on first launch. Say so; no demo account. |
| Notes | Explain: online features use a guest account; **Menu > Profile > Delete my data** deletes the account and online data in the app; typed names and messages come after the terms, with report and block on every other player's row. |
| Contact | The owner's name, phone and email. |
| Export compliance | `ITSAppUsesNonExemptEncryption` false in the plist answers it (only HTTPS through the OS). |
| Content rights | The art and music are the owner's (confirm for any third-party sound). |
| Advertising identifier question | Answer **No** (the app does not use the IDFA), unless a later decision changes that. |

## 8. Risks (Apple review)

| Risk | Rule | What the game has | Action |
|---|---|---|---|
| Ads in a children's app | 1.3 Kids Category, 5.1.4 | Child-directed AdMob, banners, a run-end video and a daily-gift video | D3. If Kids Category: no ads on iOS in v1. Otherwise keep to G-rated, child-directed, no IDFA. |
| User-generated content | 1.2 | Typed names and messages (word filter, terms before typing), report and block, admin review, contact in the privacy policy | Strong already; the reviewer must find report and block: say where in the notes. |
| Account deletion | 5.1.1(v): an app with account creation must let people start deletion inside the app | Profile > **Delete my data**, in the app, with a warning and a second press (stronger than Android's email route) | Point to it in the review notes. Say that the guest account is the account. |
| Sign in with Apple | 4.8 | No third-party login | Not required. |
| Minimum functionality | 4.2 | A full Phaser game with native ads, share, review, deep links and saved progress, not a web page in a frame | Low risk. Do not let it look like a link wrapper: the first screen is the game. |
| Incentivised ratings | 5.6.1 / 1.1.7 style rules | "Rating a climb pays treats" is an in-game climb rating, not an App Store rating; the Rate tile pays nothing | Keep it so; no reward for the App Store card. |
| In-app purchase | 3.1.1 | None; treats are earned | Say "no purchases" in the notes. |
| Crashes and memory | 2.1 App Completeness | Large decoded audio and 85 MB of background textures | Test on the **oldest** supported iPhone available through TestFlight, not only a new one. |
| Privacy label and manifest mismatch | 5.1.1, 5.1.2 | Many data types | Fill the label from §7.3; keep it equal to the privacy policy and to the Play form. |
| Links to Play Store | 2.3 accurate metadata | Share text and the Dex page link to Google Play | Replace on iOS before review. |
| Online features before the API allows the origin | 2.1 | `capacitor://localhost` not in CORS | Fix first; a reviewer who sees "offline" everywhere rejects. |
| Child safety wording | 1.3, 5.1.4 | Terms, online-safety reminder | Reviewed by the owner; legal check still Open. |

## 9. Release steps

1. **Before TestFlight:** the owner's decisions (§10), CORS for `capacitor://localhost` on dev, the iOS project and the simulator workflow, a simulator run that reaches world selection and a climb.
2. **Internal TestFlight:** signed build on the dev API first (D7). No review wait. The owner and a few team members install through the TestFlight app on a real iPhone. Check: boot, audio and the silent switch, touch feel, notch and home indicator, memory over a 20-minute session, deep links from the Dex page, share, rate, Delete my data, offline start, return from the background, the saved-progress restore after a force-quit.
3. **External TestFlight:** a prod-API release candidate; Beta App Review (usually about a day); a public link or invited emails; a short test round, even a few days.
4. **Submission:** upload the final build (a fresh `CFBundleVersion`), fill the listing, screenshots, label, age rating, review notes, **Submit for Review**. Typical wait is one to a few days; a rejection comes with the rule number.
5. **Release:** manual release the owner triggers, or automatic; a phased release over seven days is an option and is safer for a game that writes to prod.
6. **After:** AdMob (only if ads ship): link the iOS app once it is public (`migslab.com` must be its website), flip `testing`, owner's iOS app ID and ad IDs, in one new build; update the checks in `tools/ios.mjs` as the Android guide says for `tools/android.mjs`. Never tap real ads.

## 10. Open decisions (the owner decides; each has a recommendation)

| # | Question | Recommendation |
|---|---|---|
| **D1** | Enrol as an **individual** or an **organization**? | Individual, as on Play (MigsLab). Organization only if there is a legal entity and a D-U-N-S number. |
| **D2** | Which **bundle ID**? Permanent. | **Decided (owner, 2026-12-12): `com.onemorestepatlas.game`**, the same as Android. |
| **D3** | **Kids Category or not, and do ads ship on iOS v1?** | **Decided (owner, 2026-12-12): ads on.** So: general category, **not** the Kids Category; child-directed AdMob requests, no ATT, no advertising ID, G content rating, as on Android. Apple may still read the app as children-directed (5.1.4, 1.3): the review risk stays and is in §8. Needs iOS AdMob app and ad units (owner action), Google's iOS test IDs while testing, `GADApplicationIdentifier`, `SKAdNetworkItems`, and the ad rows in the label (§7.3). EU/UK/Switzerland stay out of v1, as on Android (D14). |
| **D4** | **iPhone only, or iPhone and iPad?** | **Decided (owner, 2026-12-12): iPhone and iPad.** Consequences: iPad screenshots (13-inch, e.g. 2064 × 2752); `UIRequiresFullScreen` true so portrait-only is allowed; the portrait 720 × 1280 game gets side bars or extra width on a 4:3 screen (`Phaser.Scale.EXPAND`) and the banner on iPad needs a check; **App Review often tests on an iPad**, and the owner has no iPad here, so the simulator job also runs an iPad simulator and the owner looks at its screenshots before every submission. |
| **D5** | **Universal links** or only the `onemorestep://` scheme for shared links? | **Decided (owner, 2026-12-12): the scheme only** (my recommendation); universal links later. |
| **D6** | **Signing:** cloud-managed through the API key, or a stored certificate and profile? | The API key with cloud-managed signing. |
| **D7** | Do the **first TestFlight builds** use the **dev** or the **prod** API? | Dev first (needs CORS on dev), then a prod release candidate. The Play version writes real data to prod; do the same only once. |
| **D8** | **Where to build?** | GitHub runner (the owner's choice), plus a one-off rented Mac session if CI cannot explain a problem. |
| **D9** | **Is there an iPhone to test on?** | **Yes (owner, 2026-12-12).** TestFlight installs over the internet through the TestFlight app: no cable, no Mac. The iPhone must run iOS 15 or later (Capacitor 8) and its Apple ID must be an App Store Connect user for internal testing. No iPad to test on (see D4). |
| **D10** | The App Store **name** and subtitle. | "One More Step: Atlas" if free; the owner writes the rest. |
| **D11** | **Launch screen and status bar:** plain `#1d3a2b` and hidden status bar, or something else? | Plain colour, status bar hidden in play. |
| **D12** | **Support URL:** a new page on `migslab.com`, or the privacy page's contact section? | A short support page with an email, linked from the privacy page. |
| **D13** | Age rating answers (§7.2). | Answer honestly in the form; expect 4+ or 9+. |
| **D14** | **Territories and EU trader status:** all countries (public trader details), or leave out the EU/UK/Switzerland like Android's first release? | Match Android for v1 if ads may come soon; otherwise decide with the trader-details question in front of the owner. |
| **D15** | **When:** iOS submission after Android production access is granted, or in parallel? | Parallel is possible (simulator work needs nothing from Google); submit after Android is public so a bug found by Android players is fixed once. |

## 11. What this PC can and cannot do

| Task | Windows PC | Needs macOS (runner, rented Mac or the owner's Mac) |
|---|---|---|
| Edit the web game, run `npm test`, `npm run build`, `npm run build:release` | Yes | no |
| Edit `Info.plist`, `PrivacyInfo.xcprivacy`, Capacitor config, TypeScript, `tools/ios.mjs` (text only) | Yes (written blind) | no |
| Generate the iOS project (`cap add ios`) | **Yes (done 2026-12-12)** | no |
| Compile, run in the simulator, screenshots, archive, sign, upload | No | **Yes** |
| Read the Privacy Report, fix signing by looking, Instruments, memory profile | No | Yes (rented Mac) |
| Test on a real iPhone | No (no iPhone here) | TestFlight on a borrowed iPhone |
| Enrol, App Store Connect, API key, listing, answer the questionnaires | In a browser | no |
| Check CORS and the API from this PC | Yes (local API tests); dev/prod only through the owner | no |

## 13. Prepared locally on this PC (2026-12-12; not built, not run on any Mac)

Made here after the owner's go (D2–D5, D9 decided; `cap add ios` works on Windows, so the `bootstrap` stage is not needed):
- `@capacitor/ios` 8.6.0 pinned in `game/package.json` and the lock file; `game/ios/` generated (SPM, all five plugins found, bundle ID `com.onemorestepatlas.game`, iOS 15, iPhone and iPad). **Not committed yet.**
- `Info.plist`: portrait only (`UIRequiresFullScreen` for iPad), status bar hidden, `onemorestep` URL scheme, `ITSAppUsesNonExemptEncryption` false, Google's sample AdMob app ID (temporary) and the 50 `SKAdNetworkItems` identifiers from Google's page (dated 2026-01-30; re-read it before each release), no tracking string.
- `PrivacyInfo.xcprivacy`: no tracking, the data types of §7.3, `UserDefaults` reason `CA92.1`; referenced in the Xcode project by hand. The required-reason list is a guess to confirm from the first archive's warnings.
- Launch screen: plain `#1d3a2b`, Capacitor's placeholder splash removed. `game/capacitor.config.json` gains an `ios` block (`contentInset` never, background colour); Android keys untouched.
- Icons: `tools/ios_assets.py icons` writes the owner's `assets/app-icon/ios` set into the git-ignored `AppIcon.appiconset` with the alpha channel dropped (the 1024 marketing icon had one, fully opaque). Nothing under `assets/` is changed. The simulator job runs it.
- Store screenshots: `tools/ios_store_shots.mjs` renders 8 iPhone 6.9-inch (1320 × 2868) and 6 iPad 13-inch (2064 × 2752) PNGs into new folders `assets/store-screenshots/ios-iphone-6.9/` and `ios-ipad-13/`, from the existing raw captures and the Play screenshots' look; `tools/ios_assets.py screenshots` checks size, RGB and count (all PASS). They are captures of the web/Android build framed with captions; Apple accepts that, the owner should look at them. Real iPhone and iPad simulator screenshots come from the workflow.
- Runner research 2026-12-12 (read from the image's own software list, `images/macos/macos-26-arm64-Readme.md`, image 20261130): `macos-latest` is macOS 26; Xcode 26.6 is the default and 26.0.1 to 26.5 are installed as `/Applications/Xcode_26.x.app`; iOS simulators 26.2, 26.4 and 26.5 with iPhone 17 Pro Max, iPad Air 13-inch (M4) and iPad Pro 13-inch (M5); Python 3 and Node 24 present (the workflow installs Node 22 itself and uses a venv for Pillow). The workflow's Xcode and simulator picks match these names. The project file `project.pbxproj` was parsed here: no dangling or duplicate references. Plugins read from `node_modules`: all five (`admob`, `in-app-review`, `app`, `preferences`, `share`) ship a `Package.swift` (tools 5.9, iOS 15), and `@capacitor/ios` 8.6.0 is pinned to the same version by `capacitor-swift-pm`; the admob plugin pins Google Mobile Ads SDK **13.11.0 exactly** (Google's release notes: iOS 13 minimum, Xcode 26.2 or later from 13.4.0), which Xcode 26.6 and our iOS 15 satisfy. `Info.plist` keeps Capacitor's scene setup (`SceneDelegate`, `Main`, `LaunchScreen`). Still unproven: the real compile, Swift Package Manager fetching Google's package from GitHub on the runner, and the app starting in the simulators.
- AdMob (owner, 2026-12-12): the iOS app ("One More Step - Atlas", not linked to a store yet) and its three units exist: banner, rewarded (daily gift) and interstitial (run-end video). The three unit IDs are in `game/src/config/adConfig.ts` (`IOS_OWNER_IDS`, owner's instruction, like Android's), unused while `testing` is true: the game stays on Google's iOS test units until the owner goes live (the §13b checks). Going live then needs the iOS **app ID** (`ca-app-pub-...~...`, not yet given) in `Info.plist`'s `GADApplicationIdentifier` (still Google's sample), and `testing` false, together. [OWNER] / [CODE]
- Checked 2026-12-12 in the browser pane (web build, not an iOS web view): the title, home and menu screens at iPhone 13 mini size (375 x 812) and iPad portrait (820 x 1180) fit, with no letterbox or cut-off controls. The game reads the notch and home-bar insets itself (`game/src/ui/safeArea.ts`); they are 0 in a desktop browser, so the notch layout is still unverified.
- Done since: platform-specific AdMob test IDs, `deviceType` and store link in the code (`npm test` 450 pass, `npm run build` passes); `tools/ios.mjs` (`check-project`: 14 text checks, run here and shown to fail when Info.plist is broken; `check-ipa`: reads the exported `.ipa` on macOS, unverified); the `testflight` job. Still to do: the App Store ID.

- **First TestFlight build (2026-12-12):** signed with the owner's Apple Distribution certificate and App Store profile (manual signing, secrets in the `ios-release` environment) and uploaded. Apple's warning 90725: builds from **April 2027 need the iOS 27 SDK (Xcode 27)**. To do before then: move the `testflight` job to an Xcode 27 runner image once one exists.
- **Texture memory (fixed 2026-12-12):** the first build restarted to the splash when a climb started (the web view is killed for memory, no crash report) and ran laggy on an iPhone 13 mini. The fix loads smaller copies of the 43 biggest art sheets (decoded 693 to 285 MB), made by `tools/ios_assets.py shrink` in the `simulator` and `testflight` jobs; the owner confirmed on the phone that the restart is gone. Android loads them too. Details and the temporary shares: `TECH_STACK.md`, "Texture memory on iPhone". Not measured: memory on the phone. The IPA still carries the unused full-size originals.
- **Ads and store link (2026-12-12):** `Info.plist` now holds the owner's iOS AdMob app ID, and `APP_STORE_ID` 6846210267 is set. `adConfig.ts` has one test switch per platform (`TESTING.ios`, `TESTING.android`), both true: iOS shows Google's test ads until `TESTING.ios` is set false, after the §13b checks and linking the AdMob app to its App Store page.

## 12. Not in this plan

- No Android file, asset, bundle or ad setting is touched by this document. The Android first production release stays with its own session.
- The Dex site (`OneMoreStep_AdventureReader`, App Store buttons), the API CORS list and the Terraform change are other repos: they appear here as work to schedule, not as work done.

- **iOS real ads (2026-12-22, next update):** no consent step on iOS (owner: Android only); no ATT (no advertising ID, child-directed requests, privacy manifest says no tracking). `tools/ios.mjs` requires the owner's iOS app ID, `TESTING.ios` false and the owner's iOS units, so it fails until iOS goes live. **Owner:** update the App Privacy answers in App Store Connect for ads; tell me when to flip `TESTING.ios`; optionally turn Video off on the iOS interstitial unit. Nothing flipped yet.
