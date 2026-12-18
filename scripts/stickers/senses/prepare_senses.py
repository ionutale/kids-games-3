"""Build the web-ready Five senses cue stickers from the masters in
`art/stickers/senses/masters/` (rainbow, book, drum, bell, flower, cookie, ice, soft).

Writes:
  static/stickers/senses/<name>.webp             trimmed transparent die-cut stickers
  art/stickers/senses/review/contact-sheet.png   checkerboard alpha review sheet
  art/stickers/senses/sources.json               manifest (approved with the Golden playroom fold)

Run from the repo root (needs PIL/numpy):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/stickers/senses/prepare_senses.py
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

ART = ROOT / "art" / "stickers" / "senses"
MASTERS = ART / "masters"
REVIEW = ART / "review"
OUT = ROOT / "static" / "stickers" / "senses"

NAMES = ["rainbow", "book", "drum", "bell", "flower", "cookie", "ice", "soft"]
MODEL = "flux2-klein-4b-bf16"


def main() -> int:
    missing = [name for name in NAMES if not (MASTERS / f"{name}.png").exists()]
    if missing:
        raise SystemExit(f"missing senses masters in {MASTERS}: {missing}")
    images = {}
    labels = {}
    entries = {}
    for index, name in enumerate(NAMES):
        meta = read_meta(MASTERS, name)
        src = MASTERS / f"{name}.png"
        dst = OUT / f"{name}.webp"
        im = leaf_webp(src, dst)
        art_key = f"senses.{name}"
        images[name] = im
        labels[name] = art_key
        entries[name] = {
            "artKey": art_key,
            "master": rel(src),
            "metadata": rel(MASTERS / f"{name}.json"),
            "web": rel(dst),
            "seed": meta.get("seed", 20101 + index),
            "model": meta.get("model", MODEL),
            "imageId": meta.get("image_id"),
            "derived": None,
            "kind": "leaf",
            "size": list(im.size),
            "bytes": dst.stat().st_size,
            "status": "approved",
        }
        print(f"wrote {rel(dst)} {im.size} {dst.stat().st_size} bytes")
    sheet = build_contact_sheet(images, labels, REVIEW / "contact-sheet.png", cols=4, cell=190)
    print(f"wrote {rel(sheet)}")
    write_json(
        ART / "sources.json",
        {
            "batch": "senses",
            "title": "Five senses cues (senses.* art keys)",
            "style": "A — Realistic 3D film (locked in issues/redesign/03-sticker-style-pilot.md)",
            "generator": "qwen-image-studio MCP (http://192.168.1.10:4173/mcp), flux2-klein-4b-bf16, 768x768, 4 steps, seeds 20101-20108",
            "note": "Realistic die-cut cue stickers for Five senses (Golden playroom): 8 senses.* cue keys (rainbow, book, drum, bell, flower, cookie, ice, soft). Approved with the Golden playroom fold (2026-12-18).",
            "approved": "2026-12-18 — Five senses round 2 (Golden playroom) chosen by user; realistic senses.* cue stickers reviewed and folded into the web game",
            "status": "approved",
            "stickers": entries,
        },
    )
    print("wrote art/stickers/senses/sources.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
