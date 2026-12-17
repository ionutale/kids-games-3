"""Compose full `face.<emotion>` stickers from the approved Feelings pilot parts.

The pilot ships `base-head.webp` plus pixel-aligned `face-eyes-<emotion>.webp`
and `face-mouth-<emotion>.webp` overlays on one 519x667 grid. Compose them into
one transparent sticker per `face.<emotion>` art key:

  static/stickers/feelings/face-<emotion>.webp   composed web asset
  art/stickers/feelings/composites/face-<emotion>.png  transparent PNG master
  art/stickers/feelings/faces.json                manifest supplement

The existing `art/stickers/feelings/sources.json` stays untouched.

Run from the repo root (needs PIL):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/stickers/feelings/compose_faces.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
ART = ROOT / "art" / "stickers" / "feelings"
COMPOSITES = ART / "composites"
OUT = ROOT / "static" / "stickers" / "feelings"

EMOTIONS = ["happy", "sad", "angry", "scared", "surprised", "tired"]


def main() -> int:
    base_path = OUT / "base-head.webp"
    if not base_path.exists():
        raise SystemExit(f"missing {base_path}")
    COMPOSITES.mkdir(parents=True, exist_ok=True)
    entries = {}
    for emotion in EMOTIONS:
        base = Image.open(base_path).convert("RGBA")
        eyes = Image.open(OUT / f"face-eyes-{emotion}.webp").convert("RGBA")
        mouth = Image.open(OUT / f"face-mouth-{emotion}.webp").convert("RGBA")
        if eyes.size != base.size or mouth.size != base.size:
            raise SystemExit(
                f"face parts for {emotion} must match base head grid {base.size}: "
                f"eyes={eyes.size} mouth={mouth.size}"
            )
        face = base.copy()
        face.alpha_composite(eyes)
        face.alpha_composite(mouth)
        web = OUT / f"face-{emotion}.webp"
        png = COMPOSITES / f"face-{emotion}.png"
        face.save(web, format="WEBP", quality=88, method=6)
        face.save(png, format="PNG", compress_level=9)
        entries[f"face-{emotion}"] = {
            "artKey": f"face.{emotion}",
            "master": str(png.relative_to(ROOT)),
            "web": str(web.relative_to(ROOT)),
            "derivedFrom": [
                "static/stickers/feelings/base-head.webp",
                f"static/stickers/feelings/face-eyes-{emotion}.webp",
                f"static/stickers/feelings/face-mouth-{emotion}.webp",
            ],
            "derived": "composite of approved base-head + eyes + mouth overlays",
            "transparent": True,
            "size": list(face.size),
            "bytes": web.stat().st_size,
            "status": "approved",
        }
        print(f"wrote {web.relative_to(ROOT)} {face.size} {web.stat().st_size} bytes")
    manifest = {
        "batch": "feelings-faces",
        "title": "Full face.* composites from the approved Feelings pilot parts",
        "style": "A — Realistic 3D film (locked in issues/redesign/03-sticker-style-pilot.md)",
        "generator": "Deterministic PIL composite of approved Feelings pilot assets (no image model call)",
        "note": "Derived from the 13 approved masters in art/stickers/feelings/masters/; existing sources.json and builder-part assets are unchanged.",
        "approved": "Derived from the 2026-12-14 approved Feelings pilot assets",
        "stickers": entries,
    }
    (ART / "faces.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("wrote art/stickers/feelings/faces.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
