# ONE MORE STEP: Release Guide

How the Android game is bundled and sent to Google Play, and what was done for the first release. Written 2026-11-04.

**Never put in chat, the repo or a log:** the upload key file or its password.

## Where things stand

| Step | Status |
|---|---|
| Play Console app, `OneMoreStep: Atlas`, package `com.onemorestepatlas.game` | Done |
| Upload key made and backed up | Done (owner) |
| Signed bundle, version 1 (1.0), all checks pass | Done |
| Internal test live, installed from Play and played on a phone | Done |
| Closed test set up; submitted to the Testers Community service | Done (owner); Google's approval not confirmed here |
| 12 testers for 14 days | Done (owner, 2026-12-11) |
| Production access | Applied (owner, 2026-12-11); waiting for Google |
| Prod servers | Recreated by Setup Prod (owner, 2026-12-12), its smoke test 71/71; the new addresses are in `game/.env.release` and `admin/src/config.ts` |
| New version, 3 (1.0) | Published on closed testing (2026-12-12). The owner installed it from Play and tested profile, leaderboard, challenge, treats, help and test ads against prod: all work (reported, not seen from here). Next: production access. Use this version, not 2, for production: 2 points at the removed servers |
| Real ads | After publishing |

## Commands

| Command | What it does |
|---|---|
| `npm run android:release` | Builds for the prod API, signs the bundle, then checks it. Asks for the key's password. |
| `npm run android:check-release` | Only the checks, on the last bundle. Add a path to check another `.aab`. |
| `npm run android:build` | Test copy for your phone, using the dev API. |
| `npm run android:install` | Puts that test copy on the USB phone and opens it. |

The test copy is named **OMS Dev** and installs next to the Play version. Nothing done in it reaches prod.

## Your own ad units on your phone, in test mode

A test copy that uses your AdMob ad units on one registered phone. Release builds can't do this. Run these in PowerShell, with the phone on USB.

1. Open OMS Dev, wait for an ad, then find the phone's test device ID:

```powershell
C:\Android\platform-tools\adb.exe -d logcat -d | Select-String setTestDeviceIds
```

2. Put that ID in the first line, then build and install:

```powershell
$env:VITE_AD_TEST_DEVICE = 'PASTE_THE_ID'
```

```powershell
npm run android:build; npm run android:install
```

```powershell
Remove-Item Env:VITE_AD_TEST_DEVICE
```

3. Every ad must be labelled **Test Ad**. If one isn't, don't tap it, and install a normal build.

- On any other phone this build shows Google's test ads.
- Keep the ID out of the repo.
- Adding the phone in AdMob's website isn't enough for this: that list uses the advertising ID, which the app doesn't ask for.

## Bundle and deploy an update

### 1. Set the version
In `game/android/app/build.gradle`:
- **`versionCode`:** add 1 for every upload. Play refuses a number it has already seen.
- **`versionName`:** change it only for an update players should notice, such as `1.1`.

For a player-visible update, also add an entry at the top of `game/content/update-notes.md`.

### 2. Build
Run this in your own terminal, because it asks for the password with hidden typing:

```bash
npm run android:release
```

On the PC set up on 2026-12-10, run these first, in the same window:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Eclipse Adoptium\jdk-21.0.13.10002-hotspot'
```

```powershell
$env:JAVA_TOOL_OPTIONS = '-Djdk.net.unixdomain.tmpdir=C:/Android/tmp'
```

### 3. Read the checks
Every line must say `PASS`. If any says `FAIL`, don't upload.

| Check | Why |
|---|---|
| Package | Must match the Play listing |
| Version numbers | Must match `build.gradle` |
| Not debuggable | Release builds must not be |
| No advertising ID or ad services permissions | The Play form says the app doesn't use the advertising ID |
| Test ad app ID and test ad units | Remove these two checks when going live with real ads |
| Prod API URLs, and no others | So players never reach dev |
| Dev tools compiled out | Dev hooks must not ship |
| Signed, not with the debug key | Must show `CN=Miguel Ramos` and the fingerprint below |

Upload certificate SHA-256 (not a secret):
`68:B3:6B:ED:2E:86:CE:39:36:92:5E:59:FB:60:F3:D5:A2:BB:1E:8C:3A:92:4C:9E:04:D5:34:A8:6B:D2:5E:20`

The bundle is at `game/android/app/build/outputs/bundle/release/app-release.aab`.

### 4. Upload
In Play Console, go to **Test and release**, then choose the track:
- **Testing > Internal testing:** you and your own testers. No Google review wait for your testers.
- **Testing > Closed testing:** the 12 testers. Google reviews it first.
- **Production:** everyone, once production access is granted.

Then:
1. Click **Create new release** and upload the `.aab`, or use **Add from library** for one already uploaded.
2. Set the release name, for example `2 (1.1)`. Players don't see it.
3. Add release notes, keeping the language tags:

```
<en-US>
Version 1.1: What changed.
</en-US>
```

4. Click **Next**, and read any warnings.
5. Click **Save and publish** or **Start rollout**. For a reviewed track, send the changes for review in **Publishing overview**.

### 5. Check it on the phone
Install from Play and play it. **The Play version writes real data to prod**, so use a name you're happy for others to see.

## First-time setup

### The upload key
Already done. Run this again only if the key is lost, because a new key must then be registered with Google.

```bash
New-Item -ItemType Directory -Force "$HOME\.onemorestep-release"
```

```bash
& "C:\Program Files\Java\jdk-21.0.12.1\bin\keytool.exe" -genkeypair -v -keystore "$HOME\.onemorestep-release\upload-key.jks" -alias upload -keyalg RSA -keysize 2048 -validity 10000
```

- **Where it lives:** `.onemorestep-release\upload-key.jks` in your Windows user folder, outside the repo.
- **Another location:** set `ONE_MORE_STEP_KEYSTORE` to its path.
- **Password:** typed at each build and never stored.
- **Backup:** keep the key file and password in two safe places.
- **If it's lost:** Play App Signing holds the real signing key, so Google can reset the upload key, but updates wait until that's done.

### Testers
On a track's **Testers** tab:
1. Create an email list, tick its box, and click **Save**. A list does nothing until it's ticked.
2. For a closed test, also enter **Feedback URL or email address**.
3. Under "How testers join your test", click **Copy link** and open it on the phone, signed in with an email on the list.
4. Tap **Accept**, then **Download test app**.

The closed test's join link is `https://play.google.com/apps/testing/com.onemorestepatlas.game`.

