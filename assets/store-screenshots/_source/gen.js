// Generates Play Store screenshot HTML pages and renders them with headless Chrome.
// Usage: node gen.js <repoRoot>
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const repo = process.argv[2];
const shotsDir = path.join(repo, 'public', 'dex-screenshots').replace(/\\/g, '/');
const outRoot = path.join(repo, 'assets', 'store-screenshots');
const work = path.join(__dirname, 'html');
fs.mkdirSync(work, { recursive: true });
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const img = (n) => `file:///${shotsDir}/${n}.jpg`;

const phone = [
  ['screen-home', 'Take <em>one more</em> step', 'A cosy climbing adventure up a giant magic tree', 'NEW ADVENTURE'],
  ['screen-pet-select-choco', 'Choose your <em>pet</em>', 'Choco the dachshund or Boba the bunny', 'TWO HEROES'],
  ['pet-choco-ultimate-wind', 'Dash up the <em>tree</em>', 'Choco’s Wind ultimate leaps whole floors', 'ULTIMATES'],
  ['pet-boba-ultimate-rocket', 'Blast <em>off!</em>', 'Ride Boba’s carrot rocket to the clouds', 'ULTIMATES'],
  ['skip-plus6-lightning', 'Skip floors, <em>chain combos</em>', 'Bigger skips mean bigger rewards', 'MOMENTUM'],
  ['danger-bee-chasing', 'A tree full of <em>surprises</em>', 'Wobbly leaves, falling ledges and buzzing bees', 'EXPLORE'],
  ['atlas-found', 'Find the <em>Atlas</em>', 'Reach the top, then race the leaderboard', 'ATLAS MODE'],
  ['screen-world-select', 'Then climb <em>forever</em>', 'Endless mode: no top, just your highest floor', 'ENDLESS MODE'],
];

const tablet = [
  [['screen-home', 'screen-pet-select-choco'], 'Take <em>one more</em> step', 'A cosy climbing adventure with Choco the dachshund and Boba the bunny.', 'NEW ADVENTURE'],
  [['pet-choco-ultimate-wind', 'pet-boba-ultimate-rocket'], 'Two pets, two <em>ultimates</em>', 'Dash with Choco’s Wind or blast off on Boba’s carrot rocket.', 'ULTIMATES'],
  [['skip-plus6-lightning', 'combo-sky-high-aura-max'], 'Skip floors, <em>chain combos</em>', 'Jump, double jump and wall-bounce your way to SKY HIGH.', 'MOMENTUM'],
  [['world-platform-mushroom', 'danger-bee-chasing'], 'A tree full of <em>surprises</em>', 'Bouncy mushrooms, wobbly leaves, falling ledges and buzzing bees.', 'EXPLORE'],
  [['atlas-found', 'screen-world-select'], 'Find the <em>Atlas</em>, then climb forever', 'Race your best time in Atlas mode, then go endless.', 'TWO WAYS TO CLIMB'],
  [['run-new-best', 'stage-cloudline'], 'Just <em>one more</em> step', 'Instant retries and a NEW BEST! every time you beat your record.', 'QUICK SESSIONS'],
];

const fontUrl = (f) => 'file:///' + path.join(__dirname, 'fonts', f).replace(/\\/g, '/');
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

function page(w, h, body, bgImg) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>:root{--w:${w}px;--h:${h}px}${css}</style></head>
<body><div class="bg" style="background-image:url('${bgImg}')"></div><div class="wash"></div>${body}</body></html>`;
}

// Screenshot ratio 720:1402
const R = 1402 / 720;

function phonePage([shot, title, sub, tag]) {
  const W = 1080, H = 1920, bez = 14;
  // Caption on top; the device takes whatever height remains, keeping the screenshot ratio.
  return page(W, H, `
  <div style="position:absolute;inset:90px 0 60px;display:flex;flex-direction:column;align-items:center">
    <div style="text-align:center;padding:0 70px;flex:none">
      <span class="pill" style="font-size:30px;padding:12px 30px">${tag}</span>
      <h1 style="font-size:96px;margin-top:30px">${title}</h1>
      <p style="font-size:40px;margin-top:20px">${sub}</p>
    </div>
    <div class="device" style="position:relative;margin-top:56px;flex:1 1 auto;min-height:0;max-height:1440px;aspect-ratio:${720 + bez * 2}/${1402 + bez * 2};border-radius:64px;padding:${bez}px">
      <img src="${img(shot)}" style="border-radius:${64 - bez}px">
    </div>
  </div>`, img(shot));
}

function tabletPage([shots, title, sub, tag], W, H) {
  const k = W / 1920; // design at 1920x1080, scale up
  const s = (v) => Math.round(v * k);
  const bez = s(12);
  const sh = s(900), sw = Math.round(sh / R);
  const dw = sw + bez * 2, dh = sh + bez * 2;
  const devTop1 = s(70), devTop2 = s(130);
  const x2 = W - s(90) - dw, x1 = x2 - dw - s(60);
  const dev = (shot, x, y, rot) => `<div class="device" style="left:${x}px;top:${y}px;width:${dw}px;height:${dh}px;border-radius:${s(52)}px;padding:${bez}px;transform:rotate(${rot}deg)">
    <img src="${img(shot)}" style="border-radius:${s(52) - bez}px"></div>`;
  return page(W, H, `
  <div style="position:absolute;left:${s(110)}px;top:0;bottom:0;width:${x1 - s(170)}px;display:flex;flex-direction:column;justify-content:center">
    <div><span class="pill" style="font-size:${s(26)}px;padding:${s(10)}px ${s(26)}px">${tag}</span></div>
    <h1 style="font-size:${s(104)}px;margin-top:${s(34)}px">${title}</h1>
    <p style="font-size:${s(38)}px;margin-top:${s(26)}px">${sub}</p>
  </div>
  ${dev(shots[0], x1, devTop1, -2)}
  ${dev(shots[1], x2, devTop2, 2)}`, img(shots[0]));
}

function render(html, file, w, h) {
  const htmlPath = path.join(work, path.basename(file, '.png') + '-' + w + '.html');
  fs.writeFileSync(htmlPath, html);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', '--hide-scrollbars',
    '--virtual-time-budget=8000', `--window-size=${w},${h}`, `--screenshot=${file}`,
    'file:///' + htmlPath.replace(/\\/g, '/')], { stdio: 'ignore' });
  console.log('wrote', path.relative(repo, file));
}

phone.forEach((p, i) => render(phonePage(p), path.join(outRoot, 'phone', `phone-${i + 1}-${p[0]}.png`), 1080, 1920));
tablet.forEach((t, i) => {
  render(tabletPage(t, 1920, 1080), path.join(outRoot, 'tablet-7in', `tablet7-${i + 1}.png`), 1920, 1080);
  render(tabletPage(t, 2560, 1440), path.join(outRoot, 'tablet-10in', `tablet10-${i + 1}.png`), 2560, 1440);
});
