# Opposites stickers (`opposite.sky.*` and `opposite.way.*`)

Realistic die-cut stickers in the locked **A — Realistic 3D film** style
(see [`issues/redesign/03-sticker-style-pilot.md`](../../../issues/redesign/03-sticker-style-pilot.md)),
generated for the redesigned **Opposites** (`opposites`) game.

- **Masters:** `masters/<name>.png` — 6 generations made through the
  qwen-image-studio MCP service (`http://192.168.1.10:4173/mcp`,
  `flux2-klein-4b-bf16`, 768×768, 4 steps, seeds 14101–14106): sun, moon,
  cloud, star, rainbow, arrow (pointing up). Each master keeps the raw service
  metadata in `masters/<name>.json` (model, seed, service, image_id).
- **Web assets:** `static/stickers/opposites/<key>.webp` — 9 transparent
  cut-outs trimmed to the white die-cut sticker (`scripts/stickers/opposites/`):
  - `sky-{sun,moon,cloud,star,rainbow}.webp` cover `opposite.sky.*`;
  - `way-{up,down,side,left}.webp` cover `opposite.way.*`. Only `arrow.png`
    (up) is generated; down is a 180° rotation, sideways (right) is −90° and
    left is +90°.
- **Shared keys reused:** `opposite.size.*` reuse the shared `fruit.*` stickers
  (`art/stickers/fruits/`) scaled in CSS; `face.*` use the existing bunny-face
  parts (`art/stickers/feelings/`).
- **Review:** `review/contact-sheet.png`; approved when the user chose
  **A — Turntable carousel** in round 2.
- **Manifest:** `sources.json` maps each art key to its master and web asset.

## Regenerate

From the repo root:

```sh
# 1. Generate the 6 masters through the MCP service (stdlib only; skips existing)
python3 scripts/stickers/opposites/generate_opposites.py

# 2. Cut them into static WebP assets + contact sheet + sources.json (needs PIL/numpy)
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/opposites/prepare_opposites.py
```
