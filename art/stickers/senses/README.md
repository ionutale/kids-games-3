# Five senses cue stickers (`senses.*`)

8 realistic 3D film die-cut cue stickers for **Five senses** (Golden playroom):
`rainbow`, `book`, `drum`, `bell`, `flower`, `cookie`, `ice` and `soft`. Locked
**A — Realistic 3D film** style (see [`../style/guide.md`](../style/guide.md)).

- **Masters:** `masters/<name>.png` + `masters/<name>.json` raw service
  metadata. Generated through the qwen-image-studio MCP service
  (`http://192.168.1.10:4173/mcp`, `flux2-klein-4b-bf16`, 768×768, 4 steps,
  seeds 20101–20108): `senses.rainbow`, `senses.book`, `senses.drum`,
  `senses.bell`, `senses.flower`, `senses.cookie`, `senses.ice`, `senses.soft`.
- **Web assets:** `static/stickers/senses/<name>.webp` — trimmed transparent
  die-cut cut-outs (512 px max side, 12.7–43.9 KB each).
- **Review:** `review/contact-sheet.png`; status `approved` (Five senses
  round 2, Golden playroom).
- **Manifest:** `sources.json`; folded into [`../sources.json`](../sources.json).

## Regenerate

```sh
python3 scripts/stickers/senses/generate_senses.py
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/senses/prepare_senses.py
node scripts/stickers/build-index.mjs && node scripts/stickers/build-map.mjs
```
