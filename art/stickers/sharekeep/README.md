# Share or keep scene stickers (`batch.share-keep.*`)

6 realistic 3D film die-cut scene stickers for **Share or keep** (Sunny
playroom / Kindness baskets): `two-kids-toy`, `split-snack`, `pass-ball`,
`hug-teddy`, `own-cup` and `private-box`. Locked **A — Realistic 3D film** style
(see [`../style/guide.md`](../style/guide.md)).

- **Masters:** `masters/<name>.png` + `masters/<name>.json` raw service
  metadata. Generated through the qwen-image-studio MCP service
  (`http://192.168.1.10:4173/mcp`, `flux2-klein-4b-bf16`, 768×768, 4 steps,
  seeds 22101–22106): `batch.share-keep.two-kids-toy`,
  `batch.share-keep.split-snack`, `batch.share-keep.pass-ball`,
  `batch.share-keep.hug-teddy`, `batch.share-keep.own-cup`,
  `batch.share-keep.private-box`. `hug-teddy` and `own-cup` were regenerated
  with isolated waist-up prompts after the first masters carried room-interior
  cut-out artifacts.
- **Web assets:** `static/stickers/sharekeep/<name>.webp` — trimmed transparent
  die-cut cut-outs (512 px max side, 24.0–53.8 KB each, 236 KB total).
- **Review:** `review/contact-sheet.png`; status `approved` (Share or keep
  round 2, Sunny playroom).
- **Manifest:** `sources.json`; folded into [`../sources.json`](../sources.json).

## Regenerate

```sh
python3 scripts/stickers/sharekeep/generate_sharekeep.py
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/sharekeep/prepare_sharekeep.py
node scripts/stickers/build-index.mjs && node scripts/stickers/build-map.mjs
```
