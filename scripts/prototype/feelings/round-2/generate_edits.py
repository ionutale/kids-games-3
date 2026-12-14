"""THROWAWAY PROTOTYPE: use FLUX.2 Klein EDIT mode on the blank bunny head so
the generated eyes and mouths stay pixel-aligned with one consistent head.
This removes the seams / double-nose look from overlaying separately generated
fur patches.

Edits raw/head.png with 6 prompts (3 eye sets, 3 mouths) and writes
raw/edit-<slot>-<emotion>.png.

Run (from the prototype worktree):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/prototype/feelings/round-2/generate_edits.py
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
OUT = ROOT / "static" / "prototype" / "feelings" / "round-2" / "raw"
REF = OUT / "head.png"

KEEP = (
    "Keep the exact same white bunny head, ears, rosy cheeks, nose, white fur and white "
    "die-cut sticker border, same size, same pose and position."
)
STYLE = (
    "Realistic 3D animated-film still, soft natural white fur, realistic materials, soft "
    "studio lighting. Flat warm cream background (#FFF7EC), no text, no logos, no watermark."
)

EYE_EDITS = {
    "eyes-happy": "happy closed smiling eyes curved upward, with soft little lashes",
    "eyes-sad": "sad droopy eyebrows with big glossy round eyes and small blue tears",
    "eyes-angry": "angry angled eyebrows with narrowed stern eyes",
}
MOUTH_EDITS = {
    "mouth-happy": "a happy open smiling mouth with a little pink tongue",
    "mouth-sad": "a sad downturned closed mouth",
    "mouth-angry": "an angry frowning mouth",
}

JOBS = []
for offset, (name, desc) in enumerate(EYE_EDITS.items()):
    JOBS.append(
        (
            name,
            (
                f"Edit the bunny sticker: add {desc} placed where the eyes go on the face, "
                f"and keep the mouth blank. {KEEP} {STYLE}"
            ),
            12101 + offset,
        )
    )
for offset, (name, desc) in enumerate(MOUTH_EDITS.items()):
    JOBS.append(
        (
            name,
            (
                f"Edit the bunny sticker: add {desc} placed below the nose, and keep the "
                f"eyes blank. {KEEP} {STYLE}"
            ),
            12201 + offset,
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
    if not REF.exists():
        raise SystemExit(f"missing reference head image: {REF}")
    studio_engine, studio_generation, studio_history, studio_state = load_studio()
    history_dir = Path(tempfile.mkdtemp(prefix="lumi-feelings-edits-history-"))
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
    for name, prompt, seed in JOBS:
        path = OUT / f"edit-{name}.png"
        if path.exists() and path.stat().st_size > 1000 and os.environ.get("FORCE") != "1":
            log(f"skip existing edit-{name}.png")
            continue
        for attempt in range(1, 3):
            try:
                log(f"editing {name} (seed {seed}, attempt {attempt})")
                req = studio_generation.build_request(
                    prompt,
                    width=768,
                    height=768,
                    steps=4,
                    guidance=1.0,
                    seed=seed + (attempt - 1) * 100,
                    count=1,
                    mode="edit",
                    image_paths=[str(REF)],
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
    log(f"DONE: {len(JOBS)} face edits")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
