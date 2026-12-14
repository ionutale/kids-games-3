"""Build the web-ready "Feelings faces" Face builder stickers.

Reads the blank bunny head and the 12 FLUX edit-mode faces in
`art/stickers/feelings/masters/` (3 eye sets + 3 mouths per emotion, all
rendered on the same head) and writes, on one shared 519x667 pixel grid:

  static/stickers/feelings/base-head.webp          aligned blank bunny head
  static/stickers/feelings/face-<slot>-<emo>.webp  full-grid RGBA overlay
  static/stickers/feelings/sticker-<slot>-<emo>.webp  white-bordered capsule tray sticker

plus a review contact sheet in `art/stickers/feelings/review/` and the
asset manifest `art/stickers/feelings/sources.json`.

Run from the repo root (uses the local FLUX studio's venv for PIL + OpenCV):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/stickers/feelings/prepare_face_edits.py
"""
from __future__ import annotations

import json
import shutil
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from cutout import cutout  # noqa: E402

ROOT = HERE.parents[2]
ART = ROOT / "art" / "stickers" / "feelings"
MASTERS = ART / "masters"
REVIEW = ART / "review"
OUT = ROOT / "static" / "stickers" / "feelings"

EMOTIONS = ["happy", "sad", "angry", "scared", "surprised", "tired"]
SLOTS = ["eyes", "mouth"]
PAD = 4
GRID_W, GRID_H = 519, 667
INNER_W, INNER_H = 511, 659

# Part zones (fractions of the inner 511x659 head grid)
EYES_ZONE = (0.14, 0.30, 0.86, 0.635)  # x0, y0, x1, y1
MOUTH_ZONE = (0.22, 0.695, 0.78, 0.95)

# Capsule tray-sticker geometry per slot: (x0, x1, cy, r) on the inner grid.
# Both stay inside the head silhouette (no background / border slivers) and
# cover the feature zone.
CAPSULES = {
    "eyes": (98.0, 414.0, 330.0, 104.0),
    "mouth": (136.0, 376.0, 554.0, 84.0),
}
# The scared edit's right silhouette sits a little further in; keep its tray
# capsule clear of the edit cut-out's beige shadow rim.
CAPSULE_OVERRIDES = {
    ("eyes", "scared"): (98.0, 372.0, 330.0, 104.0),
    ("eyes", "angry"): (98.0, 380.0, 330.0, 104.0),
}

TMP = Path(tempfile.mkdtemp(prefix="lumi-feelings-stickers-"))


def full_cutout(src: Path, dst: Path) -> tuple[int, int, int, int]:
    cutout(src, dst, trim=False, mode="strict")
    im = Image.open(dst).convert("RGBA")
    bbox = im.getbbox()
    assert bbox is not None
    return bbox


def grid_cutout(src: Path) -> Image.Image:
    """Cut out a sticker and place it on the canonical 519x667 grid."""
    tmp = TMP / f"{src.stem}-full.png"
    bbox = full_cutout(src, tmp)
    im = Image.open(tmp).convert("RGBA").crop(bbox)
    if im.size != (INNER_W, INNER_H):
        im = im.resize((INNER_W, INNER_H), Image.LANCZOS)
    grid = Image.new("RGBA", (GRID_W, GRID_H), (0, 0, 0, 0))
    grid.paste(im, (PAD, PAD))
    return grid


def zone_mask(x0: float, y0: float, x1: float, y1: float) -> np.ndarray:
    yy, xx = np.mgrid[0:INNER_H, 0:INNER_W]
    return (
        (xx >= x0 * INNER_W)
        & (xx <= x1 * INNER_W)
        & (yy >= y0 * INNER_H)
        & (yy <= y1 * INNER_H)
    )


