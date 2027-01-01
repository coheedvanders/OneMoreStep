// iOS release checks (docs/IOS_RELEASE_PLAN.md §4.5), the counterpart of tools/android.mjs.
//   node tools/ios.mjs check-project
//       Text checks on game/ios and the config. Runs anywhere (Windows too); first in the CI job.
//   node tools/ios.mjs check-ipa <file.ipa> --api dev|prod [--build N]
//       Reads the exported .ipa. Needs macOS (unzip, plutil, codesign). Run before any upload.
// Every line must say PASS. A FAIL exits 1: don't upload.
// Nothing here prints a secret: it reads only the project, the built game and the signature.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const APP_ID = 'com.onemorestepatlas.game';
const IOS = join(ROOT, 'game/ios/App');
// The owner's iOS AdMob app and banner unit (game/src/config/adConfig.ts keeps the test set in the bundle too, so the checks read the `testing` flag itself).
const REAL_AD_APP_ID = 'ca-app-pub-4416480215780062~5696427536';
const REAL_AD_BANNER = 'ca-app-pub-4416480215780062/2257030926';

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });
const read = (path) => readFileSync(path, 'utf8');

function finish(what) {
  for (const { name, ok, detail } of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
  const failed = results.filter((r) => !r.ok).length;
  if (failed) {
    console.error(`${failed} ${what} check(s) failed. Don't upload this build.`);
    process.exit(1);
  }
  console.log(`All ${results.length} ${what} checks pass.`);
}

function textFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return textFiles(path);
    return /\.(js|mjs|html|json|css)$/.test(name) ? [path] : [];
  });
}

