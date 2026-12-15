"""Cut generated fruit stickers off the flat cream background into transparent
PNGs (flood fill from the border so the fruit, white die-cut border and
white highlights stay). Used by prepare_fruits.py.

Modes:
  warm   - background + warm beige drop shadow (parts with white/bright fur)
  strict - background only, keeps a little beige shadow rim (head.png whose
           fur is darker/warmer and close to the background colour)
"""
from __future__ import annotations

from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image


def cutout(
    src: Path,
    dst: Path,
    trim: bool = False,
    pad: int = 4,
    mode: str = "warm",
    threshold: int = 28,
) -> None:
    im = Image.open(src).convert("RGB")
    arr = np.asarray(im).astype(np.int32)
    h, w, _ = arr.shape

    ring = np.concatenate(
        [
            arr[:4].reshape(-1, 3),
            arr[-4:].reshape(-1, 3),
            arr[:, :4].reshape(-1, 3),
            arr[:, -4:].reshape(-1, 3),
        ]
    )
    bg = np.median(ring, axis=0)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    dist = np.sqrt(((arr - bg) ** 2).sum(axis=2))
    lum = 0.299 * r + 0.587 * g + 0.114 * b

    if mode == "strict":
        bg_like = dist < 24
    else:
        warm_beige = (
            (r - b >= 10)
            & (r - b <= 62)
            & (g - b >= 6)
            & (g - b <= 42)
            & (r - g >= 0)
            & (r - g <= 22)
            & (lum > 110)
            & (lum < 248)
        )
        bg_like = (dist < threshold) | warm_beige

    flooded = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if bg_like[y, x] and not flooded[y, x]:
                flooded[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if bg_like[y, x] and not flooded[y, x]:
                flooded[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not flooded[ny, nx] and bg_like[ny, nx]:
                flooded[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(flooded, 0, 255).astype(np.uint8)
    out = np.dstack([arr.astype(np.uint8), alpha])
    img = Image.fromarray(out, "RGBA")

    if trim:
        bbox = img.getbbox()
        if bbox:
            x0, y0, x1, y1 = bbox
            x0 = max(0, x0 - pad)
            y0 = max(0, y0 - pad)
            x1 = min(w, x1 + pad)
            y1 = min(h, y1 + pad)
            img = img.crop((x0, y0, x1, y1))
    img.save(dst)
    print(
        f"{src.name} -> {dst.name} {img.size} bg={tuple(int(v) for v in bg)} "
        f"flooded={flooded.mean():.2f}"
    )


def checker_preview(src: Path, dst: Path) -> None:
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    tile = 16
    yy, xx = np.mgrid[0:h, 0:w]
    chk = (((xx // tile) + (yy // tile)) % 2 == 0).astype(np.uint8) * 40 + 180
    bg = np.dstack([chk, chk, chk]).astype(np.uint8)
    base = Image.fromarray(bg, "RGB").convert("RGBA")
    base.alpha_composite(im)
    base.convert("RGB").save(dst)
