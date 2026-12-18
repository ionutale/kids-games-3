"""Build the web-ready `body.figure` sticker from the master in
`art/stickers/body/masters/figure.png` (realistic 3D film kid figure).

Writes:
  static/stickers/body/figure.webp        trimmed transparent die-cut sticker
  art/stickers/body/review/contact-sheet.png  checkerboard alpha review sheet
  art/stickers/body/sources.json          manifest (approved in Body parts round 2)

Run from the repo root (needs PIL/numpy):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/stickers/body/prepare_body.py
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

ART = ROOT / "art" / "stickers" / "body"
MASTERS = ART / "masters"
REVIEW = ART / "review"
OUT = ROOT / "static" / "stickers" / "body"

NAME = "figure"
MODEL = "flux2-klein-4b-bf16"


def main() -> int:
    src = MASTERS / f"{NAME}.png"
    if not src.exists():
        raise SystemExit(f"missing body master in {MASTERS}: {src}")
    meta = read_meta(MASTERS, NAME)
    dst = OUT / f"{NAME}.webp"
    im = leaf_webp(src, dst)
    print(f"wrote {rel(dst)} {im.size} {dst.stat().st_size} bytes")
    sheet = build_contact_sheet(
        {NAME: im}, {"figure": "body.figure"}, REVIEW / "contact-sheet.png", cols=1, cell=380
    )
    print(f"wrote {rel(sheet)}")
    entry = {
        "artKey": "body.figure",
        "master": rel(src),
        "metadata": rel(MASTERS / f"{NAME}.json"),
        "web": rel(dst),
        "seed": meta.get("seed", 18101),
        "model": meta.get("model", MODEL),
        "imageId": meta.get("image_id"),
        "derived": None,
        "kind": "leaf",
        "size": list(im.size),
        "bytes": dst.stat().st_size,
        "status": "approved",
    }
    write_json(
        ART / "sources.json",
        {
            "batch": "body",
            "title": "Body parts figure (shared body.figure art key)",
            "style": "A — Realistic 3D film (locked in issues/redesign/03-sticker-style-pilot.md)",
            "generator": "qwen-image-studio MCP (http://192.168.1.10:4173/mcp), flux2-klein-4b-bf16, 768x1024, 4 steps, seed 18101",
            "note": "Realistic 3D film kid figure die-cut sticker (transparent cutout) for the Body parts check-up poster. Approved with the Sunlit clinic poster fold (2026-12-18).",
            "approved": "2026-12-18 — Body parts round 2 (Sunlit clinic poster) chosen by user; realistic body.figure kid sticker reviewed and folded into the web game",
            "status": "approved",
            "stickers": {NAME: entry},
        },
    )
    print("wrote art/stickers/body/sources.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
