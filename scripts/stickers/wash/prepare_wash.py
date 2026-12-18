"""Build the web-ready Wash your hands step stickers from the masters in
`art/stickers/wash/masters/` (6 `wash.step.*` step stickers: wet, soap, rub,
fingers, rinse, dry).

Writes:
  static/stickers/wash/step-<name>.webp         trimmed transparent die-cut stickers
  art/stickers/wash/review/contact-sheet.png    checkerboard alpha review sheet
  art/stickers/wash/sources.json                manifest (approved with the Sunny morning sink fold)

Run from the repo root (needs PIL/numpy):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/stickers/wash/prepare_wash.py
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

ART = ROOT / "art" / "stickers" / "wash"
MASTERS = ART / "masters"
REVIEW = ART / "review"
OUT = ROOT / "static" / "stickers" / "wash"

NAMES = ["wet", "soap", "rub", "fingers", "rinse", "dry"]
MODEL = "flux2-klein-4b-bf16"


def main() -> int:
    missing = [name for name in NAMES if not (MASTERS / f"{name}.png").exists()]
    if missing:
        raise SystemExit(f"missing wash masters in {MASTERS}: {missing}")
    images = {}
    labels = {}
    entries = {}
    for index, name in enumerate(NAMES):
        meta = read_meta(MASTERS, name)
        src = MASTERS / f"{name}.png"
        dst = OUT / f"step-{name}.webp"
        im = leaf_webp(src, dst)
        art_key = f"wash.step.{name}"
        images[name] = im
        labels[name] = art_key
        entries[name] = {
            "artKey": art_key,
            "master": rel(src),
            "metadata": rel(MASTERS / f"{name}.json"),
            "web": rel(dst),
            "seed": meta.get("seed", 21101 + index),
            "model": meta.get("model", MODEL),
            "imageId": meta.get("image_id"),
            "derived": None,
            "kind": "leaf",
            "size": list(im.size),
            "bytes": dst.stat().st_size,
            "status": "approved",
        }
        print(f"wrote {rel(dst)} {im.size} {dst.stat().st_size} bytes")
    sheet = build_contact_sheet(images, labels, REVIEW / "contact-sheet.png", cols=3, cell=210)
    print(f"wrote {rel(sheet)}")
    write_json(
        ART / "sources.json",
        {
            "batch": "wash",
            "title": "Wash your hands steps (wash.step.* art keys)",
            "style": "A — Realistic 3D film (locked in issues/redesign/03-sticker-style-pilot.md)",
            "generator": "qwen-image-studio MCP (http://192.168.1.10:4173/mcp), flux2-klein-4b-bf16, 768x768, 4 steps, seeds 21101-21106",
            "note": "Realistic die-cut step stickers for Wash your hands (Sunny morning sink): 6 wash.step.* keys (wet, soap, rub, fingers, rinse, dry). Approved with the Sunny morning sink fold (2026-12-18).",
            "approved": "2026-12-18 — Wash your hands round 2 (Sunny morning sink) chosen by user; realistic wash.step.* stickers reviewed and folded into the web game",
            "status": "approved",
            "stickers": entries,
        },
    )
    print("wrote art/stickers/wash/sources.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
