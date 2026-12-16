"""Generate the 5 shared `kind.*` sticker masters (locked Realistic 3D film
style) through the qwen-image-studio MCP service.

`kind.apple`, `kind.ball`, `kind.cat`, `kind.dog`, `kind.fish` are the shared
keys used by sort-kind / word-or-picture / sound games. Masters live under
`art/stickers/kind/masters/` with raw service metadata JSON beside each file.
Seeds 15201-15205.

Run (stdlib only):
  python3 scripts/stickers/kind/generate_kind.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from mcp_client import STYLE, write_master  # noqa: E402

ROOT = HERE.parents[2]
OUT = ROOT / "art" / "stickers" / "kind" / "masters"

SUBJECTS = {
    "apple": "a ripe red apple with a green leaf and a short brown stem",
    "ball": "a glossy red rubber play ball with a curved white stripe",
    "cat": "a cute realistic orange tabby kitten face, front view, soft natural fur, big friendly eyes",
    "dog": "a cute realistic golden retriever puppy face, front view, soft natural fur, big friendly eyes",
    "fish": "a cute realistic orange goldfish swimming, shiny scales and flowing fins",
}
SEEDS = {name: 15201 + i for i, name in enumerate(SUBJECTS)}


def prompt_for(name: str) -> str:
    return f"Sticker of {SUBJECTS[name]}, kid-friendly, centered. {STYLE}"


def main() -> int:
    failures: list[str] = []
    for name in SUBJECTS:
        ok, message = write_master(
            OUT,
            name,
            prompt_for(name),
            SEEDS[name],
            ROOT,
            extra={"artKey": f"kind.{name}", "subject": SUBJECTS[name]},
        )
        print(message, flush=True)
        if not ok:
            failures.append(message)
    if failures:
        print(f"DONE WITH FAILURES ({len(failures)}): {failures}", flush=True)
        return 1
    print("DONE: 5 kind masters", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
