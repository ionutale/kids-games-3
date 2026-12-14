"""THROWAWAY PROTOTYPE: build pixel-aligned Face builder overlay parts from
the FLUX edit-mode faces (raw/edit-<slot>-<emotion>.png) relative to the
blank base head (raw/head.png).

All outputs share the SAME 519x667 pixel grid as `base-head.png`, so an
overlay part lands exactly where it was rendered — no manual positioning, no
seams, no duplicated noses.

Outputs in static/prototype/feelings/round-2/:
  base-head.png            aligned blank bunny head (519x667)
  face-<slot>-<emotion>.png  full-grid RGBA overlay (eyes or mouth)
  sticker-<slot>-<emotion>.png  trimmed white-bordered sticker thumb for the tray

Run (from the prototype worktree):
  python scripts/prototype/feelings/round-2/prepare_face_edits.py
"""
from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from cutout import cutout  # noqa: E402

ROOT = HERE.parents[3]
DIR = ROOT / "static" / "prototype" / "feelings" / "round-2"
RAW = DIR / "raw"
TMP = Path("/private/var/folders/j7/sjlw7b1579j821nvs72mph5h0000gn/T/opencode/feelings-edit-tmp")

EMOTIONS = ["happy", "sad", "angry"]
SLOTS = ["eyes", "mouth"]
PAD = 4
GRID_W, GRID_H = 519, 667
INNER_W, INNER_H = 511, 659

# Part zones (fractions of the inner 511x659 head grid)
EYES_ZONE = (0.14, 0.30, 0.86, 0.635)  # x0, y0, x1, y1
MOUTH_ZONE = (0.22, 0.695, 0.78, 0.95)


def full_cutout(src: Path, dst: Path) -> tuple[int, int, int, int]:
    cutout(src, dst, trim=False, mode="strict")
    im = Image.open(dst).convert("RGBA")
    bbox = im.getbbox()
    assert bbox is not None
    return bbox


def grid_cutout(src: Path) -> tuple[Image.Image, tuple[int, int, int, int]]:
    """Cut out a sticker and place it on the canonical 519x667 grid."""
    tmp = TMP / f"{src.stem}-full.png"
    bbox = full_cutout(src, tmp)
    im = Image.open(tmp).convert("RGBA").crop(bbox)
    if im.size != (INNER_W, INNER_H):
        im = im.resize((INNER_W, INNER_H), Image.LANCZOS)
    grid = Image.new("RGBA", (GRID_W, GRID_H), (0, 0, 0, 0))
    grid.paste(im, (PAD, PAD))
    return grid, bbox


def zone_mask(x0: float, y0: float, x1: float, y1: float) -> np.ndarray:
    yy, xx = np.mgrid[0:INNER_H, 0:INNER_W]
    return (
        (xx >= x0 * INNER_W)
        & (xx <= x1 * INNER_W)
        & (yy >= y0 * INNER_H)
        & (yy <= y1 * INNER_H)
    )


def build_part(
    base_rgba: np.ndarray, edit_rgba: np.ndarray, slot: str, emo: str
) -> np.ndarray:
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


