"""THROWAWAY PROTOTYPE: generate isolated eye + mouth stickers for the
Face builder prototype (Realistic 3D film style).

The first sheet attempt produced whole faces, so this asks for one isolated
part per image (a tight crop of just the eyes or just the mouth on white fur).

Run (from the prototype worktree):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/prototype/feelings/round-2/generate_isolated_parts.py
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

STYLE = (
    "Style: realistic 3D animated-film still — studio 3D render with soft natural white fur, "
    "realistic materials and textures, soft cinematic studio lighting, shallow depth of field, "
    "high detail, photorealistic surfaces. Thick white die-cut sticker border around the "
    "sticker, subtle soft drop shadow. Flat warm cream background (#FFF7EC), no text, no "
    "logos, no watermark, single isolated sticker only."
)
NEG = " No nose, no mouth, no ears, no chin, no full head, no face outline."

EYES = {
    "eyes-happy": "Happy closed smiling eyes curved upward, little happy lashes",
    "eyes-sad": "Sad droopy eyebrows with big glossy round eyes and small blue tears",
    "eyes-angry": "Angry angled eyebrows with narrowed stern eyes",
}
MOUTHS = {
    "mouth-happy": "Happy open smiling mouth with a little pink tongue",
    "mouth-sad": "Sad downturned closed mouth",
    "mouth-angry": "Angry frowning mouth",
}

JOBS: list[tuple[str, str, int, int, int]] = []
for offset, (name, desc) in enumerate(EYES.items()):
    JOBS.append(
        (
            name,
            "A close-up sticker showing ONLY a pair of realistic white bunny eyes: "
            f"{desc.lower()}. Just the eyes on a small patch of soft natural white fur, tightly "
            "cropped, isolated sticker." + NEG + " " + STYLE,
            768,
            768,
            11201 + offset,
        )
    )
for offset, (name, desc) in enumerate(MOUTHS.items()):
    JOBS.append(
        (
            name,
            "A close-up sticker showing ONLY a realistic white bunny mouth: "
            f"{desc.lower()}. Just the mouth on a small patch of soft natural white fur, tightly "
            "cropped, isolated sticker. No eyes, no nose, no ears, no chin, no full head, no "
            "face outline. " + STYLE,
            768,
            768,
            11211 + offset,
        )
    )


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
    history_dir = Path(tempfile.mkdtemp(prefix="lumi-feelings-parts2-history-"))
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
    for name, prompt, width, height, seed in JOBS:
        path = OUT / f"{name}.png"
        if path.exists() and path.stat().st_size > 1000 and os.environ.get("FORCE") != "1":
            log(f"skip existing {name}.png")
            continue
        for attempt in range(1, 3):
            try:
                log(f"generating {name}.png (seed {seed}, attempt {attempt})")
                req = studio_generation.build_request(
                    prompt,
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
    log("DONE: isolated face builder parts")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
