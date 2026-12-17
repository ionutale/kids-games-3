"""Tiny stdlib-only JSON-RPC client for the qwen-image-studio MCP service.

Shared by the sticker generators under `scripts/stickers/`. The service speaks
MCP over HTTP with SSE-framed responses; one image generation job runs at a
time and returns a `job_id` when `wait_seconds` is small.
"""
from __future__ import annotations

import base64
import json
import time
import urllib.request
from pathlib import Path

URL = "http://192.168.1.10:4173/mcp"
MODEL = "flux2-klein-4b-bf16"
REQUEST_IDS = iter(range(1, 100_000))

STYLE = (
    "Style: realistic 3D animated-film still — studio 3D render with realistic materials and "
    "textures, soft cinematic studio lighting, shallow depth of field, high detail, "
    "photorealistic surfaces. Thick white die-cut sticker border around the sticker, subtle "
    "soft drop shadow. Flat warm cream background (#FFF7EC), no text, no logos, no watermark, "
    "single sticker only."
)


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


def generate_image(prompt: str, seed: int, width: int = 768, height: int = 768, steps: int = 4) -> tuple[bytes, dict]:
    result = mcp_call(
        "generate_image",
        {
            "prompt": prompt,
            "model": MODEL,
            "width": width,
            "height": height,
            "steps": steps,
            "seed": seed,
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


def write_master(
    out_dir: Path,
    name: str,
    prompt: str,
    seed: int,
    root: Path,
    extra: dict | None = None,
    width: int = 768,
    height: int = 768,
    steps: int = 4,
    attempts: int = 2,
) -> tuple[bool, str]:
    """Generate one master unless it already exists. Returns (ok, message)."""
    out_dir.mkdir(parents=True, exist_ok=True)
    dst = out_dir / f"{name}.png"
    meta_path = out_dir / f"{name}.json"
    if dst.exists() and dst.stat().st_size > 1000:
        return True, f"skip existing {dst.relative_to(root)}"
    last_error = ""
    for attempt in range(1, attempts + 1):
        local_seed = seed + (attempt - 1) * 1000
        started = time.time()
        try:
            print(f"generating {name} (seed {local_seed}, attempt {attempt})...", flush=True)
            data, meta = generate_image(prompt, local_seed, width, height, steps)
            dst.write_bytes(data)
            meta = {
                **meta,
                "name": name,
                "seed": local_seed,
                "requested_seed": seed,
                "model": MODEL,
                "steps": steps,
                "width": width,
                "height": height,
                "prompt": prompt,
                "service": URL,
                **(extra or {}),
            }
            meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n")
            elapsed = time.time() - started
            return True, (
                f"wrote {dst.relative_to(root)} {len(data)} bytes in {elapsed:.1f}s "
                f"image_id={meta.get('image_id')}"
            )
        except Exception as error:  # noqa: BLE001
            last_error = repr(error)
            print(f"FAILED {name} attempt {attempt}: {last_error}", flush=True)
            time.sleep(2)
    return False, f"failed {name}: {last_error}"
