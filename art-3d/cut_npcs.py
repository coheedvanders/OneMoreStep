"""Cut each NPC's talking sheet into a head and a body the game can move, and pack them.

  python art-3d/cut_npcs.py

Writes art-3d/<npc>/parts.png and game/content/npcs/<npc>/parts.json (reads assets/ only).
Three of the six poses are kept as bodies (rest and two gestures) and three as heads
(mouth closed and two open ones). "Reference pixels" are the sheet's own, in a canvas
the size of its largest frame, standing on the bottom and centred, as the game bakes a sheet.
Head outlines were read off 2x enlargements of the first frame, hence the halving.
"""
import json, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
from cutting import ASSETS, HERE, fill, rounded

BODIES = {"body_rest": 0, "body_wave_a": 2, "body_wave_b": 3}
HEADS = {"head_rest": 0, "head_talk_a": 1, "head_talk_b": 2}
BAKE_HEIGHT, MARGIN, PAD, WIDTH = 270, 30, 2, 1024   # about twice the on-screen height, like the pets

# outline of the head; the neck it turns about; the hidden neck left under it
NPCS = {
    "baggus": ([(250, 40), (270, 8), (330, 24), (400, 16), (470, 24), (520, 4), (570, 30), (578, 85),
                (556, 130), (576, 200), (562, 262), (500, 302), (440, 328), (385, 342), (330, 328),
                (272, 292), (234, 238), (226, 180), (254, 140), (262, 85)],
               (390, 300), (300, 220, 500, 350)),
    "coral": ([(112, 130), (150, 58), (220, 42), (300, 68), (385, 55), (440, 18), (522, 0), (590, 50),
               (596, 125), (640, 190), (648, 262), (610, 322), (530, 375), (420, 398), (300, 408),
               (205, 388), (140, 345), (106, 260)],
              (370, 385), (260, 320, 500, 430)),
    "espi": ([(198, 82), (260, 22), (340, 4), (425, 18), (505, 60), (565, 150), (606, 260), (606, 362),
              (590, 442), (545, 485), (505, 472), (470, 502), (420, 532), (370, 545), (318, 528),
              (272, 495), (215, 500), (172, 462), (146, 380), (136, 288), (162, 198), (182, 128)],
             (370, 500), (290, 420, 460, 560)),
    "joji": ([(345, 28), (392, 16), (482, 52), (590, 36), (682, 42), (792, 0), (834, 38), (840, 122),
              (862, 250), (884, 382), (874, 452), (832, 512), (742, 538), (640, 545), (520, 522),
              (420, 540), (330, 540), (266, 518), (230, 462), (252, 378), (298, 288), (328, 198),
              (332, 100)],
             (520, 515), (380, 440, 660, 565)),
}


