// Builds the Android app and puts it on a phone (GAME_DESIGN.md §15 in TECH_STACK.md):
//   node tools/android.mjs build    the game, then a debug APK
//   node tools/android.mjs install  that APK onto the USB phone, and opens it
//   node tools/android.mjs release  the game for the prod API, then a signed bundle for Google Play, then its checks
//   node tools/android.mjs check-release [file.aab]  only the checks, which read nothing but the bundle
// The Android project (game/android) gets its copies of the game and icons here, into
// folders git ignores: assets/ stays the only source of the art.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const ANDROID = join(ROOT, 'game/android');
const RES = join(ANDROID, 'app/src/main/res');
const ICONS = join(ROOT, 'assets/app-icon/android/res');
const APK = join(ANDROID, 'app/build/outputs/apk/debug/app-debug.apk');
const AAB = join(ANDROID, 'app/build/outputs/bundle/release/app-release.aab');
const APP_ID = 'com.onemorestepatlas.game';
// The upload key is outside the repo and the password is typed at each build, never stored.
const UPLOAD_KEY = process.env.ONE_MORE_STEP_KEYSTORE || join(homedir(), '.onemorestep-release/upload-key.jks');
const JDK_21_WINDOWS = 'C:/Program Files/Java/jdk-21.0.12.1';
// This PC's SDK, with API 36. It comes before ANDROID_HOME, which may name an older one.
const SDK_WINDOWS = 'C:/Android';
// The owner's Android AdMob app and banner unit (game/src/config/adConfig.ts keeps the test set in the bundle too, so the checks read the `testing` flag itself).
const REAL_AD_APP_ID = 'ca-app-pub-4416480215780062~5778093719';
const REAL_AD_BANNER = 'ca-app-pub-4416480215780062/2592480990';

const windows = process.platform === 'win32';
const sdkDir = () => (windows && existsSync(SDK_WINDOWS) ? SDK_WINDOWS : process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || join(homedir(), 'AppData/Local/Android/Sdk'));
const run = (file, args, cwd = ROOT, env = process.env) => execFileSync(file, args, { cwd, env, stdio: 'inherit', shell: windows });

// The launcher icons: the app-icon export's mipmap folders replace the template's.
function copyIcons() {
  for (const name of readdirSync(RES)) if (name.startsWith('mipmap-')) rmSync(join(RES, name), { recursive: true });
  for (const name of readdirSync(ICONS)) if (name.startsWith('mipmap-')) cpSync(join(ICONS, name), join(RES, name), { recursive: true });
}

function javaHome() {
  const home = process.env.JAVA_HOME || (windows && existsSync(JDK_21_WINDOWS) ? JDK_21_WINDOWS : '');
  if (!home) throw new Error('Set JAVA_HOME to a JDK 21 (Capacitor 8 needs it).');
  return home;
}

// The game, into the Android project. Each build does this, so a bundle can't pick up another build's API.
// The phone loads smaller copies of the big art sheets (game/ios-art/, git-ignored; the folder name is
// from the iOS build that made them first). Made here for the build, then removed so a web or iOS build
// started later never picks up this build's copies. Needs Python with Pillow (tools/requirements.txt).
const SMALL_ART = join(ROOT, 'game/ios-art');
function prepare(gameScript) {
  rmSync(SMALL_ART, { recursive: true, force: true });
  try {
    run(windows ? 'python' : 'python3', ['tools/ios_assets.py', 'shrink']);
    run('npm', ['run', gameScript, '-w', 'game']);
    run('npx', ['cap', 'sync', 'android'], join(ROOT, 'game'));
  } finally {
    rmSync(SMALL_ART, { recursive: true, force: true });
  }
  copyIcons();
  // Git-ignored: tells Gradle which SDK to use.
  writeFileSync(join(ANDROID, 'local.properties'), `sdk.dir=${sdkDir().replaceAll(':', '\\:')}\n`);
}

const gradle = (args, env = {}) => run(`"${join(ANDROID, windows ? 'gradlew.bat' : 'gradlew')}"`, args, ANDROID, { ...process.env, JAVA_HOME: javaHome(), ...env });

function build() {
  javaHome();
  prepare('build');
  gradle(['assembleDebug']);
  console.log(`APK: ${APK}`);
}

// Asks in the terminal without showing what is typed.
function askPassword(question) {
  if (!process.stdin.isTTY) throw new Error('The password has to be typed in a terminal.');
  process.stdout.write(question);
  return new Promise((done, fail) => {
    let typed = '';
    const finish = (leave) => {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.off('data', onData);
      process.stdout.write('\n');
      leave();
    };
    const onData = (chunk) => {
      for (const c of chunk.toString('utf8')) {
        if (c === '\r' || c === '\n') return finish(() => done(typed));
        if (c === '\u0003') return finish(() => fail(new Error('Cancelled.')));
        if (c === '\u0008' || c === '\u007f') typed = typed.slice(0, -1);
        else typed += c;
      }
    };
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.on('data', onData);
  });
}

async function release() {
  javaHome();
  if (!existsSync(UPLOAD_KEY)) throw new Error(`No upload key at ${UPLOAD_KEY}. Set ONE_MORE_STEP_KEYSTORE if it is elsewhere.`);
  const password = process.env.ONE_MORE_STEP_KEYSTORE_PASSWORD || (await askPassword('Upload key password: '));
  prepare('build:release');
  // Handed over in the environment, not the command line. No daemon, so nothing keeps it after the build.
  gradle(['--no-daemon', 'bundleRelease'], { ONE_MORE_STEP_KEYSTORE: UPLOAD_KEY, ONE_MORE_STEP_KEYSTORE_PASSWORD: password });
  checkBundle(AAB);
  console.log(`Bundle for Google Play: ${AAB}`);
}

