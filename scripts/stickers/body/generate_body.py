"""Generate the realistic `body.figure` kid sticker master (locked Realistic 3D
film style) through the qwen-image-studio MCP service.

One centered full-body friendly child standing facing forward with every body
part (head, eyes, nose, mouth, ears, arms, hands, legs, feet, tummy) clearly
visible, arms slightly out and legs slightly apart, on a flat warm cream
background with a thick white die-cut sticker border. Master lives under
`art/stickers/body/masters/figure.png` with raw service metadata JSON beside
it. Seed 18101.

Run (stdlib only):
  python3 scripts/stickers/body/generate_body.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from mcp_client import write_master  # noqa: E402

ROOT = HERE.parents[2]
OUT = ROOT / "art" / "stickers" / "body" / "masters"

PROMPT = (
    "A single cute full-body realistic 3D animated-film child standing facing forward, "
    "head to shoes fully visible and centered, arms relaxed slightly out to the sides with both "
    "hands visible and open, legs slightly apart with both feet and sneakers visible, wearing a "
    "plain sunny-yellow short-sleeve t-shirt and teal shorts, natural warm skin, big friendly "
    "expressive eyes, small nose, happy open smiling mouth, both ears clearly visible, short brown "
    "hair that does not cover the ears. Kid-friendly, full-body composition with generous margin. "
    "Style: realistic 3D animated-film still — studio 3D render with realistic materials and "
    "textures, soft cinematic studio lighting, shallow depth of field, high detail, photorealistic "
    "surfaces. Thick white die-cut sticker border around the sticker, subtle soft drop shadow. "
    "Flat warm cream background (#FFF7EC), no text, no logos, no watermark, single sticker only."
)
SEED = 18101


def main() -> int:
    ok, message = write_master(
        OUT,
        "figure",
        PROMPT,
        SEED,
        ROOT,
        extra={"artKey": "body.figure", "subject": "full-body friendly child figure"},
        width=768,
        height=1024,
        steps=4,
    )
    print(message, flush=True)
    if not ok:
        return 1
    print("DONE: 1 body.figure master", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
