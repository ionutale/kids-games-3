"""Shared helpers for cutting generated sticker masters into web derivatives,
writing contact sheets and sources manifests.

Uses PIL/numpy from the local FLUX studio venv; cut-out logic is delegated to
the existing `scripts/stickers/fruits/cutout.py` helper.
"""
from __future__ import annotations

import json
import sys
import tempfile
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE / "fruits"))
from cutout import cutout  # noqa: E402

LEAF_MAX_SIDE = 512
LEAF_SIZE_BUDGET = 200 * 1024
SCENE_SIZE_BUDGET = 250 * 1024
TMP = Path(tempfile.mkdtemp(prefix="lumi-sticker-prepare-"))


def rel(path: Path) -> str:
    return str(path.relative_to(ROOT))


def read_meta(masters: Path, name: str) -> dict:
    meta_path = masters / f"{name}.json"
    if meta_path.exists():
        return json.loads(meta_path.read_text(encoding="utf-8"))
    return {}


def load_font(size: int = 12) -> ImageFont.ImageFont:
    for candidate in (
        "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
    ):
        try:
            return ImageFont.truetype(candidate, size)
        except OSError:
            continue
    return ImageFont.load_default()


def check_leaf_geometry(im: Image.Image, name: str) -> None:
    if im.mode != "RGBA":
        raise ValueError(f"{name}: leaf derivative must be RGBA")
    w, h = im.size
    alpha = np.asarray(im)[..., 3]
    fill = float((alpha > 16).mean())
    if fill < 0.08:
        raise ValueError(f"{name}: alpha fill ratio too low ({fill:.3f})")
    # A trimmed square sticker legitimately fills almost its whole bounding box.
    if fill > 0.995:
        raise ValueError(f"{name}: alpha fill ratio too high ({fill:.3f})")
    corners = [alpha[0, 0], alpha[0, w - 1], alpha[h - 1, 0], alpha[h - 1, w - 1]]
    if any(int(c) > 24 for c in corners):
        raise ValueError(f"{name}: leaf corners must be transparent, got {corners}")


