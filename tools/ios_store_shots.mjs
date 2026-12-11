// App Store screenshots for iOS, drawn with headless Chrome at Apple's sizes (docs/IOS_RELEASE_PLAN.md §7.4).
//   node tools/ios_store_shots.mjs [iphone|ipad] [captures folder]
// Same look and words as the Play screenshots (assets/store-screenshots/_source/gen.js, which is
// left alone), at different sizes:
//   iPhone 6.9-inch  1320 x 2868  -> assets/store-screenshots/ios-iphone-6.9/
//   iPad 13-inch     2064 x 2752  -> assets/store-screenshots/ios-ipad-13/
// Only new files are written, and only into those two folders. The raw captures (720 x 1402 JPEGs of
// the game) are read from ../OneMoreStep_AdventureReader/public/dex-screenshots, or the folder given.
// Afterwards run `python tools/ios_assets.py screenshots` to flatten them (no alpha) and check them.
// Needs Google Chrome at the usual Windows path (CHROME overrides it); Windows only, as gen.js is.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const which = process.argv[2] === 'iphone' || process.argv[2] === 'ipad' ? process.argv[2] : 'both';
const capturesDir = path.resolve(process.argv[3] ?? path.join(root, '..', 'OneMoreStep_AdventureReader', 'public', 'dex-screenshots'));
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const fonts = path.join(root, 'assets', 'store-screenshots', '_source', 'fonts');
const out = path.join(root, 'assets', 'store-screenshots');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'oms-ios-shots-'));

const url = (p) => pathToFileURL(p).href;
const img = (n) => {
  const p = path.join(capturesDir, `${n}.jpg`);
  if (!fs.existsSync(p)) throw new Error(`Missing capture ${p}`);
  return url(p);
};

const iphone = [
  ['screen-home', 'Take <em>one more</em> step', 'A cosy climbing adventure up a giant magic tree', 'NEW ADVENTURE'],
  ['screen-pet-select-choco', 'Choose your <em>pet</em>', 'Choco the dachshund or Boba the bunny', 'TWO HEROES'],
  ['pet-choco-ultimate-wind', 'Dash up the <em>tree</em>', 'Choco’s Wind ultimate leaps whole floors', 'ULTIMATES'],
  ['pet-boba-ultimate-rocket', 'Blast <em>off!</em>', 'Ride Boba’s carrot rocket to the clouds', 'ULTIMATES'],
  ['skip-plus6-lightning', 'Skip floors, <em>chain combos</em>', 'Bigger skips mean bigger rewards', 'MOMENTUM'],
  ['danger-bee-chasing', 'A tree full of <em>surprises</em>', 'Wobbly leaves, falling ledges and buzzing bees', 'EXPLORE'],
  ['atlas-found', 'Find the <em>Atlas</em>', 'Reach the top, then race the leaderboard', 'ATLAS MODE'],
  ['screen-world-select', 'Then climb <em>forever</em>', 'Endless mode: no top, just your highest floor', 'ENDLESS MODE'],
];

const ipad = [
  [['screen-home', 'screen-pet-select-choco'], 'Take <em>one more</em> step', 'A cosy climbing adventure with Choco the dachshund and Boba the bunny.', 'NEW ADVENTURE'],
  [['pet-choco-ultimate-wind', 'pet-boba-ultimate-rocket'], 'Two pets, two <em>ultimates</em>', 'Dash with Choco’s Wind or blast off on Boba’s carrot rocket.', 'ULTIMATES'],
  [['skip-plus6-lightning', 'combo-sky-high-aura-max'], 'Skip floors, <em>chain combos</em>', 'Jump, double jump and wall-bounce your way to SKY HIGH.', 'MOMENTUM'],
  [['world-platform-mushroom', 'danger-bee-chasing'], 'A tree full of <em>surprises</em>', 'Bouncy mushrooms, wobbly leaves, falling ledges and buzzing bees.', 'EXPLORE'],
  [['atlas-found', 'screen-world-select'], 'Find the <em>Atlas</em>, then climb forever', 'Race your best time in Atlas mode, then go endless.', 'TWO WAYS TO CLIMB'],
  [['run-new-best', 'stage-cloudline'], 'Just <em>one more</em> step', 'Instant retries and a NEW BEST! every time you beat your record.', 'QUICK SESSIONS'],
];

