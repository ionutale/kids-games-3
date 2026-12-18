# Wash your hands step stickers (`wash.step.*`)

6 realistic 3D film die-cut step stickers for **Wash your hands** (Sunny morning
sink): `wet`, `soap`, `rub`, `fingers`, `rinse` and `dry`. Locked **A — Realistic
3D film** style (see [`../style/guide.md`](../style/guide.md)).

- **Masters:** `masters/<name>.png` + `masters/<name>.json` raw service
  metadata. Generated through the qwen-image-studio MCP service
  (`http://192.168.1.10:4173/mcp`, `flux2-klein-4b-bf16`, 768×768, 4 steps,
  seeds 21101–21106): `wash.step.wet`, `wash.step.soap`, `wash.step.rub`,
  `wash.step.fingers`, `wash.step.rinse`, `wash.step.dry`.
- **Web assets:** `static/stickers/wash/step-<name>.webp` — trimmed transparent
  die-cut cut-outs (512 px max side, 21.6–54.8 KB each, 216.6 KB total).
- **Review:** `review/contact-sheet.png`; status `approved` (Wash your hands
  round 2, Sunny morning sink).
- **Manifest:** `sources.json`; folded into [`../sources.json`](../sources.json).

## Regenerate

```sh
python3 scripts/stickers/wash/generate_wash.py
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/wash/prepare_wash.py
node scripts/stickers/build-index.mjs && node scripts/stickers/build-map.mjs
```
