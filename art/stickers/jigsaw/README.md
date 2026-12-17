# Jigsaw scenes and crops (`jigsaw.*`)

The five square jigsaw scene masters and all 379 `jigsaw.<scene>.<rows>x<cols>.<row>-<col>`
crop keys, in the locked **A — Realistic 3D film** style (see
[`../style/guide.md`](../style/guide.md)). Each master follows the subject and
composition of the legacy `JigsawSceneArt` scene it replaces (sun over hills and
meadow; tree; house; sailboat; flower) with rich edge-to-edge detail so every
piece crop stays readable.

- **Masters:** `masters/<scene>.png` + `masters/<scene>.json` raw service
  metadata (provenance). Generated through the qwen-image-studio MCP service
  (`http://192.168.1.10:4173/mcp`, `flux2-klein-4b-bf16`, 1024×1024, 4 steps,
  seeds 16101–16105) for `sun`, `tree`, `house`, `boat`, `flower`.
- **Whole-scene previews:** `static/stickers/jigsaw/scenes/<scene>.webp` —
  512×512 WebPs, resolved in the generated map as `JIGSAW_SCENES` and used by
  `JigsawSceneArt` (ghost board and clipped `JigsawPiece` scene) with legacy SVG
  fallback per scene.
- **Crop WebPs:** `static/stickers/jigsaw/crops/jigsaw.<scene>.<rows>x<cols>.<row>-<col>.webp`
  — all 379 registry crop keys (23 scene×grid combinations across 2×2 … 5×6).
  Each crop is cut from the 1024×1024 master with integer floor cell bounds
  (`x0 = col * 1024 // cols`, `x1 = (col + 1) * 1024 // cols`, same for rows),
  keeps its grid cell aspect (non-square for non-square grids, matching the iOS
  crop geometry), and is resized to a maximum 256 px long edge for web
  (typical 170×205 to 256×256 px; each file ≤ 60 KB).
- **Review:** `review/contact-sheet.png` — top row shows the five scene
  previews; bottom row shows each scene reassembled from the generated crop
  WebPs for its largest grid, verifying geometry/coverage.
- **Manifest:** `sources.json` (`scenes` + 379 crop entries with `crop`
  metadata and `verification` size totals); folded into
  [`../sources.json`](../sources.json).
- **Status:** `pending` jigsaw game approval; crop keys are already resolved in
  the web map and routed to PNG imagesets by the iOS exporter.

## Regenerate

From the repo root (masters generation needs the MCP service; prepare needs PIL/numpy):

```sh
# 1. Generate the 5 scene masters (skips existing files; delete one to redo)
python3 scripts/stickers/jigsaw/generate_jigsaw.py

# 2. Derive scene previews, 379 crops, contact sheet and sources.json
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/jigsaw/prepare_jigsaw.py

# 3. Refresh top-level index + web map
node scripts/stickers/build-index.mjs
node scripts/stickers/build-map.mjs
```
