# Sticker generation pipeline

**Label:** wayfinder:research
**Assignee:** research subagent (AFK)
**Blocked by:** None
**Status:** open (frontier; claimed by research)
**Research branch:** research/sticker-pipeline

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
