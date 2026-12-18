"""Generate the 8 realistic Five senses cue sticker masters (locked Realistic 3D
film style) through the qwen-image-studio MCP service.

Cue art keys for Five senses (Sense Squad redesign):
  senses.rainbow, senses.book, senses.drum, senses.bell,
  senses.flower, senses.cookie, senses.ice, senses.soft
Masters live under `art/stickers/senses/masters/` with raw service metadata
JSON beside each file. Seeds 20101-20108.

Run (stdlib only):
  python3 scripts/stickers/senses/generate_senses.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from mcp_client import STYLE, write_master  # noqa: E402

ROOT = HERE.parents[2]
OUT = ROOT / "art" / "stickers" / "senses" / "masters"

SUBJECTS = {
    "rainbow": "a bright glossy rainbow arc with soft fluffy white clouds at both ends, shiny bands of red, orange, yellow, green and blue, cheerful and glowing",
    "book": "an open colorful children's picture book with thick chunky pages, a teal cover and simple bright picture shapes like a sun, a tree and a balloon on the pages, no words",
    "drum": "a cute wooden toy drum with a bright red shell, cream drumheads, golden-yellow rims and two little wooden drumsticks resting on top",
    "bell": "a shiny golden hand bell with a warm wooden handle and a small round clapper, softly ringing",
    "flower": "a single pretty pink flower with five soft rounded petals, a sunny yellow center, a fresh green stem and two small leaves",
    "cookie": "a warm homemade chocolate chip cookie, golden brown with melty dark chocolate chips and a slightly crumbly edge",
    "ice": "a clear sparkling ice cube with cool blue highlights, frosty edges and tiny glints of light",
    "soft": "a soft fluffy pastel-pink cloud-shaped plush pillow, gentle rounded bumps, cosy and huggable",
}
SEEDS = {
    "rainbow": 20101,
    "book": 20102,
    "drum": 20103,
    "bell": 20104,
    "flower": 20105,
    "cookie": 20106,
    "ice": 20107,
    "soft": 20108,
}


def prompt_for(name: str) -> str:
    return f"Sticker of {SUBJECTS[name]}, kid-friendly, centered. {STYLE}"


def main() -> int:
    failures: list[str] = []
    for name, subject in SUBJECTS.items():
        ok, message = write_master(
            OUT,
            name,
            prompt_for(name),
            SEEDS[name],
            ROOT,
            extra={"artKey": f"senses.{name}", "subject": subject},
        )
        print(message, flush=True)
        if not ok:
            failures.append(message)
    if failures:
        print(f"DONE WITH FAILURES ({len(failures)}): {failures}", flush=True)
        return 1
    print("DONE: 8 senses masters", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
