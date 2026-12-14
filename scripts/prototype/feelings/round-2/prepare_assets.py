"""THROWAWAY PROTOTYPE: turn the raw FLUX face-builder generations into web
assets for the round-2 prototype.

Raw files are moved to `raw/`; final assets written to the round-2 folder:
  head.png                 cut-out bunny head sticker (no features yet)
  head-blank.png           head with the tiny slit-eyes + nose patched over
  part-<slot>-<emotion>.png  die-cut sticker versions (white border) for the tray
  <slot>-<emotion>.png     feathered inner fur patches overlaid on the face

Run (from the prototype worktree):
  python scripts/prototype/feelings/round-2/prepare_assets.py
"""
from __future__ import annotations

import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from cutout import cutout  # noqa: E402

ROOT = HERE.parents[3]
DIR = ROOT / "static" / "prototype" / "feelings" / "round-2"
RAW = DIR / "raw"

EMOTIONS = ["happy", "sad", "angry"]
SLOTS = ["eyes", "mouth"]

RAW_FILES = (
    ["head.png", "eyes.png", "mouths.png", "happy.png", "sad.png", "angry.png"]
    + [f"{slot}-{emotion}.png" for slot in SLOTS for emotion in EMOTIONS]
)


def move_raw() -> None:
    RAW.mkdir(exist_ok=True)
    for name in RAW_FILES:
        src = DIR / name
        dst = RAW / name
        if src.exists():
            # Only move if it's a raw generation (not an already-prepared cutout):
            # prepared files have transparency, raw ones are RGB.
            im = Image.open(src)
            if im.mode == "RGB":
                shutil.move(str(src), str(dst))
                print(f"moved raw {name}")


def ellipse_mask(w: int, h: int, cx: float, cy: float, rx: float, ry: float, feather: float = 0.5):
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
    return d, np.clip((1 - d) / feather, 0, 1)


def make_blank_head(src: Path, dst: Path) -> None:
    im = Image.open(src).convert("RGBA")
    arr = np.asarray(im).astype(float)
    h, w, _ = arr.shape
    rgb = arr[..., :3].copy()
    yy, xx = np.mgrid[0:h, 0:w]

    def clone(dst_cx, dst_cy, rx, ry, src_dy, feather=0.55):
        nonlocal rgb
        d, m = ellipse_mask(w, h, dst_cx, dst_cy, rx, ry, feather)
        sy = np.clip(yy + src_dy, 0, h - 1)
        src = arr[sy, xx, :3]
        ring = (d > 1.05) & (d < 1.4)
        offset = rgb[ring].mean(axis=0) - src[ring].mean(axis=0)
        src_corr = np.clip(src + offset, 0, 255)
        rgb = src_corr * m[..., None] + rgb * (1 - m[..., None])

    # Head cutout is 519x667 (pad 4): tiny slit eyes at ~(150, 370) & (366, 370),
    # nose/muzzle cleft at ~(256, 446).
    clone(150, 372, 30, 36, -60)
    clone(366, 372, 26, 36, -60)
    clone(256, 448, 68, 50, -82)
    out = np.dstack([np.clip(rgb, 0, 255), arr[..., 3]]).astype(np.uint8)
    Image.fromarray(out, "RGBA").save(dst)
    print("wrote head-blank.png", (w, h))


def inner_patch(src: Path, dst: Path, erode: int = 27, feather: float = 13) -> None:
    im = Image.open(src).convert("RGBA")
    alpha = (
        im.getchannel("A")
        .filter(ImageFilter.MinFilter(erode * 2 + 1))
        .filter(ImageFilter.GaussianBlur(feather))
    )
    im.putalpha(alpha)
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    im.save(dst)
    print(f"wrote {dst.name} {im.size}")


def feature_stats(path: Path, slot: str) -> None:
    im = Image.open(path).convert("RGBA")
    arr = np.asarray(im).astype(int)
    h, w, _ = arr.shape
    r, g, b, a = arr[..., 0], arr[..., 1], arr[..., 2], arr[..., 3]
    if slot == "eyes":
        mask = (a > 200) & (r - g > 12) & (r - b > 12) & (r > 140)
        ys, xs = np.nonzero(mask)
        sel = (ys > h * 0.55) & (xs > w * 0.35) & (xs < w * 0.65)
        print(
            f"  {path.name}: nose frac ({xs[sel].mean()/w:.3f}, {ys[sel].mean()/h:.3f})"
        )
    else:
        lum = 0.299 * r + 0.587 * g + 0.114 * b
        dark = (a > 200) & (lum < 135) & (ys_region := True)
        ys, xs = np.nonzero(dark)
        sel = (ys > h * 0.35) & (ys < h * 0.9) & (xs > w * 0.2) & (xs < w * 0.8)
        if sel.any():
            print(
                f"  {path.name}: mouth frac ({xs[sel].mean()/w:.3f}, {ys[sel].mean()/h:.3f}) dark_count={sel.sum()}"
            )
        else:
            print(f"  {path.name}: no dark mouth pixels")


def main() -> None:
    move_raw()
    for name in RAW_FILES:
        if not (RAW / name).exists():
            raise SystemExit(f"missing raw asset {RAW / name}")

    # 1. Head sticker + blank head.
    cutout(RAW / "head.png", DIR / "head.png", trim=True, mode="strict")
    make_blank_head(DIR / "head.png", DIR / "head-blank.png")

    # 2. Sticker (tray) versions + feathered inner patches (overlay versions).
    for slot in SLOTS:
        for emotion in EMOTIONS:
            src = RAW / f"{slot}-{emotion}.png"
            sticker = DIR / f"part-{slot}-{emotion}.png"
            cutout(src, sticker, trim=True, mode="warm")
            inner = DIR / f"{slot}-{emotion}.png"
            inner_patch(sticker, inner)
            feature_stats(inner, slot)


if __name__ == "__main__":
    main()