def build_part(base_rgba: np.ndarray, edit_rgba: np.ndarray, slot: str) -> np.ndarray:
    """Feathered overlay containing only what the edit changed (eyes or mouth)."""
    ys = slice(PAD, PAD + INNER_H)
    xs = slice(PAD, PAD + INNER_W)
    base_inner = base_rgba[ys, xs]
    edit_inner = edit_rgba[ys, xs]
    base_rgb = base_inner[..., :3].astype(np.int32)
    edit_rgb = edit_inner[..., :3].astype(np.int32)
    diff = np.abs(base_rgb - edit_rgb).sum(axis=2)
    x0, y0, x1, y1 = EYES_ZONE if slot == "eyes" else MOUTH_ZONE
    zone = zone_mask(x0, y0, x1, y1)
    changed = (
        (diff > 58)
        & zone
        & (edit_inner[..., 3] > 200)
        & (base_inner[..., 3] > 200)
    ).astype(np.uint8)

    # Drop tiny isolated noisy specks, keep real feature clusters.
    n, labels, stats, _ = cv2.connectedComponentsWithStats(changed, connectivity=8)
    clean = np.zeros_like(changed)
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] >= 24:
            clean[labels == i] = 1
    changed = clean

    # Grow a soft fur margin around the changed features.
    radius = 17 if slot == "eyes" else 15
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (radius * 2 + 1, radius * 2 + 1))
    grown = cv2.dilate(changed, k)
    soft = cv2.GaussianBlur(grown.astype(np.float32), (0, 0), 11)
    soft = np.clip(soft, 0, 1)
    soft = np.clip((soft - 0.08) / 0.84, 0, 1)  # keep the tail tight

    alpha = (soft * edit_inner[..., 3].astype(np.float32)).astype(np.uint8)
    part = np.zeros_like(edit_rgba)
    part[ys, xs, 0:3] = edit_inner[..., 0:3]
    part[ys, xs, 3] = alpha
    return part


def make_sticker(
    face_inner: np.ndarray, slot: str, capsule: tuple[float, float, float, float]
) -> Image.Image:
    """White-bordered capsule sticker thumbnail cut from the assembled face."""
    rgb = face_inner[..., :3]
    yy, xx = np.mgrid[0:INNER_H, 0:INNER_W].astype(np.float32)
    x0, x1, cy, r = capsule
    cx0, cx1 = x0 + r, x1 - r
    dx = np.clip(xx, cx0, cx1) - xx
    dy = yy - cy
    dist = np.sqrt(dx * dx + dy * dy) - r  # negative inside the capsule
    inside = np.clip(-dist / 1.6, 0, 1)
    border_r = 12.0
    outer = np.clip(-(dist - border_r) / 1.8, 0, 1)

    pad = 26
    h2, w2 = INNER_H + 2 * pad, INNER_W + 2 * pad

    def place(mask: np.ndarray) -> np.ndarray:
        out = np.zeros((h2, w2), dtype=np.float32)
        out[pad : pad + INNER_H, pad : pad + INNER_W] = mask
        return out

    # drop shadow
    shadow = place(outer)
    m = np.float32([[1, 0, 3], [0, 1, 7]])
    shadow = cv2.warpAffine(shadow, m, (w2, h2))
    shadow = cv2.GaussianBlur(shadow, (0, 0), 7) * 0.32

    comp = np.zeros((h2, w2, 4), dtype=np.float32)
    comp[..., 0:3] = 30
    comp[..., 3] = shadow
    border = np.zeros((h2, w2, 4), dtype=np.float32)
    border[..., 0:3] = 253
    border[..., 3] = place(outer)
    ba = border[..., 3:4]
    ca = comp[..., 3:4]
    oa = ba + ca * (1 - ba)
    orgb = np.where(
        oa > 0,
        (border[..., 0:3] * ba + comp[..., 0:3] * ca * (1 - ba)) / np.maximum(oa, 1e-6),
        0,
    )
    comp = np.dstack([orgb, oa])
    fur = np.zeros((h2, w2, 4), dtype=np.float32)
    fur[pad : pad + INNER_H, pad : pad + INNER_W, 0:3] = rgb
    fur[pad : pad + INNER_H, pad : pad + INNER_W, 3] = inside
    fa = fur[..., 3:4]
    ca = comp[..., 3:4]
    oa = fa + ca * (1 - fa)
    orgb = np.where(
        oa > 0,
        (fur[..., 0:3] * fa + comp[..., 0:3] * ca * (1 - fa)) / np.maximum(oa, 1e-6),
        0,
    )
    final = np.dstack([orgb, oa * 255.0]).clip(0, 255).astype(np.uint8)
    img = Image.fromarray(final, "RGBA")
    bbox = img.getbbox()
    assert bbox is not None
    x0b, y0b, x1b, y1b = bbox
    return img.crop(
        (max(0, x0b - 3), max(0, y0b - 3), min(img.width, x1b + 3), min(img.height, y1b + 3))
    )


def save_webp(img: Image.Image, dst: Path, quality: int = 90) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    img.save(dst, format="WEBP", quality=quality, method=6)


