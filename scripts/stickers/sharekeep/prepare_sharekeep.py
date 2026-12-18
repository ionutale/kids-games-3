"""Build the web-ready Share or keep scene stickers from the masters in
`art/stickers/sharekeep/masters/` (6 `batch.share-keep.*` scene stickers:
two-kids-toy, split-snack, pass-ball, hug-teddy, own-cup, private-box).

Writes:
  static/stickers/sharekeep/<scene>.webp        trimmed transparent die-cut stickers
  art/stickers/sharekeep/review/contact-sheet.png  checkerboard alpha review sheet
  art/stickers/sharekeep/sources.json           manifest (pending approval in the iteration round)

Run from the repo root (needs PIL/numpy):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/stickers/sharekeep/prepare_sharekeep.py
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

ART = ROOT / "art" / "stickers" / "sharekeep"
MASTERS = ART / "masters"
REVIEW = ART / "review"
OUT = ROOT / "static" / "stickers" / "sharekeep"

NAMES = ["two-kids-toy", "split-snack", "pass-ball", "hug-teddy", "own-cup", "private-box"]
MODEL = "flux2-klein-4b-bf16"


def main() -> int:
    missing = [name for name in NAMES if not (MASTERS / f"{name}.png").exists()]
    if missing:
        raise SystemExit(f"missing sharekeep masters in {MASTERS}: {missing}")
    images = {}
    labels = {}
    entries = {}
    for index, name in enumerate(NAMES):
        meta = read_meta(MASTERS, name)
        src = MASTERS / f"{name}.png"
        dst = OUT / f"{name}.webp"
        im = leaf_webp(src, dst)
        art_key = f"batch.share-keep.{name}"
        images[name] = im
        labels[name] = art_key
        entries[name] = {
            "artKey": art_key,
            "master": rel(src),
            "metadata": rel(MASTERS / f"{name}.json"),
            "web": rel(dst),
            "seed": meta.get("seed", 22101 + index),
            "model": meta.get("model", MODEL),
            "imageId": meta.get("image_id"),
            "derived": None,
            "kind": "leaf",
            "size": list(im.size),
            "bytes": dst.stat().st_size,
            "status": "pending",
        }
        print(f"wrote {rel(dst)} {im.size} {dst.stat().st_size} bytes")
    sheet = build_contact_sheet(images, labels, REVIEW / "contact-sheet.png", cols=3, cell=210)
    print(f"wrote {rel(sheet)}")
    write_json(
        ART / "sources.json",
        {
            "batch": "sharekeep",
            "title": "Share or keep scenes (batch.share-keep.* art keys)",
            "style": "A — Realistic 3D film (locked in issues/redesign/03-sticker-style-pilot.md)",
            "generator": "qwen-image-studio MCP (http://192.168.1.10:4173/mcp), flux2-klein-4b-bf16, 768x768, 4 steps, seeds 22101-22106",
            "note": "Realistic die-cut scene stickers for Share or keep (Kindness baskets): 6 batch.share-keep.* keys (two-kids-toy, split-snack, pass-ball, hug-teddy, own-cup, private-box). Pending approval in the iteration round.",
            "approved": None,
            "status": "pending",
            "stickers": entries,
        },
    )
    print("wrote art/stickers/sharekeep/sources.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
