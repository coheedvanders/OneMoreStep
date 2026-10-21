"""Read-only audit of every image under assets/.

Measures dimensions, file size, colour mode, alpha usage, visible-art bounds,
sprite-sheet frame layout, pet baselines, platform walkable tops, wall edges,
and a coarse detail map for the full-screen JPGs.

Frames are found two ways and both are reported:
- connected components of visible pixels (the frame count used), and
- splitting at fully transparent rows/columns (what a strip slicer would get).
A mismatch means frames overlap horizontally and cannot be cut by columns.

Facing direction and frame meaning are not measured; confirm them by eye
(use --previews).

Never writes to assets/. Optional outputs go wherever --json / --previews point.

Usage (from the repo root):
    python -m pip install -r tools/requirements.txt
    python tools/asset_audit.py
    python tools/asset_audit.py --json audit.json --previews audit-previews
"""

import argparse
import json
import os
import statistics
import sys
from fractions import Fraction

from PIL import Image, ImageDraw, ImageFilter

IMAGE_EXTS = (".png", ".jpg", ".jpeg", ".webp", ".gif")

# Alpha above this counts as "visible" for frame segmentation and bounds.
# Pixels at or below it are treated as transparent (soft anti-aliased fringe).
DEFAULT_ALPHA_THRESHOLD = 16
# Alpha above this counts as "solid" for walkable-top and wall-edge measurement.
SOLID_ALPHA = 128
# A gap must be at least this many fully transparent px to separate frames.
DEFAULT_MIN_GAP = 4
# Segments narrower/shorter than this are reported as stray pixels, not frames.
MIN_FRAME_SPAN = 24


def occupancy(mask, axis):
    """Count of visible pixels per column (axis='x') or per row (axis='y')."""
    w, h = mask.size
    f = mask.convert("F")
    if axis == "x":
        means = list(f.resize((w, 1), Image.BOX).getdata())
        return [round(m * h / 255) for m in means]
    means = list(f.resize((1, h), Image.BOX).getdata())
    return [round(m * w / 255) for m in means]


def runs(counts, min_gap):
    """Split a 1-D occupancy profile into [start, end) runs of non-empty cells,
    merging runs separated by fewer than min_gap empty cells."""
    out = []
    start = None
    gap = 0
    for i, c in enumerate(counts):
        if c > 0:
            if start is None:
                start = i
            gap = 0
            end = i + 1
        elif start is not None:
            gap += 1
            if gap >= min_gap:
                out.append([start, end])
                start = None
    if start is not None:
        out.append([start, end])
    return out


def segment_projection(mask, min_gap):
    """Frames as a strip slicer would see them: row bands first, then column runs
    inside each band, split only at fully transparent rows/columns.
    Returns (frames, strays) where each item is a tight bbox (x0, y0, x1, y1)."""
    frames, strays = [], []
    w, h = mask.size
    for y0, y1 in runs(occupancy(mask, "y"), min_gap):
        band = mask.crop((0, y0, w, y1))
        for x0, x1 in runs(occupancy(band, "x"), min_gap):
            cell = mask.crop((x0, y0, x1, y1))
            bx0, by0, bx1, by1 = cell.getbbox()
            box = (x0 + bx0, y0 + by0, x0 + bx1, y0 + by1)
            if (box[2] - box[0]) < MIN_FRAME_SPAN or (box[3] - box[1]) < MIN_FRAME_SPAN:
                strays.append(box)
            else:
                frames.append(box)
    return frames, strays


def components(mask):
    """8-connected components of a 0/255 mask. Returns [{bbox, area}]."""
    w, h = mask.size
    data = bytearray(mask.tobytes())
    out = []
    pos = 0
    while True:
        i = data.find(255, pos)
        if i < 0:
            break
        data[i] = 0
        stack = [i]
        x0 = x1 = i % w
        y0 = y1 = i // w
        area = 0
        while stack:
            p = stack.pop()
            area += 1
            x, y = p % w, p // w
            if x < x0:
                x0 = x
            elif x > x1:
                x1 = x
            if y < y0:
                y0 = y
            elif y > y1:
                y1 = y
            for dy in (-1, 0, 1):
                ny = y + dy
                if ny < 0 or ny >= h:
                    continue
                for dx in (-1, 0, 1):
                    nx = x + dx
                    if 0 <= nx < w:
                        q = ny * w + nx
                        if data[q]:
                            data[q] = 0
                            stack.append(q)
        out.append({"bbox": (x0, y0, x1 + 1, y1 + 1), "area": area})
        pos = i + 1
    return out


