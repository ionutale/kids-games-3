"""Generate the Opposites sticker masters (locked Realistic 3D film style)
through the qwen-image-studio MCP service at http://192.168.1.10:4173/mcp.

Six masters cover nine art keys:
  sun, moon, cloud, star, rainbow -> opposite.sky.<name>
  arrow (pointing up)             -> opposite.way.up (+ derived down/side/left)

Run (from anywhere; stdlib only):
  python3 scripts/stickers/opposites/generate_opposites.py
Writes PNG masters + raw service metadata under art/stickers/opposites/masters/.
"""
from __future__ import annotations

import base64
import json
import time
import urllib.request
from pathlib import Path

URL = "http://192.168.1.10:4173/mcp"
ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "art" / "stickers" / "opposites" / "masters"

MODEL = "flux2-klein-4b-bf16"
STYLE = (
    "Style: realistic 3D animated-film still — studio 3D render with realistic materials and "
    "textures, soft cinematic studio lighting, shallow depth of field, high detail, "
    "photorealistic surfaces. Thick white die-cut sticker border around the sticker, subtle "
    "soft drop shadow. Flat warm cream background (#FFF7EC), no text, no logos, no watermark, "
    "single sticker only."
)

SUBJECTS = {
    "sun": "a bright golden sun with warm orange rays and a soft radiant glow",
    "moon": "a glowing pale golden crescent moon with a few gentle craters",
    "cloud": "a soft fluffy white cloud",
    "star": "a gleaming golden five-pointed star with smooth rounded edges and a warm shine",
    "rainbow": "a small soft colorful rainbow arch with red, orange, yellow, green, blue and purple bands",
    "arrow": "a smooth sky-blue arrow pointing straight up, with rounded edges and a subtle satin finish",
}
SEEDS = {name: 14101 + i for i, name in enumerate(SUBJECTS)}
REQUEST_IDS = iter(range(100, 200))


def mcp_call(name: str, arguments: dict, timeout: int = 320) -> dict:
    payload = {
        "jsonrpc": "2.0",
        "id": next(REQUEST_IDS),
        "method": "tools/call",
        "params": {"name": name, "arguments": arguments},
    }
    request = urllib.request.Request(
        URL,
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "Accept": "application/json, text/event-stream"},
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        raw = response.read().decode()
    for line in raw.splitlines():
        if line.startswith("data: "):
            parsed = json.loads(line[6:])
            if "error" in parsed:
                raise RuntimeError(f"MCP error: {parsed['error']}")
            return parsed["result"]
    raise RuntimeError(f"unexpected MCP response: {raw[:400]}")


def image_from_result(result: dict) -> tuple[bytes, dict]:
    structured = result.get("structuredContent") or {}
    meta = structured.get("image") or {}
    for item in result.get("content", []):
        if item.get("type") == "image" and item.get("data"):
            return base64.b64decode(item["data"]), meta
    raise RuntimeError(f"no image in result: {json.dumps(structured)[:300]}")


def generate(name: str, subject: str) -> tuple[bytes, dict]:
    prompt = f"Sticker of {subject}, kid-friendly, centered on the sticker. {STYLE}"
    result = mcp_call(
        "generate_image",
        {
            "prompt": prompt,
            "model": MODEL,
            "width": 768,
            "height": 768,
            "steps": 4,
            "seed": SEEDS[name],
            "wait_seconds": 0,
        },
    )
    structured = result.get("structuredContent") or {}
    job_id = structured.get("job_id")
    if structured.get("status") == "completed":
        return image_from_result(result)
    if not job_id:
        raise RuntimeError(f"no job id: {json.dumps(structured)[:300]}")
    while True:
        polled = mcp_call("get_job", {"job_id": job_id, "wait_seconds": 60})
        polled_struct = polled.get("structuredContent") or {}
        status = polled_struct.get("status")
        if status == "completed":
            return image_from_result(polled)
        if status in ("failed", "cancelled", "canceled", "error"):
            raise RuntimeError(
                f"job {job_id} ended with status {status}: {json.dumps(polled_struct)[:400]}"
            )
        time.sleep(0.5)


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, subject in SUBJECTS.items():
        dst = OUT / f"{name}.png"
        meta_path = OUT / f"{name}.json"
        if dst.exists() and dst.stat().st_size > 1000:
            print(f"skip existing {name}.png")
            continue
        print(f"generating {name} (seed {SEEDS[name]})...", flush=True)
        started = time.time()
        data, meta = generate(name, subject)
        dst.write_bytes(data)
        meta = {
            **meta,
            "name": name,
            "subject": subject,
            "seed": SEEDS[name],
            "model": MODEL,
            "steps": 4,
            "width": 768,
            "height": 768,
            "prompt": f"Sticker of {subject}, kid-friendly, centered on the sticker. {STYLE}",
            "service": URL,
        }
        meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n")
        print(
            f"wrote {dst.relative_to(ROOT)} {len(data)} bytes in {time.time() - started:.1f}s "
            f"image_id={meta.get('image_id')}",
            flush=True,
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
