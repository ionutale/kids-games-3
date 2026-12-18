"""Generate the 4 `season.*` scene masters (locked Realistic 3D film style)
through the qwen-image-studio MCP service.

Whole-scene square tiles (opaque, full-bleed, rounded corners) for
`season.spring`, `season.summer`, `season.autumn`, `season.winter`.
Masters live under `art/stickers/seasons/masters/` with raw service metadata
JSON beside each file. Seeds 17101-17104.

Run (stdlib only):
  python3 scripts/stickers/seasons/generate_seasons.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from mcp_client import write_master  # noqa: E402

ROOT = HERE.parents[2]
OUT = ROOT / "art" / "stickers" / "seasons" / "masters"

SCENE_STYLE = (
    "Style: realistic 3D animated-film still — studio 3D render with realistic materials and "
    "textures, soft cinematic studio lighting, shallow depth of field, high detail, "
    "photorealistic surfaces. Square full-bleed scene tile with softly rounded corners, opaque "
    "background, no sticker border, no text, no logos, no watermark."
)

COMMON = (
    "a cozy countryside meadow with one big tree on the left and a small cream cottage with a red "
    "roof on the right, a winding path in the foreground, "
)

SUBJECTS = {
    "spring": COMMON
    + "springtime: the tree covered in pink and white blossoms with fresh light-green leaves, the "
    "meadow dotted with pink, yellow and white wildflowers, soft blue sky with fluffy white clouds "
    "and gentle warm sunshine, tiny butterflies",
    "summer": COMMON
    + "midsummer: the tree full of lush deep-green leaves, tall bright-green meadow grass and "
    "white daisies, a clear vivid blue sky with a bright golden sun and a few fluffy white clouds",
    "autumn": COMMON
    + "autumn: the tree crown glowing with red, orange and golden leaves, fallen leaves scattered "
    "across the golden-brown meadow and winding path, warm low amber sunlight and a few drifting "
    "leaves in the air",
    "winter": COMMON
    + "winter: the meadow and winding path covered in deep white snow, the bare tree branches "
    "dusted with snow, the cottage roof and garden covered in snow, soft snowflakes falling from a "
    "pale blue-grey sky",
}
SEEDS = {name: 17101 + i for i, name in enumerate(SUBJECTS)}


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
            extra={"artKey": f"season.{name}", "scene": SUBJECTS[name]},
        )
        print(message, flush=True)
        if not ok:
            failures.append(message)
    if failures:
        print(f"DONE WITH FAILURES ({len(failures)}): {failures}", flush=True)
        return 1
    print("DONE: 4 season masters", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
