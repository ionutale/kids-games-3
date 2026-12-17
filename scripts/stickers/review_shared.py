"""Build the combined shared review contact sheet from the top-level sticker
index (`art/stickers/sources.json`): every generated/derived sticker on a
checkerboard alpha background with its art key label.

Writes `art/stickers/review/contact-sheet.png`.

Run from the repo root (needs PIL/numpy):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/stickers/review_shared.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from prepare_common import ROOT, build_contact_sheet, rel  # noqa: E402

INDEX = ROOT / "art" / "stickers" / "sources.json"
OUT = ROOT / "art" / "stickers" / "review" / "contact-sheet.png"

BATCH_ORDER = ["shapes", "kind", "weather", "derived", "fruits", "feelings-faces", "opposites"]


def main() -> int:
    index = json.loads(INDEX.read_text(encoding="utf-8"))
    entries = index["stickers"]
    keys = sorted(
        entries,
        key=lambda key: (BATCH_ORDER.index(entries[key]["batch"]) if entries[key]["batch"] in BATCH_ORDER else 99, key),
    )
    images = {}
    labels = {}
    for i, key in enumerate(keys):
        entry = entries[key]
        im = Image.open(ROOT / entry["web"]).convert("RGBA")
        name = f"{i:03d}"
        images[name] = im
        labels[name] = key
    sheet = build_contact_sheet(images, labels, OUT, cols=8, cell=132, row_label=20)
    print(f"wrote {rel(sheet)} ({len(keys)} entries)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
