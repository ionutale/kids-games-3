# Animal homes stickers (`home.*` + `homeanimal.*`)

11 realistic 3D film die-cut stickers for **Animal homes** (Golden morning
garden): 7 `home.*` homes and 4 new `homeanimal.*` animals. The other three
animals in the game (`cat`, `dog`, `fish`) reuse the shared `kind.cat`,
`kind.dog`, `kind.fish` stickers from the `kind` batch. Locked **A — Realistic
3D film** style (see [`../style/guide.md`](../style/guide.md)).

- **Masters:** `masters/<name>.png` + `masters/<name>.json` raw service
  metadata. Generated through the qwen-image-studio MCP service
  (`http://192.168.1.10:4173/mcp`, `flux2-klein-4b-bf16`, 768×768, 4 steps,
  seeds 19101–19111).
  - `home.nest`, `home.water`, `home.burrow`, `home.kennel`, `home.cave`,
    `home.hive`, `home.cushion`
  - `homeanimal.bird`, `homeanimal.bunny`, `homeanimal.bear`, `homeanimal.bee`
- **Web assets:** `static/stickers/home/<name>.webp` — trimmed transparent
  die-cut cut-outs (512 px max side, 17.8–60.7 KB each).
- **Review:** `review/contact-sheet.png`; status `approved` (Animal homes
  round 3, Golden morning garden).
- **Manifest:** `sources.json`; folded into [`../sources.json`](../sources.json).

## Regenerate

```sh
python3 scripts/stickers/home/generate_home.py
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/home/prepare_home.py
node scripts/stickers/build-index.mjs && node scripts/stickers/build-map.mjs
```