def shift_of(base, other, where, reach=24):
    """The (dx, dy) to move `other` by so that it best matches `base` inside `where`."""
    small = lambda a: a[::2, ::2]
    b, w = small(base), small(where)
    best = None
    for dy in range(-reach // 2, reach // 2 + 1):
        for dx in range(-reach // 2, reach // 2 + 1):
            d = np.abs(np.roll(small(other), (dy, dx), (0, 1)) - b)[w].mean()
            if best is None or d < best[0]:
                best = (d, dx * 2, dy * 2)
    return best[1], best[2]


def cut(npc, outline, neck, hidden):
    content = os.path.join(HERE, "..", "game", "content", "npcs", npc)
    with open(os.path.join(content, "npc.json")) as f:
        sheet = json.load(f)["sheet"]
    src = Image.open(os.path.join(ASSETS, sheet["image"])).convert("RGBA")
    cell_w = max(r[2] - r[0] for r in sheet["frames"])
    cell_h = max(r[3] - r[1] for r in sheet["frames"])
    W, H = cell_w + MARGIN * 2, cell_h + MARGIN * 2

    frames = []
    for box in sheet["frames"][:4]:
        im = Image.new("RGBA", (W, H))
        im.paste(src.crop(box), (MARGIN + (cell_w - (box[2] - box[0])) // 2, MARGIN + cell_h - (box[3] - box[1])))
        a = np.asarray(im).astype(np.float32) / 255
        # Bits of the neighbouring pose caught by the box are dropped.
        label, n = ndimage.label(a[..., 3] > 0.05)
        size = ndimage.sum_labels(np.ones_like(label), label, range(1, n + 1))
        keep = np.isin(label, 1 + np.flatnonzero(size > size.max() * 0.05))
        a[..., 3] *= keep
        frames.append(a)

    # The outline is in 2x pixels of frame 0's own box.
    box0 = sheet["frames"][0]
    ox = MARGIN + (cell_w - (box0[2] - box0[0])) // 2
    oy = MARGIN + cell_h - (box0[3] - box0[1])
    place = lambda pts: [(ox + x / 2, oy + y / 2) for x, y in pts]
    m = Image.new("L", (W * 2, H * 2), 0)
    ImageDraw.Draw(m).polygon([(x * 2, y * 2) for x, y in rounded(place(outline))], fill=255)
    head = np.asarray(m.resize((W, H), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(1.5))
                      ).astype(np.float32) / 255
    n = Image.new("L", (W, H), 0)
    (x0, y0), (x1, y1) = place([hidden[:2], hidden[2:]])
    ImageDraw.Draw(n).ellipse([x0, y0, x1, y1], fill=255)
    stub = np.asarray(n.filter(ImageFilter.GaussianBlur(2))).astype(np.float32) / 255

    grey = [f[..., :3].mean(-1) * f[..., 3] for f in frames]
    feet = np.zeros((H, W), bool)
    feet[int(H * 0.8):] = True
    move = lambda a, d: np.roll(a, (d[1], d[0]), (0, 1))

    parts = {}
    for name, i in BODIES.items():
        d = shift_of(grey[0], grey[i], feet) if i else (0, 0)
        f = move(frames[i], d)
        rgb, alpha = f[..., :3], f[..., 3]
        # Under the head: its outline is emptied, then a neck is grown from what is around.
        known = (alpha > 0.9) & (head < 0.02)
        filled = fill(rgb, known.astype(np.float32))
        under = stub * (head > 0.02) * (alpha > 0.5)
        colour = np.where((head > 0.02)[..., None], filled, rgb)
        parts[name] = np.dstack([colour, np.maximum(alpha * (1 - head), under)])
    for name, i in HEADS.items():
        d = shift_of(grey[0], grey[i], head > 0.5) if i else (0, 0)
        f = move(frames[i], d)
        parts[name] = np.dstack([f[..., :3], f[..., 3] * head])

    px = BAKE_HEIGHT / cell_h
    images = []
    for name, a in parts.items():
        im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA")
        small = im.resize((round(W * px), round(H * px)), Image.Resampling.LANCZOS)
        box = small.getchannel("A").point(lambda v: 255 if v > 2 else 0).getbbox()
        images.append((name, small.crop(box), box))
    x = y = row = 0
    spots = {}
    for name, im, _ in sorted(images, key=lambda q: -q[1].height):
        if x + im.width + PAD * 2 > WIDTH:
            x, y, row = 0, y + row, 0
        spots[name] = (x + PAD, y + PAD)
        x, row = x + im.width + PAD * 2, max(row, im.height + PAD * 2)
    height = y + row
    atlas = Image.new("RGBA", (WIDTH, height))
    table = {}
    for name, im, box in images:
        sx, sy = spots[name]
        atlas.paste(im, (sx, sy))
        table[name] = {"x": sx, "y": sy, "w": im.width, "h": im.height,
                       "left": round(box[0] / px, 2), "top": round(box[1] / px, 2)}
    out = os.path.join(HERE, npc)
    os.makedirs(out, exist_ok=True)
    atlas.save(os.path.join(out, "parts.png"), optimize=True)
    nx, ny = place([neck])[0]
    with open(os.path.join(content, "parts.json"), "w", newline="\n") as f:
        json.dump({"version": 1, "image": npc + "/parts.png", "pxPerRefPx": px, "height": cell_h,
                   "pivot": {"x": W / 2, "y": H - MARGIN}, "neck": {"x": nx, "y": ny},
                   "parts": table}, f, indent=2)
        f.write("\n")
    baked = round(max(r[2] - r[0] for r in sheet["frames"]) * px) * BAKE_HEIGHT * len(sheet["frames"])
    print(f"{npc}: parts {WIDTH}x{height} = {WIDTH * height * 4 / 2 ** 20:.2f} MiB (sheet baked: "
          f"{baked * 4 / 2 ** 20:.2f} MiB), {os.path.getsize(os.path.join(out, 'parts.png')) / 1024:.0f} KiB")


for name, spec in NPCS.items():
    cut(name, *spec)
