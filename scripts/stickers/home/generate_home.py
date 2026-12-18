"""Generate the 11 realistic Animal homes sticker masters (locked Realistic 3D
film style) through the qwen-image-studio MCP service.

New single-game stickers for the animal-homes Garden trails redesign:
  home.nest|water|burrow|kennel|cave|hive|cushion  (7 homes)
  homeanimal.bird|bunny|bear|bee                    (4 animals; cat/dog/fish
                                                     reuse the shared kind.* stickers)
Masters live under `art/stickers/home/masters/` with raw service metadata JSON
beside each file. Seeds 19101-19111.

Run (stdlib only):
  python3 scripts/stickers/home/generate_home.py
"""
from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from mcp_client import STYLE, write_master  # noqa: E402

ROOT = HERE.parents[2]
OUT = ROOT / "art" / "stickers" / "home" / "masters"

HOMES = {
    "nest": "a cozy woven bird's nest made of twigs and soft green moss, with two small pale speckled eggs nestled inside",
    "water": "a small round clear blue garden pond with gentle ripples, one green lily pad with a tiny white water lily and smooth pebbles along the edge",
    "burrow": "a cozy rabbit burrow entrance, a rounded grassy earth mound with a dark arched tunnel opening, fresh green grass and a few tiny white wildflowers",
    "kennel": "a cute little wooden doghouse with a warm orange-red pitched roof, cream wooden plank walls and an arched dark doorway",
    "cave": "a natural rocky cave entrance, a rounded grey stone mountain with a dark arched opening and a few small mossy rocks at its base",
    "hive": "a traditional golden straw beehive skep with stacked rounded coils, a small dark arched entrance hole and one tiny honey drip",
    "cushion": "a plump soft round pink pet cushion bed, tufted centre, padded rim with a tidy piped edge",
}
ANIMALS = {
    "bird": "a small cute realistic blue songbird standing, round plump body, soft sky-blue feathers with a pale cream belly, small orange beak, bright friendly dark eyes, tiny feet",
    "bunny": "a cute realistic white bunny rabbit sitting facing forward, soft fluffy natural white fur, long upright ears with pale pink inner ears, twitchy nose, big friendly dark eyes",
    "bear": "a cute realistic warm brown bear cub sitting facing forward, soft fluffy brown fur, round ears, big friendly dark eyes, light tan muzzle with a little dark nose",
    "bee": "a cute realistic friendly honeybee hovering, fuzzy golden-yellow and black striped body, two translucent shimmering wings, big friendly dark eyes, tiny antennae",
}
SEEDS = {
    "nest": 19101,
    "water": 19102,
    "burrow": 19103,
    "kennel": 19104,
    "cave": 19105,
    "hive": 19106,
    "cushion": 19107,
    "bird": 19108,
    "bunny": 19109,
    "bear": 19110,
    "bee": 19111,
}


def prompt_for(subject: str) -> str:
    return f"Sticker of {subject}, kid-friendly, centered. {STYLE}"


def main() -> int:
    failures: list[str] = []
    items = [(name, f"home.{name}", subject) for name, subject in HOMES.items()]
    items += [(name, f"homeanimal.{name}", subject) for name, subject in ANIMALS.items()]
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
    print(f"DONE: {len(items)} home masters", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
