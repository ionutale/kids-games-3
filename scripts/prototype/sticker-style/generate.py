"""THROWAWAY PROTOTYPE: generate the 3 sticker style directions locally.

Runs on the local FLUX.2-klein MLX studio's venv. It waits until the studio is
not being used by any other project, then generates 3 style sheets + 9 bunny
face stickers for the `feelings` level-1 screen, saves them into the prototype's
static folder and commits them on the throwaway prototype branch.

Run (from the prototype worktree):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/prototype/sticker-style/generate.py
"""
from __future__ import annotations

import os
import subprocess
import sys
import tempfile
import time
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
STUDIO = Path(
    os.environ.get(
        "FLUX_STUDIO", "/Users/ionutale/developer-playground/flux2-klein-mlx-studio"
    )
)
LOG = Path(
    os.environ.get(
        "LUMI_STICKER_LOG",
        "/private/var/folders/j7/sjlw7b1579j821nvs72mph5h0000gn/T/opencode/lumi-sticker-style-generation.log",
    )
)
OUT = ROOT / "static" / "prototype" / "sticker-style"
STUDIO_MARK = "flux2-klein-mlx-studio/.venv/bin/python"


def log(message: str) -> None:
    line = f"[{datetime.now().strftime('%H:%M:%S')}] {message}"
    print(line, flush=True)
    LOG.parent.mkdir(parents=True, exist_ok=True)
    with LOG.open("a", encoding="utf-8") as handle:
        handle.write(line + "\n")


def studio_users() -> list[str]:
    """Other processes still using the local FLUX studio's venv."""
    result = subprocess.run(
        ["ps", "-axo", "pid=,args="], capture_output=True, text=True, check=False
    )
    mine = {os.getpid(), os.getppid()}
    users: list[str] = []
    for line in result.stdout.splitlines():
        line = line.strip()
        if not line:
            continue
        pid_text, _, args = line.partition(" ")
        try:
            pid = int(pid_text)
        except ValueError:
            continue
        if pid in mine:
            continue
        if STUDIO_MARK in args:
            users.append(f"{pid} {args[:120]}")
    return users


def wait_for_studio() -> None:
    log("waiting for the local FLUX studio to be free...")
    while True:
        users = studio_users()
        if not users:
            # Double-check after a short pause in case a queued shell just exec'd.
            time.sleep(20)
            if not studio_users():
                log("studio is free; starting sticker generation")
                return
        else:
            log(f"studio busy: {len(users)} process(es): {users[:3]}")
        time.sleep(30)


# ── Prompts ─────────────────────────────────────────────────────────────────

STYLE_A = (
    "Style A: glossy die-cut sticker - thick white die-cut border around the sticker, "
    "subtle soft drop shadow, saturated candy colors, smooth 3D clay-like shading with "
    "bright glossy highlights, clean rounded shapes, playful toy-like finish."
)
STYLE_B = (
    "Style B: soft hand-painted gouache storybook sticker - warm muted pastel palette, "
    "visible paper grain and brush texture, gentle flat shading, soft rounded shapes, "
    "thin cream outline, subtle paper-cut shadow, cozy picture-book feel."
)
STYLE_C = (
    "Style C: bold comic-book sticker - thick dark ink outlines, flat vibrant colors, "
    "playful halftone dot shading, chunky rounded shapes, small white keyline, high "
    "contrast, energetic but friendly."
)
BUNNY = (
    "A cute round white bunny face sticker with pink inner ears and rosy cheeks, "
    "just the head, kid-friendly. Expression: "
)
EXPRESSIONS = {
    "happy": "happy - closed smiling eyes, big open smile",
    "sad": "sad - droopy eyebrows, small round eyes, a small blue tear, downturned mouth",
    "angry": "angry - angled eyebrows, round eyes, frown, puffed cheeks",
}
TAIL = " Centered, flat warm cream background (#FFF7EC), no text, no logos, no watermark, single sticker only."
SLICE = (
    "Sticker sheet on a flat warm cream background (#FFF7EC), no text. Five separate cute "
    "kid-friendly stickers with generous spacing: (1) a shiny red apple with a green leaf, "
    "(2) two small hands washing with white soap bubbles, (3) a square jigsaw-puzzle scene "
    "showing a smiling golden sun over a simple green hill, (4) a friendly blue star shape "
    "icon, (5) a small round white bunny face with pink inner ears and rosy cheeks."
)
SLICE_TAIL = " No frames, no text, no logos, no watermark, evenly spaced like a sticker sheet."

