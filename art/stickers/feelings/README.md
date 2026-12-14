# Feelings faces — Face builder stickers

Masters and manifest for the redesigned **Feelings faces** (`feelings`) game.

- **Style:** A — Realistic 3D film (locked in [`issues/redesign/03-sticker-style-pilot.md`](../../../issues/redesign/03-sticker-style-pilot.md)).
- **Approach:** one blank bunny head (`masters/head.png`) plus 12 FLUX.2 Klein
  **edit-mode** faces generated on that same head — `edit-eyes-<emotion>.png` and
  `edit-mouth-<emotion>.png` for `happy`, `sad`, `angry`, `scared`, `surprised`,
  `tired`. Because every edit keeps the same head, nose and framing, the eye and
  mouth overlays share one 519×667 pixel grid and line up pixel-perfectly.
- **Web assets:** `static/stickers/feelings/`
  - `base-head.webp` — aligned blank bunny head
  - `face-eyes-<emotion>.webp` / `face-mouth-<emotion>.webp` — full-grid RGBA overlays
  - `sticker-eyes-<emotion>.webp` / `sticker-mouth-<emotion>.webp` — white-bordered capsule sticker thumbnails for the sticker sheet tray
- **Review:** `review/contact-sheet.png` (assembled faces); approved when the user chose **A — Sticker tray** in round 2.
- **Manifest:** `sources.json` lists masters, web assets and the new art keys
  (`face.eyes.<emotion>`, `face.mouth.<emotion>`); the existing `face.<emotion>`
  keys are kept.

## Regenerate

From the repo root, using the local FLUX studio venv (PIL + OpenCV):

```sh
# 1. Generate the 13 masters (only missing files; FORCE=1 to redo all)
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/feelings/generate_masters.py

# 2. Build the web assets, contact sheet and sources.json
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/feelings/prepare_face_edits.py
```
