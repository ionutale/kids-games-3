"""Build the web-ready shared `kind.*` stickers from the masters in
`art/stickers/kind/masters/` (apple, ball, cat, dog, fish).

Writes:
  static/stickers/kind/<name>.webp
  art/stickers/kind/review/contact-sheet.png
  art/stickers/kind/sources.json

Run from the repo root (needs PIL/numpy):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/stickers/kind/prepare_kind.py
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

ART = ROOT / "art" / "stickers" / "kind"
MASTERS = ART / "masters"
REVIEW = ART / "review"
OUT = ROOT / "static" / "stickers" / "kind"

NAMES = ["apple", "ball", "cat", "dog", "fish"]
MODEL = "flux2-klein-4b-bf16"


def main() -> int:
    missing = [name for name in NAMES if not (MASTERS / f"{name}.png").exists()]
    if missing:
        raise SystemExit(f"missing kind masters in {MASTERS}: {missing}")
    images = {}
    labels = {}
    entries = {}
    for index, name in enumerate(NAMES):
        meta = read_meta(MASTERS, name)
        src = MASTERS / f"{name}.png"
        dst = OUT / f"{name}.webp"
        im = leaf_webp(src, dst)
        art_key = f"kind.{name}"
        images[name] = im
        labels[name] = art_key
        entries[name] = {
            "artKey": art_key,
            "master": rel(src),
            "metadata": rel(MASTERS / f"{name}.json"),
            "web": rel(dst),
            "seed": meta.get("seed", 15201 + index),
            "model": meta.get("model", MODEL),
            "imageId": meta.get("image_id"),
            "derived": None,
            "size": list(im.size),
            "bytes": dst.stat().st_size,
            "status": "pending",
        }
        print(f"wrote {rel(dst)} {im.size} {dst.stat().st_size} bytes")
    sheet = build_contact_sheet(images, labels, REVIEW / "contact-sheet.png", cols=5, cell=190)
    print(f"wrote {rel(sheet)}")
    write_json(
        ART / "sources.json",
        {
            "batch": "kind",
            "title": "Kind subjects (shared kind.* art keys)",
            "style": "A — Realistic 3D film (locked in issues/redesign/03-sticker-style-pilot.md)",
            "generator": "qwen-image-studio MCP (http://192.168.1.10:4173/mcp), flux2-klein-4b-bf16, 768x768, 4 steps, seeds 15201-15205",
            "note": "Shared kind.apple|ball|cat|dog|fish keys used by sort-kind, word-or-picture and sound games. Pending shared-batch approval; single-game kind.* keys stay legacy until their game tickets.",
            "approved": None,
            "status": "pending",
            "stickers": entries,
        },
    )
    print("wrote art/stickers/kind/sources.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
