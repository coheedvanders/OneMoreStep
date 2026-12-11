"""Switch the iOS app's Release build to manual signing, for the CI archive only (docs/IOS_RELEASE_PLAN.md §6).

    python tools/ios_signing.py manual --team TEAMID --profile "Profile name" [--project path/to/project.pbxproj]

Edits only the App target's Release configuration (the one with the app's bundle ID), so the Swift
packages' own targets keep their settings, and Debug builds stay automatic. The workflow runs it once on the
runner's checkout and never commits the result; a second run stops with a message. Plain Python 3.
"""
import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROJECT = ROOT / 'game' / 'ios' / 'App' / 'App.xcodeproj' / 'project.pbxproj'
BUNDLE_ID = 'com.onemorestepatlas.game'


def patch(text: str, team: str, profile: str) -> str:
    if not re.fullmatch(r'[A-Z0-9]{10}', team):
        sys.exit(f'The team ID should be 10 letters and digits, got {len(team)} characters.')
    if not profile or any(c in profile for c in '";\\\n&<>'):
        sys.exit('The profile name is empty or has a character that cannot be written into the project.')
    blocks = list(re.finditer(r'\t\t([0-9A-F]{24}) /\* Release \*/ = \{\n\t\t\tisa = XCBuildConfiguration;\n(?:.*\n)*?\t\t\};\n', text))
    app = [m for m in blocks if f'PRODUCT_BUNDLE_IDENTIFIER = {BUNDLE_ID};' in m.group(0)]
    if len(app) != 1:
        sys.exit(f'Expected one Release configuration for {BUNDLE_ID}, found {len(app)}.')
    block = app[0].group(0)
    if 'CODE_SIGN_STYLE = Automatic;' not in block:
        sys.exit('The App target\'s Release configuration has no "CODE_SIGN_STYLE = Automatic;" to switch.')
    new = block.replace(
        '\t\t\t\tCODE_SIGN_STYLE = Automatic;\n',
        '\t\t\t\t"CODE_SIGN_IDENTITY[sdk=iphoneos*]" = "Apple Distribution";\n'
        '\t\t\t\tCODE_SIGN_STYLE = Manual;\n'
        f'\t\t\t\tDEVELOPMENT_TEAM = {team};\n'
        f'\t\t\t\tPROVISIONING_PROFILE_SPECIFIER = "{profile}";\n',
        1,
    )
    return text[: app[0].start()] + new + text[app[0].end():]


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('mode', choices=['manual'])
    ap.add_argument('--team', required=True)
    ap.add_argument('--profile', required=True)
    ap.add_argument('--project', type=Path, default=PROJECT)
    args = ap.parse_args()
    text = args.project.read_text(encoding='utf-8')
    args.project.write_text(patch(text, args.team, args.profile), encoding='utf-8', newline='')
    print(f'{args.project.name}: the App target\'s Release configuration is now manual-signed (team and profile set).')


if __name__ == '__main__':
    main()
