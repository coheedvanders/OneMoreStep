// Builds the Android app and puts it on a phone (GAME_DESIGN.md §15 in TECH_STACK.md):
//   node tools/android.mjs build    the game, then a debug APK
//   node tools/android.mjs install  that APK onto the USB phone, and opens it
// The Android project (game/android) gets its copies of the game and icons here, into
// folders git ignores: assets/ stays the only source of the art.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const ANDROID = join(ROOT, 'game/android');
const RES = join(ANDROID, 'app/src/main/res');
const ICONS = join(ROOT, 'assets/app-icon/android/res');
const APK = join(ANDROID, 'app/build/outputs/apk/debug/app-debug.apk');
const APP_ID = 'com.onemorestepatlas.game';
const JDK_21_WINDOWS = 'C:/Program Files/Java/jdk-21.0.12.1';
// This PC's SDK, with API 36. It comes before ANDROID_HOME, which may name an older one.
const SDK_WINDOWS = 'C:/Android';

const windows = process.platform === 'win32';
const sdkDir = () => (windows && existsSync(SDK_WINDOWS) ? SDK_WINDOWS : process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || join(homedir(), 'AppData/Local/Android/Sdk'));
const run = (file, args, cwd = ROOT, env = process.env) => execFileSync(file, args, { cwd, env, stdio: 'inherit', shell: windows });

// The launcher icons: the app-icon export's mipmap folders replace the template's.
function copyIcons() {
  for (const name of readdirSync(RES)) if (name.startsWith('mipmap-')) rmSync(join(RES, name), { recursive: true });
  for (const name of readdirSync(ICONS)) if (name.startsWith('mipmap-')) cpSync(join(ICONS, name), join(RES, name), { recursive: true });
}

function build() {
  const javaHome = process.env.JAVA_HOME || (windows && existsSync(JDK_21_WINDOWS) ? JDK_21_WINDOWS : '');
  if (!javaHome) throw new Error('Set JAVA_HOME to a JDK 21 (Capacitor 8 needs it).');
  run('npm', ['run', 'build', '-w', 'game']);
  run('npx', ['cap', 'sync', 'android'], join(ROOT, 'game'));
  copyIcons();
  // Git-ignored: tells Gradle which SDK to use.
  writeFileSync(join(ANDROID, 'local.properties'), `sdk.dir=${sdkDir().replaceAll(':', '\\:')}\n`);
  run(`"${join(ANDROID, windows ? 'gradlew.bat' : 'gradlew')}"`, ['assembleDebug'], ANDROID, { ...process.env, JAVA_HOME: javaHome });
  console.log(`APK: ${APK}`);
}

function adb(...args) {
  // -d: the phone on USB, never an emulator.
  run(`"${join(sdkDir(), 'platform-tools', windows ? 'adb.exe' : 'adb')}"`, ['-d', ...args]);
}

function install() {
  if (!existsSync(APK)) throw new Error('No APK yet: run npm run android:build first.');
  adb('install', '-r', `"${APK}"`);
  adb('shell', 'am', 'start', '-n', `${APP_ID}/.MainActivity`);
}

const command = process.argv[2];
if (command === 'build') build();
else if (command === 'install') install();
else throw new Error('Usage: node tools/android.mjs build|install');
