"""Generate the 4 shared `weather.*` scene masters (locked Realistic 3D film
style) through the qwen-image-studio MCP service.

Whole-scene square tiles (opaque, full-bleed, rounded corners) for
`weather.sunny`, `weather.cloudy`, `weather.rainy`, `weather.snowy`.
Masters live under `art/stickers/weather/masters/` with raw service metadata
JSON beside each file. Seeds 15301-15304.

Run (stdlib only):
  python3 scripts/stickers/weather/generate_weather.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from mcp_client import write_master  # noqa: E402

ROOT = HERE.parents[2]
OUT = ROOT / "art" / "stickers" / "weather" / "masters"

SCENE_STYLE = (
    "Style: realistic 3D animated-film still — studio 3D render with realistic materials and "
    "textures, soft cinematic studio lighting, shallow depth of field, high detail, "
    "photorealistic surfaces. Square full-bleed scene tile with softly rounded corners, opaque "
    "background, no sticker border, no text, no logos, no watermark."
)

SUBJECTS = {
    "sunny": "a bright sunny day in a green meadow: warm golden sun shining in a clear blue sky, soft white clouds, lush grass and a leafy tree",
    "cloudy": "a cloudy day in a green meadow: soft grey-white clouds filling a pale sky, gentle diffused light over grass and a leafy tree",
    "rainy": "a rainy day in a green meadow: grey rain clouds with falling blue raindrops, wet grass and a leafy tree",
    "snowy": "a snowy day in a winter meadow: soft white snowflakes falling from pale clouds, snow-covered ground and a snow-dusted tree",
}
SEEDS = {name: 15301 + i for i, name in enumerate(SUBJECTS)}


def prompt_for(name: str) -> str:
    return (
        f"A square children's picture tile of {SUBJECTS[name]}, kid-friendly, centered composition, "
        f"no people, no text. {SCENE_STYLE}"
    )


def main() -> int:
    failures: list[str] = []
    for name in SUBJECTS:
        ok, message = write_master(
            OUT,
            name,
            prompt_for(name),
            SEEDS[name],
            ROOT,
            extra={"artKey": f"weather.{name}", "scene": SUBJECTS[name]},
        )
        print(message, flush=True)
        if not ok:
            failures.append(message)
    if failures:
        print(f"DONE WITH FAILURES ({len(failures)}): {failures}", flush=True)
        return 1
    print("DONE: 4 weather masters", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