const tool = (file, args, cwd = ROOT) => execFileSync(file, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 28 });

// Android's own bundle tool, run by Gradle (`bundletool` in game/android/build.gradle), which already has it.
function bundletool(...args) {
  return execFileSync(`"${join(ANDROID, windows ? 'gradlew.bat' : 'gradlew')}"`, ['-q', 'bundletool'], {
    cwd: ANDROID,
    env: { ...process.env, JAVA_HOME: javaHome(), ONE_MORE_STEP_BUNDLETOOL_ARGS: args.join('\n') },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    shell: windows,
    maxBuffer: 1 << 28,
  });
}

function textFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return textFiles(path);
    return /\.(js|mjs|html|json|css)$/.test(name) ? [path] : [];
  });
}

// What Google Play's forms promise, read from the bundle itself: merged_manifests/ can be an old copy.
function checkBundle(aab) {
  if (!existsSync(aab)) throw new Error(`No bundle at ${aab}.`);
  const results = [];
  const check = (name, ok, detail = '') => results.push({ name, ok, detail });

  const manifest = bundletool('dump', 'manifest', `--bundle=${aab}`);
  const attribute = (name) => manifest.match(new RegExp(`android:${name}="([^"]*)"`))?.[1];
  const gradleFile = readFileSync(join(ANDROID, 'app/build.gradle'), 'utf8');
  const versionCode = gradleFile.match(/versionCode (\d+)/)[1];
  const versionName = gradleFile.match(/versionName "([^"]+)"/)[1];
  const packageName = manifest.match(/package="([^"]*)"/)?.[1];
  check('Package', packageName === APP_ID, packageName);
  check('Version numbers match build.gradle', attribute('versionCode') === versionCode && attribute('versionName') === versionName, `code ${attribute('versionCode')}, name ${attribute('versionName')}`);
  check('Not debuggable', !/android:debuggable="true"/.test(manifest));
  const permissions = [...manifest.matchAll(/<uses-permission[^>]*android:name="([^"]+)"/g)].map((m) => m[1]);
  const banned = permissions.filter((p) => /AD_ID|ADSERVICES/.test(p));
  check('No advertising ID or ad services permissions', permissions.length > 0 && banned.length === 0, permissions.join(', '));

  const adAppId = bundletool('dump', 'resources', `--bundle=${aab}`, '--resource=string/admob_app_id', '--values');
  check("AdMob app ID is the owner's Android app", adAppId.includes(REAL_AD_APP_ID));
  check('Real ads on: TESTING.android is false in adConfig.ts', /TESTING\s*=\s*\{[^}]*android:\s*false/.test(readFileSync(join(ROOT, 'game/src/config/adConfig.ts'), 'utf8')));

  const unpacked = mkdtempSync(join(tmpdir(), 'one-more-step-bundle-'));
  try {
    tool(join(javaHome(), 'bin/jar'), ['xf', aab, 'base/assets/public'], unpacked);
    const game = textFiles(join(unpacked, 'base/assets/public')).map((file) => readFileSync(file, 'utf8')).join('\n');
    const prodUrls = readFileSync(join(ROOT, 'game/.env.release'), 'utf8').match(/https:\/\/\S+/g);
    check('Prod API URLs in the game', prodUrls.length === 2 && prodUrls.every((url) => game.includes(url)));
    const stray = [...new Set(game.match(/https:\/\/[a-z0-9]+\.execute-api\.[^"'`\s]+/g) ?? [])].filter((url) => !prodUrls.includes(url));
    check('No other API URLs in the game', stray.length === 0, stray.join(', '));
    const hooks = ['__game', '__climb', '__online', '__playground'].filter((hook) => game.includes(hook));
    check('Dev tools compiled out', hooks.length === 0, hooks.join(', '));
    check("The owner's Android ad units are in the game", game.includes(REAL_AD_BANNER));
  } finally {
    rmSync(unpacked, { recursive: true, force: true });
  }

  let signer = '';
  try {
    signer = tool(join(javaHome(), 'bin/keytool'), ['-printcert', '-jarfile', aab]);
  } catch {
    // Not signed: keytool has nothing to print.
  }
  const owner = signer.match(/Owner: (.*)/)?.[1]?.trim() ?? '';
  const fingerprint = signer.match(/SHA256: (.*)/)?.[1]?.trim() ?? '';
  check('Signed, and not with the debug key', Boolean(owner) && !owner.includes('Android Debug'), owner ? `${owner}, SHA-256 ${fingerprint}` : 'no signature');

  for (const { name, ok, detail } of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `: ${detail}` : ''}`);
  const failed = results.filter((r) => !r.ok).length;
  if (failed) throw new Error(`${failed} bundle check(s) failed. Don't upload this bundle.`);
  console.log('All bundle checks passed. Ads are real ads.');
}

function adb(...args) {
  // -d: the phone on USB, never an emulator.
  run(`"${join(sdkDir(), 'platform-tools', windows ? 'adb.exe' : 'adb')}"`, ['-d', ...args]);
}

function install() {
  if (!existsSync(APK)) throw new Error('No APK yet: run npm run android:build first.');
  adb('install', '-r', `"${APK}"`);
  adb('shell', 'am', 'start', '-n', `${APP_ID}.debug/${APP_ID}.MainActivity`);
}

const command = process.argv[2];
if (command === 'build') build();
else if (command === 'install') install();
else if (command === 'release') await release();
else if (command === 'check-release') checkBundle(process.argv[3] ? resolve(process.argv[3]) : AAB);
else throw new Error('Usage: node tools/android.mjs build|install|release|check-release [file.aab]');
