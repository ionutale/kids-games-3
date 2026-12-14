"""Generate the Feelings faces sticker masters with the local FLUX.2 Klein studio.

Locked style: A — Realistic 3D film (see issues/redesign/03-sticker-style-pilot.md).
Writes the blank bunny head + 12 edit-mode faces (3 eye sets and 3 mouths per
emotion, every edit made on the SAME head so overlays stay pixel-aligned) to
`art/stickers/feelings/masters/`.

Run from the repo root:
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/stickers/feelings/generate_masters.py
"""
from __future__ import annotations

import os
import sys
import tempfile
import time
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
STUDIO = Path(
    os.environ.get("FLUX_STUDIO", "/Users/ionutale/developer-playground/flux2-klein-mlx-studio")
)
OUT = ROOT / "art" / "stickers" / "feelings" / "masters"
REF = OUT / "head.png"

HEAD_PROMPT = (
    "A realistic cute white bunny head sticker with soft natural white fur, pink inner ears and "
    "rosy cheeks, just the head, kid-friendly, centered. The face is a smooth blank patch of "
    "white fur with NO eyes and NO mouth, an empty face waiting for stickers. Style: realistic 3D "
    "animated-film still — studio 3D render with realistic materials and textures, soft cinematic "
    "studio lighting, shallow depth of field, high detail, photorealistic surfaces. Thick white "
    "die-cut sticker border around the sticker, subtle soft drop shadow. Flat warm cream "
    "background (#FFF7EC), no text, no logos, no watermark, single sticker only."
)

KEEP = (
    "Keep the exact same white bunny head, ears, rosy cheeks, nose, white fur and white "
    "die-cut sticker border, same size, same pose and position."
)
EDIT_STYLE = (
    "Realistic 3D animated-film still, soft natural white fur, realistic materials, soft "
    "studio lighting. Flat warm cream background (#FFF7EC), no text, no logos, no watermark."
)

EYE_EDITS = {
    "eyes-scared": "scared wide eyes with worried raised eyebrows and a nervous look",
    "eyes-sad": "sad droopy eyebrows with big glossy round eyes and small blue tears",
    "eyes-angry": "angry angled eyebrows with narrowed stern eyes",
    "eyes-surprised": "surprised wide-open round eyes with raised high eyebrows and small round pupils",
    "eyes-tired": "tired sleepy half-closed droopy eyes with heavy eyelids",
}
MOUTH_EDITS = {
    "mouth-happy": "a happy open smiling mouth with a little pink tongue",
    "mouth-sad": "a sad downturned closed mouth",
    "mouth-angry": "an angry frowning mouth",
    "mouth-scared": "a small scared open gasping mouth with corners pulled down",
    "mouth-surprised": "a surprised small round open O-shaped mouth",
    "mouth-tired": "a tired sleepy small relaxed closed mouth, corners slightly down",
}
SEEDS = {
    "eyes-happy": 12101,
    "eyes-sad": 12102,
    "eyes-angry": 12103,
    "mouth-happy": 12201,
    "mouth-sad": 12202,
    "mouth-angry": 12203,
    "eyes-scared": 12301,
    "eyes-surprised": 12302,
    "eyes-tired": 12303,
    "mouth-scared": 12304,
    "mouth-surprised": 12305,
    "mouth-tired": 12306,
}

# The happy-eyes master was first generated as a quick edit test with this prompt.
HAPPY_EYES_PROMPT = (
    "Edit the bunny sticker: give it happy closed smiling eyes curved upward. Keep the exact "
    "same white bunny head, ears, rosy cheeks, nose, white fur and white die-cut sticker border, "
    "same size and position, no mouth. Realistic 3D animated-film still, soft natural fur, "
    "studio lighting. Flat warm cream background (#FFF7EC), no text, no logos, no watermark."
)

EDIT_PROMPTS: dict[str, str] = {"eyes-happy": HAPPY_EYES_PROMPT}
for name, desc in EYE_EDITS.items():
    if name == "eyes-happy":
        continue
    EDIT_PROMPTS[name] = (
        f"Edit the bunny sticker: add {desc} placed where the eyes go on the face, and keep the "
        f"mouth blank. {KEEP} {EDIT_STYLE}"
    )
for name, desc in MOUTH_EDITS.items():
    EDIT_PROMPTS[name] = (
        f"Edit the bunny sticker: add {desc} placed below the nose, and keep the eyes blank. "
        f"{KEEP} {EDIT_STYLE}"
    )


def log(message: str) -> None:
    print(f"[{datetime.now().strftime('%H:%M:%S')}] {message}", flush=True)


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    sys.path.insert(0, str(STUDIO))
    os.chdir(STUDIO)
    import engine as studio_engine
    import generation as studio_generation
    import history as studio_history
    import state as studio_state

    history_dir = Path(tempfile.mkdtemp(prefix="lumi-feelings-masters-"))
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

    def run(path: Path, prompt: str, seed: int, mode: str) -> None:
        if path.exists() and path.stat().st_size > 1000 and os.environ.get("FORCE") != "1":
            log(f"skip existing {path.name}")
            return
        req = studio_generation.build_request(
            prompt,
            width=768,
            height=768,
            steps=4,
            guidance=1.0,
            seed=seed,
            count=1,
            mode=mode,
            image_paths=[str(REF)] if mode == "edit" else None,
        )
        results = studio_generation.run_request(ctx, req)
        if not results:
            raise RuntimeError(f"no image returned for {path.name}")
        results[0].save(str(path), export_json_metadata=False, overwrite=True)
        log(f"wrote {path.relative_to(ROOT)} ({path.stat().st_size} bytes)")

    for attempt in range(1, 3):
        try:
            run(REF, HEAD_PROMPT, 11101, "txt2img")
            break
        except Exception as error:  # noqa: BLE001
            log(f"FAILED head attempt {attempt}: {error!r}")
            if attempt == 2:
                return 1
            time.sleep(5)

    failures: list[str] = []
    for name, prompt in EDIT_PROMPTS.items():
        path = OUT / f"edit-{name}.png"
        for attempt in range(1, 3):
            try:
                run(path, prompt, SEEDS[name] + (attempt - 1) * 100, "edit")
                break
            except Exception as error:  # noqa: BLE001
                log(f"FAILED {name} attempt {attempt}: {error!r}")
                if attempt == 2:
                    failures.append(f"{name}: {error!r}")
                time.sleep(5)
    if failures:
        log(f"DONE WITH FAILURES: {failures}")
        return 1
    log("DONE: 13 masters")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
