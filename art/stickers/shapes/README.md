# Shapes stickers (shared `shape.*`)

30 realistic glossy 3D geometric shape stickers for the shared `shape.*` art keys
(6 colors × 5 shapes: circle, square, triangle, star, heart), in the locked
**A — Realistic 3D film** style (see
[`../style/guide.md`](../style/guide.md) and
[`../../issues/redesign/03-sticker-style-pilot.md`](../../../issues/redesign/03-sticker-style-pilot.md)).
The glossy toy finish matches the style-pilot slice star; no faces.

- **Masters:** `masters/<color>-<shape>.png` + `masters/<color>-<shape>.json`
  raw service metadata (provenance). Generated through the qwen-image-studio MCP
  service (`http://192.168.1.10:4173/mcp`, `flux2-klein-4b-bf16`, 768×768,
  4 steps, seeds 15101–15130).
- **Web assets:** `static/stickers/shapes/<color>-<shape>.webp` — trimmed
  transparent die-cut cut-outs.
- **Review:** `review/contact-sheet.png` (checkerboard alpha + key labels).
  Approved in Colors and shapes round 4 (Prize claw — Toy crane truck, Sandbox
  gantry crane), chosen by the user after the sticker rounds.
- **Manifest:** `sources.json`; folded into the top-level
  [`../sources.json`](../sources.json).

## Regenerate

From the repo root:

```sh
# 1. Generate the 30 masters through the MCP service (skips existing files)
python3 scripts/stickers/shapes/generate_shapes.py

# 2. Cut web WebPs + contact sheet + sources.json (needs PIL/numpy)
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/shapes/prepare_shapes.py

# 3. Refresh the top-level index and web map
node scripts/stickers/build-index.mjs
node scripts/stickers/build-map.mjs
```
