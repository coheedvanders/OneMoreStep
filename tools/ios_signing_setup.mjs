// One-time iOS signing setup (docs/IOS_RELEASE_PLAN.md §6), run on the owner's own PC.
//   node tools/ios_signing_setup.mjs            interactive (or double-click tools/ios_signing_setup.bat)
//   node tools/ios_signing_setup.mjs --self-test   offline checks of the helpers, no Apple account needed
//
// What it does, using the App Store Connect API key (Admin role) the owner already made:
//   1. makes a private key and a certificate request in ~/ios-signing (keeps an existing pair),
//   2. asks Apple for the Apple Distribution certificate, or reuses one already made from that key,
//   3. asks Apple for an App Store provisioning profile for com.onemorestepatlas.game,
//   4. builds the .p12 file (asks for a password; typed hidden),
//   5. puts each GitHub secret on the clipboard in turn, waits while the owner pastes it.
// The secrets are never printed. The key, the .p8 and the passwords never leave this PC except where the
// owner pastes them into GitHub. Needs Node 20+ and OpenSSL (the copy inside Git for Windows is used).
import { X509Certificate, createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

const API = 'https://api.appstoreconnect.apple.com';
const BUNDLE_ID = 'com.onemorestepatlas.game';
const DIR = join(homedir(), 'ios-signing');
const GIT_OPENSSL = 'C:\\Program Files\\Git\\usr\\bin\\openssl.exe';
const GIT_OPENSSL_CNF = 'C:\\Program Files\\Git\\usr\\ssl\\openssl.cnf';

// ---------- helpers (also run by --self-test) ----------

export const b64url = (data) => Buffer.from(data).toString('base64url');

// The App Store Connect API wants an ES256 JWT, valid at most 20 minutes.
export function makeJwt({ keyId, issuerId, p8Pem, now = Math.floor(Date.now() / 1000) }) {
  const header = { alg: 'ES256', kid: keyId, typ: 'JWT' };
  const payload = { iss: issuerId, iat: now, exp: now + 15 * 60, aud: 'appstoreconnect-v1' };
  const input = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const signature = sign('sha256', Buffer.from(input), { key: createPrivateKey(p8Pem), dsaEncoding: 'ieee-p1363' });
  return `${input}.${b64url(signature)}`;
}

const spki = (key) => key.export({ type: 'spki', format: 'pem' });

// Of the certificates Apple lists, the one made from our own private key (if any).
export function findMatchingCertificate(certificates, privateKeyPem) {
  const ours = spki(createPublicKey(createPrivateKey(privateKeyPem)));
  return certificates.find((c) => {
    try {
      return spki(new X509Certificate(Buffer.from(c.content, 'base64')).publicKey) === ours;
    } catch {
      return false;
    }
  });
}

function opensslEnv() {
  return existsSync(GIT_OPENSSL) ? { ...process.env, OPENSSL_CONF: GIT_OPENSSL_CNF } : process.env;
}
function openssl(args, extraEnv = {}) {
  const exe = existsSync(GIT_OPENSSL) ? GIT_OPENSSL : 'openssl';
  const result = spawnSync(exe, args, { encoding: 'utf8', env: { ...opensslEnv(), ...extraEnv } });
  if (result.error || result.status !== 0) throw new Error(`OpenSSL failed: ${result.error?.message ?? result.stderr.trim().split('\n').slice(-2).join(' ')}`);
  return result.stdout;
}

// The .p12 uses the older encryption on purpose: macOS cannot read OpenSSL 3's default.
export function buildP12({ keyPath, certDerBase64, password, outPath, workDir }) {
  const pemPath = join(workDir, 'distribution.pem');
  writeFileSync(pemPath, new X509Certificate(Buffer.from(certDerBase64, 'base64')).toString());
  openssl(['pkcs12', '-export', '-inkey', keyPath, '-in', pemPath, '-out', outPath, '-keypbe', 'PBE-SHA1-3DES', '-certpbe', 'PBE-SHA1-3DES', '-macalg', 'sha1', '-passout', 'env:IOS_P12_PASSWORD'], { IOS_P12_PASSWORD: password });
  openssl(['pkcs12', '-info', '-in', outPath, '-noout', '-passin', 'env:IOS_P12_PASSWORD'], { IOS_P12_PASSWORD: password });
}

async function selfTest() {
  const work = mkdtempSync(join(tmpdir(), 'ios-signing-selftest-'));
  const results = [];
  const check = (name, ok) => results.push([name, Boolean(ok)]);
  try {
    // JWT: signature verifies, header and claims are right.
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const jwt = makeJwt({ keyId: 'ABCDE12345', issuerId: '00000000-0000-0000-0000-000000000000', p8Pem: privateKey.export({ type: 'pkcs8', format: 'pem' }), now: 1000 });
    const [h, p, s] = jwt.split('.');
    const header = JSON.parse(Buffer.from(h, 'base64url'));
    const claims = JSON.parse(Buffer.from(p, 'base64url'));
    check('JWT header', header.alg === 'ES256' && header.kid === 'ABCDE12345');
    check('JWT claims', claims.aud === 'appstoreconnect-v1' && claims.exp - claims.iat === 900);
    check('JWT signature verifies (64-byte r||s)', Buffer.from(s, 'base64url').length === 64 && verify('sha256', Buffer.from(`${h}.${p}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')));

    // Key, request, certificate matching, .p12.
    const keyPath = join(work, 'dist.key');
    openssl(['genrsa', '-out', keyPath, '2048']);
    openssl(['req', '-new', '-key', keyPath, '-out', join(work, 'dist.csr'), '-subj', '/emailAddress=test@example.com/CN=Test Name/C=PH']);
    check('Certificate request written', readFileSync(join(work, 'dist.csr'), 'utf8').includes('BEGIN CERTIFICATE REQUEST'));
    const certPem = join(work, 'fake.pem');
    openssl(['req', '-x509', '-new', '-key', keyPath, '-days', '1', '-out', certPem, '-subj', '/CN=Fake Distribution']);
    const der = new X509Certificate(readFileSync(certPem)).raw.toString('base64');
    const otherKey = join(work, 'other.key');
    openssl(['genrsa', '-out', otherKey, '2048']);
    const keyPem = readFileSync(keyPath, 'utf8');
    check('Finds the certificate made from our key', findMatchingCertificate([{ id: 'x', content: 'AAAA' }, { id: 'ours', content: der }], keyPem)?.id === 'ours');
    check('Ignores a certificate from another key', findMatchingCertificate([{ id: 'ours', content: der }], readFileSync(otherKey, 'utf8')) === undefined);
    buildP12({ keyPath, certDerBase64: der, password: 'self-test-password', outPath: join(work, 'dist.p12'), workDir: work });
    const info = openssl(['pkcs12', '-info', '-in', join(work, 'dist.p12'), '-nodes', '-passin', 'env:IOS_P12_PASSWORD'], { IOS_P12_PASSWORD: 'self-test-password' });
    check('.p12 builds and opens with the password', existsSync(join(work, 'dist.p12')) && info.includes('BEGIN'));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  for (const [name, ok] of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (results.some(([, ok]) => !ok)) process.exit(1);
  console.log('Self-test passed. (Nothing was sent to Apple.)');
}

// ---------- interactive part ----------

let muted = false;
const out = new Writable({ write(chunk, enc, done) { if (!muted) process.stdout.write(chunk, enc); done(); } });
let rl;
const ask = (question) => new Promise((resolve) => { process.stdout.write(question); rl.question('', (answer) => resolve(answer.trim())); });
const askHidden = (question) => new Promise((resolve) => { process.stdout.write(question); muted = true; rl.question('', (answer) => { muted = false; process.stdout.write('\n'); resolve(answer); }); });
const say = (text = '') => console.log(text);

function copyToClipboard(text) {
  const result = process.platform === 'win32' ? spawnSync('clip.exe', { input: text }) : process.platform === 'darwin' ? spawnSync('pbcopy', { input: text }) : { status: 1 };
  if (result.status !== 0) throw new Error('Could not use the clipboard on this computer.');
}

async function apiCall(credentials, method, path, body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${makeJwt(credentials)}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  const json = text ? JSON.parse(text) : {};
  if (!response.ok) {
    const details = (json.errors ?? []).map((e) => `${e.title}: ${e.detail}`).join(' | ');
    throw new Error(`Apple said ${response.status} for ${method} ${path.split('?')[0]}. ${details}`);
  }
  return json;
}

function newestP8() {
  const places = [join(homedir(), 'Downloads'), join(homedir(), 'Desktop'), join(homedir(), 'Documents'), DIR];
  const found = places.filter(existsSync).flatMap((dir) => readdirSync(dir).filter((n) => /^AuthKey_[A-Z0-9]+\.p8$/.test(n)).map((n) => join(dir, n)));
  return found.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
}

async function paste(secretName, value, where) {
  copyToClipboard(value);
  say(`\n>> ${secretName} is on your clipboard.`);
  say(`   In GitHub: ${where} > New secret (or Update) > name ${secretName} > paste > Add secret.`);
  await ask('   Press Enter when it is saved... ');
  copyToClipboard('done');
}

async function main() {
  rl = createInterface({ input: process.stdin, output: out, terminal: true });
  say('iOS signing setup for One More Step');
  say('This makes your Apple Distribution certificate and App Store profile with your App Store Connect API key.');
  say('Nothing secret is printed here. Press Ctrl+C at any time to stop.\n');
  mkdirSync(DIR, { recursive: true });

  // 1. The API key.
  let p8Path = newestP8();
  say(p8Path ? `Found an API key file: ${p8Path}` : 'No AuthKey_*.p8 file found in Downloads, Desktop, Documents or the ios-signing folder.');
  const typed = await ask(p8Path ? 'Press Enter to use it, or paste a different path: ' : 'Paste the full path of your AuthKey_XXXX.p8 file: ');
  if (typed) p8Path = typed.replace(/^"|"$/g, '');
  if (!p8Path || !existsSync(p8Path)) throw new Error('That .p8 file does not exist.');
  const keyIdGuess = p8Path.match(/AuthKey_([A-Z0-9]+)\.p8$/)?.[1];
  const keyId = (await ask(`Key ID${keyIdGuess ? ` (Enter for ${keyIdGuess})` : ''}: `)) || keyIdGuess;
  const issuerId = await ask('Issuer ID (the long code at the top of the App Store Connect API page): ');
  if (!keyId || !/^[0-9a-fA-F-]{36}$/.test(issuerId)) throw new Error('The Key ID is missing or the Issuer ID is not in the 36-character form.');
  const credentials = { keyId, issuerId, p8Pem: readFileSync(p8Path, 'utf8') };
  await apiCall(credentials, 'GET', '/v1/apps?limit=1');
  say('Connected to App Store Connect.\n');

  // 2. Our private key and certificate request.
  const keyPath = join(DIR, 'dist.key');
  const csrPath = join(DIR, 'dist.csr');
  if (!existsSync(keyPath)) {
    openssl(['genrsa', '-out', keyPath, '2048']);
    say('Made a new private key (dist.key). Back it up privately: the certificate is useless without it.');
  } else say('Using your existing private key (dist.key).');
  if (!existsSync(csrPath)) {
    const email = await ask('Your Apple ID email (goes in the certificate request): ');
    const name = await ask('Your name (Enter for Miguel Ramos): ') || 'Miguel Ramos';
    const country = (await ask('Two-letter country code (Enter for PH): ')) || 'PH';
    openssl(['req', '-new', '-key', keyPath, '-out', csrPath, '-subj', `/emailAddress=${email}/CN=${name}/C=${country}`]);
  }
  const keyPem = readFileSync(keyPath, 'utf8');

  // 3. The Apple Distribution certificate: reuse one made from this key, else create it.
  const listed = await apiCall(credentials, 'GET', '/v1/certificates?filter[certificateType]=DISTRIBUTION,IOS_DISTRIBUTION&limit=200');
  const existing = findMatchingCertificate((listed.data ?? []).map((c) => ({ id: c.id, content: c.attributes.certificateContent, name: c.attributes.displayName })), keyPem);
  let cert;
  if (existing) {
    cert = existing;
    say(`Found the distribution certificate already made from your key: ${existing.name ?? existing.id}.`);
  } else {
    if ((listed.data ?? []).length >= 3) {
      throw new Error(`Your account already has ${listed.data.length} distribution certificates, the limit is 3, and none matches your key. Revoke one you do not use in developer.apple.com > Certificates, then run this again.`);
    }
    const created = await apiCall(credentials, 'POST', '/v1/certificates', { data: { type: 'certificates', attributes: { certificateType: 'DISTRIBUTION', csrContent: readFileSync(csrPath, 'utf8') } } });
    cert = { id: created.data.id, content: created.data.attributes.certificateContent, name: created.data.attributes.displayName };
    say(`Apple made your distribution certificate: ${cert.name ?? cert.id}.`);
  }

  // 4. The App Store profile.
  const bundles = await apiCall(credentials, 'GET', `/v1/bundleIds?filter[identifier]=${encodeURIComponent(BUNDLE_ID)}&limit=50`);
  const bundle = (bundles.data ?? []).find((b) => b.attributes.identifier === BUNDLE_ID);
  if (!bundle) throw new Error(`The bundle ID ${BUNDLE_ID} is not registered. Register it in developer.apple.com > Identifiers first.`);
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 12);
  const profileName = `OneMoreStepAppStore${stamp}`;
  const profile = await apiCall(credentials, 'POST', '/v1/profiles', {
    data: {
      type: 'profiles',
      attributes: { name: profileName, profileType: 'IOS_APP_STORE' },
      relationships: { bundleId: { data: { type: 'bundleIds', id: bundle.id } }, certificates: { data: [{ type: 'certificates', id: cert.id }] } },
    },
  });
  writeFileSync(join(DIR, 'app.mobileprovision'), Buffer.from(profile.data.attributes.profileContent, 'base64'));
  say(`Apple made the App Store profile ${profileName}.\n`);

  // 5. The .p12, with a password the owner types (hidden).
  let password;
  for (;;) {
    password = await askHidden('Choose a password for the certificate file (nothing shows as you type): ');
    if (password.length < 8) { say('Use at least 8 characters.'); continue; }
    if (password === await askHidden('Type it again: ')) break;
    say('They did not match, try again.');
  }
  const p12Path = join(DIR, 'dist.p12');
  buildP12({ keyPath, certDerBase64: cert.content, password, outPath: p12Path, workDir: DIR });
  rmSync(join(DIR, 'distribution.pem'), { force: true });
  say('Made dist.p12 and checked that it opens.');

  // 6. The three GitHub secrets, one at a time, on the clipboard.
  const where = 'game repo > Settings > Environments > ios-release > Environment secrets';
  await paste('IOS_DIST_P12_BASE64', readFileSync(p12Path).toString('base64'), where);
  await paste('IOS_DIST_P12_PASSWORD', password, where);
  await paste('IOS_PROFILE_BASE64', readFileSync(join(DIR, 'app.mobileprovision')).toString('base64'), where);
  say('\nAll three secrets are set. Files are in ' + DIR + ':');
  say('  dist.key and dist.p12: keep them somewhere private and backed up. Never commit or share them.');
  say('  You can delete dist.csr and app.mobileprovision.');
  rl.close();
}

if (process.argv.includes('--self-test')) {
  selfTest().catch((error) => { console.error(error.message); process.exit(1); });
} else {
  main().catch((error) => {
    console.error(`\nStopped: ${error.message}`);
    rl?.close();
    process.exit(1);
  });
}
