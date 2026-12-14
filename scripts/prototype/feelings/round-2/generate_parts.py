"""THROWAWAY PROTOTYPE: generate Face builder sticker parts in the locked
Realistic 3D film style (style A from the sticker style pilot, round 2).

Generates a blank bunny head + a sheet of 3 eye pairs + a sheet of 3 mouths,
saves them in static/prototype/feelings/round-2/ and commits them on the
throwaway prototype branch.

Run (from the prototype worktree):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/prototype/feelings/round-2/generate_parts.py
"""
from __future__ import annotations

import os
import sys
import tempfile
import time
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
STUDIO = Path(
    os.environ.get(
        "FLUX_STUDIO", "/Users/ionutale/developer-playground/flux2-klein-mlx-studio"
    )
)
OUT = ROOT / "static" / "prototype" / "feelings" / "round-2"

STYLE_A = (
    "Style: realistic 3D animated-film still — studio 3D render with realistic "
    "materials and textures, soft cinematic studio lighting, shallow depth of "
    "field, high detail, photorealistic surfaces. Thick white die-cut sticker "
    "border around the sticker, subtle soft drop shadow."
)
HAIR = "soft natural white fur"
TAIL = (
    " Flat warm cream background (#FFF7EC), no text, no logos, no watermark, "
    "single sticker only."
)

PROMPTS = {
    "head": (
        "A realistic cute white bunny head sticker with soft natural white fur, pink inner "
        "ears and rosy cheeks, just the head, kid-friendly, centered. The face is a smooth "
        "blank patch of white fur with NO eyes and NO mouth, an empty face waiting for "
        "stickers. " + STYLE_A + TAIL
    ),
    "eyes": (
        "A sticker sheet on a flat warm cream background (#FFF7EC), no text: three separate "
        "realistic 3D pairs of white bunny eyes as die-cut stickers, evenly spaced in one row, "
        "each on a small patch of soft natural white fur. Left: happy eyes — closed smiling "
        "happy eyes curved upward. Middle: sad eyes — droopy sad eyebrows, big round glossy "
        "eyes, a small blue tear under one eye. Right: angry eyes — angled angry eyebrows, "
        "narrowed stern eyes. Each is a separate cute die-cut sticker with a white border and "
        "subtle soft drop shadow. " + STYLE_A.replace("around the sticker", "around each sticker")
        + " No text, no logos, no watermark."
    ),
    "mouths": (
        "A sticker sheet on a flat warm cream background (#FFF7EC), no text: three separate "
        "realistic 3D white bunny mouths as die-cut stickers, evenly spaced in one row, each "
        "on a small patch of soft natural white fur. Left: happy open smiling mouth with a "
        "little pink tongue. Middle: sad downturned closed mouth. Right: angry frowning "
        "mouth. Each is a separate cute die-cut sticker with a white border and subtle soft "
        "drop shadow. " + STYLE_A.replace("around the sticker", "around each sticker")
        + " No text, no logos, no watermark."
    ),
}

# name, width, height, seed
JOBS = [
    ("head", 768, 768, 11101),
    ("eyes", 1216, 768, 11102),
    ("mouths", 1216, 768, 11103),
]


def log(message: str) -> None:
    print(f"[{datetime.now().strftime('%H:%M:%S')}] {message}", flush=True)


def load_studio():
    sys.path.insert(0, str(STUDIO))
    os.chdir(STUDIO)
    import engine as studio_engine
    import generation as studio_generation
    import history as studio_history
    import state as studio_state

    return studio_engine, studio_generation, studio_history, studio_state


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    studio_engine, studio_generation, studio_history, studio_state = load_studio()
    history_dir = Path(tempfile.mkdtemp(prefix="lumi-feelings-parts-history-"))
    engine = studio_engine.ImageEngine()
    engine.quantization = "bf16"
    settings = studio_state.AppSettings(
        output_dir=str(OUT), steps=4, live_preview=False, timeout=3600
    )
    ctx = studio_state.AppContext(
        engine=engine,
        history=studio_history.GenerationHistory(str(history_dir)),
        settings=settings,
    )

    failures: list[str] = []
    for name, width, height, seed in JOBS:
        path = OUT / f"{name}.png"
        if path.exists() and path.stat().st_size > 1000 and os.environ.get("FORCE") != "1":
            log(f"skip existing {name}.png")
            continue
        for attempt in range(1, 3):
            try:
                log(f"generating {name}.png ({width}x{height}, seed {seed}, attempt {attempt})")
                req = studio_generation.build_request(
                    PROMPTS[name],
                    width=width,
                    height=height,
                    steps=4,
                    guidance=1.0,
                    seed=seed + (attempt - 1) * 100,
                    count=1,
                )
                results = studio_generation.run_request(ctx, req)
                if not results:
                    raise RuntimeError("no image returned")
                results[0].save(str(path), export_json_metadata=False, overwrite=True)
                log(f"wrote {path} ({path.stat().st_size} bytes)")
                break
            except Exception as error:  # noqa: BLE001
                log(f"FAILED {name} attempt {attempt}: {error!r}")
                if attempt == 2:
                    failures.append(f"{name}: {error!r}")
                time.sleep(5)

    if failures:
        log(f"DONE WITH FAILURES: {failures}")
        return 1
    log("DONE: face builder parts")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