# (variant, asset, prompt, width, height, seed)
JOBS = [
    ("a", "slice", f"{SLICE} {STYLE_A}{SLICE_TAIL}", 1216, 832, 9101),
    ("b", "slice", f"{SLICE} {STYLE_B}{SLICE_TAIL}", 1216, 832, 9102),
    ("c", "slice", f"{SLICE} {STYLE_C}{SLICE_TAIL}", 1216, 832, 9103),
]
for variant_key, style in (("a", STYLE_A), ("b", STYLE_B), ("c", STYLE_C)):
    for offset, (emotion, expression) in enumerate(EXPRESSIONS.items()):
        seed = 9110 + {"a": 0, "b": 10, "c": 20}[variant_key] + offset
        JOBS.append(
            (
                variant_key,
                emotion,
                f"{BUNNY}{expression}. {style}{TAIL}",
                768,
                768,
                seed,
            )
        )


def load_studio():
    sys.path.insert(0, str(STUDIO))
    os.chdir(STUDIO)  # config.py uses paths relative to the studio
    import engine as studio_engine
    import generation as studio_generation
    import history as studio_history
    import state as studio_state

    return studio_engine, studio_generation, studio_history, studio_state


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    wait_for_studio()

    studio_engine, studio_generation, studio_history, studio_state = load_studio()
    history_dir = Path(tempfile.mkdtemp(prefix="lumi-sticker-history-"))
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
    for variant_key, asset, prompt, width, height, seed in JOBS:
        path = OUT / variant_key / f"{asset}.png"
        path.parent.mkdir(parents=True, exist_ok=True)
        if path.exists() and path.stat().st_size > 1000 and os.environ.get("FORCE") != "1":
            log(f"skip existing {variant_key}/{asset}.png")
            continue
        attempts = 2
        for attempt in range(1, attempts + 1):
            try:
                log(
                    f"generating {variant_key}/{asset}.png ({width}x{height}, seed {seed}, attempt {attempt})"
                )
                req = studio_generation.build_request(
                    prompt,
                    width=width,
                    height=height,
                    steps=4,
                    guidance=1.0,
                    seed=seed,
                    count=1,
                )
                results = studio_generation.run_request(ctx, req)
                if not results:
                    raise RuntimeError("no image returned")
                results[0].save(str(path), export_json_metadata=False, overwrite=True)
                log(f"wrote {path} ({path.stat().st_size} bytes)")
                break
            except Exception as error:  # noqa: BLE001 - prototype: keep going
                log(f"FAILED {variant_key}/{asset} attempt {attempt}: {error!r}")
                if attempt == attempts:
                    failures.append(f"{variant_key}/{asset}: {error!r}")
                time.sleep(5)

    # Commit the generated sticker assets on the throwaway prototype branch.
    try:
        subprocess.run(
            ["git", "-C", str(ROOT), "add", "static/prototype/sticker-style"],
            check=True,
        )
        staged = subprocess.run(
            ["git", "-C", str(ROOT), "diff", "--cached", "--quiet"],
            check=False,
        )
        if staged.returncode != 0:
            subprocess.run(
                [
                    "git",
                    "-C",
                    str(ROOT),
                    "commit",
                    "-m",
                    "prototype: generate sticker style round 1 images",
                ],
                check=True,
            )
            log("committed generated images on the prototype branch")
        else:
            log("no new images to commit")
    except Exception as error:  # noqa: BLE001
        log(f"commit failed: {error!r}")

    if failures:
        log(f"DONE WITH FAILURES ({len(failures)}): {failures}")
        return 1
    log(f"DONE: {len(JOBS)} images")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
