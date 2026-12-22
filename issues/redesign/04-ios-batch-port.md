# iOS batch port of the redesigned games

**Label:** wayfinder:task
**Assignee:** —
**Blocked by:** None — unblocked 2026-12-22, after the final web game ticket closed and batch 86–101 shipped to production
**Status:** ready-for-agent

## Question

After all 101 web game redesigns are chosen and implemented, port the redesigned games to the native SwiftUI iOS app in one batch.

This ticket is execution carried by the map (see Notes). Its detail is deliberately not fully specified yet; it graduates from the iOS impact notes in the game tickets:

- reconcile the redesigned web content with the paused `feat/lumi-ios` work (24 completed tasks) and the stashed Task 25 accessibility WIP;
- update `scripts/ios/builders/*`, game specs, payload kinds/scenes/engines, and the content/validation pipeline for any new mechanics;
- export the generated sticker assets into `Assets.xcassets`/`ArtCatalog`/the art manifest while keeping the art-key contract;
- keep four locales, bundled voice, progress, gate/paywall and the 101-game smoke green;
- record what remains for the paused iOS App Store release tasks (out of scope of this map).

Do not start before the last web game ticket closes. The App Store release tasks 25+ stay outside this map.

## Progress log

- **2026-12-22 — unblocked and started.** `feat/lumi-ios` (tasks 01–24, head `2ee6971`) is an ancestor of `feat/game-redesign`; its Task 25 accessibility stash is untouched and remains out of scope, as do release tasks 25+.
- **Content baseline:** regenerated the full 98-game pack (`node scripts/ios/content.mjs`): 2,869 rounds, 23,756 voice manifest entries (5,939 per locale), 1,031 message keys per locale. All 101 redesign tickets left payload kinds and rule exports unchanged (`scripts/ios/builders/*` still builds against the kept `src/lib/*` exports), so the existing engines remain valid.
- **Art export (done, `fe317e5`):** ran `scripts/ios/art-export.mjs` — mixed v2 catalog: **518 sticker/derived PNG imagesets + 295 legacy SVG→PDF imagesets = 813 keys** (379 jigsaw crops + 434 leaf/scene). `ios/Generated/Content/art-manifest.json` is now `schemaVersion: 2`, `assetType: "mixed"`, per-asset `format`/`source`; `ios/Lumi/Resources/Assets.xcassets/Art` refreshed (was 813 stale PDFs from Dec 12, with 6 removed `living-nonliving` keys still in the manifest). Updated `ios/LumiTests/ArtCatalogTests.swift` (v2 mixed manifest assertions) and `scripts/ios/art-registry.test.mjs` (PNG-or-PDF export check); the static `SceneCoverage`/`ContentParity` tests still pass.
- **Voice refresh (done, `fe317e5`):** the redesigned descriptions of 9 games (feelings, letters, opposites, color-shapes, memory, pattern, jigsaw, seasons, body-parts) changed text, leaving 36 clips missing. Started the local `music-sfx-voice-studio` (`127.0.0.1:7910`), generated the 36 missing clips with `node scripts/ios/voice.mjs`, then stopped the studio again; `node scripts/ios/voice-manifest.mjs --check --require-audio` now reports `OK 23756 entries, 2012 unique clips, 2012 clips on disk`. Updated `ios/LumiTests/VoiceTests.swift` to 23,756 / 5,939 counts.
- **Redesigned copy parity (done, `f31dc1e`):** added `scripts/ios/redesign-copy.mjs` (93-game map of helper/help keys) and `withRedesignCopy()` in `content.mjs`: every pack now carries optional `helper` (82 games, the persistent helper pill) and `help` (91 games, the stage-1 `? Help` box) strings, localized in all four locales; legacy `round.hint` text stays as-is. Swift `GameContent` decodes `helper`/`help`; `GameScreen` shows the helper pill under the prompt (`game.helper`). Tests: `content.test.mjs` coverage + `ContentParityTests.redesignedHelperAndHelpCopyIsLocalizedInEveryPack`.
- **Shared win card (done, see commit):** the completion overlay now shows the redesigned win-card dashed honey frame with the realistic `fruit.apple` + `fruit.watermelon` stickers and three honey stars above the title, keeping the existing pips and actions; `GameFlowTests` still passes.
- **Verification so far:** `node --test scripts/ios/*.test.mjs scripts/ios/builders/*.test.mjs` → **174 pass**; `xcodegen generate` + `xcodebuild test … -only-testing:LumiTests` on iPhone 17 Pro (iOS 26.5) → **254 tests / 21 suites pass**; `AllGamesSmokeTests` (all 98 games open L1) → **passed (713 s)**; `GameFlowTests` (choice play-through to win + next level) → passed (42 s).
- **Remaining port work (to do next):**
  1. Adopt the redesigned helper/help copy (92 `*_help` keys + 79 `*_hint` helpers added by the redesigns) in the iOS content pack and game shell (persistent helper line, stage-1 help text, localized).
  2. Update per-game prompts/option copy where builders still emit legacy text for redesigned games, without changing payload contracts; refresh voice manifest/studio clips for those lines.
  3. Native scene skins/engines for the redesigned screens (themed backdrop + framed scene art + big tactile options + 900 ms wrong lock / 1040 ms hold + apple/watermelon win card), starting from the shared scene layer and then the special engines (feelings face builder, crane games, conveyor register, memory cottage, jigsaw golden table, etc.).
  4. Keep four locales, voice, progress, gate/paywall and the 98-game smoke green; record what remains for the paused release tasks 25+.
