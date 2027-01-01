"""Cut Choco's standing frame into animation layers (reads assets/, never writes there).

Coordinates are "reference pixels": source box [59,609,489,955] of choco-idle.png at 4x.
Parts hidden behind another layer are filled from the surrounding coat, so a
moving part never opens a hole. Writes art-3d/choco/layers/<name>.png.
"""
import os
import numpy as np
from cutting import erode, fill, rounded
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "choco", "layers")
SOURCE = os.path.join(HERE, "..", "assets", "pets", "choco", "choco-idle.png")

src = Image.open(SOURCE).convert("RGBA").crop((59, 609, 489, 955))
W, H = src.width * 4, src.height * 4
art = np.asarray(src.resize((W, H), Image.Resampling.LANCZOS)).astype(np.float32) / 255

# Outlines, front layer first.
EAR = [(1112, 158), (1150, 250), (1162, 360), (1176, 480), (1200, 610), (1196, 755), (1152, 838),
       (1080, 856), (985, 822), (882, 745), (792, 625), (744, 505), (740, 408), (778, 312),
       (860, 222), (980, 155)]
HEAD = [(790, 300), (880, 120), (1050, 40), (1220, 65), (1350, 170), (1430, 320), (1530, 420),
        (1660, 495), (1710, 545), (1680, 600), (1590, 690), (1455, 720), (1350, 722), (1295, 765),
        (1270, 830), (1170, 850), (1060, 830), (900, 700), (780, 500)]
FRONT_LEG = [(900, 1040), (1000, 990), (1100, 1040), (1098, 1180), (1112, 1225), (1150, 1268),
             (1146, 1340), (955, 1352), (918, 1295), (905, 1180), (888, 1100)]
HIND_LEG = [(150, 1010), (290, 955), (420, 1040), (405, 1140), (325, 1195), (270, 1215),
            (322, 1262), (325, 1340), (135, 1352), (105, 1255), (98, 1150), (130, 1080)]
TAIL = [(-5, 545), (90, 540), (82, 650), (112, 725), (175, 778), (265, 800), (215, 905),
        (145, 862), (55, 790), (5, 680)]
BODY = [(165, 860), (240, 765), (400, 725), (600, 722), (800, 708), (900, 640), (1050, 610),
        (1200, 700), (1300, 728), (1282, 850), (1262, 960), (1235, 1060), (1170, 1130),
        (1080, 1180), (900, 1206), (700, 1204), (500, 1178), (340, 1150), (200, 1110),
        (140, 990), (142, 900)]
FAR_FRONT = [(1060, 1090), (1150, 1110), (1200, 1230), (1190, 1300), (1070, 1310)]
FAR_HIND = [(280, 1130), (370, 1180), (385, 1300), (270, 1315)]


def mask(poly, feather=1.5):
    m = Image.new("L", (W * 2, H * 2), 0)
    ImageDraw.Draw(m).polygon([(x * 2, y * 2) for x, y in rounded(poly)], fill=255)
    m = m.resize((W, H), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(feather))
    return np.asarray(m).astype(np.float32) / 255


rgb, alpha = art[..., :3], art[..., 3]
opaque = erode(alpha, 5)
os.makedirs(OUT, exist_ok=True)


def save(name, colour, a):
    out = np.dstack([colour, a])
    Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA").save(
        os.path.join(OUT, name + ".png"))


def layer(name, poly, above, feather=1.5, silhouette=True, trusted=None):
    """`above`: outlines of the layers covering this one (their pixels aren't ours)."""
    m = mask(poly, feather)
    covered = np.zeros_like(m)
    for other in above:
        covered = np.maximum(covered, (mask(other, 4) > 0.02).astype(np.float32))
    known = (erode(m, 7) if trusted is None else trusted) * opaque * (1 - covered)
    filled = fill(rgb, known)
    # Own visible pixels stay exactly as drawn; hidden ones take the filled colour.
    own = (1 - covered) * (alpha > 0.02)
    own = np.asarray(Image.fromarray((own * 255).astype(np.uint8)).filter(
        ImageFilter.GaussianBlur(3))).astype(np.float32) / 255 * (1 - covered)
    colour = filled + (rgb - filled) * own[..., None]
    # Outer silhouette follows the art; inside a covered area the outline rules.
    a = m * alpha if silhouette else m
    save(name, colour, a)
    return colour, a


layer("ear", EAR, [])
colour, a = layer("head", HEAD, [EAR])
# The neck fades into the body, so a nod leaves no seam.
a = a * (1 - np.clip((np.arange(H)[:, None] - 690) / 110, 0, 1))
save("head", colour, a)

