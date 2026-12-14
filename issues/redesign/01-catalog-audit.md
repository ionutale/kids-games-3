# Catalog audit of the 101 games

**Label:** wayfinder:research
**Assignee:** research subagent (AFK)
**Blocked by:** None
**Status:** closed
**Research branch:** research/catalog-audit (throwaway; never merged)

## Question

Build a factual catalog of all 101 Lumi games so the redesign map and the pilot are grounded in the real current state.

For every game, record:

- id, English title, area, free/paid, current kind, scene layout, art component or native scene, and the learning goal/description from `messages/en.json`;
- current web implementation (route/page files under `src/routes/play/<id>/`, shared modules, current mechanic in one or two sentences);
- current iOS builder/engine/scene references (`scripts/ios/builders/*`, `ios/Lumi/Games/*`, `ios/Lumi/Art/*`);
- art keys/art sources used and voice keys/lines if cheap to extract;
- a short note on mechanic weaknesses, repetition, or obvious redesign opportunities.

Also:

- Flag free games that are mechanic-weak candidates for a pilot (the user has already chosen **feelings** as the pilot; include a focused note on feelings: current mechanic, art keys, files, voice, and 3 initial observations on why its mechanic is weak).
- Flag any groups of games that appear to share a mechanics family, without deciding a redesign.
- Note any games whose current content seems inconsistent across the four locales or whose art appears placeholder-heavy.

Capture the findings as a Markdown report on a throwaway `research/catalog-audit` branch (based on `feat/game-redesign`), commit it, push the branch, open no PR, and report the branch/commit/path plus a concise summary. Do not redesign games, generate stickers, or modify the main working tree or `feat/game-redesign`.

## Resolution

**Answer (2026-12-14):** 101 games and 2,959 rounds catalogued (15 free / 86 paid; 89 choice, 4 sequence, 3 sort, 2 mixed, 1 each memory/jigsaw/spell). 819 art keys are all referenced and present; voice is complete in four locales (24,500 entries). **Feelings pilot is weak**: it is prompt-only label matching with no emotional context/perspective-taking, all 30 hints reuse the counting hint “Count slowly, one by one.”, and the interaction is a flat repeated 3-face row with 6 SVG faces and no scene. Next-weakest free games: `share-keep`, `body-parts`, `five-senses`, then `seasons`, `opposites`, `letters`; `more-less` is a weak binary candidate with an iOS label leak; `wash-hands`, `memory`, `jigsaw` keep the strongest real mechanics. Shared families: 91 choice games with 34 binary-classification rounds, 18-game / 106-key `BatchSceneArt` family, 3 hygiene sequence games, 2 calendar mixed games, 3 sort games. Placeholder-heavy art is concentrated in `BatchSceneArt`/`BodyArt`/emoji glyphs. Locale sets are clean; content anomalies include `blend-sounds` prompt/picture mismatch, pre-split `syllable` chunks, 1-item `recycle-sort`, and iOS `more-less`/`match-count` count-label leaks. Recommendations: use feelings as the interaction template, prioritise binary-classification and the weakest free games after the pilot, define shared family patterns for the iOS batch, replace placeholder art first, and fold content/hint/iOS-impact fixes into game tickets.

**Evidence:** throwaway branch `research/catalog-audit` at commit `3339bed` (pushed to origin, no PR), report `docs/research/2026-12-14-catalog-audit.md` (101 games in per-area tables).
