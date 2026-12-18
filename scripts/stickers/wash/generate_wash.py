"""Generate the 6 realistic Wash your hands sticker masters (locked Realistic 3D
film style) through the qwen-image-studio MCP service.

New single-game stickers for the wash-hands Sudsy sink redesign (round 2):
  wash.step.wet|soap|rub|fingers|rinse|dry  (6 hand-washing step stickers)
Masters live under `art/stickers/wash/masters/` with raw service metadata JSON
beside each file. Seeds 21101-21106.

Run (stdlib only):
  python3 scripts/stickers/wash/generate_wash.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from mcp_client import STYLE, write_master  # noqa: E402

ROOT = HERE.parents[2]
OUT = ROOT / "art" / "stickers" / "wash" / "masters"

STEPS = {
    "wet": "a shiny chrome bathroom faucet with a gentle clear blue stream of water pouring down from the spout and a few sparkling water droplets splashing at the bottom",
    "soap": "a plump rounded golden-yellow bar of soap with creamy white foam and a cluster of glossy soap bubbles around it",
    "rub": "two small chubby child hands pressed palm to palm rubbing together, covered in thick fluffy white soap lather with a few floating soap bubbles",
    "fingers": "two small chubby child hands with fingers interlaced, washing between the fingers, soft white soap lather and tiny floating bubbles around them",
    "rinse": "two small chubby child hands held under a gentle shower of clear blue water, rinsing away white soap bubbles with sparkling droplets",
    "dry": "a fluffy folded pastel peach-pink cotton hand towel with a soft white stripe and a few gentle fluff puffs of cotton",
}
SEEDS = {
    "wet": 21101,
    "soap": 21102,
    "rub": 21103,
    "fingers": 21104,
    "rinse": 21105,
    "dry": 21106,
}


def prompt_for(subject: str) -> str:
    return f"Sticker of {subject}, kid-friendly, centered. {STYLE}"


def main() -> int:
    failures: list[str] = []
    items = [(name, f"wash.step.{name}", subject) for name, subject in STEPS.items()]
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
    print(f"DONE: {len(items)} wash step masters", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