def rect_distance(a, b):
    dx = max(b[0] - a[2], a[0] - b[2], 0)
    dy = max(b[1] - a[3], a[1] - b[3], 0)
    return (dx * dx + dy * dy) ** 0.5


def segment_components(mask, seed_fraction=0.05, attach_distance=120):
    """Frames as separate blobs. Components with at least seed_fraction of the
    largest component's area are frames; smaller components (motion lines,
    detached sparkles) attach to the nearest frame within attach_distance px,
    otherwise they are reported as strays.
    Returns (frames, detached_counts, strays)."""
    comps = components(mask)
    if not comps:
        return [], [], []
    biggest = max(c["area"] for c in comps)
    seeds = [list(c["bbox"]) for c in comps if c["area"] >= seed_fraction * biggest]
    detached = [0] * len(seeds)
    strays = []
    for c in comps:
        if c["area"] >= seed_fraction * biggest:
            continue
        dists = [rect_distance(c["bbox"], s) for s in seeds]
        k = min(range(len(seeds)), key=lambda j: dists[j])
        if dists[k] <= attach_distance:
            s = seeds[k]
            b = c["bbox"]
            seeds[k] = [min(s[0], b[0]), min(s[1], b[1]), max(s[2], b[2]), max(s[3], b[3])]
            detached[k] += 1
        else:
            strays.append(c["bbox"])
    return [tuple(s) for s in seeds], detached, strays


def group_rows(frames):
    """Group frames into visual rows by vertical overlap."""
    rows = []
    for f in sorted(frames, key=lambda b: (b[1], b[0])):
        for row in rows:
            if f[1] < row["y1"] and f[3] > row["y0"]:
                row["frames"].append(f)
                row["y0"] = min(row["y0"], f[1])
                row["y1"] = max(row["y1"], f[3])
                break
        else:
            rows.append({"y0": f[1], "y1": f[3], "frames": [f]})
    for row in rows:
        row["frames"].sort(key=lambda b: b[0])
    return rows


def equal_grid_fit(frames, width, height, n_cols, n_rows):
    """Does each frame fit inside its own cell of an equal n_cols x n_rows grid?"""
    cw, ch = width / n_cols, height / n_rows
    fits = []
    for i, (x0, y0, x1, y1) in enumerate(frames):
        c = i % n_cols
        r = i // n_cols
        fits.append(x0 >= c * cw and x1 <= (c + 1) * cw and y0 >= r * ch and y1 <= (r + 1) * ch)
    return {
        "cell_width": round(cw, 3),
        "cell_height": round(ch, 3),
        "integer_cells": width % n_cols == 0 and height % n_rows == 0,
        "all_frames_fit": all(fits),
        "per_frame_fit": fits,
    }


def column_tops(solid, box):
    """Topmost solid pixel y for every column inside box (None if column empty)."""
    x0, y0, x1, y1 = box
    tops = []
    for x in range(x0, x1):
        b = solid.crop((x, y0, x + 1, y1)).getbbox()
        tops.append(None if b is None else y0 + b[1])
    return tops


