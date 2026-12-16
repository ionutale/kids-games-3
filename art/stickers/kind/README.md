# Kind stickers (shared `kind.*`)

5 realistic die-cut stickers for the shared `kind.*` art keys used across
`sort-kind`, `word-or-picture` and sound games: `kind.apple`, `kind.ball`,
`kind.cat`, `kind.dog`, `kind.fish`. Locked **A — Realistic 3D film** style
(see [`../style/guide.md`](../style/guide.md)).

- **Masters:** `masters/<name>.png` + `masters/<name>.json` raw service
  metadata. Generated through the qwen-image-studio MCP service
  (`http://192.168.1.10:4173/mcp`, `flux2-klein-4b-bf16`, 768×768, 4 steps,
  seeds 15201–15205).
- **Web assets:** `static/stickers/kind/<name>.webp` — trimmed transparent
  die-cut cut-outs.
- **Review:** `review/contact-sheet.png`; status `pending` shared-batch
  approval.
- **Manifest:** `sources.json`; folded into [`../sources.json`](../sources.json).
- **Remaining:** the 13 single-game `kind.*` keys (`bear`, `bird`, `bunny`,
  `car`, `carrot`, `cheese`, `cookie`, `doll`, `drum`, `kite`, `block`,
  `banana`, `bread`) stay on the legacy SVG fallback until their game tickets.

## Regenerate

```sh
python3 scripts/stickers/kind/generate_kind.py
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/kind/prepare_kind.py
node scripts/stickers/build-index.mjs && node scripts/stickers/build-map.mjs
```
