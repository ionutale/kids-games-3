# Fruit stickers (shared `fruit.*` art keys)

Realistic die-cut fruit stickers in the locked **A — Realistic 3D film** style
(see [`issues/redesign/03-sticker-style-pilot.md`](../../../issues/redesign/03-sticker-style-pilot.md)),
generated for the redesigned **Count the fruit** (`count-fruit`) game and usable by
every other game that draws one of the ten `fruit.*` art keys.

- **Masters:** `masters/<fruit>.png` — 10 FLUX.2 Klein 4B BF16 generations
  (768×768, 4 steps, guidance 1.0, seeds 13101–13110): apple, pear, orange,
  banana, grapes, strawberry, lemon, cherry, peach, watermelon.
- **Web assets:** `static/stickers/fruits/<fruit>.webp` — transparent cut-outs
  trimmed to the white die-cut sticker (PIL + OpenCV cut-out in
  `scripts/stickers/fruits/`).
- **Review:** `review/contact-sheet.png`; approved when the user chose
  **B — Ten-frame tray** in round 2.
- **Manifest:** `sources.json` maps each `fruit.<fruit>` art key to its master
  and web asset.

## Regenerate

From the repo root, using the local FLUX studio venv:

```sh
# 1. Generate the 10 masters (only missing files; FORCE=1 to redo all)
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/fruits/generate_fruits.py

# 2. Cut them into static WebP assets + contact sheet + sources.json
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/fruits/prepare_fruits.py
```
