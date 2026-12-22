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