def walkable_top(solid, box):
    """Estimate the walkable top of a platform frame.

    - central_median: median topmost-solid y over the central 60% of columns
      (ignores rounded ends and decorative tufts at the edges).
    - central_mode: most common topmost-solid y (4 px bins) over the same
      columns; robust to scattered sprouts that lift the median.
    - wide_row: first row whose solid pixel count reaches 80% of the frame's
      fullest row (ignores narrow sprouts/tufts poking above the surface).
    - profile: topmost-solid y at 10%, 25%, 50%, 75%, 90% of the frame width.
    """
    x0, y0, x1, y1 = box
    w = x1 - x0
    tops = column_tops(solid, box)
    central = [t for t in tops[int(w * 0.2): int(w * 0.8)] if t is not None]
    bins = {}
    for t in central:
        bins[t // 4] = bins.get(t // 4, 0) + 1
    mode = max(bins, key=bins.get) * 4 + 2 if bins else None
    row_widths = []
    for y in range(y0, y1):
        row_widths.append(solid.crop((x0, y, x1, y + 1)).histogram()[255])
    widest = max(row_widths)
    wide_row = next(y0 + i for i, rw in enumerate(row_widths) if rw >= 0.8 * widest)
    profile = {}
    for pct in (10, 25, 50, 75, 90):
        t = tops[min(w - 1, int(w * pct / 100))]
        profile[f"{pct}%"] = t
    med = int(statistics.median(central)) if central else None
    # horizontal extent of the solid surface 8 px below the walkable top
    extent = None
    if mode is not None and mode + 8 < y1:
        b = solid.crop((x0, mode + 8, x1, mode + 9)).getbbox()
        if b:
            extent = [x0 + b[0], x0 + b[2]]
    return {
        "surface_extent_x": extent,
        "central_median_y": med,
        "central_min_y": min(central) if central else None,
        "central_max_y": max(central) if central else None,
        "central_mode_y": mode,
        "wide_row_y": wide_row,
        "widest_solid_row_px": widest,
        "profile_y": profile,
        "central_median_from_frame_top": None if med is None else med - y0,
        "central_median_from_frame_bottom": None if med is None else y1 - med,
    }


def wall_edges(solid, box):
    """Left/right solid edge per row inside box; reports straightness of each side."""
    x0, y0, x1, y1 = box
    lefts, rights = [], []
    h = y1 - y0
    # skip the top/bottom 5% (rounded caps)
    for y in range(y0 + int(h * 0.05), y1 - int(h * 0.05)):
        b = solid.crop((x0, y, x1, y + 1)).getbbox()
        if b:
            lefts.append(x0 + b[0])
            rights.append(x0 + b[2])

    def stats(v):
        return {
            "median_x": int(statistics.median(v)),
            "min_x": min(v),
            "max_x": max(v),
            "stdev_px": round(statistics.pstdev(v), 1),
        }

    return {"left_edge": stats(lefts), "right_edge": stats(rights)}


def detail_grid(im, cols=6, rows=10):
    """Mean edge magnitude per grid cell (0-255 scale) on a downscaled grayscale copy.
    Low values = calm areas (open sky, soft cloud, plain meadow)."""
    g = im.convert("L")
    g = g.resize((max(1, g.width // 4), max(1, g.height // 4)), Image.BOX)
    e = g.filter(ImageFilter.FIND_EDGES).convert("F")
    grid = e.resize((cols, rows), Image.BOX)
    vals = list(grid.getdata())
    return [[round(vals[r * cols + c], 1) for c in range(cols)] for r in range(rows)]


def audit_image(path, rel, alpha_threshold, min_gap):
    im = Image.open(path)
    im.load()
    w, h = im.size
    ratio = Fraction(w, h)
    info = {
        "path": rel.replace("\\", "/"),
        "format": im.format,
        "mode": im.mode,
        "width": w,
        "height": h,
        "file_bytes": os.path.getsize(path),
        "aspect_ratio": round(w / h, 4),
        "aspect_fraction": f"{ratio.numerator}:{ratio.denominator}",
        "orientation": "landscape" if w > h else "portrait" if h > w else "square",
    }

    has_alpha = "A" in im.getbands() or "transparency" in im.info
    info["has_alpha_channel"] = has_alpha
    if not has_alpha:
        info["detail_grid"] = detail_grid(im)
        return info

    rgba = im.convert("RGBA")
    alpha = rgba.getchannel("A")
    hist = alpha.histogram()
    total = w * h
    info["alpha_min"], info["alpha_max"] = alpha.getextrema()
    info["alpha_fully_transparent_pct"] = round(100 * hist[0] / total, 2)
    info["alpha_partial_pct"] = round(100 * sum(hist[1:255]) / total, 2)
    info["alpha_used"] = info["alpha_min"] < 255
    info["bbox_alpha_gt0"] = alpha.getbbox()

    mask = alpha.point(lambda v: 255 if v > alpha_threshold else 0)
    solid = alpha.point(lambda v: 255 if v > SOLID_ALPHA else 0)
    info["bbox_visible"] = mask.getbbox()
    info["alpha_threshold"] = alpha_threshold

    frames, detached, strays = segment_components(mask)
    detached_by_box = dict(zip(frames, detached))
    rows = group_rows(frames)
    ordered = [f for row in rows for f in row["frames"]]
    n_cols = max(len(r["frames"]) for r in rows) if rows else 0
    info["frame_count"] = len(ordered)
    info["layout_rows"] = len(rows)
    info["layout_cols"] = n_cols
    info["kind"] = "sprite sheet" if len(ordered) > 1 else "single image"
    info["stray_pixel_clusters"] = strays

    proj_frames, _ = segment_projection(mask, min_gap)
    info["projection_frame_count"] = len(proj_frames)
    info["separable_by_transparent_columns"] = len(proj_frames) == len(ordered)
    # Any visible pixel inside the intersection of two frame rects belongs to one
    # frame but would also be drawn by the other if the rects were used as-is.
    overlaps = []
    for i in range(len(ordered)):
        for j in range(i + 1, len(ordered)):
            a, b = ordered[i], ordered[j]
            if a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]:
                inter = (max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3]))
                bleed = mask.crop(inter).histogram()[255]
                overlaps.append({"frames": [i + 1, j + 1], "intersection": inter, "visible_px_in_intersection": bleed})
    info["frame_bbox_overlaps"] = overlaps

    frame_info = []
    for i, (x0, y0, x1, y1) in enumerate(ordered):
        frame_info.append({
            "index": i + 1,
            "bbox": [x0, y0, x1, y1],
            "width": x1 - x0,
            "height": y1 - y0,
            "center_x": round((x0 + x1) / 2, 1),
            "bottom_y": y1,
            "detached_parts": detached_by_box[(x0, y0, x1, y1)],
        })
    info["frames"] = frame_info

    if ordered:
        ws = [f["width"] for f in frame_info]
        hs = [f["height"] for f in frame_info]
        info["frame_width_range"] = [min(ws), max(ws)]
        info["frame_height_range"] = [min(hs), max(hs)]
        info["frames_equal_size"] = len(set(ws)) == 1 and len(set(hs)) == 1
        info["union_frame_size"] = [max(ws), max(hs)]
        bottoms = [f["bottom_y"] for f in frame_info]
        info["bottom_y_range"] = [min(bottoms), max(bottoms)]
        if len(rows) == 1:
            xs = [f["bbox"] for f in frame_info]
            info["left_margin"] = xs[0][0]
            info["right_margin"] = w - xs[-1][2]
            info["top_margin"] = min(b[1] for b in xs)
            info["bottom_margin"] = h - max(b[3] for b in xs)
            info["gaps_between_frames"] = [xs[i + 1][0] - xs[i][2] for i in range(len(xs) - 1)]
            centers = [f["center_x"] for f in frame_info]
            info["center_spacing"] = [round(centers[i + 1] - centers[i], 1) for i in range(len(centers) - 1)]
        if n_cols:
            info["equal_grid"] = equal_grid_fit(ordered, w, h, n_cols, len(rows))

    if "/platform/" in info["path"]:
        if "wallbounce" in info["path"]:
            info["wall"] = [wall_edges(solid, f) for f in ordered]
        info["walkable"] = [walkable_top(solid, f) for f in ordered]

    return info


def draw_preview(path, info, out_dir, max_side=1400):
    im = Image.open(path).convert("RGBA")
    bg = Image.new("RGBA", im.size, (255, 0, 255, 255))
    bg.alpha_composite(im)
    d = ImageDraw.Draw(bg)
    for f in info.get("frames", []):
        d.rectangle(f["bbox"], outline=(0, 255, 255, 255), width=4)
    for f, wk in zip(info.get("frames", []), info.get("walkable", [])):
        x0, _, x1, _ = f["bbox"]
        if wk["central_mode_y"] is not None:
            d.line([(x0, wk["central_mode_y"]), (x1, wk["central_mode_y"])], fill=(255, 255, 0, 255), width=4)
        d.line([(x0, wk["wide_row_y"]), (x1, wk["wide_row_y"])], fill=(255, 128, 0, 255), width=3)
    grid = info.get("equal_grid")
    if grid:
        for c in range(1, info["layout_cols"]):
            x = c * grid["cell_width"]
            d.line([(x, 0), (x, im.height)], fill=(255, 255, 255, 160), width=2)
    s = max_side / max(im.size)
    bg = bg.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    name = info["path"].replace("/", "__").rsplit(".", 1)[0] + ".png"
    bg.convert("RGB").save(os.path.join(out_dir, name))


def print_report(results):
    for r in results:
        print(f"\n== {r['path']}")
        print(f"   {r['format']} {r['mode']} {r['width']}x{r['height']} "
              f"({r['aspect_fraction']}, {r['aspect_ratio']}) {r['file_bytes']:,} bytes")
        if not r["has_alpha_channel"]:
            print("   no alpha channel")
            print("   detail grid (rows top->bottom, mean edge magnitude):")
            for row in r["detail_grid"]:
                print("     " + " ".join(f"{v:5.1f}" for v in row))
            continue
        print(f"   alpha used={r['alpha_used']} transparent={r['alpha_fully_transparent_pct']}% "
              f"partial={r['alpha_partial_pct']}% visible bbox={r['bbox_visible']}")
        print(f"   {r['kind']}: {r['frame_count']} frame(s), {r['layout_rows']} row(s) x {r['layout_cols']} col(s); "
              f"equal size={r.get('frames_equal_size')}; strays={len(r['stray_pixel_clusters'])}")
        print(f"   transparent-column split finds {r['projection_frame_count']} frame(s) "
              f"(separable={r['separable_by_transparent_columns']}); bbox overlaps={r['frame_bbox_overlaps']}")
        if "gaps_between_frames" in r:
            print(f"   margins L/R/T/B={r['left_margin']}/{r['right_margin']}/{r['top_margin']}/{r['bottom_margin']} "
                  f"gaps={r['gaps_between_frames']} center spacing={r['center_spacing']}")
        if "equal_grid" in r:
            g = r["equal_grid"]
            print(f"   equal grid {g['cell_width']}x{g['cell_height']} integer={g['integer_cells']} "
                  f"all frames fit={g['all_frames_fit']} {g['per_frame_fit']}")
        for f in r["frames"]:
            print(f"   frame {f['index']}: bbox={f['bbox']} {f['width']}x{f['height']} bottom={f['bottom_y']} "
                  f"detached_parts={f['detached_parts']}")
        for i, wk in enumerate(r.get("walkable", []), 1):
            print(f"   walkable {i}: mode_top={wk['central_mode_y']} median_top={wk['central_median_y']} "
                  f"(range {wk['central_min_y']}-{wk['central_max_y']}) wide_row={wk['wide_row_y']} "
                  f"from_frame_top={wk['central_median_from_frame_top']} surface_x={wk['surface_extent_x']} "
                  f"profile={wk['profile_y']}")
        for i, wl in enumerate(r.get("wall", []), 1):
            print(f"   wall {i}: left={wl['left_edge']} right={wl['right_edge']}")


def main(argv=None):
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default=os.path.dirname(here), help="repository root (default: parent of tools/)")
    ap.add_argument("--json", help="write full results to this JSON file")
    ap.add_argument("--previews", help="write annotated, downscaled previews to this directory")
    ap.add_argument("--alpha-threshold", type=int, default=DEFAULT_ALPHA_THRESHOLD)
    ap.add_argument("--min-gap", type=int, default=DEFAULT_MIN_GAP)
    args = ap.parse_args(argv)

    assets = os.path.join(args.root, "assets")
    paths = []
    for dirpath, _, files in os.walk(assets):
        for fn in files:
            if fn.lower().endswith(IMAGE_EXTS):
                paths.append(os.path.join(dirpath, fn))
    paths.sort(key=lambda p: os.path.relpath(p, args.root).lower())

    if args.previews:
        os.makedirs(args.previews, exist_ok=True)
        if os.path.abspath(args.previews).startswith(os.path.abspath(assets)):
            sys.exit("refusing to write previews inside assets/")

    results = []
    for p in paths:
        rel = os.path.relpath(p, args.root)
        info = audit_image(p, rel, args.alpha_threshold, args.min_gap)
        results.append(info)
        if args.previews and info["has_alpha_channel"]:
            draw_preview(p, info, args.previews)

    print(f"{len(results)} image(s) under {assets}")
    print_report(results)
    if args.json:
        with open(args.json, "w", encoding="utf-8") as fh:
            json.dump(results, fh, indent=2)


if __name__ == "__main__":
    main()
