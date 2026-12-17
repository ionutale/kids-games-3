# Sticker pipeline implementation

**Label:** wayfinder:task
**Assignee:** main agent + parallel subagent (this session)
**Blocked by:** None — style is locked in [Sticker style pilot](03-sticker-style-pilot.md); approach is in [Sticker generation pipeline](02-sticker-pipeline.md)
**Status:** closed (resolved 2026-12-17)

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

**Answer (2026-12-17):** Sticker pipeline landed on `feat/sticker-pipeline` (commits `4470f16` style guide/prompt templates/scripts, `81c9e5a` shared shape/kind/weather stickers + derivations, `c616b21` web resolver behind existing components, `6dce424` iOS exporter PNG imagesets + legacy PDF fallback, `de2fac1` jigsaw scenes + 379 crops) and merged into `feat/game-redesign` (`4b75809`, `aa8bc57`). Shared masters were generated through the qwen-image-studio MCP service (`http://192.168.1.10:4173/mcp`, `flux2-klein-4b-bf16`) per the user's directive.

**What landed**

- `art/stickers/style/` (`guide.md`, `prompt-template.md`, `reference-sheet.png`), `art/stickers/README.md`, top-level `art/stickers/sources.json` (index of 482 stickers + 5 jigsaw scenes) and per-batch manifests/READMEs/scripts: `shapes/` (30 masters, seeds 15101–15130), `kind/` (5 shared masters, seeds 15201–15205), `weather/` (4 opaque rounded scene masters, seeds 15301–15304), `jigsaw/` (5 square 1024×1024 scene masters, seeds 16101–16105, 379 derived crop WebPs across 23 scene×grid combos + whole-scene previews), `derived/` (21 `shadow.*` alpha silhouettes pending review + 18 `opposite.size.*` variants), `feelings/composites/` (6 full `face.*` composites from approved pilot parts); existing `feelings/`, `fruits/`, `opposites/` intact.
- Web: `src/lib/art/stickers.generated.js` (generated key→WebP map, 482 entries + `JIGSAW_SCENES`), `src/lib/art/stickers.js` (`stickerForKey`, `stickerSrc`, `hasSticker`, `requireSticker`, `artKeyForComponent`, legacy-rendering switch), `src/lib/components/StickerImage.svelte` wired behind `FruitArt`, `ShapeArt`, `KindArt` (5 shared keys), `WeatherArt`, `BunnyFace` (`face.*` composites), `OppositeArt` (`opposite.sky.*`/`way.*`) and `JigsawSceneArt` (whole-scene preview + `JigsawPiece`), with legacy SVG fallback per key and `/ios-art?legacy=1` for the legacy exporter. All 819 registry keys are recognized; 482 are covered by generated WebP (30 shapes, 5 kind, 4 weather, 379 jigsaw, 10 fruit, 6 face, 9 opposites sky/way, 18 opposite.size, 21 shadow); 337 single-game keys remain legacy for their game tickets. Sticker-backed components ignore the `happy` expression prop (no expression art keys); legacy SVG keys still render happy states.
- Exporter: `scripts/ios/art-export.mjs` + `scripts/ios/sticker-art.mjs`, `scripts/ios/png.mjs` emit sticker/derived keys as universal PNG imagesets + v2 mixed manifest while keeping the 819 keys, `assetNameForKey`/`ArtCatalog.assetName(for:)`/`image(for:)` stable and the legacy SVG→PDF per-key fallback; jigsaw crops export from the scene masters. The iOS asset catalog was not regenerated and Swift `ArtCatalogTests` still assert PDF/schema 1 — that plus the remaining Swift test/doc updates belong to the iOS batch port.
- Tests: `pnpm test` 104 files / 250 tests pass (added resolver/parity/asset/jigsaw tests); node tests incl. `art-registry`, `png`, `sticker-art`, `letters` builders pass (48); `pnpm build` succeeds; `pnpm check` baseline unchanged (same 5 pre-existing errors + 3 warnings in 3 unrelated files). Total static sticker WebP ≈ 4.29 MiB; largest leaf 39 KB, largest scene 59 KB.
- Review: contact sheets `art/stickers/review/contact-sheet.png` + per batch (`shapes/`, `kind/`, `weather/`, `jigsaw/`, `derived/`). Kind/weather/jigsaw are pending per-game/user approval in manifests; shapes were approved in Colors and shapes round 4 (2026-12-17), and face composites, fruits/opposites and `opposite.size.*` are approved/derived from approved bases. Shadow silhouettes include the white die-cut border and small cut-out artifacts — pending review before `shadow-match` wiring.
- Recipe: after editing batch manifests run `scripts/stickers/build-index.mjs` then `scripts/stickers/build-map.mjs`; generation scripts are under `scripts/stickers/*` (MCP service for new masters, Python venv with PIL/numpy for cutouts/crops).

**Remaining (not blocking the pipeline)**

- 337 legacy keys: 13 single-game `kind.*` + 324 other single-game/shared-scene keys (`batch.*` 106, `scene.*` 16, `food.*` 16, etc.) — generated in their game tickets; composite/non-key wiring (`BatchSceneArt`, `StepArt`, `FirstSoundArt` first/last namespace, `happy` expression state, `HandsWash`, `KidBath`, `ClockArt`, `ScaleArt`, `LumiSun`) follows when those assets exist.
- `shadow.*` review/approval and `shadow-match` wiring.
- iOS batch port: regenerate `ios/Generated` with `pnpm ios:art`, update `ArtCatalogTests.swift` PDF/schema-1 assertions and Swift doc comments, verify imagesets in the app.
