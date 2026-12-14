# Catalog audit of the 101 games

**Label:** wayfinder:research
**Assignee:** research subagent (AFK)
**Blocked by:** None
**Status:** open (frontier; claimed by research)
**Research branch:** research/catalog-audit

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