# The happy head: this same side-on head with its mouth opened. The chin drops about the
# mouth's corner, the gap is dark, and the tongue hangs out over the lower lip. All one
# view, so the jaw and the nose face the same way (a borrowed 3/4 mouth did not).
head = np.dstack([colour, a])
CORNER = (1362, 622)
LIP = [CORNER, (1440, 652), (1520, 664), (1600, 652), (1700, 628)]  # the closed mouth's line
JAW = [(1322, 668), CORNER, (1440, 652), (1520, 664), (1590, 660), (1590, 705), (1510, 745),
       (1390, 740), (1318, 712)]
DROP = 30  # degrees


def shape(poly, blur=2.0, curve=True):
    m = Image.new("L", (W * 2, H * 2), 0)
    ImageDraw.Draw(m).polygon([(float(x) * 2, float(y) * 2) for x, y in (rounded(poly) if curve else poly)], fill=255)
    m = m.resize((W, H), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(blur))
    return np.asarray(m).astype(np.float32) / 255


def paint(under, tone, cover):
    top = np.dstack([np.broadcast_to(np.array(tone, np.float32) / 255 if np.ndim(tone) == 1 else tone / 255,
                                     (H, W, 3)), cover])
    out_a = top[..., 3] + under[..., 3] * (1 - top[..., 3])
    out_c = top[..., :3] * top[..., 3:] + under[..., :3] * under[..., 3:] * (1 - top[..., 3:])
    return np.dstack([out_c / np.maximum(out_a, 1e-6)[..., None], out_a])


def dropped(point):
    r = np.radians(DROP)
    dx, dy = point[0] - CORNER[0], point[1] - CORNER[1]
    return (CORNER[0] + dx * np.cos(r) - dy * np.sin(r), CORNER[1] + dx * np.sin(r) + dy * np.cos(r))


# the chin as drawn, before the neck fade, turned down about the corner
jaw = np.dstack([rgb, alpha * shape(JAW, 3)])
# a little fuller below the lip, so an open jaw still reads under the tongue
jaw = np.asarray(Image.fromarray((jaw * 255 + 0.5).astype(np.uint8), "RGBA").transform(
    (W, H), Image.Transform.AFFINE, (1, 0, 0, 0, 1 / 1.55, 655 * (1 - 1 / 1.55)), Image.Resampling.BICUBIC).rotate(
    -DROP, Image.Resampling.BICUBIC, center=CORNER)).astype(np.float32) / 255
# take the old chin away below the lip
happy = head.copy()
happy[..., 3] *= 1 - shape([CORNER] + LIP[1:] + [(1700, 800), (1362, 800)], 1.5, curve=False)
happy = paint(happy, [62, 20, 18], shape([CORNER, (1440, 650), (1520, 662), (1574, 658), (1558, 712), dropped((1575, 662)),
                                     dropped((1520, 666)), dropped((1440, 654))], 2.5))
happy = paint(happy, jaw[..., :3] * 255, jaw[..., 3])
TONGUE = [(1396, 654), (1452, 674), (1512, 718), (1566, 752), (1596, 790), (1590, 826), (1556, 836),
          (1524, 812), (1500, 772), (1444, 730), (1390, 682)]
tongue = shape(TONGUE, 3.5)
shade = np.clip((np.arange(H)[:, None] - 660) / 190, 0, 1) * np.ones((1, W))
dark, light = np.array([138, 52, 62], np.float32), np.array([214, 110, 114], np.float32)
pink = dark + (light - dark) * shade[..., None]
rim = np.clip(tongue - erode(tongue, 10), 0, 1)
happy = paint(happy, pink, tongue)
happy = paint(happy, [110, 36, 46], np.asarray(Image.fromarray((rim * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))).astype(np.float32) / 255 * tongue * 0.7)
groove = Image.new("L", (W, H), 0)
ImageDraw.Draw(groove).line([(1448, 684), (1530, 746), (1562, 815)], fill=255, width=9, joint="curve")
happy = paint(happy, [130, 44, 56], np.asarray(groove.filter(ImageFilter.GaussianBlur(3))).astype(np.float32) / 255 * tongue * 0.8)
happy = paint(happy, [255, 205, 205], shape([(1568, 796), (1586, 806), (1578, 834), (1560, 828)], 7) * tongue * 0.5)
save("head_happy", happy[..., :3], happy[..., 3])
layer("body", BODY, [EAR, HEAD, FRONT_LEG, HIND_LEG, TAIL, FAR_FRONT, FAR_HIND])
layer("tail", TAIL, [])
for name, poly in (("front", FRONT_LEG), ("hind", HIND_LEG)):
    colour, a = layer("leg_" + name, poly, [], feather=2)
    # Soft top edge, so the hip melts into the body while it swings.
    ramp = np.clip((np.arange(H)[:, None] - 985) / 120, 0, 1)
    a = a * ramp
    save("leg_" + name, colour, a)
    # The far leg is the near one, shaded and set back.
    far = np.dstack([colour * 0.72, a])
    far = np.roll(far, (-14, 52), axis=(0, 1))
    save("leg_" + name + "_far", far[..., :3], far[..., 3])