const settings = (pbx, key) => [...pbx.matchAll(new RegExp(`${key} = ("[^"]*"|[^;]*);`, 'g'))].map((m) => m[1].replace(/"/g, '').trim());

function checkProject() {
  const pbx = read(join(IOS, 'App.xcodeproj/project.pbxproj'));
  const plist = read(join(IOS, 'App/Info.plist'));
  const privacy = read(join(IOS, 'App/PrivacyInfo.xcprivacy'));
  const config = JSON.parse(read(join(ROOT, 'game/capacitor.config.json')));

  const ids = settings(pbx, 'PRODUCT_BUNDLE_IDENTIFIER');
  check('Bundle ID is the app\'s, in every configuration', ids.length > 0 && ids.every((id) => id === APP_ID) && config.appId === APP_ID, ids.join(', '));
  const targets = settings(pbx, 'IPHONEOS_DEPLOYMENT_TARGET').map(Number);
  check('iOS 15 or later (Capacitor 8)', targets.length > 0 && targets.every((v) => v >= 15), targets.join(', '));
  check('iPhone and iPad', settings(pbx, 'TARGETED_DEVICE_FAMILY').every((v) => v === '1,2'));
  check('Version numbers set', settings(pbx, 'MARKETING_VERSION').every((v) => /^\d+\.\d+(\.\d+)?$/.test(v)) && settings(pbx, 'CURRENT_PROJECT_VERSION').every((v) => /^\d+$/.test(v)), `${settings(pbx, 'MARKETING_VERSION')[0]} (${settings(pbx, 'CURRENT_PROJECT_VERSION')[0]})`);
  check('Privacy manifest is in the project\'s resources', /PrivacyInfo\.xcprivacy in Resources/.test(pbx) && existsSync(join(IOS, 'App/PrivacyInfo.xcprivacy')));
  check('Privacy manifest: no tracking, no tracking domains', /<key>NSPrivacyTracking<\/key>\s*<false\/>/.test(privacy) && /<key>NSPrivacyTrackingDomains<\/key>\s*<array\/>/.test(privacy));
  check('No tracking permission text (no ATT)', !plist.includes('NSUserTrackingUsageDescription'));
  check('No camera, photo reading, microphone or location text', !/NS(Camera|PhotoLibrary(?!Add)|Microphone|LocationWhenInUse|LocationAlways)\w*UsageDescription/.test(plist));
  // The share sheet's Save Image on the shared picture: iOS ends an app that lacks it.
  check('Photo adding text present (Save Image when sharing)', plist.includes('NSPhotoLibraryAddUsageDescription'));
  check('Encryption declared exempt', /<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/.test(plist));
  check('URL scheme onemorestep', /<key>CFBundleURLSchemes<\/key>\s*<array>\s*<string>onemorestep<\/string>/.test(plist));
  check('Portrait only', !/Landscape|PortraitUpsideDown/.test(plist) && /<key>UIRequiresFullScreen<\/key>\s*<true\/>/.test(plist));
  check('AdMob app ID is the owner\'s iOS app', new RegExp(`<key>GADApplicationIdentifier</key>\\s*<string>${REAL_AD_APP_ID}</string>`).test(plist));
  check('Real ads on: TESTING.ios is false in adConfig.ts', /TESTING\s*=\s*\{[^}]*ios:\s*false/.test(read(join(ROOT, 'game/src/config/adConfig.ts'))));
  check('SKAdNetwork list present', /<key>SKAdNetworkItems<\/key>/.test(plist) && /cstr6suwn9\.skadnetwork/.test(plist));

  const icons = join(IOS, 'App/Assets.xcassets/AppIcon.appiconset/AppIcon~ios-marketing.png');
  if (existsSync(icons)) {
    const png = readFileSync(icons);
    check('Marketing icon is 1024 x 1024 with no alpha channel', png.readUInt32BE(16) === 1024 && png.readUInt32BE(20) === 1024 && png[25] === 2, `colour type ${png[25]}`);
  } else {
    console.log('NOTE  AppIcon.appiconset is not written yet: run `python tools/ios_assets.py icons` (CI does).');
  }
  finish('project');
}

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

const run = (file, args, opts = {}) => execFileSync(file, args, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'], ...opts });

function checkIpa(ipa) {
  if (!ipa || !existsSync(ipa)) throw new Error(`No .ipa at ${ipa}.`);
  const api = arg('api');
  if (api !== 'dev' && api !== 'prod') throw new Error('Pass --api dev or --api prod.');
  const build = arg('build');
  const work = mkdtempSync(join(tmpdir(), 'one-more-step-ipa-'));
  try {
    run('unzip', ['-q', resolve(ipa), '-d', work]);
    const app = join(work, 'Payload', readdirSync(join(work, 'Payload')).find((n) => n.endsWith('.app')));
    const info = JSON.parse(run('plutil', ['-convert', 'json', '-o', '-', join(app, 'Info.plist')]));
    const pbx = read(join(IOS, 'App.xcodeproj/project.pbxproj'));

    check('Bundle ID', info.CFBundleIdentifier === APP_ID, info.CFBundleIdentifier);
    check('Version name matches the project', info.CFBundleShortVersionString === settings(pbx, 'MARKETING_VERSION')[0], info.CFBundleShortVersionString);
    check('Build number', /^\d+$/.test(info.CFBundleVersion) && (!build || info.CFBundleVersion === build), info.CFBundleVersion);
    check('No tracking permission text (no ATT)', !('NSUserTrackingUsageDescription' in info));
    check('Encryption declared exempt', info.ITSAppUsesNonExemptEncryption === false);
    check('Privacy manifest in the app', existsSync(join(app, 'PrivacyInfo.xcprivacy')));
    check('Minimum iOS 15 or later', Number.parseFloat(info.MinimumOSVersion) >= 15, info.MinimumOSVersion);

    // codesign prints its details on stderr even when it succeeds, so read both streams.
    const codesign = (args) => {
      const result = spawnSync('codesign', args, { encoding: 'utf8', maxBuffer: 1 << 26 });
      return { status: result.status, text: `${result.stdout ?? ''}${result.stderr ?? ''}` };
    };
    const sign = codesign(['-dvv', app]).text;
    check('Signed with an Apple Distribution certificate', /Authority=Apple Distribution/.test(sign) && !/Signature=adhoc/.test(sign), (sign.match(/Authority=[^\n]*/) ?? ['no signature found'])[0]);
    check('The signature is valid and covers everything', codesign(['--verify', '--deep', '--strict', app]).status === 0);
    // Apple rejects the upload (error 90035) when any framework inside the app keeps another team's signature
    // (Google's ads frameworks arrive signed by Google). Each one must carry this app's team and certificate.
    const team = sign.match(/TeamIdentifier=(\S+)/)?.[1];
    const frameworksDir = join(app, 'Frameworks');
    const nested = existsSync(frameworksDir) ? readdirSync(frameworksDir).map((name) => join(frameworksDir, name)) : [];
    const wrong = nested.filter((path) => {
      const text = codesign(['-dvv', path]).text;
      return !(/Authority=Apple Distribution/.test(text) && team && text.includes(`TeamIdentifier=${team}`));
    });
    check('Every embedded framework is signed by this team with the distribution certificate', nested.length > 0 && wrong.length === 0, wrong.length ? `not re-signed: ${wrong.map((path) => path.split('/').pop()).join(', ')}` : `${nested.length} checked`);
    const entitlements = codesign(['-d', '--entitlements', ':-', app]).text;
    check('Entitlements are present, and not a debug build (get-task-allow off)', /<key>application-identifier<\/key>/.test(entitlements) && !/<key>get-task-allow<\/key>\s*<true\/>/.test(entitlements));
    check('App Store provisioning profile embedded', existsSync(join(app, 'embedded.mobileprovision')));

    const publicDir = join(app, 'public');
    check('The game is in the app', existsSync(publicDir));
    const game = existsSync(publicDir) ? textFiles(publicDir).map(read).join('\n') : '';
    const prodUrls = read(join(ROOT, 'game/.env.release')).match(/https:\/\/\S+/g) ?? [];
    const apiUrls = [...new Set(game.match(/https:\/\/[a-z0-9]+\.execute-api\.[^"'`\s]+/g) ?? [])];
    if (api === 'prod') {
      check('Prod API URLs in the game', prodUrls.length === 2 && prodUrls.every((url) => game.includes(url)));
      check('No other API URLs in the game', apiUrls.every((url) => prodUrls.includes(url)), apiUrls.filter((url) => !prodUrls.includes(url)).join(', '));
    } else {
      check('Dev build: two API URLs, none of them prod', apiUrls.length === 2 && apiUrls.every((url) => !prodUrls.includes(url)), `${apiUrls.length} found`);
    }
    const hooks = ['__game', '__climb', '__online', '__playground'].filter((hook) => game.includes(hook));
    check('Dev tools compiled out', hooks.length === 0, hooks.join(', '));
    check('The owner\'s iOS ad units are in the game', game.includes(REAL_AD_BANNER));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  finish('build');
}

const [command, target] = process.argv.slice(2);
try {
  if (command === 'check-project') checkProject();
  else if (command === 'check-ipa') checkIpa(target);
  else {
    console.log('Usage: node tools/ios.mjs check-project | check-ipa <file.ipa> --api dev|prod [--build N]');
    process.exit(2);
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
