"""Build the web-ready Animal homes stickers from the masters in
`art/stickers/home/masters/` (7 `home.*` homes + 4 new `homeanimal.*` animals;
cat/dog/fish reuse the shared `kind.*` stickers).

Writes:
  static/stickers/home/<name>.webp             trimmed transparent die-cut stickers
  art/stickers/home/review/contact-sheet.png   checkerboard alpha review sheet
  art/stickers/home/sources.json               manifest (approved with the Golden morning garden fold)

Run from the repo root (needs PIL/numpy):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/stickers/home/prepare_home.py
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

ART = ROOT / "art" / "stickers" / "home"
MASTERS = ART / "masters"
REVIEW = ART / "review"
OUT = ROOT / "static" / "stickers" / "home"

NAMES = ["nest", "water", "burrow", "kennel", "cave", "hive", "cushion", "bird", "bunny", "bear", "bee"]
ARTS = {
    **{name: f"home.{name}" for name in NAMES[:7]},
    **{name: f"homeanimal.{name}" for name in NAMES[7:]},
}
MODEL = "flux2-klein-4b-bf16"


def main() -> int:
    missing = [name for name in NAMES if not (MASTERS / f"{name}.png").exists()]
    if missing:
        raise SystemExit(f"missing home masters in {MASTERS}: {missing}")
    images = {}
    labels = {}
    entries = {}
    for index, name in enumerate(NAMES):
        meta = read_meta(MASTERS, name)
        src = MASTERS / f"{name}.png"
        dst = OUT / f"{name}.webp"
        im = leaf_webp(src, dst)
        art_key = ARTS[name]
        images[name] = im
        labels[name] = art_key
        entries[name] = {
            "artKey": art_key,
            "master": rel(src),
            "metadata": rel(MASTERS / f"{name}.json"),
            "web": rel(dst),
            "seed": meta.get("seed", 19101 + index),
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
            "batch": "home",
            "title": "Animal homes (home.* homes + homeanimal.* animals)",
            "style": "A — Realistic 3D film (locked in issues/redesign/03-sticker-style-pilot.md)",
            "generator": "qwen-image-studio MCP (http://192.168.1.10:4173/mcp), flux2-klein-4b-bf16, 768x768, 4 steps, seeds 19101-19111",
            "note": "Realistic die-cut stickers for Animal homes (Golden morning garden): 7 home.* homes (nest, water, burrow, kennel, cave, hive, cushion) and 4 homeanimal.* animals (bird, bunny, bear, bee); shared kind.cat|dog|fish reused from the kind batch. Approved with the Golden morning garden fold (2026-12-18).",
            "approved": "2026-12-18 — Animal homes round 3 (Golden morning garden) chosen by user; realistic home.*/homeanimal.* stickers reviewed and folded into the web game",
            "status": "approved",
            "stickers": entries,
        },
    )
    print("wrote art/stickers/home/sources.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
