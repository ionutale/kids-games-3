"""Generate the 6 realistic Share or keep scene sticker masters (locked
Realistic 3D film style) through the qwen-image-studio MCP service.

New single-game stickers for the share-keep Kindness baskets redesign (round 2):
  batch.share-keep.two-kids-toy|split-snack|pass-ball|hug-teddy|own-cup|private-box
Masters live under `art/stickers/sharekeep/masters/` with raw service metadata
JSON beside each file. Seeds 22101-22106.

Run (stdlib only):
  python3 scripts/stickers/sharekeep/generate_sharekeep.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from mcp_client import STYLE, write_master  # noqa: E402

ROOT = HERE.parents[2]
OUT = ROOT / "art" / "stickers" / "sharekeep" / "masters"

SCENES = {
    "two-kids-toy": "two happy young children sitting on a soft rug sharing one wooden toy train, a girl and a boy taking turns pushing it along a little wooden track, warm cozy playroom",
    "split-snack": "two happy young children breaking a big chocolate chip cookie in half to share at a small wooden table, a glass of milk nearby, bright cheerful kitchen",
    "pass-ball": "two happy young children rolling a colorful striped play ball back and forth to each other on sunny green grass, playful poses, gentle smiles",
    "hug-teddy": "one young child hugging a soft fluffy brown teddy bear tightly with eyes closed and a big happy smile, waist-up, isolated subjects only on a plain flat background, no room interior, no furniture, no shelves",
    "own-cup": "one young child proudly holding their own cute blue sippy cup with both hands, waist-up, isolated subject only on a plain flat background, no room interior, no kitchen cabinets, no furniture, warm smile",
    "private-box": "one young child holding a small wooden treasure box with a little heart carved on the lid, keeping special treasures safe, cozy bedroom",
}
SEEDS = {
    "two-kids-toy": 22101,
    "split-snack": 22102,
    "pass-ball": 22103,
    "hug-teddy": 22104,
    "own-cup": 22105,
    "private-box": 22106,
}


def prompt_for(subject: str) -> str:
    return f"Sticker of {subject}, kid-friendly, centered. {STYLE}"


def main() -> int:
    failures: list[str] = []
    items = [(name, f"batch.share-keep.{name}", subject) for name, subject in SCENES.items()]
    for name, art_key, subject in items:
        ok, message = write_master(
            OUT,
            name,
            prompt_for(subject),
            SEEDS[name],
            ROOT,
            extra={"artKey": art_key, "subject": subject},
        )
        print(message, flush=True)
        if not ok:
            failures.append(message)
    if failures:
        print(f"DONE WITH FAILURES ({len(failures)}): {failures}", flush=True)
        return 1
    print(f"DONE: {len(items)} share-keep scene masters", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
