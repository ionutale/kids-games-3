"""Build the web-ready shared `shape.*` stickers from the masters in
`art/stickers/shapes/masters/`.

Writes:
  static/stickers/shapes/<color>-<shape>.webp  trimmed transparent die-cut stickers
  art/stickers/shapes/review/contact-sheet.png  checkerboard alpha review sheet
  art/stickers/shapes/sources.json              manifest (status approved in Colors and shapes round 4)

Run from the repo root (needs PIL/numpy):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/stickers/shapes/prepare_shapes.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from prepare_common import (  # noqa: E402
    ROOT,
    build_contact_sheet,
    leaf_webp,
    read_meta,
    rel,
    write_json,
)

ART = ROOT / "art" / "stickers" / "shapes"
MASTERS = ART / "masters"
REVIEW = ART / "review"
OUT = ROOT / "static" / "stickers" / "shapes"

COLORS = ["red", "blue", "yellow", "green", "orange", "purple"]
SHAPES = ["circle", "square", "triangle", "star", "heart"]
MODEL = "flux2-klein-4b-bf16"


def main() -> int:
    names = [f"{color}-{shape}" for color in COLORS for shape in SHAPES]
    missing = [name for name in names if not (MASTERS / f"{name}.png").exists()]
    if missing:
        raise SystemExit(f"missing shape masters in {MASTERS}: {missing}")

    images = {}
    labels = {}
    entries = {}
    for index, name in enumerate(names):
        color, shape = name.split("-", 1)
        meta = read_meta(MASTERS, name)
        src = MASTERS / f"{name}.png"
        dst = OUT / f"{name}.webp"
        im = leaf_webp(src, dst)
        art_key = f"shape.{color}.{shape}"
        images[name] = im
        labels[name] = art_key
        entries[name] = {
            "artKey": art_key,
            "master": rel(src),
            "metadata": rel(MASTERS / f"{name}.json"),
            "web": rel(dst),
            "seed": meta.get("seed", 15101 + index),
            "model": meta.get("model", MODEL),
            "imageId": meta.get("image_id"),
            "derived": None,
            "size": list(im.size),
            "bytes": dst.stat().st_size,
            "status": "approved",
        }
        print(f"wrote {rel(dst)} {im.size} {dst.stat().st_size} bytes")

    sheet = build_contact_sheet(images, labels, REVIEW / "contact-sheet.png", cols=6, cell=170)
    print(f"wrote {rel(sheet)}")
    write_json(
        ART / "sources.json",
        {
            "batch": "shapes",
            "title": "Shapes (shared shape.* art keys)",
            "style": "A — Realistic 3D film (locked in issues/redesign/03-sticker-style-pilot.md)",
            "generator": "qwen-image-studio MCP (http://192.168.1.10:4173/mcp), flux2-klein-4b-bf16, 768x768, 4 steps, seeds 15101-15130",
            "note": "6 colors x 5 shapes; glossy 3D geometric toy look matching the style-pilot slice star. Pending per-game contact-sheet approval (colors-and-shapes iteration round).",
            "approved": None,
            "status": "approved",
            "stickers": entries,
        },
    )
    print("wrote art/stickers/shapes/sources.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
