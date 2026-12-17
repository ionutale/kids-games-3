"""Generate the 30 shared `shape.*` sticker masters (locked Realistic 3D film
style) through the qwen-image-studio MCP service.

6 colors x 5 shapes = 30 masters under `art/stickers/shapes/masters/`, named
`<color>-<shape>.png` with the raw service metadata JSON beside each master.
Seeds 15101-15130 in color-major, shape-minor order.

Run (stdlib only):
  python3 scripts/stickers/shapes/generate_shapes.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from mcp_client import STYLE, write_master  # noqa: E402

ROOT = HERE.parents[2]
OUT = ROOT / "art" / "stickers" / "shapes" / "masters"

COLORS = ["red", "blue", "yellow", "green", "orange", "purple"]
SHAPES = ["circle", "square", "triangle", "star", "heart"]
COLOR_WORDS = {
    "red": "true red (#e4574f)",
    "blue": "sky blue (#5aa9e6)",
    "yellow": "bright warm yellow (#f2c230)",
    "green": "fresh green (#5da85f)",
    "orange": "warm orange (#ef8c3b)",
    "purple": "soft purple (#9b7ed9)",
}
SHAPE_WORDS = {
    "circle": "circle",
    "square": "square with softly rounded corners",
    "triangle": "triangle with softly rounded corners",
    "star": "five-pointed star with softly rounded edges",
    "heart": "heart with softly rounded edges",
}


def prompt_for(color: str, shape: str) -> str:
    return (
        f"Sticker of a single glossy {COLOR_WORDS[color]} {SHAPE_WORDS[shape]}, "
        "a clean plain solid-color 3D geometric toy shape, smooth uniform glossy plastic "
        "surface with soft highlights and subtle shading, no leaves, no veins, no pattern, "
        "no decoration, no face, kid-friendly, centered. "
        f"{STYLE}"
    )


def main() -> int:
    failures: list[str] = []
    index = 0
    for color in COLORS:
        for shape in SHAPES:
            index += 1
            name = f"{color}-{shape}"
            seed = 15100 + index
            ok, message = write_master(
                OUT,
                name,
                prompt_for(color, shape),
                seed,
                ROOT,
                extra={"artKey": f"shape.{color}.{shape}", "color": color, "shape": shape},
            )
            print(message, flush=True)
            if not ok:
                failures.append(message)
    if failures:
        print(f"DONE WITH FAILURES ({len(failures)}): {failures}", flush=True)
        return 1
    print("DONE: 30 shape masters", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
