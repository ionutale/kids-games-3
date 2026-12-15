"""Build the web-ready shared fruit stickers (`fruit.*` art keys) from the
generated masters in `art/stickers/fruits/masters/`.

Writes:
  static/stickers/fruits/<fruit>.webp  trimmed transparent die-cut stickers
  art/stickers/fruits/review/contact-sheet.png
  art/stickers/fruits/sources.json

Run from the repo root (uses the local FLUX studio's venv for PIL):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/stickers/fruits/prepare_fruits.py
"""
from __future__ import annotations

import json
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from cutout import cutout  # noqa: E402

ROOT = HERE.parents[2]
ART = ROOT / "art" / "stickers" / "fruits"
MASTERS = ART / "masters"
REVIEW = ART / "review"
OUT = ROOT / "static" / "stickers" / "fruits"

FRUITS = [
    "apple",
    "pear",
    "orange",
    "banana",
    "grapes",
    "strawberry",
    "lemon",
    "cherry",
    "peach",
    "watermelon",
]

SEEDS = {name: 13101 + i for i, name in enumerate(FRUITS)}


def build_contact_sheet(images: dict[str, Image.Image]) -> Path:
    cell = 200
    cols = 5
    rows = (len(FRUITS) + cols - 1) // cols
    sheet = Image.new("RGB", (cell * cols, (cell + 26) * rows), (255, 247, 236))
    draw = ImageDraw.Draw(sheet)
    for i, fruit in enumerate(FRUITS):
        if fruit not in images:
            continue
        im = images[fruit].copy()
        im.thumbnail((cell - 24, cell - 24), Image.LANCZOS)
        x = (i % cols) * cell + (cell - im.width) // 2
        y = (i // cols) * (cell + 26) + (cell - im.height) // 2
        sheet.paste(im, (x, y), im)
        draw.text(((i % cols) * cell + 8, (i // cols) * (cell + 26) + cell + 4), fruit, fill=(74, 52, 46))
    REVIEW.mkdir(parents=True, exist_ok=True)
    dst = REVIEW / "contact-sheet.png"
    sheet.save(dst)
    return dst


def main() -> int:
    missing = [f for f in FRUITS if not (MASTERS / f"{f}.png").exists()]
    if missing:
        raise SystemExit(f"missing fruit masters in {MASTERS}: {missing}")
    OUT.mkdir(parents=True, exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="lumi-fruit-stickers-"))

    sources: dict = {
        "style": "A — Realistic 3D film (locked in issues/redesign/03-sticker-style-pilot.md)",
        "scope": "shared fruit.* art keys (used by Count the fruit; reusable by other fruit games)",
        "generator": "FLUX.2 Klein 4B BF16 txt2img, 768x768, 4 steps, guidance 1.0",
        "approved": "2026-12-15 — Count the fruit round 2 (Ten-frame tray) chosen by user",
        "fruits": {},
    }
    images: dict[str, Image.Image] = {}
    for fruit in FRUITS:
        src = MASTERS / f"{fruit}.png"
        cut = tmp / f"{fruit}-cut.png"
        cutout(src, cut, trim=True, mode="warm")
        im = Image.open(cut).convert("RGBA")
        bbox = im.getbbox()
        if bbox:
            im = im.crop(bbox)
        dst = OUT / f"{fruit}.webp"
        im.save(dst, format="WEBP", quality=90, method=6)
        images[fruit] = im
        sources["fruits"][fruit] = {
            "artKey": f"fruit.{fruit}",
            "master": f"art/stickers/fruits/masters/{fruit}.png",
            "web": f"static/stickers/fruits/{fruit}.webp",
            "seed": SEEDS[fruit],
            "size": list(im.size),
            "status": "approved",
        }
        print(f"wrote {dst.relative_to(ROOT)} {im.size}")

    sheet = build_contact_sheet(images)
    print(f"wrote {sheet.relative_to(ROOT)}")
    (ART / "sources.json").write_text(
        json.dumps(sources, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print("wrote art/stickers/fruits/sources.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