## The closed test and after

1. **During the 14 days:** check the **Dashboard** for the tester count and days. Keep the test and tester list in place.
2. **Feedback:** it arrives at the email on the Testers tab and under **Ratings and reviews > Testing feedback**. Crashes appear under **Android vitals**. In-game reports go to the admin app.
3. **Data safety form:** draft answers in `docs/PLAY_DATA_SAFETY.md`. **Production access:** apply from the **Dashboard**. Google asks about your testing, so keep notes on what testers reported and what you changed.
4. **Publish:** upload to **Production**, or promote the tested release.
5. **Real ads, after publishing, in one new upload:**
   - Link the app in AdMob (Apps > the app > Add store). Searching `com.onemorestepatlas.game` found nothing while the app was only in closed testing (owner, 2026-12-12), so wait until it is public. `app-ads.txt` is already at `https://migslab.com/app-ads.txt` (2026-12-11); the Play listing's website must be `migslab.com`.
   - In `game/src/config/adConfig.ts`, set `testing` to false.
   - In `game/android/app/src/main/res/values/strings.xml`, use your own AdMob app ID.
   - Update the test-ad checks in `tools/android.mjs`.

Until then, everyone sees Google's test ads and nothing is earned. Never tap your own real ads, because Google can suspend the account.

## Problems we hit

| What you see | Meaning | Fix |
|---|---|---|
| "You haven't specified any testers" | No tester list is ticked | Tick a list on the **Testers** tab and save |
| "No deobfuscation file" | Only matters with code shrinking, which is off | Ignore |
| Track says **Inactive** | No testers, or the release is still a draft | Add testers, or finish the rollout |
| Temporary name `... (unreviewed)` | The app hasn't been reviewed yet | Nothing; it clears after review |
| "App not available" or "not invited" | The list isn't ticked, the track isn't live, or the wrong account | Check those three |
| "Item not found" after accepting | Play is still setting up the new app, or the wrong account | Wait a few hours; check the Play Store account |
| Blank Play Store screen after clearing its cache | The store was reloading | Force stop it, open it once, then use the link |
| Server error posting feedback from your own account | From Google Play, not the game; the exact reason isn't confirmed | Try from a different tester account |
| Lower FPS on the Play version | Likely Power saving while unplugged | See below |

## FPS check, 2026-11-04

The Play run was reported as occasionally dropping frames, and the plugged-in OMS Dev run felt smoother. `adb shell dumpsys gfxinfo` agreed:

| | Play version | OMS Dev |
|---|---|---|
| 90th percentile frame | 40 ms | 20 ms |
| 99th percentile frame | 61 ms | 27 ms |
| Slow frames (legacy measure) | 16.45% | 4.59% |
| Conditions | Unplugged, Power saving on | Plugged in |

The game's code in both builds is identical apart from the API URLs. The likely cause is Power saving while unplugged, but there was no controlled rerun, so it isn't proven. No game code was changed.

If testers report drops, three things in the code are worth measuring first:
1. Platforms are created and destroyed during a climb instead of being reused.
2. Each treat saves to the phone straight away.
3. The next video ad loads right as a new run starts.

## What was done for the first release

All on `dev`, 2026-11-04:

| Commit | Change |
|---|---|
| `4997b98` | Package name changed to match the Play listing |
| `8f34473` | `android:release`, `android:check-release` and the bundle checks |
| `cef3b58` | OMS Dev installs next to the Play version; phone check recorded |
| `e673de5` | Closed test submission recorded |

The release command was first tested with a throwaway key, later deleted. The checks were also shown to fail when they should: on a debug bundle, and with `AD_ID` put back in the manifest.

Files involved: `tools/android.mjs`, `game/android/app/build.gradle`, `game/android/build.gradle`, `game/android/.gitignore`, `game/android/app/src/debug/res/values/strings.xml`, `game/.env.release`, `package.json`.

The Play Console steps above come from doing them once. Menu names may change over time.