def make_sticker(edit_inner: np.ndarray, slot: str) -> Image.Image:
    """White-bordered capsule sticker thumbnail cut from the aligned edit."""
    rgb = edit_inner[..., :3]
    yy, xx = np.mgrid[0:INNER_H, 0:INNER_W].astype(np.float32)
    if slot == "eyes":
        x0, x1, cy, r = 98.0, 414.0, 330.0, 104.0
    else:
        x0, x1, cy, r = 136.0, 376.0, 554.0, 84.0
    cx0, cx1 = x0 + r, x1 - r
    dx = np.clip(xx, cx0, cx1) - xx
    dy = yy - cy
    dist = np.sqrt(dx * dx + dy * dy) - r  # negative inside the capsule
    inside = np.clip(-dist / 1.6, 0, 1)  # soft 1px edge
    border_r = 12.0
    outer = np.clip(-(dist - border_r) / 1.8, 0, 1)

    pad = 26
    H2, W2 = INNER_H + 2 * pad, INNER_W + 2 * pad
    def place(mask: np.ndarray) -> np.ndarray:
        out = np.zeros((H2, W2), dtype=np.float32)
        out[pad : pad + INNER_H, pad : pad + INNER_W] = mask
        return out

    # drop shadow
    shadow = place(outer)
    M = np.float32([[1, 0, 3], [0, 1, 7]])
    shadow = cv2.warpAffine(shadow, M, (W2, H2))
    shadow = cv2.GaussianBlur(shadow, (0, 0), 7) * 0.32

    comp = np.zeros((H2, W2, 4), dtype=np.float32)
    # 1) shadow layer
    comp[..., 0:3] = 30
    comp[..., 3] = shadow
    # 2) white die-cut border layer over shadow
    border = np.zeros((H2, W2, 4), dtype=np.float32)
    border[..., 0:3] = 253
    border[..., 3] = place(outer)
    ba = border[..., 3:4]
    ca = comp[..., 3:4]
    oa = ba + ca * (1 - ba)
    orgb = np.where(oa > 0, (border[..., 0:3] * ba + comp[..., 0:3] * ca * (1 - ba)) / np.maximum(oa, 1e-6), 0)
    comp = np.dstack([orgb, oa])
    # 3) fur + feature pixels inside the capsule on top
    fur = np.zeros((H2, W2, 4), dtype=np.float32)
    fur[pad : pad + INNER_H, pad : pad + INNER_W, 0:3] = rgb
    fur[pad : pad + INNER_H, pad : pad + INNER_W, 3] = inside
    fa = fur[..., 3:4]
    ca = comp[..., 3:4]
    oa = fa + ca * (1 - fa)
    orgb = np.where(oa > 0, (fur[..., 0:3] * fa + comp[..., 0:3] * ca * (1 - fa)) / np.maximum(oa, 1e-6), 0)
    final = np.dstack([orgb, oa * 255.0]).clip(0, 255).astype(np.uint8)
    img = Image.fromarray(final, "RGBA")
    bbox = img.getbbox()
    assert bbox is not None
    x0b, y0b, x1b, y1b = bbox
    return img.crop((max(0, x0b - 3), max(0, y0b - 3), min(img.width, x1b + 3), min(img.height, y1b + 3)))


def compose_preview(base: Image.Image, parts: list[Image.Image], dst: Path) -> None:
    canvas = Image.new("RGBA", base.size, (255, 247, 236, 255))
    canvas.alpha_composite(base)
    for part in parts:
        canvas.alpha_composite(part)
    canvas.convert("RGB").save(dst)


def main() -> None:
    TMP.mkdir(parents=True, exist_ok=True)
    base_grid, _ = grid_cutout(RAW / "head.png")
    base_grid.save(DIR / "base-head.png")
    print("wrote base-head.png", base_grid.size)

    base_arr = np.array(base_grid)
    preview_dir = Path(
        "/private/var/folders/j7/sjlw7b1579j821nvs72mph5h0000gn/T/opencode/feelings-edit-preview"
    )
    preview_dir.mkdir(exist_ok=True)

    parts_by_emo: dict[str, dict[str, Image.Image]] = {}
    for emo in EMOTIONS:
        parts_by_emo[emo] = {}
        for slot in SLOTS:
            src = RAW / f"edit-{slot}-{emo}.png"
            if not src.exists():
                print(f"missing {src} — skipped")
                continue
            edit_grid, _ = grid_cutout(src)
            part = build_part(base_arr, np.array(edit_grid), slot, emo)
            part_img = Image.fromarray(part, "RGBA")
            part_img.save(DIR / f"face-{slot}-{emo}.png")
            comp_grid = base_grid.copy()
            comp_grid.alpha_composite(part_img)
            comp_inner = np.array(comp_grid)[
                PAD : PAD + INNER_H, PAD : PAD + INNER_W
            ].copy()
            comp_inner[..., 3] = 255
            sticker = make_sticker(comp_inner, slot)
            sticker.save(DIR / f"sticker-{slot}-{emo}.png")
            parts_by_emo[emo][slot] = part_img
            ys, xs = np.nonzero(part[..., 3] > 16)
            if len(xs):
                print(
                    f"wrote face-{slot}-{emo}.png + sticker-{slot}-{emo}.png "
                    f"{sticker.size} overlay bbox=({xs.min()},{ys.min()},{xs.max()},{ys.max()})"
                )
        if "eyes" in parts_by_emo[emo] and "mouth" in parts_by_emo[emo]:
            compose_preview(
                base_grid,
                [parts_by_emo[emo]["mouth"], parts_by_emo[emo]["eyes"]],
                preview_dir / f"assembled-{emo}.png",
            )
            # eyes-only / mouth-only previews too
            compose_preview(base_grid, [parts_by_emo[emo]["eyes"]], preview_dir / f"eyes-{emo}.png")
            compose_preview(base_grid, [parts_by_emo[emo]["mouth"]], preview_dir / f"mouth-{emo}.png")


if __name__ == "__main__":
    main()