def build_contact_sheet(
    base_grid: Image.Image, faces: dict[str, Image.Image], emotions: list[str]
) -> Path:
    """Review sheet: assembled faces, one per emotion."""
    cell_w, cell_h = 260, 334
    rows = (len(emotions) + 2) // 3
    sheet = Image.new("RGB", (cell_w * 3, (cell_h + 34) * rows), (255, 247, 236))
    draw = ImageDraw.Draw(sheet)
    for index, emo in enumerate(emotions):
        col, row = index % 3, index // 3
        face = faces[emo].resize((cell_w, cell_h), Image.LANCZOS)
        x, y = col * cell_w, row * (cell_h + 34)
        sheet.paste(face, (x, y), face)
        draw.text((x + 12, y + cell_h + 8), emo, fill=(74, 52, 46))
    REVIEW.mkdir(parents=True, exist_ok=True)
    dst = REVIEW / "contact-sheet.png"
    sheet.save(dst)
    return dst


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    available = [
        emo
        for emo in EMOTIONS
        if all((MASTERS / f"edit-{slot}-{emo}.png").exists() for slot in SLOTS)
    ]
    skipped = [emo for emo in EMOTIONS if emo not in available]
    if skipped:
        print(f"skipping emotions without both masters yet: {skipped}")
    if not available:
        raise SystemExit(f"no edit masters in {MASTERS}")
    if not (MASTERS / "head.png").exists():
        raise SystemExit(f"missing reference head in {MASTERS}")

    base_grid = grid_cutout(MASTERS / "head.png")
    save_webp(base_grid, OUT / "base-head.webp", quality=92)
    print("wrote static/stickers/feelings/base-head.webp", base_grid.size)

    base_arr = np.array(base_grid)
    sources: dict = {
        "game": "feelings",
        "title": "Feelings faces",
        "style": "A — Realistic 3D film (locked in issues/redesign/03-sticker-style-pilot.md)",
        "generator": "FLUX.2 Klein 4B BF16 edit mode on art/stickers/feelings/masters/head.png",
        "grid": {"width": GRID_W, "height": GRID_H},
        "approved": "2026-12-14 — prototype round 2 (Sticker tray) chosen by user",
        "masters": {
            "head": "art/stickers/feelings/masters/head.png",
        },
        "parts": {},
    }
    assembled: dict[str, Image.Image] = {}
    for emo in available:
        sources["parts"][emo] = {}
        overlay_imgs: dict[str, Image.Image] = {}
        for slot in SLOTS:
            src = MASTERS / f"edit-{slot}-{emo}.png"
            edit_grid = grid_cutout(src)
            part = build_part(base_arr, np.array(edit_grid), slot)
            part_img = Image.fromarray(part, "RGBA")
            save_webp(part_img, OUT / f"face-{slot}-{emo}.webp", quality=90)
            overlay_imgs[slot] = part_img

            comp_grid = base_grid.copy()
            comp_grid.alpha_composite(part_img)
            comp_inner = np.array(comp_grid)[
                PAD : PAD + INNER_H, PAD : PAD + INNER_W
            ].copy()
            comp_inner[..., 3] = 255
            capsule = CAPSULE_OVERRIDES.get((slot, emo), CAPSULES[slot])
            sticker = make_sticker(comp_inner, slot, capsule)
            save_webp(sticker, OUT / f"sticker-{slot}-{emo}.webp", quality=90)
            sources["masters"][f"{slot}-{emo}"] = (
                f"art/stickers/feelings/masters/edit-{slot}-{emo}.png"
            )
            sources["parts"][emo][slot] = {
                "artKeys": [f"face.{slot}.{emo}"],
                "overlay": f"static/stickers/feelings/face-{slot}-{emo}.webp",
                "sticker": f"static/stickers/feelings/sticker-{slot}-{emo}.webp",
                "stickerSize": list(sticker.size),
                "status": "approved",
            }

        face = base_grid.copy()
        face.alpha_composite(overlay_imgs["mouth"])
        face.alpha_composite(overlay_imgs["eyes"])
        assembled[emo] = face
        assert overlay_imgs  # silence unused warnings

    sheet = build_contact_sheet(base_grid, assembled, available)
    print(
        f"wrote {len(available) * 4} webp assets in static/stickers/feelings/ "
        f"and {sheet.relative_to(ROOT)}"
    )
    (ART / "sources.json").write_text(
        json.dumps(sources, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print("wrote art/stickers/feelings/sources.json")
    shutil.rmtree(TMP, ignore_errors=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
