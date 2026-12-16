# Sticker pipeline implementation

**Label:** wayfinder:task
**Assignee:** —
**Blocked by:** None — style is locked in [Sticker style pilot](03-sticker-style-pilot.md); approach is in [Sticker generation pipeline](02-sticker-pipeline.md)
**Status:** open (frontier)

## Question / work

Implement the sticker pipeline from the pipeline research resolution and the locked Realistic 3D film style, so the first game iteration round has a real path for generating and rendering stickers. This ticket can run in parallel with [Game: Feelings faces](games/01-feelings.md); the game's iteration round needs the shared/pilot sticker path.

Work:

- Add a tracked `art/stickers/` source tree: `style/` (the locked Realistic 3D film style guide and prompt templates from the style pilot ticket), `sources.json`, `masters/`, `review/`.
- Extend the art exporter (`scripts/ios/art-export.mjs` and the registry) to read sticker/derived masters into PNG imagesets + a v2 manifest while keeping the SVG→PDF legacy fallback per key. Keep the 819 key strings, `assetNameForKey`, `ArtCatalog.assetName(for:)` and `ArtCatalog.image(for:)` stable.
- Add one key→image web resolver (`StickerImage.svelte`) behind the existing art components, with a parity test against `src/lib/ios-art/registry.js`, so pages do not need rewriting.
- Define and generate the **shared** masters first: the ~54 shared leaf/scene keys, the 5 square jigsaw scene masters (→ 379 jigsaw crops), the 21 `shadow.*` silhouettes and 18 `opposite.size.*` derivations. Per-game keys stay in their game tickets. Use the local FLUX.2-klein studio (queued behind other jobs; wait for the studio to be free) and the locked style; review via contact sheets (checkerboard alpha, key labels) and record approvals in `sources.json`.
- Produce web derivatives (hashed WebP with alpha in `static/stickers/` + generated map) and iOS derivatives (one universal PNG per imageset at the agreed sizes); add the automated geometry/alpha/palette/distinctness/coverage checks and size budgets; update tests that assert PDF format/hash PDFs (`ArtCatalogTests.swift`, `art-registry.test.mjs`).
- Prove the pipeline end-to-end on the pilot `feelings` faces (the `face.*` keys) so `Game: Feelings faces` can generate/approve its own stickers in its iteration round.
- Do not generate the 347 single-game per-game keys here; do not merge the throwaway prototype branch.

## Pilot note (from Game: Feelings faces)

The pilot game landed its per-game stickers ahead of this pipeline, so the implementation can generalize a working pattern: 13 masters in `art/stickers/feelings/masters/` (one blank bunny head + FLUX edit-mode eye/mouth faces), `art/stickers/feelings/sources.json` manifest, `art/stickers/feelings/review/contact-sheet.png` approval sheet, generator scripts in `scripts/stickers/feelings/`, and 25 WebP assets in `static/stickers/feelings/` (`base-head.webp`, full-grid `face-<slot>-<emotion>.webp` overlays, `sticker-<slot>-<emotion>.webp` tray thumbs; 519×667 shared grid, precached by the service worker). New art keys `face.eyes.<emotion>` / `face.mouth.<emotion>` were added while keeping the existing `face.<emotion>` keys. Count the fruit then landed the shared `fruit.*` keys the same way: `art/stickers/fruits/masters/` (10 FLUX fruit masters), `sources.json`, `review/contact-sheet.png`, `scripts/stickers/fruits/` and `static/stickers/fruits/<fruit>.webp`. Fold both into `art/stickers/` style/, the key→image resolver, the exporter and the review checks.

## Opposites note (from Game: Opposites)

Opposites landed 9 WebPs in `static/stickers/opposites/` from 6 masters generated through the qwen-image-studio MCP service (`http://192.168.1.10:4173/mcp`, `flux2-klein-4b-bf16`, 768×768, 4 steps, seeds 14101–14106): `art/stickers/opposites/masters/` (PNG + raw service metadata JSON), `sources.json`, `review/contact-sheet.png`, `README.md`, and generator/prep scripts in `scripts/stickers/opposites/` (`generate_opposites.py` posts to the MCP service, `prepare_opposites.py` cuts WebPs). Fold this set into `art/stickers/` style/, the key→image resolver and the exporter with the rest.

## Resolution

<!-- fill when the pipeline lands: branch/commit, shared keys generated, review evidence, test results -->
