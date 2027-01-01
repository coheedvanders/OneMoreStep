"""Cut Boba's standing and menu frames into animation layers (reads assets/ only).

"Reference pixels" are the frame at 2.5x: side view, box [113,453,503,1034] of
boba-idle.png; front view, box [88,456,484,1112] of boba-selection.png. The outlines
below were read off 3x enlargements, hence the 5/6.
"""
import numpy as np
from cutting import Frame

SCALE = 2.5


def at(*pts):
    return [(x * 5 / 6, y * 5 / 6) for x, y in pts]


side = Frame("pets/boba/boba-idle.png", (113, 453, 503, 1034), SCALE, "boba/layers")
EAR = at((385, 170), (430, 60), (530, 5), (610, 30), (650, 100), (625, 220), (610, 340), (630, 480),
         (650, 560), (560, 600), (455, 590), (420, 500), (385, 380), (372, 260))
EAR_FAR = at((640, 90), (720, 30), (800, 10), (880, 45), (910, 130), (880, 230), (800, 330),
             (760, 430), (755, 540), (650, 540), (615, 420), (615, 280), (630, 150))
HEAD = at((320, 700), (430, 570), (520, 520), (700, 495), (850, 525), (980, 610), (1070, 720),
          (1110, 850), (1135, 990), (1175, 1060), (1140, 1150), (1060, 1240), (900, 1305),
          (700, 1300), (520, 1240), (400, 1160), (310, 1030), (285, 900))
FRONT_LEG = at((500, 1500), (610, 1440), (730, 1490), (720, 1610), (750, 1660), (755, 1700),
               (700, 1735), (580, 1725), (535, 1670), (510, 1590))
HIND_LEG = at((75, 1440), (200, 1390), (300, 1470), (290, 1600), (320, 1660), (310, 1710),
              (150, 1715), (110, 1650), (85, 1560))
TAIL = at((10, 1190), (45, 1135), (120, 1115), (200, 1150), (210, 1230), (150, 1310), (60, 1290),
          (15, 1250))
BODY = at((80, 1320), (160, 1170), (300, 1105), (450, 1120), (600, 1200), (760, 1250), (915, 1290),
          (885, 1420), (835, 1520), (760, 1580), (600, 1610), (450, 1595), (300, 1590),
          (180, 1560), (90, 1500), (70, 1400))
FAR_FRONT = at((720, 1550), (830, 1520), (880, 1640), (850, 1700), (730, 1700))
FAR_HIND = at((300, 1590), (440, 1600), (450, 1670), (380, 1700), (300, 1690))
EYE = [(900 * 5 / 6, 925 * 5 / 6, 100, 108)]

# The near ear lies over the head: its root fades into it instead of ending in a ring.
colour, a = side.layer("ear", EAR, [HEAD])
side.save("ear", colour, a * np.clip((575 * 5 / 6 - np.arange(side.H)[:, None]) / 75, 0, 1))
side.layer("ear_far", EAR_FAR, [HEAD, EAR])
colour, a = side.layer("head", HEAD, [EAR, EAR_FAR])
side.save("head", colour, a)
side.save("head_happy", side.closed_eyes(colour, EYE, (110, 62, 40)), a)
side.layer("body", BODY, [HEAD, FRONT_LEG, HIND_LEG, TAIL, FAR_FRONT, FAR_HIND])
side.layer("tail", TAIL, [BODY])
side.legs({"front": FRONT_LEG, "hind": HIND_LEG}, round(1440 * 5 / 6), 95,
          {"front": (105, -20), "hind": (110, -14)}, shade=0.9)

front = Frame("pets/boba/boba-selection.png", (88, 456, 484, 1112), SCALE, "boba/layers-front")
F_EAR = at((15, 150), (60, 50), (160, 10), (290, 50), (390, 170), (470, 330), (520, 480),
           (560, 560), (480, 640), (370, 650), (300, 640), (250, 520), (140, 400), (40, 280))
F_FAR_EAR = at((615, 550), (640, 420), (700, 260), (790, 130), (900, 40), (1050, 20), (1150, 80),
               (1180, 180), (1130, 300), (1000, 420), (920, 540), (890, 640), (760, 640))
F_HEAD = at((180, 850), (290, 660), (450, 575), (620, 550), (800, 580), (960, 660), (1075, 800),
            (1105, 950), (1165, 1150), (1150, 1270), (1040, 1390), (880, 1460), (680, 1485),
            (460, 1440), (300, 1350), (190, 1230), (140, 1050))
F_BODY = at((20, 1500), (80, 1330), (170, 1220), (300, 1240), (600, 1300), (880, 1320),
            (915, 1560), (880, 1700), (860, 1820), (860, 1900), (800, 1935), (690, 1920),
            (650, 1830), (590, 1780), (560, 1800), (560, 1900), (520, 1955), (400, 1960),
            (330, 1890), (290, 1780), (255, 1830), (240, 1900), (150, 1915), (60, 1870),
            (30, 1760), (10, 1620))
F_TAIL = at((85, 1230), (130, 1190), (175, 1190), (200, 1260), (150, 1320), (85, 1300))
F_EYES = [(585 * 5 / 6, 1055 * 5 / 6, 138, 124), (1045 * 5 / 6, 1040 * 5 / 6, 86, 124)]

colour, a = front.layer("ear", F_EAR, [F_HEAD])
front.save("ear", colour, a * np.clip((690 * 5 / 6 - np.arange(front.H)[:, None]) / 60, 0, 1))
front.layer("ear_far", F_FAR_EAR, [F_HEAD])
colour, a = front.layer("head", F_HEAD, [F_EAR, F_FAR_EAR])
front.save("head_blink", front.closed_eyes(colour, F_EYES, (110, 62, 40)), a)
front.layer("body", F_BODY, [F_EAR, F_HEAD])
front.layer("tail", F_TAIL, [F_BODY, F_HEAD])
print("layers written to", side.out, "and", front.out)
