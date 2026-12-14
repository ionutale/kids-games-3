"""THROWAWAY PROTOTYPE: cut the generated fruit stickers off the cream
background into transparent WebP files for the round-2 prototype."""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from cutout import cutout  # noqa: E402

ROOT = HERE.parents[3]
OUT = ROOT / "static" / "prototype" / "count-fruit" / "round-2"
RAW = OUT / "raw"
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


def main() -> int:
    available = 0
    for fruit in FRUITS:
        src = RAW / f"{fruit}.png"
        if not src.exists():
            print(f"skip {fruit} (not generated yet)")
            continue
        tmp = RAW / f"{fruit}-cut.png"
        cutout(src, tmp, trim=True, mode="warm")
        im = Image.open(tmp).convert("RGBA")
        bbox = im.getbbox()
        if bbox:
            im = im.crop(bbox)
        dst = OUT / f"{fruit}.webp"
        im.save(dst, format="WEBP", quality=90, method=6)
        print(f"wrote {dst.name} {im.size}")
        available += 1
    print(f"prepared {available} fruit stickers")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
