"""Derive the jigsaw scene previews and all 379 `jigsaw.*` grid crops from the
five 1024x1024 scene masters in `art/stickers/jigsaw/masters/`.

Writes:
  static/stickers/jigsaw/scenes/<scene>.webp        512px whole-scene preview
  static/stickers/jigsaw/crops/<artKey>.webp        379 crop WebPs (<=256px long edge)
  art/stickers/jigsaw/review/contact-sheet.png      scenes + assembled-crop review
  art/stickers/jigsaw/sources.json                  scenes + crops manifest

Crop geometry matches the registry/exporter contract: from the 1024x1024
square master, cell columns/rows use integer floor boundaries
(`x0 = col * W // cols`, `x1 = (col + 1) * W // cols`, same for rows), so the
cells tile the master exactly even when 1024 is not divisible by 3, 5 or 6.
Non-square cells keep their grid aspect (the same cell aspect as iOS
`ArtCatalog` crops).

Run from the repo root (needs PIL/numpy):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/stickers/jigsaw/prepare_jigsaw.py
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from prepare_common import (  # noqa: E402
    ROOT,
    TMP,
    build_contact_sheet,
    load_font,
    read_meta,
    rel,
    write_json,
)

ART = ROOT / "art" / "stickers" / "jigsaw"
MASTERS = ART / "masters"
REVIEW = ART / "review"
OUT = ROOT / "static" / "stickers" / "jigsaw"

SCENES = ["sun", "tree", "house", "boat", "flower"]
# Fallback grid config matching the four generated iOS content packs.
FALLBACK_GRIDS = {
    "sun": [(2, 2), (2, 4), (4, 4), (4, 6), (5, 6)],
    "tree": [(2, 3), (3, 3), (4, 4), (4, 6)],
    "house": [(2, 4), (3, 4), (4, 5), (5, 5)],
    "boat": [(2, 3), (3, 4), (4, 5), (5, 5), (5, 6)],
    "flower": [(2, 2), (3, 3), (4, 4), (5, 5), (5, 6)],
}
JIGSAW_RE = re.compile(r"^jigsaw\.([a-z0-9-]+)\.(\d+)x(\d+)\.(\d+)-(\d+)$")
MASTER_SIZE = 1024
SCENE_PREVIEW_SIDE = 512
CROP_MAX_SIDE = 256
CROP_QUALITY = 84
MODEL = "flux2-klein-4b-bf16"
SEEDS = {scene: 16101 + i for i, scene in enumerate(SCENES)}


def collect_content_keys() -> set[str]:
    keys: set[str] = set()
    content_dir = ROOT / "ios" / "Generated" / "Content"
    files = sorted(content_dir.glob("content.*.json"))
    if not files:
        return keys

    def visit(value) -> None:
        if isinstance(value, dict):
            art = value.get("art")
            if isinstance(art, dict) and isinstance(art.get("key"), str):
                key = art["key"]
                if key.startswith("jigsaw."):
                    keys.add(key)
            if isinstance(value.get("assetKey"), str):
                key = value["assetKey"]
                if key.startswith("jigsaw."):
                    keys.add(key)
            for child in value.values():
                visit(child)
        elif isinstance(value, list):
            for child in value:
                visit(child)

    for file in files:
        visit(json.loads(file.read_text(encoding="utf-8")))
    return keys


def expected_keys() -> set[str]:
    keys = collect_content_keys()
    if keys:
        return keys
    fallback: set[str] = set()
    for scene, grids in FALLBACK_GRIDS.items():
        for rows, cols in grids:
            for row in range(rows):
                for col in range(cols):
                    fallback.add(f"jigsaw.{scene}.{rows}x{cols}.{row}-{col}")
    return fallback


def group_keys(keys: set[str]) -> dict[str, dict[tuple[int, int], list[tuple[int, int]]]]:
    grouped: dict[str, dict[tuple[int, int], list[tuple[int, int]]]] = {}
    for key in keys:
        match = JIGSAW_RE.match(key)
        if not match:
            raise SystemExit(f"Unexpected jigsaw key format: {key}")
        scene, rows_text, cols_text, row_text, col_text = match.groups()
        rows = int(rows_text)
        cols = int(cols_text)
        row = int(row_text)
        col = int(col_text)
        if scene not in SCENES:
            raise SystemExit(f"Unknown jigsaw scene '{scene}' in key {key}")
        if row >= rows or col >= cols:
            raise SystemExit(f"Jigsaw key {key} is outside its {rows}x{cols} grid")
        grouped.setdefault(scene, {}).setdefault((rows, cols), []).append((row, col))
    for scene, grids in grouped.items():
        for (rows, cols), cells in grids.items():
            expected = {(r, c) for r in range(rows) for c in range(cols)}
            if set(cells) != expected:
                missing = sorted(expected - set(cells))
                extra = sorted(set(cells) - expected)
                raise SystemExit(
                    f"Scene {scene} grid {rows}x{cols} incomplete: missing={missing[:5]} extra={extra[:5]}"
                )
    return grouped


def cell_bounds(index: int, count: int, size: int = MASTER_SIZE) -> tuple[int, int]:
    return (index * size) // count, ((index + 1) * size) // count


def web_target_size(width: int, height: int, max_side: int = CROP_MAX_SIDE) -> tuple[int, int]:
    scale = min(1.0, max_side / max(width, height))
    # Match JS Math.round (half away from zero) rather than Python's round().
    return max(1, int(width * scale + 0.5)), max(1, int(height * scale + 0.5))


def main() -> int:
    keys = expected_keys()
    grouped = group_keys(keys)
    if len(keys) != 379:
        raise SystemExit(f"Expected 379 jigsaw keys, found {len(keys)}")
    missing_masters = [scene for scene in SCENES if not (MASTERS / f"{scene}.png").exists()]
    if missing_masters:
        raise SystemExit(f"missing jigsaw masters in {MASTERS}: {missing_masters}")

    (OUT / "scenes").mkdir(parents=True, exist_ok=True)
    (OUT / "crops").mkdir(parents=True, exist_ok=True)

    scene_entries: dict[str, dict] = {}
    scene_images: dict[str, Image.Image] = {}
    scene_labels: dict[str, str] = {}
    entries: dict[str, dict] = {}
    assembled_images: dict[str, Image.Image] = {}
    assembled_labels: dict[str, str] = {}
    total_crop_bytes = 0
    total_scene_bytes = 0
    max_crop_bytes = 0

    for scene in SCENES:
        meta = read_meta(MASTERS, scene)
        master_path = MASTERS / f"{scene}.png"
        master = Image.open(master_path).convert("RGB")
        if master.size != (MASTER_SIZE, MASTER_SIZE):
            raise SystemExit(f"{master_path}: expected {MASTER_SIZE}x{MASTER_SIZE}, got {master.size}")
        master_arr = np.asarray(master).astype(np.int16)

        # Whole-scene preview (512px square WebP).
        preview = master.resize((SCENE_PREVIEW_SIDE, SCENE_PREVIEW_SIDE), Image.LANCZOS)
        scene_web = OUT / "scenes" / f"{scene}.webp"
        preview.save(scene_web, format="WEBP", quality=85, method=6)
        scene_bytes = scene_web.stat().st_size
        total_scene_bytes += scene_bytes
        scene_entries[scene] = {
            "scene": scene,
            "master": rel(master_path),
            "metadata": rel(MASTERS / f"{scene}.json"),
            "web": rel(scene_web),
            "masterSize": [MASTER_SIZE, MASTER_SIZE],
            "size": [SCENE_PREVIEW_SIDE, SCENE_PREVIEW_SIDE],
            "seed": meta.get("seed", SEEDS[scene]),
            "model": meta.get("model", MODEL),
            "imageId": meta.get("image_id"),
            "bytes": scene_bytes,
            "status": "pending",
        }
        scene_images[scene] = preview
        scene_labels[scene] = f"scene: {scene}"
        print(f"wrote {rel(scene_web)} {preview.size} {scene_bytes} bytes")

        grids = grouped.get(scene, {})
        for (rows, cols) in sorted(grids, key=lambda rc: (rc[0] * rc[1], rc[0], rc[1])):
            cells = grids[(rows, cols)]
            for row, col in sorted(cells):
                key = f"jigsaw.{scene}.{rows}x{cols}.{row}-{col}"
                x0, x1 = cell_bounds(col, cols)
                y0, y1 = cell_bounds(row, rows)
                cell = master.crop((x0, y0, x1, y1))
                cell_w, cell_h = cell.size
                target_w, target_h = web_target_size(cell_w, cell_h)
                derivative = (
                    cell.resize((target_w, target_h), Image.LANCZOS)
                    if (target_w, target_h) != cell.size
                    else cell
                )
                dst = OUT / "crops" / f"{key}.webp"
                quality = CROP_QUALITY
                while True:
                    derivative.save(dst, format="WEBP", quality=quality, method=6)
                    size_bytes = dst.stat().st_size
                    if size_bytes <= 60 * 1024 or quality <= 65:
                        break
                    quality -= 5
                if size_bytes > 60 * 1024:
                    raise SystemExit(f"{dst}: {size_bytes} bytes exceeds crop budget")
                total_crop_bytes += size_bytes
                max_crop_bytes = max(max_crop_bytes, size_bytes)
                entries[key] = {
                    "artKey": key,
                    "master": rel(master_path),
                    "web": rel(dst),
                    "derived": f"jigsaw crop of {scene} {rows}x{cols} cell {row}-{col}",
                    "kind": "jigsaw",
                    "crop": {
                        "scene": scene,
                        "rows": rows,
                        "cols": cols,
                        "row": row,
                        "col": col,
                        "masterWidth": MASTER_SIZE,
                        "masterHeight": MASTER_SIZE,
                    },
                    "size": [target_w, target_h],
                    "bytes": size_bytes,
                    "status": "pending",
                }

        # Verify the largest grid for this scene reassembles back into the
        # master image from the generated WebP crops (geometry + coverage).
        largest = max(grids, key=lambda rc: (rc[0] * rc[1], rc[0], rc[1]))
        rows, cols = largest
        canvas = np.zeros((MASTER_SIZE, MASTER_SIZE, 3), dtype=np.float32)
        covered = np.zeros((MASTER_SIZE, MASTER_SIZE), dtype=bool)
        for row in range(rows):
            for col in range(cols):
                key = f"jigsaw.{scene}.{rows}x{cols}.{row}-{col}"
                crop = Image.open(ROOT / entries[key]["web"]).convert("RGB")
                x0, x1 = cell_bounds(col, cols)
                y0, y1 = cell_bounds(row, rows)
                expected_w, expected_h = web_target_size(x1 - x0, y1 - y0)
                if crop.size != (expected_w, expected_h):
                    raise SystemExit(
                        f"{key}: crop size {crop.size} != expected {(expected_w, expected_h)}"
                    )
                if crop.size == (x1 - x0, y1 - y0):
                    canvas[y0:y1, x0:x1] = np.asarray(crop).astype(np.float32)
                else:
                    canvas[y0:y1, x0:x1] = np.asarray(
                        crop.resize((x1 - x0, y1 - y0), Image.LANCZOS)
                    ).astype(np.float32)
                covered[y0:y1, x0:x1] = True
        if not covered.all():
            raise SystemExit(f"{scene} {rows}x{cols}: assembled crops do not cover the master")
        diff = float(np.abs(canvas - master_arr).mean())
        if diff > 12.0:
            raise SystemExit(
                f"{scene} {rows}x{cols}: assembled crops differ from master (mean abs diff {diff:.2f})"
            )
        print(f"verified {scene} {rows}x{cols} reassembly mean abs diff {diff:.2f}")
        assembled = Image.fromarray(np.clip(canvas, 0, 255).astype(np.uint8), "RGB")
        assembled_images[scene] = assembled
        assembled_labels[scene] = f"assembled {scene} {rows}x{cols}"

    if set(entries) != keys:
        raise SystemExit(
            f"Generated keys mismatch: extra={sorted(set(entries) - keys)[:5]} "
            f"missing={sorted(keys - set(entries))[:5]}"
        )

    # Combined review sheet: 5 scene previews on top, largest-grid assembled
    # crops below (both on checkerboard cells with key labels).
    scenes_sheet = REVIEW / "_scenes-sheet.png"
    assembled_sheet = REVIEW / "_assembled-sheet.png"
    build_contact_sheet(scene_images, scene_labels, scenes_sheet, cols=5, cell=250, row_label=22)
    build_contact_sheet(
        assembled_images, assembled_labels, assembled_sheet, cols=5, cell=250, row_label=22
    )
    top = Image.open(scenes_sheet).convert("RGB")
    bottom = Image.open(assembled_sheet).convert("RGB")
    combined = Image.new("RGB", (top.width, top.height + bottom.height), (255, 247, 236))
    combined.paste(top, (0, 0))
    combined.paste(bottom, (0, top.height))
    combined.save(REVIEW / "contact-sheet.png", optimize=True)
    scenes_sheet.unlink()
    assembled_sheet.unlink()
    print(f"wrote {rel(REVIEW / 'contact-sheet.png')}")

    write_json(
        ART / "sources.json",
        {
            "batch": "jigsaw",
            "title": "Jigsaw scenes and crops (shared jigsaw.* art keys)",
            "style": "A — Realistic 3D film (locked in issues/redesign/03-sticker-style-pilot.md)",
            "generator": "qwen-image-studio MCP (http://192.168.1.10:4173/mcp), flux2-klein-4b-bf16, 1024x1024, 4 steps, seeds 16101-16105; crops derived deterministically with PIL",
            "note": "5 square 1024x1024 scene masters -> 512px scene previews + 379 crop WebPs keyed by art key. Cell bounds use integer floor edges; crops keep grid cell aspect and are capped at 256px long edge for web. Pending jigsaw game approval.",
            "approved": None,
            "status": "pending",
            "scenes": dict(sorted(scene_entries.items())),
            "stickers": dict(sorted(entries.items())),
            "verification": {
                "scenes": len(scene_entries),
                "crops": len(entries),
                "scenePreviewSide": SCENE_PREVIEW_SIDE,
                "cropMaxSide": CROP_MAX_SIDE,
                "totalCropBytes": total_crop_bytes,
                "totalSceneBytes": total_scene_bytes,
                "maxCropBytes": max_crop_bytes,
            },
        },
    )
    print(
        f"wrote art/stickers/jigsaw/sources.json: {len(scene_entries)} scenes, "
        f"{len(entries)} crops, crops={total_crop_bytes / 1024 / 1024:.2f} MB, "
        f"scenes={total_scene_bytes / 1024:.0f} KB, max crop={max_crop_bytes} bytes"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
