# Map: Lumi game redesign

**Label:** wayfinder:map
**Status:** charted — frontier open

## Destination

All 101 Lumi games have a user-chosen redesigned mechanic and a generated sticker-art set: each chosen redesign is implemented and tested in the SvelteKit web game, one game at a time, and the full set is then ported in one batch to the native SwiftUI iOS app. Every game keeps its learning goal and title. The existing 819 art keys remain the contract. The 15-game free set, four locales, bundled voice, offline/calm/no-ads product constraints and one-time unlock stay unchanged. The paused iOS App Store release tasks (25+) are a separate later effort.

## Notes

- **Per-game loop (HITL, must follow):** Work one game ticket at a time with the user, using the prototype skill:
  1. Propose **3 genuinely different redesign mechanics** for the game's learning goal. The user chooses 1.
  2. Propose **3 concrete interaction + sticker/UI iterations** of the chosen mechanic (layout, pacing, feedback, sticker-art treatment). The user chooses 1.
  3. Ask the user whether to iterate again on the selected option. If yes, run 3 more iterations of that option and ask again.
  4. Fold the chosen design into the real SvelteKit game (page, logic, content, four locales/voice, content generation) and test it.
  5. Record the verdict, chosen mechanic, sticker keys generated/kept, prototype branch pointer(s) and a short iOS impact note in the ticket before closing it.
- **Acceptance bar:** the mechanic teaches the same learning goal better, feels playful, and is immediately understandable to a 5-year-old with minimal instructions.
- **Preserve:** each game's learning goal and title; four locales (it/ro/en/de); bundled voice; offline; no ads/analytics/accounts; kids 5 and under; calm, no fail states, no time pressure. Mechanics, interaction and art may change.
- **Game order chain:** `feelings` pilot → the other 14 free games in manifest order (`count-fruit`, `more-less`, `letters`, `opposites`, `color-shapes`, `memory`, `pattern`, `jigsaw`, `seasons`, `body-parts`, `animal-homes`, `five-senses`, `wash-hands`, `share-keep`) → the remaining 86 games in manifest order (area by area: Numbers, Letters, Logic, World, Daily life). Game tickets are chained by blocking edges so only the next game is on the frontier; one game ticket per session.
- **Web first, iOS batch later:** every game ticket implements and tests the chosen redesign in the SvelteKit web game and records a short iOS impact note (new payload/kind/scene/art/voice needs). After the last web game ticket, `iOS batch port of the redesigned games` ports the whole set to SwiftUI in one batch. No iOS code is changed in game tickets.
- **Art contract:** keep the existing 819 art keys across web content and iOS `ArtCatalog`/exporter. Replace the SVG/PDF visual source with generated sticker images; regenerate jigsaw crops from the new sticker scenes; add keys only for new art. **Sticker style locked: A — Realistic 3D film** (see [Sticker style pilot](03-sticker-style-pilot.md)). Sticker production is per game, shared keys first (shared leaf/scene keys are generated once via [Sticker pipeline implementation](05-sticker-pipeline.md)). New keys are added only for new art: Face builder added `face.eyes.<emotion>` and `face.mouth.<emotion>` while keeping every existing key (including `face.<emotion>`).
- **Prototype surface:** throwaway SvelteKit routes/harness in the web app with URL-switchable variants, following the app's routing convention. Capture each prototype as a primary source on a throwaway `prototype/<name>/<round>` branch (never merged) and link it from the ticket. The real implementation folds only the chosen design into the game's real page/logic/content.
- **Cross-cutting status:** `Catalog audit of the 101 games`, `Sticker generation pipeline`, `Sticker style pilot` (style locked: A — Realistic 3D film), `Game: Feelings faces` and `Game: Count the fruit` are resolved. Web games landed Face builder (Sticker tray) with 25 WebP sticker assets in `static/stickers/feelings/` (+ masters in `art/stickers/feelings/`) and Tap & pack (Ten-frame tray) with 10 realistic shared `fruit.*` stickers in `static/stickers/fruits/` (+ masters in `art/stickers/fruits/`). Current frontier: `Sticker pipeline implementation` and `Game: More or less` (`more-less`, the next game in the chain).
- **Tracker:** local markdown tracker in `issues/redesign/`. Child tickets live beside this map and in `games/`; each carries a `wayfinder:<type>` label, `Blocked by`, `Assignee` and `Status`. The frontier is the open, unblocked, unclaimed tickets.
- **Branch:** redesign work lives on `feat/game-redesign` (branched from `feat/lumi-ios`); `main` remains the deployed web app until the redone web games merge. The cancelled Task 25 accessibility WIP is stashed on `feat/lumi-ios` as `WIP Task 25 accessibility (paused, cancelled subagent)` and is not part of this map.
- **Upfront brief:** the grill-with-docs constraints and decisions are captured in these Notes and in the `Redesign` section of `GLOSSARY.md`; no separate spec is needed unless a decision emerges that needs an ADR.

