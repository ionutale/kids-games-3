# Sticker generation pipeline

**Label:** wayfinder:research
**Assignee:** research subagent (AFK)
**Blocked by:** None
**Status:** closed
**Research branch:** research/sticker-pipeline (throwaway; never merged)

## Question

Research how to replace the current vector/PDF art source with generated sticker images while keeping the 819 art keys stable, and recommend a concrete pipeline for per-game sticker production with shared keys first.

The research must map the current pipeline:

- web art: SVG/component sources for every game (`src/routes/play/*`, art components such as `BatchSceneArt`, `BunnyFace`, `FirstSoundArt`, `SeasonArt`, etc.), shared art modules, and how art keys are resolved in `src/lib/ios-art/registry.js`;
- the 819 keys (379 jigsaw crops + 440 leaf/scene), how jigsaw scenes are rendered and cropped, and how `scripts/ios/art-export.mjs` produces `ios/Generated/Content/art-manifest.json`, `ios/Lumi/Resources/Assets.xcassets/Art` and `ios/Lumi/Art/ArtCatalog.swift`;
- how content builders reference art keys and how the web renders art on the play pages.

Then answer:

1. What is the cleanest way to swap the visual source to generated sticker images while keeping the 819 keys and the web/iOS key contract intact?
2. What image format, transparency, resolution, sizing and caching should the sticker assets use on web and iOS, and how should jigsaw crops be regenerated from the new sticker scenes?
3. How should shared leaf/scene keys be generated once and reused across games, while per-game key scenes/characters are generated/approved in each game ticket?
4. How should generated stickers be reviewed/approved (per game, contact sheets, style-consistency checks), and where should prompts/style references live?
5. How does the available image generation tooling fit, including any batching/consistency/QA limits and fallback options?
6. What concrete code/pipeline changes are needed (web rendering, registry, exporter, iOS assets), and what can stay untouched?

Capture the findings as a Markdown report on a throwaway `research/sticker-pipeline` branch (based on `feat/game-redesign`), commit it, push the branch, open no PR, and report the branch/commit/path plus a concise summary. Do not choose the sticker style, generate final assets, or modify the main working tree or `feat/game-redesign`.

## Resolution

**Answer (2026-12-14):** Keep the 819 key strings, `assetNameForKey`/`ArtCatalog.assetName(for:)`, `ArtCatalog.image(for:)`, content builders and iOS scene views untouched. Add a tracked `art/stickers/` source tree (`style/`, `sources.json`, `masters/`, `review/`); extend the exporter to read sticker/derived masters into PNG imagesets + a v2 manifest while retaining the SVG→PDF path per key as a legacy fallback. Add one key→image resolver (`StickerImage.svelte`) behind the existing web art components with a parity test against `registry.js`. Generate **~406 masters for all 819 keys**: 379 jigsaw crops derive from 5 square jigsaw scene masters; 21 `shadow.*` silhouettes and 18 `opposite.size.*` variants derive from base leaf masters; 54 shared keys (fruit/shape/face/kind/weather, used by 31 games) are generated once; 347 single-game keys are generated in their game tickets. Web derivatives: hashed WebP with alpha in `static/stickers/` plus a generated map; iOS: one universal PNG per imageset (512 px leaf / 1024 px scene / 1200×1200 multiple-of-60 jigsaw masters); review via per-game/shared contact sheets with checkerboard alpha, real-page context screenshots, automated geometry/alpha/palette/distinctness/coverage checks, and HITL approval recorded in `sources.json` and the game tickets.

**Risks to handle in the pilot/pipeline:** sticker style is unchosen (affects alpha cut-outs, borders/shadows and silhouette derivation); local generation currently has no seed/size/transparency/batching guarantees (we are using the local FLUX studio, queued behind other jobs, and will review/process outputs); web has edge cases outside keys (`happy` expression states, `FirstSoundArt` first/last namespace, composite `SinkFloatTank`/`RecycleArt`/jigsaw, web-only `HandsWash`, `KidBath`, `ClockArt`, `ScaleArt`, `LumiSun`); raster size affects repo, iOS bundle and the web service-worker precache; iOS tests assert PDF format (`ArtCatalogTests.swift`) and `art-registry.test.mjs` hashes PDFs — they must change with the format switch; `ios/Generated/Content` is gitignored so fresh worktrees/CI need `pnpm ios:content`; web jigsaw square-cell geometry differs from iOS's square-master crops and must align in the jigsaw ticket.

**Evidence:** throwaway branch `research/sticker-pipeline` at commit `8e0cc87` (pushed to origin, no PR), report `docs/research/2026-12-14-sticker-pipeline.md`.
