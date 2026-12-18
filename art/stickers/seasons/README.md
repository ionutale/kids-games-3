# Seasons stickers (`season.*`)

4 realistic 3D full-bleed season scene tiles for the `season.*` art keys used by
`seasons`: `season.spring`, `season.summer`, `season.autumn`, `season.winter`.
Locked **A — Realistic 3D film** style (see
[`../style/guide.md`](../style/guide.md)). Whole-scene keys stay opaque with
softly rounded corners (no die-cut border) so existing scene cards and iOS
`ImageScene` have no holes.

All four tiles share one composition — a countryside meadow with a big tree on
the left, a small cream cottage with a red roof on the right and a winding path
in the foreground — so children can compare the seasons:

- **spring:** pink and white blossoms, fresh light-green leaves, wildflowers, soft
  blue sky, fluffy clouds, tiny butterflies;
- **summer:** lush deep-green leaves, tall grass and white daisies, vivid blue
  sky and a bright golden sun;
- **autumn:** red/orange/golden crown and fallen leaves on the golden-brown
  meadow, low warm amber light and drifting leaves;
- **winter:** deep snow on meadow, path, bare branches and roof, falling
  snowflakes from a pale blue-grey sky.

- **Masters:** `masters/<name>.png` + `masters/<name>.json` raw service
  metadata. Generated through the qwen-image-studio MCP service
  (`http://192.168.1.10:4173/mcp`, `flux2-klein-4b-bf16`, 768×768, 4 steps,
  seeds 17101–17104).
- **Web assets:** `static/stickers/seasons/<name>.webp` — 640×640 rounded-corner
  opaque scene tiles.
- **Review:** `review/contact-sheet.png`; status `approved` (Seasons round 2,
  Golden afternoon post office).
- **Manifest:** `sources.json`; folded into [`../sources.json`](../sources.json)
  and the key→image map when the chosen design lands.

## Regenerate

```sh
python3 scripts/stickers/seasons/generate_seasons.py
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/seasons/prepare_seasons.py
```
