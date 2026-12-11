"""iOS assets for the App Store (docs/IOS_RELEASE_PLAN.md §4.4, §7.4). Needs Pillow (tools/requirements.txt).

  python tools/ios_assets.py icons         copy the owner's icon set into the iOS project's AppIcon.appiconset,
                                           with the alpha channel dropped (App Store Connect rejects an icon that
                                           has one, even fully opaque). Nothing under assets/ is changed.
  python tools/ios_assets.py screenshots   check the store screenshots (size, RGB, count) and drop any alpha channel.
                                           Only the new ios-* folders are touched, never the Play ones.
  python tools/ios_assets.py shrink        write smaller copies of the game's big art sheets into game/ios-art/ (git-ignored)
                                           with a manifest of their original sizes, so the iPhone never decodes the
                                           full-size images (the first TestFlight build reloaded when a climb started).
                                           Nothing under assets/ is changed.

Exit code 1 if a check fails. Run `icons` before every iOS build (the CI job does).
"""
import json
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ICON_SRC = ROOT / 'assets' / 'app-icon' / 'ios'
ICON_DST = ROOT / 'game' / 'ios' / 'App' / 'App' / 'Assets.xcassets' / 'AppIcon.appiconset'
SHOTS = ROOT / 'assets' / 'store-screenshots'
ART_SRC = ROOT / 'assets'
ART_DST = ROOT / 'game' / 'ios-art'
# The sheets the game loads with a shrink share (game/src/config/textureConfig.ts TEXTURE_BUDGET: keep these
# shares the same) and the code that crops them multiplies by the shrink (ui/sourceScale.ts). First match wins.
# Not here on purpose: the shop and wall pusher sheets, items, NPCs, the logo and anything else whose code crops
# the full-size picture.
SHRINK_RULES = [
    (re.compile(r'^world/[^/]+/background/[^/]+\.(png|jpg|jpeg)$', re.I), 0.75),
    (re.compile(r'^world/[^/]+/platform/platform-(standard|moving|bouncy|temporary|wallbounce|side-anchor)\.(png|jpg|jpeg)$', re.I), 0.5),
    (re.compile(r'^welcome/[^/]+\.(png|jpg|jpeg)$', re.I), 0.6),
    (re.compile(r'^pets/[^/]+/[^/]+\.(png|jpg|jpeg)$', re.I), 0.65),
    (re.compile(r'^world/[^/]+/(effects|ambient)/[^/]+\.(png|jpg|jpeg)$', re.I), 0.65),
    (re.compile(r'^aura/[^/]+\.(png|jpg|jpeg)$', re.I), 0.65),
]
SHRINK_MIN_SIDE = 2000  # only the big sheets
# Accepted portrait sizes (Apple's screenshot specifications; re-read the live page before submitting).
SHOT_SETS = {
    'ios-iphone-6.9': {'sizes': {(1320, 2868), (1290, 2796)}, 'min': 1, 'max': 10},
    'ios-ipad-13': {'sizes': {(2064, 2752), (2048, 2732)}, 'min': 1, 'max': 10},
}


def flatten(src: Path, dst: Path) -> None:
    im = Image.open(src)
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        low = im.getchannel('A').getextrema()[0]
        if low != 255:
            raise SystemExit(f'{src.name} has transparent pixels (alpha {low}): needs a background colour from the owner.')
        im = im.convert('RGB')
    elif im.mode != 'RGB':
        im = im.convert('RGB')
    im.save(dst, 'PNG')


def shrink_share(rel: str) -> float | None:
    for pattern, share in SHRINK_RULES:
        if pattern.match(rel):
            return share
    return None


def shrink() -> int:
    """Smaller copies of the big sheets into game/ios-art/<same path>, and manifest.json with each one's original size."""
    if ART_DST.exists():
        shutil.rmtree(ART_DST)
    manifest = {}
    before = after = 0
    for src in sorted(ART_SRC.rglob('*')):
        if not src.is_file():
            continue
        rel = src.relative_to(ART_SRC).as_posix()
        share = shrink_share(rel)
        if share is None:
            continue
        im = Image.open(src)
        width, height = im.size
        if max(width, height) < SHRINK_MIN_SIDE:
            continue
        small = (max(1, round(width * share)), max(1, round(height * share)))
        # Resize with premultiplied alpha so the colour of transparent pixels does not bleed into the edges.
        if im.mode in ('RGBA', 'LA', 'P'):
            out = im.convert('RGBA').convert('RGBa').resize(small, Image.LANCZOS).convert('RGBA')
        else:
            out = im.convert('RGB').resize(small, Image.LANCZOS)
        dst = ART_DST / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        if src.suffix.lower() == '.png':
            out.save(dst, 'PNG', optimize=True)
        else:
            out.save(dst, 'JPEG', quality=92, optimize=True)
        manifest[rel] = {'w': width, 'h': height, 'f': share}
        before += width * height * 4
        after += small[0] * small[1] * 4
        print(f'{rel}: {width}x{height} -> {small[0]}x{small[1]}')
    if not manifest:
        print('Nothing to shrink: no big sheets found under assets/.')
        return 1
    (ART_DST / 'manifest.json').write_text(json.dumps(manifest, indent=1, sort_keys=True), encoding='utf-8')
    print(f'{len(manifest)} sheets: decoded {before / 1048576:.0f} MB -> {after / 1048576:.0f} MB. Wrote {ART_DST}.')
    return 0


def icons() -> int:
    contents = json.loads((ICON_SRC / 'Contents.json').read_text())
    if ICON_DST.exists():
        shutil.rmtree(ICON_DST)
    ICON_DST.mkdir(parents=True)
    for entry in contents['images']:
        name = entry['filename']
        flatten(ICON_SRC / name, ICON_DST / name)
    shutil.copyfile(ICON_SRC / 'Contents.json', ICON_DST / 'Contents.json')
    market = Image.open(ICON_DST / 'AppIcon~ios-marketing.png')
    ok = market.size == (1024, 1024) and market.mode == 'RGB'
    print(f'{len(contents["images"])} icons written to {ICON_DST.relative_to(ROOT)}; marketing icon {market.size} {market.mode}: {"PASS" if ok else "FAIL"}')
    return 0 if ok else 1


def screenshots() -> int:
    bad = 0
    for folder, rule in SHOT_SETS.items():
        files = sorted((SHOTS / folder).glob('*.png'))
        if not files:
            print(f'{folder}: no files (not made yet)')
            continue
        for f in files:
            im = Image.open(f)
            if im.mode != 'RGB':
                flatten(f, f)
                im = Image.open(f)
            good = im.size in rule['sizes'] and im.mode == 'RGB'
            bad += 0 if good else 1
            print(f'{"PASS" if good else "FAIL"} {folder}/{f.name} {im.size} {im.mode}')
        n = len(files)
        if not rule['min'] <= n <= rule['max']:
            bad += 1
            print(f'FAIL {folder}: {n} files, Apple takes {rule["min"]}-{rule["max"]}')
    return 1 if bad else 0


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    commands = {'icons': icons, 'screenshots': screenshots, 'shrink': shrink}
    if cmd not in commands:
        raise SystemExit(__doc__)
    sys.exit(commands[cmd]())