## Decisions so far

- [Catalog audit of the 101 games](01-catalog-audit.md): 101 games mapped; `feelings` is prompt-only label matching with a counting hint; next-weakest free games are `share-keep`, `body-parts`, `five-senses`; `BatchSceneArt` covers 18 placeholder-heavy games. Evidence on `research/catalog-audit` (`3339bed`).
- [Sticker generation pipeline](02-sticker-pipeline.md): keep the 819 keys; ~406 masters (379 jigsaw crops from 5 square scenes, 21 shadow + 18 size derivations, 54 shared, 347 per-game); key→image resolver behind web components; WebP web / PNG imagesets iOS; per-game contact-sheet approval. Evidence on `research/sticker-pipeline` (`8e0cc87`).
- [Sticker style pilot](03-sticker-style-pilot.md): round 1's Glossy die-cut was rejected as not realistic; round 2 reworked realism and locked **A — Realistic 3D film** (studio 3D animated-film still, soft real fur, realistic materials, cinematic light, thick white die-cut border, subtle soft shadow); no further style iterations. Prototype `prototype/sticker-style/round-2` (`46cd966`, pushed, never merged); rejected round 1 `prototype/sticker-style/round-1` (`9487fae`).
- [Game: Count the fruit](games/02-count-fruit.md) — **closed**: round 1 chose **A — Tap & pack**; round 2 chose **B — Ten-frame tray** (tap realistic fruit stickers one by one; each flies into the next numbered slot of a 1–10 counting tray, then pick the matching number sticker card); user declined another iteration and asked for fruit-into-slot animations. Folded into the SvelteKit game (logic, page, flying-fruit + slot-land animations, 4 locales, 10 levels × 10 fruits, tests, build); shared `fruit.*` keys kept and now have realistic sticker masters (seeds 13101–13110) + 10 WebP web assets (`art/stickers/fruits/`, `static/stickers/fruits/`). Prototypes `prototype/count-fruit/round-1` (`324e117`) and `prototype/count-fruit/round-2` (`9315b1d`), pushed, never merged. iOS impact: new tap-to-pack ten-frame payload/kind, `fruit.*` sticker imagesets and 8 voice strings (batch port later).
- [Game: Feelings faces](games/01-feelings.md) — **closed**: round 1 chose **B — Face builder**; round 2 chose **A — Sticker tray** (3 eye + 3 mouth realistic stickers per round, build the named feeling on one blank bunny head, calm retry, Next face, hints highlighting the matching parts); user declined another iteration. Folded into the SvelteKit game (logic, page, 4 locales, 10 levels × 6 emotions, tests, build); pilots are the first stickers in `art/stickers/feelings/` + `static/stickers/feelings/` (`face.eyes.<emotion>` / `face.mouth.<emotion>` keys added, existing keys kept). Prototypes `prototype/feelings/round-1` (`3df8703`) and `prototype/feelings/round-2` (`167e8f4`), pushed, never merged. iOS impact: new face-builder payload/kind, part art keys and 12 voice strings (batch port later).

## Not yet specified

- The iOS batch port plan in detail: which new payload kinds/engines/scenes the chosen mechanics require, how the paused `feat/lumi-ios` work and its Task 25 stash reconcile with the redesigned content, and how the generated sticker assets export into `Assets.xcassets`/the iOS art manifest. The batch ticket exists and is blocked by the last game ticket; its detail graduates from the iOS impact notes in the game tickets.
- Whether shared mechanic families emerge across several games that justify a shared mechanic/design language beyond the game-by-game work. Do not assume it now; graduate only if the game tickets reveal it.

## Out of scope

- Paused iOS App Store release tasks 25–31: accessibility polish, app icon/launch/brand assets, web privacy and support pages, App Store metadata/privacy manifest, screenshots, archive/TestFlight. Revisit after the redesigns land.
- Production release: merging the redesign to `main`/deploying the web app and App Store submission. The redesign lands on `feat/game-redesign`; release is a later effort.
- Changing the 15-game free set, the €4.99 one-time unlock, the four locales, or the kids/offline/no-ads/no-accounts constraints.
- The stashed Task 25 accessibility WIP itself; it belongs to the paused release effort.