print("layers written to", OUT)

# ---------------------------------------------------------------- the menu pose (facing the player)
# Same method on frame 1 of choco-selection.png: box [72,624,508,1000] at 4x.
src = Image.open(SOURCE.replace("choco-idle", "choco-selection")).convert("RGBA").crop((72, 624, 508, 1000))
W, H = src.width * 4, src.height * 4
art = np.asarray(src.resize((W, H), Image.Resampling.LANCZOS)).astype(np.float32) / 255
rgb, alpha = art[..., :3], art[..., 3]
opaque = erode(alpha, 5)
OUT = os.path.join(HERE, "choco", "layers-front")
os.makedirs(OUT, exist_ok=True)

F_EAR = [(1045, 110), (1072, 150), (1032, 260), (1022, 380), (1045, 500), (1078, 660), (1084, 780),
         (1052, 870), (990, 906), (915, 898), (820, 848), (732, 752), (670, 632), (648, 505),
         (668, 418), (722, 330), (800, 262), (880, 178), (962, 122)]
F_FAR_EAR = [(1590, 140), (1680, 200), (1744, 330), (1760, 600), (1760, 870), (1690, 895),
             (1625, 835), (1575, 750), (1590, 600), (1580, 300)]
F_HEAD = [(990, 110), (1090, 20), (1260, -30), (1430, -5), (1540, 60), (1640, 170), (1665, 300),
          (1690, 480), (1760, 560), (1760, 690), (1660, 730), (1590, 770), (1480, 790),
          (1350, 815), (1200, 790), (1085, 720), (1030, 580), (985, 350)]
F_BODY = [(20, 900), (95, 775), (200, 705), (350, 668), (520, 685), (720, 728), (900, 690),
          (1100, 640), (1450, 690), (1500, 850), (1520, 1000), (1500, 1130), (1440, 1260),
          (1460, 1390), (1440, 1480), (1250, 1490), (1200, 1510), (950, 1520), (880, 1400),
          (760, 1340), (560, 1400), (330, 1390), (260, 1290), (240, 1420), (-20, 1420),
          (-20, 1150), (15, 1000)]
F_TAIL = [(-10, 465), (85, 455), (105, 590), (135, 665), (205, 715), (125, 815), (45, 735), (-10, 640)]

layer("ear", F_EAR, [])
layer("ear_far", F_FAR_EAR, [F_HEAD])
colour, a = layer("head", F_HEAD, [F_EAR])
throat = np.clip((np.arange(H)[:, None] - 700) / 100, 0, 1) * np.clip((1500 - np.arange(W)[None, :]) / 60, 0, 1)
save("head", colour, a * (1 - throat))

# The same head with happy closed eyes, for blinking: the eyes are painted over with
# the coat around them, then each gets one curved lash line.
EYES = [(1265, 386, 128, 120), (1640, 372, 60, 106)]
patch = Image.new("L", (W, H), 0)
for cx, cy, rx, ry in EYES:
    ImageDraw.Draw(patch).ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
soft = np.asarray(patch.filter(ImageFilter.GaussianBlur(20))).astype(np.float32) / 255
wide = np.asarray(patch.filter(ImageFilter.MaxFilter(45))).astype(np.float32) / 255
skin = fill(colour, (a > 0.95) * (1 - (wide > 0.01)))
shut = colour + (skin - colour) * soft[..., None]
lines = Image.new("L", (W * 2, H * 2), 0)
for cx, cy, rx, ry in EYES:
    w, h = rx * 0.76, ry * 0.5
    ImageDraw.Draw(lines).arc([2 * (cx - w), 2 * (cy - h * 0.35), 2 * (cx + w), 2 * (cy + h * 1.35)],
                              200, 340, fill=255, width=34)
line = np.asarray(lines.resize((W, H), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
shut = shut + (np.array([46, 20, 12], np.float32) / 255 - shut) * line[..., None]
save("head_blink", shut, a * (1 - throat))
layer("body", F_BODY, [F_EAR, F_HEAD, F_TAIL])
layer("tail", F_TAIL, [])
print("layers written to", OUT)
