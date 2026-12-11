# Map: Lumi native iOS

## Destination

Ship the native SwiftUI Lumi app on the App Store: 101 games, 4 languages, 15 free games, €4.99 unlock, iPhone + iPad, offline, no ads/analytics/accounts.

## Tickets

- [01 — App shell and Lumi design](01-app-shell-and-design.md) — blocked by: None (can start immediately).
- [02 — Tracer bullet: count-fruit](02-count-fruit-tracer.md) — blocked by: 01 — App shell and Lumi design.
- [03 — Audio and voice foundation](03-audio-and-voice-foundation.md) — blocked by: 02 — Tracer bullet: count-fruit.
- [04 — Numbers A — counting and comparison](04-numbers-a-counting.md) — blocked by: 02 — Tracer bullet: count-fruit; 03 — Audio and voice foundation.
- [05 — Numbers B — operations, place value, money](05-numbers-b-operations.md) — blocked by: 04 — Numbers A: counting and comparison.
- [06 — Letters A — letters and sounds](06-letters-a-sounds.md) — blocked by: 02 — Tracer bullet: count-fruit; 03 — Audio and voice foundation.
- [07 — Letters B — reading, spelling, words](07-letters-b-reading.md) — blocked by: 06 — Letters A: letters and sounds.
- [08 — Logic A — shapes, memory, patterns](08-logic-a-shapes.md) — blocked by: 02 — Tracer bullet: count-fruit; 03 — Audio and voice foundation.
- [09 — Logic B — space, puzzles, sorting](09-logic-b-space.md) — blocked by: 08 — Logic A: shapes, memory, patterns.
- [10 — World A — time, seasons, body, habitats](10-world-a-time-body.md) — blocked by: 02 — Tracer bullet: count-fruit; 03 — Audio and voice foundation.
- [11 — World B — materials and physics](11-world-b-materials.md) — blocked by: 10 — World A: time, seasons, body, habitats.
- [12 — Daily life A — hygiene, emotions, social](12-daily-a-hygiene.md) — blocked by: 02 — Tracer bullet: count-fruit; 03 — Audio and voice foundation.
- [13 — Daily life B — health, safety, community](13-daily-b-health.md) — blocked by: 12 — Daily life A: hygiene, emotions, social; 09 — Logic B: space, puzzles, sorting.
- [14 — Free set, parental gate, paywall, StoreKit](14-free-set-gate-paywall.md) — blocked by: 04–13 — all ten area slices.
- [15 — Grown-ups settings and language](15-grown-ups-settings.md) — blocked by: 14 — Free set, parental gate, paywall, StoreKit.
- [16 — iPad, accessibility, reduced motion](16-ipad-accessibility.md) — blocked by: 04–13 — all area slices; 14 — free set/gate/paywall; 15 — grown-ups settings.
- [17 — Integration: all 101 games](17-all-101-integration.md) — blocked by: 04–13 — all area slices; 14 — free set/gate/paywall; 15 — settings; 16 — accessibility/iPad.
- [18 — App icon and launch screen](18-icon-launch.md) — blocked by: 01 — App shell and Lumi design.
- [19 — Web privacy and support pages](19-web-privacy-support.md) — blocked by: None (can start immediately).
- [20 — App Store packet and screenshots](20-app-store-packet.md) — blocked by: 14 — free set/gate/paywall; 16 — accessibility/iPad; 17 — integration; 18 — icon/launch; 19 — privacy/support.
- [21 — Archive, TestFlight, release](21-archive-testflight-release.md) — blocked by: 20 — App Store packet and screenshots.

## Dependency shape

01 → 02 → 03 → 04/06/08/10/12 → 05/07/09/11 → 13 (needs 09) → 14 → 15 → 16 → 17 → 20 → 21. 18 after 01; 19 no blockers.
