"""Generate the 5 square jigsaw scene masters (locked Realistic 3D film style)
through the qwen-image-studio MCP service.

Masters are 1024x1024 square full-bleed scenes for the five jigsaw scenes:
sun, tree, house, boat and flower. Each matches the subject composition of the
legacy `JigsawSceneArt` vector scenes so the grid crops stay readable.

Raw PNG + service metadata JSON are written to
`art/stickers/jigsaw/masters/<scene>.{png,json}`. Seeds 16101-16105.

Run (stdlib only):
  python3 scripts/stickers/jigsaw/generate_jigsaw.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from mcp_client import MODEL, write_master  # noqa: E402

ROOT = HERE.parents[2]
OUT = ROOT / "art" / "stickers" / "jigsaw" / "masters"

SCENE_STYLE = (
    "Style: realistic 3D animated-film still — studio 3D render with realistic materials and "
    "textures, soft cinematic studio lighting, shallow depth of field, high detail, "
    "photorealistic surfaces. Square full-bleed scene, edge-to-edge composition with rich "
    "detail across the whole frame, opaque background, no border, no text, no logos, no "
    "watermark."
)

SUBJECTS = {
    "sun": (
        "A bright sunny day in a lush green meadow with rolling hills in the distance: a warm "
        "golden sun glowing in the upper right of a clear blue sky with soft white clouds, "
        "lush grass and small wildflowers across the foreground, a leafy green tree on the "
        "left hill, rich detail across the whole square frame, kid-friendly, no people, no " "text."
    ),
    "tree": (
        "A single large leafy green tree with a sturdy brown trunk standing in the center of a "
        "sunny green meadow, full rounded canopy filling the upper half, soft blue sky with "
        "white clouds behind, lush grass and small flowers in the foreground, rich detail "
        "across the whole square frame, kid-friendly, no people, no text."
    ),
    "house": (
        "A cozy storybook house with warm cream walls, a red-orange pitched roof, a brown "
        "wooden front door and blue windows, standing in the center of a green garden yard "
        "with a leafy tree at the side, clear blue sky with soft white clouds, flowers in the "
        "foreground, rich detail across the whole square frame, kid-friendly, no people, no "
        "text."
    ),
    "boat": (
        "A small wooden sailboat with a warm orange-brown hull and a white cream sail floating "
        "on clear blue water, gentle ripples around the boat, soft blue sky with white clouds "
        "above the horizon, distant green hills on the horizon, rich detail across the whole "
        "square frame, kid-friendly, no people, no text."
    ),
    "flower": (
        "A single large colorful flower with layered petals in pink, orange, yellow and purple "
        "around a golden center, green stem and leaves, growing in a lush green garden meadow "
        "with soft blurred foliage behind, rich detail across the whole square frame, "
        "kid-friendly, no people, no text."
    ),
}
SEEDS = {name: 16101 + i for i, name in enumerate(SUBJECTS)}


def prompt_for(scene: str) -> str:
    return f"{SUBJECTS[scene]} {SCENE_STYLE}"


def main() -> int:
    failures: list[str] = []
    for scene in SUBJECTS:
        ok, message = write_master(
            OUT,
            scene,
            prompt_for(scene),
            SEEDS[scene],
            ROOT,
            extra={"jigsawScene": scene, "subject": SUBJECTS[scene]},
            width=1024,
            height=1024,
        )
        print(message, flush=True)
        if not ok:
            failures.append(message)
    if failures:
        print(f"DONE WITH FAILURES ({len(failures)}): {failures}", flush=True)
        return 1
    print("DONE: 5 jigsaw scene masters", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
