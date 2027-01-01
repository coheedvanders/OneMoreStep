"""What the cutting scripts share: outlines, filling of hidden areas, and one frame of a
sheet to cut layers from. Reads the art, never writes there."""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, "..", "assets")


def rounded(pts, steps=8):
    """Catmull-Rom curve through a closed outline."""
    out, n = [], len(pts)
    for i in range(n):
        a, b, c, d = (np.array(pts[(i + k - 1) % n], float) for k in range(4))
        for j in range(steps):
            t = j / steps
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                              + (3 * b - a - 3 * c + d) * t ** 3))
    return out


def fill(rgb, known):
    """Smoothly extend the known colours everywhere (pull-push pyramid)."""
    levels = [(rgb * known[..., None], known.copy())]
    while min(levels[-1][1].shape) > 2:
        c, w = levels[-1]
        h2, w2 = (w.shape[0] + 1) // 2, (w.shape[1] + 1) // 2
        c = np.pad(c, ((0, h2 * 2 - c.shape[0]), (0, w2 * 2 - c.shape[1]), (0, 0)))
        w = np.pad(w, ((0, h2 * 2 - w.shape[0]), (0, w2 * 2 - w.shape[1])))
        c = c.reshape(h2, 2, w2, 2, 3).sum((1, 3))
        w = w.reshape(h2, 2, w2, 2).sum((1, 3))
        k = np.minimum(w, 1) / np.maximum(w, 1e-6)
        levels.append((c * k[..., None], np.minimum(w, 1)))
    c, w = levels[-1]
    out = c / np.maximum(w, 1e-6)[..., None]
    for c, w in reversed(levels[:-1]):
        up = np.stack([np.asarray(Image.fromarray(out[..., i]).resize((w.shape[1], w.shape[0]),
                       Image.Resampling.BILINEAR)) for i in range(3)], -1)
        own = c / np.maximum(w, 1e-6)[..., None]
        out = up + (own - up) * np.minimum(w, 1)[..., None]
    return out


def erode(m, px):
    im = Image.fromarray((m > 0.5).astype(np.uint8) * 255).filter(ImageFilter.MinFilter(px * 2 + 1))
    return np.asarray(im).astype(np.float32) / 255


class Frame:
    """One frame of a sheet under assets/, enlarged `scale` times: its "reference pixels"."""

    def __init__(self, sheet, box, scale, out):
        src = Image.open(os.path.join(ASSETS, sheet)).convert("RGBA").crop(box)
        self.W, self.H = round(src.width * scale), round(src.height * scale)
        art = np.asarray(src.resize((self.W, self.H), Image.Resampling.LANCZOS)).astype(np.float32) / 255
        self.rgb, self.alpha = art[..., :3], art[..., 3]
        self.opaque = erode(self.alpha, 5)
        self.out = os.path.join(HERE, out)
        os.makedirs(self.out, exist_ok=True)

    def mask(self, poly, feather=1.5):
        m = Image.new("L", (self.W * 2, self.H * 2), 0)
        ImageDraw.Draw(m).polygon([(x * 2, y * 2) for x, y in rounded(poly)], fill=255)
        m = m.resize((self.W, self.H), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(feather))
        return np.asarray(m).astype(np.float32) / 255

    def save(self, name, colour, a):
        out = np.dstack([colour, a])
        Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA").save(
            os.path.join(self.out, name + ".png"))

    def layer(self, name, poly, above, feather=1.5, silhouette=True, trusted=None):
        """`above`: outlines of the layers covering this one (their pixels aren't ours)."""
        m = self.mask(poly, feather)
        covered = np.zeros_like(m)
        for other in above:
            covered = np.maximum(covered, (self.mask(other, 4) > 0.02).astype(np.float32))
        known = (erode(m, 7) if trusted is None else trusted) * self.opaque * (1 - covered)
        filled = fill(self.rgb, known)
        # Own visible pixels stay exactly as drawn; hidden ones take the filled colour.
        own = (1 - covered) * (self.alpha > 0.02)
        own = np.asarray(Image.fromarray((own * 255).astype(np.uint8)).filter(
            ImageFilter.GaussianBlur(3))).astype(np.float32) / 255 * (1 - covered)
        colour = filled + (self.rgb - filled) * own[..., None]
        # Outer silhouette follows the art; inside a covered area the outline rules.
        a = m * self.alpha if silhouette else m
        self.save(name, colour, a)
        return colour, a

    def legs(self, outlines, top, ramp, offsets, shade=0.72):
        """The near legs, and the far ones made from them: shaded and set back."""
        for name, poly in outlines.items():
            colour, a = self.layer("leg_" + name, poly, [], feather=2)
            # Soft top edge, so the hip melts into the body while it swings.
            a = a * np.clip((np.arange(self.H)[:, None] - top) / ramp, 0, 1)
            self.save("leg_" + name, colour, a)
            dx, dy = offsets[name]
            far = np.roll(np.dstack([colour * shade, a]), (dy, dx), axis=(0, 1))
            self.save("leg_" + name + "_far", far[..., :3], far[..., 3])

    def closed_eyes(self, colour, eyes, line_colour=(46, 20, 12)):
        """`colour` with each eye (cx, cy, rx, ry) shut in a happy curve."""
        patch = Image.new("L", (self.W, self.H), 0)
        for cx, cy, rx, ry in eyes:
            ImageDraw.Draw(patch).ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
        soft = np.asarray(patch.filter(ImageFilter.GaussianBlur(20))).astype(np.float32) / 255
        wide = np.asarray(patch.filter(ImageFilter.MaxFilter(45))).astype(np.float32) / 255
        skin = fill(colour, self.opaque * (1 - (wide > 0.01)))
        shut = colour + (skin - colour) * soft[..., None]
        lines = Image.new("L", (self.W * 2, self.H * 2), 0)
        for cx, cy, rx, ry in eyes:
            w, h = rx * 0.76, ry * 0.5
            ImageDraw.Draw(lines).arc([2 * (cx - w), 2 * (cy - h * 0.35), 2 * (cx + w), 2 * (cy + h * 1.35)],
                                      200, 340, fill=255, width=34)
        line = np.asarray(lines.resize((self.W, self.H), Image.Resampling.LANCZOS)
                          .filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
        return shut + (np.array(line_colour, np.float32) / 255 - shut) * line[..., None]
