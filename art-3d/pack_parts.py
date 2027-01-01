"""Pack each pet's cut layers, trimmed and at game size, for the game to move live.

  python art-3d/cut_layers.py && python art-3d/cut_boba.py && python art-3d/pack_parts.py

Writes art-3d/<pet>/parts.png (the art) and game/content/pets/<pet>/parts.json (where
each part sits and where its joints are). Reads assets/ only, through the cutting scripts.

All positions are "reference pixels": the standing frame at refPxPerSourcePx times its
source size (the cutting scripts say which box).
"""
import json, os, statistics
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PAD, WIDTH = 2, 1024


def p(x, y):
    return {"x": x, "y": y}


def at(x, y):   # a point read off Boba's 3x enlargements
    return p(round(x * 5 / 6), round(y * 5 / 6))


# Measured on the art. Draw order is back to front.
CHOCO_SIDE = {
    "order": ["leg_front_far", "leg_hind_far", "tail", "body", "leg_front", "leg_hind", "head", "head_happy", "ear"],
    "pivot": p(852, 1340),          # the sprite's feet: middle of the standing dog, on the ground
    "standingHeight": 1320,
    "farLeg": p(52, -14),           # where the far legs sit from the near ones
    "joints": {"body": p(660, 975), "head": p(1100, 800), "ear": p(1010, 230), "tail": p(225, 865),
               "front": p(1000, 1060), "hind": p(300, 1050)},
    "soles": {"front": [p(960, 1340), p(1140, 1335)], "hind": [p(140, 1340), p(320, 1338)]},
}
CHOCO_FRONT = {                           # the menu pose, facing the player
    "order": ["tail", "body", "ear_far", "head", "head_blink", "ear"],
    "pivot": p(872, 1504),
    "joints": {"body": p(750, 1000), "head": p(1230, 760), "ear": p(1060, 160), "earFar": p(1640, 210),
               "tail": p(150, 760)},
}

BOBA_SIDE = {
    "order": ["leg_front_far", "leg_hind_far", "tail", "body", "leg_front", "leg_hind", "ear_far", "head",
              "head_happy", "ear"],
    "pivot": p(488, 1437),
    "standingHeight": 1437,
    "farLeg": p(108, -17),
    "joints": {"body": at(520, 1370), "head": at(620, 1240), "ear": at(515, 555), "earFar": at(700, 520),
               "tail": at(170, 1220), "front": at(610, 1495), "hind": at(200, 1460)},
    "soles": {"front": [at(570, 1725), at(740, 1720)], "hind": [at(140, 1712), at(300, 1706)]},
    # Upright ears trail the other way from hanging ones, and much less.
    "earSwing": -0.4,
    "gait": "hop",
    # A bunny barely tips back to sit: it settles onto its haunches.
    "sit": {"tilt": -14, "sink": 20, "head": 12, "tail": 8, "reach": 1.1, "frontY": 30, "hindA": -40,
            "hindX": 45, "hindY": 35},
}
BOBA_FRONT = {
    "order": ["tail", "body", "ear_far", "head", "head_blink", "ear"],
    "pivot": p(495, 1630),
    "joints": {"body": at(470, 1600), "head": at(640, 1430), "ear": at(390, 620), "earFar": at(780, 600),
               "tail": at(180, 1270)},
    "earSwing": -0.5,
    # Boba has no neck: a head moving far on its own looks cut off.
    "headMove": 0.2,
}

PETS = {"choco": (4, CHOCO_SIDE, CHOCO_FRONT), "boba": (2.5, BOBA_SIDE, BOBA_FRONT)}


def pack(pet, scale, side, front):
    out = os.path.join(HERE, pet)
    content = os.path.join(HERE, "..", "game", "content", "pets", pet)
    with open(os.path.join(content, "pet.json")) as f:
        data = json.load(f)
    idle = data["sheets"][data["animations"]["idle"]["sheet"]]["frames"]
    # parts pixels per reference pixel: 2x the on-screen size, like the game's atlas
    # (0.105 of the 1280 px screen height is a pet's standing height: PET_SIZE).
    px = 2 * 0.105 * 1280 * data["sizeScale"] / statistics.median(r[3] - r[1] for r in idle) / scale

    parts = []
    for folder, names, prefix in (("layers", side["order"], ""), ("layers-front", front["order"], "front_")):
        for name in names:
            im = Image.open(os.path.join(out, folder, name + ".png")).convert("RGBA")
            small = im.resize((round(im.width * px), round(im.height * px)), Image.Resampling.LANCZOS)
            box = small.getchannel("A").point(lambda a: 255 if a > 2 else 0).getbbox()
            parts.append((prefix + name, small.crop(box), box))

    x = y = row = 0
    spots = {}
    for name, im, _ in sorted(parts, key=lambda q: -q[1].height):
        if x + im.width + PAD * 2 > WIDTH:
            x, y, row = 0, y + row, 0
        spots[name] = (x + PAD, y + PAD)
        x, row = x + im.width + PAD * 2, max(row, im.height + PAD * 2)
    height = y + row

    sheet = Image.new("RGBA", (WIDTH, height))
    frames = {}
    for name, im, box in parts:
        sx, sy = spots[name]
        sheet.paste(im, (sx, sy))
        frames[name] = {"x": sx, "y": sy, "w": im.width, "h": im.height,
                        "left": round(box[0] / px, 2), "top": round(box[1] / px, 2)}
    sheet.save(os.path.join(out, "parts.png"), optimize=True)
    with open(os.path.join(content, "parts.json"), "w", newline="\n") as f:
        json.dump({"version": 1, "image": pet + "/parts.png", "pxPerRefPx": px, "refPxPerSourcePx": scale,
                   # The flip is the painted one: a cut-out turning over looked bad.
                   "framed": ["trick"],
                   "side": side, "front": {**front, "order": ["front_" + n for n in front["order"]]},
                   "parts": frames}, f, indent=2)
        f.write("\n")
    print(f"{pet}: parts {WIDTH}x{height}: {WIDTH * height * 4 / 2 ** 20:.2f} MiB in memory, "
          f"{os.path.getsize(os.path.join(out, 'parts.png')) / 1024:.0f} KiB on disk")


for pet, spec in PETS.items():
    pack(pet, *spec)