const fontUrl = (f) => url(path.join(fonts, f));
const css = `
@font-face{font-family:'Fredoka';font-weight:600;src:url('${fontUrl('Fredoka-600.ttf')}')}
@font-face{font-family:'Fredoka';font-weight:700;src:url('${fontUrl('Fredoka-700.ttf')}')}
@font-face{font-family:'Nunito';font-weight:800;src:url('${fontUrl('Nunito-800.ttf')}')}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:var(--w);height:var(--h);overflow:hidden}
body{position:relative;font-family:'Nunito',sans-serif;background:#cfeee0}
.bg{position:absolute;inset:-80px;background-size:cover;background-position:center;filter:blur(36px) saturate(1.15);transform:scale(1.15)}
.wash{position:absolute;inset:0;background:
  radial-gradient(ellipse at 20% 0%,rgba(255,255,255,.85),rgba(255,255,255,0) 55%),
  linear-gradient(180deg,rgba(236,250,242,.78) 0%,rgba(255,246,236,.35) 45%,rgba(253,226,210,.55) 100%)}
.pill{display:inline-block;font-family:'Fredoka';font-weight:600;letter-spacing:.14em;color:#fff;background:#e8746a;border-radius:999px;box-shadow:0 6px 0 #c95a52}
h1{font-family:'Fredoka';font-weight:700;color:#4a3222;line-height:1.02;letter-spacing:-.01em;text-shadow:0 4px 0 rgba(255,255,255,.9)}
h1 em{font-style:normal;color:#e8746a}
p{color:#4f6b58;font-weight:800;line-height:1.25}
.device{position:absolute;background:#24312a;box-shadow:0 40px 80px rgba(40,60,45,.35),0 0 0 3px rgba(255,255,255,.6) inset}
.device img{display:block;width:100%;height:100%;object-fit:cover;object-position:top}
`;

const page = (w, h, body, bgImg) => `<!doctype html><html><head><meta charset="utf-8"><style>:root{--w:${w}px;--h:${h}px}${css}</style></head>
<body><div class="bg" style="background-image:url('${bgImg}')"></div><div class="wash"></div>${body}</body></html>`;

const R = 1402 / 720; // the captures' ratio

function iphonePage([shot, title, sub, tag], W, H) {
  const k = W / 1080; // designed at 1080 wide
  const s = (v) => Math.round(v * k);
  const bez = s(14);
  return page(W, H, `
  <div style="position:absolute;inset:${s(150)}px 0 ${s(90)}px;display:flex;flex-direction:column;align-items:center">
    <div style="text-align:center;padding:0 ${s(70)}px;flex:none">
      <span class="pill" style="font-size:${s(30)}px;padding:${s(12)}px ${s(30)}px">${tag}</span>
      <h1 style="font-size:${s(96)}px;margin-top:${s(30)}px">${title}</h1>
      <p style="font-size:${s(40)}px;margin-top:${s(20)}px">${sub}</p>
    </div>
    <div class="device" style="position:relative;margin-top:${s(56)}px;flex:1 1 auto;min-height:0;aspect-ratio:${720 + 28}/${1402 + 28};border-radius:${s(64)}px;padding:${bez}px">
      <img src="${img(shot)}" style="border-radius:${s(64) - bez}px">
    </div>
  </div>`, img(shot));
}

function ipadPage([shots, title, sub, tag], W, H) {
  const k = W / 2064;
  const s = (v) => Math.round(v * k);
  const bez = s(16);
  const dh = s(1750), dw = Math.round(dh / (R * (1 + 0.0)) + 2 * bez);
  const gap = s(70);
  const x1 = Math.round((W - 2 * dw - gap) / 2), x2 = x1 + dw + gap;
  const top = s(680);
  const dev = (shot, x, y, rot) => `<div class="device" style="left:${x}px;top:${y}px;width:${dw}px;height:${dh}px;border-radius:${s(56)}px;padding:${bez}px;transform:rotate(${rot}deg)">
    <img src="${img(shot)}" style="border-radius:${s(56) - bez}px"></div>`;
  return page(W, H, `
  <div style="position:absolute;left:0;right:0;top:${s(150)}px;text-align:center;padding:0 ${s(160)}px">
    <span class="pill" style="font-size:${s(34)}px;padding:${s(14)}px ${s(36)}px">${tag}</span>
    <h1 style="font-size:${s(120)}px;margin-top:${s(34)}px">${title}</h1>
    <p style="font-size:${s(48)}px;margin-top:${s(24)}px">${sub}</p>
  </div>
  ${dev(shots[0], x1, top, -2)}
  ${dev(shots[1], x2, top + s(60), 2)}`, img(shots[0]));
}

function render(html, file, w, h) {
  const htmlPath = path.join(work, path.basename(file, '.png') + '.html');
  fs.writeFileSync(htmlPath, html);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--hide-scrollbars',
    '--virtual-time-budget=8000', `--window-size=${w},${h}`, `--screenshot=${file}`, url(htmlPath)], { stdio: 'ignore' });
  console.log('wrote', path.relative(root, file));
}

if (which !== 'ipad') {
  iphone.forEach((p, i) => render(iphonePage(p, 1320, 2868), path.join(out, 'ios-iphone-6.9', `iphone-${i + 1}-${p[0]}.png`), 1320, 2868));
}
if (which !== 'iphone') {
  ipad.forEach((p, i) => render(ipadPage(p, 2064, 2752), path.join(out, 'ios-ipad-13', `ipad-${i + 1}.png`), 2064, 2752));
}
fs.rmSync(work, { recursive: true, force: true });
