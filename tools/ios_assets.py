"""iOS assets for the App Store (docs/IOS_RELEASE_PLAN.md §4.4, §7.4). Needs Pillow (tools/requirements.txt).

  python tools/ios_assets.py icons         copy the owner's icon set into the iOS project's AppIcon.appiconset,
                                           with the alpha channel dropped (App Store Connect rejects an icon that
                                           has one, even fully opaque). Nothing under assets/ is changed.
  python tools/ios_assets.py screenshots   check the store screenshots (size, RGB, count) and drop any alpha channel.
                                           Only the new ios-* folders are touched, never the Play ones.

Exit code 1 if a check fails. Run `icons` before every iOS build (the CI job does).
"""
import json
import shutil
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ICON_SRC = ROOT / 'assets' / 'app-icon' / 'ios'
ICON_DST = ROOT / 'game' / 'ios' / 'App' / 'App' / 'Assets.xcassets' / 'AppIcon.appiconset'
SHOTS = ROOT / 'assets' / 'store-screenshots'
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
    if cmd not in ('icons', 'screenshots'):
        raise SystemExit(__doc__)
    sys.exit(icons() if cmd == 'icons' else screenshots())
