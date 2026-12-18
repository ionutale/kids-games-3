# Body parts figure (`body.figure`)

1 realistic 3D die-cut kid figure sticker for the existing shared
`body.figure` art key used by `body-parts`: a friendly full-body child facing
forward — head to sneakers fully visible, arms slightly out with open hands,
legs slightly apart, sunny-yellow t-shirt, teal shorts, big brown eyes, small
nose, open smile, both ears visible, short brown hair not covering the ears,
thick white die-cut border on warm cream. Locked **A — Realistic 3D film** style
(see [`../style/guide.md`](../style/guide.md)).

- **Master:** `masters/figure.png` + `masters/figure.json` raw service metadata
  (768×1024). Generated through the qwen-image-studio MCP service
  (`http://192.168.1.10:4173/mcp`, `flux2-klein-4b-bf16`, 4 steps, seed 18101).
- **Web asset:** `static/stickers/body/figure.webp` — 236×512 transparent
  die-cut cutout.
- **Hotspots:** the sunlit clinic poster game overlays ten tappable body-part
  regions in the same 236×512 coordinate space (head, both eyes, nose, mouth,
  both ears, arms, hands, shorts/legs, shoes/feet, torso/tummy).
- **Review:** `review/contact-sheet.png`; status `approved` (Body parts round 2,
  Sunlit clinic poster).
- **Manifest:** `sources.json`; folded into
  [`../sources.json`](../sources.json).

## Regenerate

```sh
python3 scripts/stickers/body/generate_body.py
/Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
  scripts/stickers/body/prepare_body.py
```
