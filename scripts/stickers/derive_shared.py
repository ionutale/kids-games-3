"""Deterministically derive shared sticker families instead of generating them:

  opposite.size.<fruit>.<big|mid|small>  scaled fruit in the same transparent canvas
  shadow.face.<emotion>                  alpha silhouettes of face.*
  shadow.fruit.<fruit>                   alpha silhouettes of fruit.*
  shadow.shape.<color>.<shape>           alpha silhouettes of shape.*

Writes:
  static/stickers/derived/<artKey>.webp
  art/stickers/derived/sources.json
  art/stickers/derived/review/contact-sheet.png

Run after the base batches are prepared (needs PIL/numpy):
  /Users/ionutale/developer-playground/flux2-klein-mlx-studio/.venv/bin/python \
    scripts/stickers/derive_shared.py
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from prepare_common import ROOT, build_contact_sheet, rel, write_json  # noqa: E402

OUT = ROOT / "static" / "stickers" / "derived"
ART = ROOT / "art" / "stickers" / "derived"
REVIEW = ART / "review"

SIZE_FRUITS = ["apple", "banana", "grapes", "orange", "pear", "strawberry"]
SIZE_SCALES = {"big": 1.0, "mid": 0.78, "small": 0.52}
SHADOW_FACES = ["angry", "sad", "surprised", "tired"]
SHADOW_FRUITS = ["banana", "grapes", "lemon", "orange", "peach", "pear", "watermelon"]
SHADOW_SHAPES = [
    ("blue", "circle"),
    ("blue", "star"),
    ("green", "circle"),
    ("green", "square"),
    ("green", "triangle"),
    ("orange", "circle"),
    ("orange", "square"),
    ("orange", "triangle"),
    ("purple", "star"),
    ("red", "heart"),
]


def silhouette(src: Path, dst: Path) -> Image.Image:
    im = Image.open(src).convert("RGBA")
    arr = np.asarray(im)
    alpha = arr[..., 3].copy()
    fill = float((alpha > 16).mean())
    if fill < 0.05:
        raise ValueError(f"{src}: silhouette alpha fill too low ({fill:.3f})")
    out = np.zeros((*alpha.shape, 4), dtype=np.uint8)
    out[..., 3] = alpha
    img = Image.fromarray(out, "RGBA")
    dst.parent.mkdir(parents=True, exist_ok=True)
    img.save(dst, format="WEBP", quality=85, method=6)
    return img


def scaled(src: Path, dst: Path, scale: float) -> Image.Image:
    base = Image.open(src).convert("RGBA")
    w, h = base.size
    if scale >= 1.0:
        out = base
    else:
        resized = base.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
        out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        out.paste(resized, ((w - resized.width) // 2, (h - resized.height) // 2), resized)
    dst.parent.mkdir(parents=True, exist_ok=True)
    out.save(dst, format="WEBP", quality=86, method=6)
    return out


def main() -> int:
    web_dir = ROOT / "static" / "stickers"
    entries: dict[str, dict] = {}
    images: dict[str, Image.Image] = {}
    labels: dict[str, str] = {}

    for fruit in SIZE_FRUITS:
        src = web_dir / "fruits" / f"{fruit}.webp"
        if not src.exists():
            raise SystemExit(f"missing base fruit sticker {src}")
        for scale_name, scale in SIZE_SCALES.items():
            key = f"opposite.size.{fruit}.{scale_name}"
            dst = OUT / f"{key}.webp"
            im = scaled(src, dst, scale)
            entries[f"{fruit}-{scale_name}"] = {
                "artKey": key,
                "master": f"art/stickers/fruits/masters/{fruit}.png",
                "web": rel(dst),
                "derivedFrom": f"fruit.{fruit}",
                "derivation": f"scale {scale:g} in fixed canvas",
                "derived": f"scale {scale:g} of fruit.{fruit} in the same canvas",
                "size": list(im.size),
                "bytes": dst.stat().st_size,
                "status": "approved",
            }
            images[f"{fruit}-{scale_name}"] = im
            labels[f"{fruit}-{scale_name}"] = key

    shadow_sources: list[tuple[str, str, Path]] = []
    for emotion in SHADOW_FACES:
        shadow_sources.append((f"shadow.face.{emotion}", f"face.{emotion}", web_dir / "feelings" / f"face-{emotion}.webp"))
    for fruit in SHADOW_FRUITS:
        shadow_sources.append((f"shadow.fruit.{fruit}", f"fruit.{fruit}", web_dir / "fruits" / f"{fruit}.webp"))
    for color, shape in SHADOW_SHAPES:
        shadow_sources.append(
            (f"shadow.shape.{color}.{shape}", f"shape.{color}.{shape}", web_dir / "shapes" / f"{color}-{shape}.webp")
        )

    for key, base_key, src in shadow_sources:
        if not src.exists():
            raise SystemExit(f"missing base sticker for {key}: {src}")
        dst = OUT / f"{key}.webp"
        im = silhouette(src, dst)
        name = key.replace(".", "-")
        entries[name] = {
            "artKey": key,
            "web": rel(dst),
            "derivedFrom": base_key,
            "derivation": "alpha silhouette",
            "derived": f"alpha silhouette of {base_key}",
            "size": list(im.size),
            "bytes": dst.stat().st_size,
            "status": "pending",
        }
        images[name] = im
        labels[name] = key

    sheet = build_contact_sheet(images, labels, REVIEW / "contact-sheet.png", cols=6, cell=150)
    print(f"wrote {rel(sheet)}")
    write_json(
        ART / "sources.json",
        {
            "batch": "derived",
            "title": "Derived stickers (opposite.size.* and shadow.*)",
            "style": "A — Realistic 3D film (locked in issues/redesign/03-sticker-style-pilot.md)",
            "generator": "Deterministic PIL derivations from prepared sticker WebPs; no image model calls",
            "note": "opposite.size.* scale fruit stickers in the same canvas; shadow.* are alpha silhouettes including the white die-cut border. shadow.* pending review.",
            "approved": None,
            "status": "pending",
            "stickers": entries,
        },
    )
    print("wrote art/stickers/derived/sources.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
