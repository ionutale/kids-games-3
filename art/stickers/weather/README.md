# Weather stickers (shared `weather.*`)

4 realistic 3D full-bleed weather scene tiles for the shared `weather.*` art
keys used by `weather` and `dress-weather`: `weather.sunny`, `weather.cloudy`,
`weather.rainy`, `weather.snowy`. Locked **A — Realistic 3D film** style (see
[`../style/guide.md`](../style/guide.md)). Whole-scene keys stay opaque with
softly rounded corners (no die-cut border) so existing scene cards and iOS
`ImageScene` have no holes.

- **Masters:** `masters/<name>.png` + `masters/<name>.json` raw service
  metadata. Generated through the qwen-image-studio MCP service
  (`http://192.168.1.10:4173/mcp`, `flux2-klein-4b-bf16`, 768×768, 4 steps,
  seeds 15301–15304).
- **Web assets:** `static/stickers/weather/<name>.webp` — 640×640 rounded-corner
  opaque scene tiles.
- **Review:** `review/contact-sheet.png`; status `pending` shared-batch
  approval.
- **Manifest:** `sources.json`; folded into [`../sources.json`](../sources.json).

## Regenerate

```sh
python3 scripts/stickers/weather/generate_weather.py
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/weather/prepare_weather.py
node scripts/stickers/build-index.mjs && node scripts/stickers/build-map.mjs
```