def clean_warm_shadow_halo(im: Image.Image) -> Image.Image:
    """Remove leftover warm drop-shadow pixels connected to transparency.

    The shared cutout helper works for most masters, but deeper warm shadows
    (for example the ball) can fall just outside its beige band. Flooding that
    slightly wider warm band from transparent pixels trims the halo without
    touching the white die-cut border (which is near-neutral) or saturated
    sticker colours.
    """
    arr = np.asarray(im).astype(np.int32)
    h, w, _ = arr.shape
    r, g, b, alpha = arr[..., 0], arr[..., 1], arr[..., 2], arr[..., 3]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    warm_shadow = (
        (alpha > 0)
        & (r - b >= 8)
        & (r - b <= 95)
        & (g - b >= -3)
        & (g - b <= 48)
        & (r - g >= 0)
        & (r - g <= 50)
        & (lum >= 90)
        & (lum <= 250)
    )
    clear = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()
    for y in range(h):
        for x in range(w):
            if not warm_shadow[y, x]:
                continue
            if (
                (x > 0 and alpha[y, x - 1] == 0)
                or (x + 1 < w and alpha[y, x + 1] == 0)
                or (y > 0 and alpha[y - 1, x] == 0)
                or (y + 1 < h and alpha[y + 1, x] == 0)
            ):
                clear[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and not clear[ny, nx] and warm_shadow[ny, nx]:
                clear[ny, nx] = True
                q.append((ny, nx))
    if clear.any():
        arr[..., 3] = np.where(clear, 0, alpha)
    return Image.fromarray(arr.astype(np.uint8), "RGBA")


def leaf_webp(src: Path, dst: Path, max_side: int = LEAF_MAX_SIDE, quality: int = 88) -> Image.Image:
    """Cut a raw cream-background master into a trimmed transparent WebP."""
    cut = TMP / f"{src.stem}-cut.png"
    cutout(src, cut, trim=True, mode="warm")
    im = clean_warm_shadow_halo(Image.open(cut).convert("RGBA"))
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    w, h = im.size
    if max(w, h) > max_side:
        scale = max_side / max(w, h)
        im = im.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
    check_leaf_geometry(im, dst.name)
    dst.parent.mkdir(parents=True, exist_ok=True)
    q = quality
    while True:
        im.save(dst, format="WEBP", quality=q, method=6)
        size = dst.stat().st_size
        if size <= LEAF_SIZE_BUDGET or q <= 68:
            break
        q -= 6
    if size > LEAF_SIZE_BUDGET:
        raise ValueError(f"{dst.name}: {size} bytes exceeds leaf budget {LEAF_SIZE_BUDGET}")
    return im


def scene_webp(
    src: Path,
    dst: Path,
    max_side: int = 640,
    quality: int = 85,
    corner_ratio: float = 0.075,
) -> Image.Image:
    """Convert a full-bleed raw scene master into a rounded-corner opaque WebP."""
    im = Image.open(src).convert("RGB")
    if max(im.size) > max_side:
        scale = max_side / max(im.size)
        im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    w, h = im.size
    mask = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(mask)
    radius = round(min(w, h) * corner_ratio)
    draw.rounded_rectangle((0, 0, w - 1, h - 1), radius=radius, fill=255)
    im_rgba = im.convert("RGBA")
    im_rgba.putalpha(mask)
    # Keep the centre opaque and corners transparent; alpha geometry is a scene tile.
    alpha = np.asarray(im_rgba)[..., 3]
    centre = alpha[h // 3 : (2 * h) // 3, w // 3 : (2 * w) // 3]
    if float((centre > 250).mean()) < 0.99:
        raise ValueError(f"{dst.name}: scene centre must be opaque")
    dst.parent.mkdir(parents=True, exist_ok=True)
    q = quality
    while True:
        im_rgba.save(dst, format="WEBP", quality=q, method=6)
        size = dst.stat().st_size
        if size <= SCENE_SIZE_BUDGET or q <= 60:
            break
        q -= 5
    if size > SCENE_SIZE_BUDGET:
        raise ValueError(f"{dst.name}: {size} bytes exceeds scene budget {SCENE_SIZE_BUDGET}")
    return im_rgba


def build_contact_sheet(
    images: dict[str, Image.Image],
    labels: dict[str, str],
    dst: Path,
    cols: int = 5,
    cell: int = 180,
    row_label: int = 24,
    checker: bool = True,
) -> Path:
    tile = 12
    keys = list(images.keys())
    rows = (len(keys) + cols - 1) // cols
    width = cell * cols
    height = (cell + row_label) * rows
    sheet = Image.new("RGB", (width, height), (255, 247, 236))
    draw = ImageDraw.Draw(sheet)
    font = load_font(12)
    for index, key in enumerate(keys):
        cx = (index % cols) * cell
        cy = (index // cols) * (cell + row_label)
        if checker:
            for y in range(0, cell, tile):
                for x in range(0, cell, tile):
                    shade = 208 if ((x // tile) + (y // tile)) % 2 == 0 else 236
                    draw.rectangle((cx + x, cy + y, cx + x + tile - 1, cy + y + tile - 1), fill=(shade, shade, shade))
        else:
            draw.rectangle((cx, cy, cx + cell - 1, cy + cell - 1), fill=(255, 247, 236))
        im = images[key].copy()
        im.thumbnail((cell - 22, cell - 22), Image.LANCZOS)
        x = cx + (cell - im.width) // 2
        y = cy + (cell - im.height) // 2
        if im.mode == "RGBA":
            sheet.paste(im, (x, y), im)
        else:
            sheet.paste(im, (x, y))
        label = labels.get(key, key)
        # Keep labels legible without overflowing the cell.
        while draw.textlength(label, font=font) > cell - 10 and len(label) > 6:
            label = label[:-2] + "…"
        draw.text((cx + 5, cy + cell + 5), label, fill=(74, 52, 46), font=font)
    dst.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(dst, optimize=True)
    return dst


def write_json(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
