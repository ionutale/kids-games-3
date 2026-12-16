"""Build the web-ready Opposites stickers (`opposite.sky.*` + `opposite.way.*`)
from the masters in `art/stickers/opposites/masters/`.

Writes:
  static/stickers/opposites/<key>.webp  trimmed transparent die-cut stickers
  art/stickers/opposites/review/contact-sheet.png
  art/stickers/opposites/sources.json

The five sky stickers are cut individually; the four way arrows are rotations
of the single `arrow.png` master (up/down/side/left). The `opposite.size.*`
keys reuse the shared fruit stickers scaled in CSS; `face.*` uses the bunny
face parts.

Run (from the repo root; needs PIL/numpy):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/stickers/opposites/prepare_opposites.py
"""
from __future__ import annotations

import json
import sys
import tempfile
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from cutout import cutout  # noqa: E402

ROOT = HERE.parents[2]
ART = ROOT / "art" / "stickers" / "opposites"
MASTERS = ART / "masters"
REVIEW = ART / "review"
OUT = ROOT / "static" / "stickers" / "opposites"

SKY = ["sun", "moon", "cloud", "star", "rainbow"]
WAY = ["up", "down", "side", "left"]
MODEL = "flux2-klein-4b-bf16"
SEEDS = {
    "sun": 14101,
    "moon": 14102,
    "cloud": 14103,
    "star": 14104,
    "rainbow": 14105,
    "arrow": 14106,
}


def trim_pad(im: Image.Image, pad: int = 4) -> Image.Image:
    bbox = im.getbbox()
    if not bbox:
        return im
    x0, y0, x1, y1 = bbox
    w, h = im.size
    return im.crop((max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad)))


def arrow_cutout(src: Path) -> Image.Image:
    """Flood off the cream background and warm shadow; keep the white rim
    and the sky-blue arrow (both cool/neutral compared to the warm backdrop)."""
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
    bg_like = (dist < 34) | ((r - b) >= 8)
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
    return trim_pad(Image.fromarray(out, "RGBA"), 4)


def build_contact_sheet(images: dict[str, Image.Image], keys: list[str]) -> Path:
    cell = 200
    cols = 3
    rows = (len(keys) + cols - 1) // cols
    sheet = Image.new("RGB", (cell * cols, (cell + 26) * rows), (255, 247, 236))
    draw = ImageDraw.Draw(sheet)
    for i, key in enumerate(keys):
        if key not in images:
            continue
        im = images[key].copy()
        im.thumbnail((cell - 28, cell - 28), Image.LANCZOS)
        x = (i % cols) * cell + (cell - im.width) // 2
        y = (i // cols) * (cell + 26) + (cell - im.height) // 2
        sheet.paste(im, (x, y), im)
        draw.text(
            ((i % cols) * cell + 8, (i // cols) * (cell + 26) + cell + 4),
            key.replace("sky-", "opposite.sky.").replace("way-", "opposite.way."),
            fill=(74, 52, 46),
        )
    REVIEW.mkdir(parents=True, exist_ok=True)
    dst = REVIEW / "contact-sheet.png"
    sheet.save(dst)
    return dst


def main() -> int:
    needed = [f"{name}.png" for name in SKY + ["arrow"]]
    missing = [name for name in needed if not (MASTERS / name).exists()]
    if missing:
        raise SystemExit(f"missing opposite masters in {MASTERS}: {missing}")
    OUT.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="lumi-opposites-stickers-"))
    images: dict[str, Image.Image] = {}
    entries: dict[str, dict] = {}

    for name in SKY:
        src = MASTERS / f"{name}.png"
        cut = tmp / f"sky-{name}-cut.png"
        cutout(src, cut, trim=True, mode="warm")
        im = trim_pad(Image.open(cut).convert("RGBA"), 4)
        key = f"sky-{name}"
        dst = OUT / f"{key}.webp"
        im.save(dst, format="WEBP", quality=90, method=6)
        images[key] = im
        entries[key] = {
            "artKey": f"opposite.sky.{name}",
            "master": f"art/stickers/opposites/masters/{name}.png",
            "web": f"static/stickers/opposites/{key}.webp",
            "seed": SEEDS[name],
            "model": MODEL,
            "derived": None,
            "size": list(im.size),
            "status": "pending user approval — Opposites round 2",
        }
        print(f"wrote {dst.relative_to(ROOT)} {im.size}")

    up = arrow_cutout(MASTERS / "arrow.png")
    variants = {
        "way-up": (up, None),
        "way-down": (trim_pad(up.rotate(180, expand=True, resample=Image.BICUBIC), 2), "rotate 180° of way-up"),
        "way-side": (trim_pad(up.rotate(-90, expand=True, resample=Image.BICUBIC), 2), "rotate -90° (points right) of way-up"),
        "way-left": (trim_pad(up.rotate(90, expand=True, resample=Image.BICUBIC), 2), "rotate 90° (points left) of way-up"),
    }
    for key, (im, derived) in variants.items():
        dst = OUT / f"{key}.webp"
        im.save(dst, format="WEBP", quality=90, method=6)
        images[key] = im
        entries[key] = {
            "artKey": f"opposite.way.{key.split('-')[1]}",
            "master": "art/stickers/opposites/masters/arrow.png",
            "web": f"static/stickers/opposites/{key}.webp",
            "seed": SEEDS["arrow"],
            "model": MODEL,
            "derived": derived,
            "size": list(im.size),
            "status": "pending user approval — Opposites round 2",
        }
        print(f"wrote {dst.relative_to(ROOT)} {im.size}")

    keys = [f"sky-{name}" for name in SKY] + [f"way-{name}" for name in WAY]
    sheet = build_contact_sheet(images, keys)
    print(f"wrote {sheet.relative_to(ROOT)}")

    sources = {
        "game": "opposites",
        "title": "Opposites",
        "style": "A — Realistic 3D film (locked in issues/redesign/03-sticker-style-pilot.md)",
        "generator": "qwen-image-studio MCP (http://192.168.1.10:4173/mcp), flux2-klein-4b-bf16, 768x768, 4 steps, seeds 14101-14106",
        "note": "way-down/side/left are rotations derived from the single way-up arrow master; opposite.size.* reuse the shared fruit stickers scaled in CSS; face.* use the existing bunny-face parts.",
        "approved": "pending user approval — Opposites round 2",
        "stickers": entries,
    }
    (ART / "sources.json").write_text(
        json.dumps(sources, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print("wrote art/stickers/opposites/sources.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
