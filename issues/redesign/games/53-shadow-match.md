# Game: Shadow match (`shadow-match`)

**Label:** wayfinder:prototype
**Assignee:** main agent (this session)
**Blocked by:** None for prototyping — expanded parallel lane (user-authorized max-parallel window, 2026-12-20); adjacent Logic tickets run in the same lane.
**Status:** claimed (parallel lane; in progress)
**Parallel lane:** round 1 starting 2026-12-20 with shadow-match; rolled into the lane freed by first-sound round 1 alongside 36–52 round 1.
**Order:** 53 of 100 — remaining, area order

**Area:** Logic · **Access:** Paid
**Current shape:** kind `choice`; native `itemRow`; web `src/routes/play/shadow-match/`; iOS builder `scripts/ios/builders/logic.mjs`.
**Learning goal:** See a silhouette. Tap the matching picture.

## Question

Redesign **Shadow match** (`shadow-match`) with the Lumi per-game loop (see [the map](../map.md)):

1. **Mechanic round:** propose 3 genuinely different redesign mechanics that teach the same learning goal; the user chooses 1.
2. **Iteration round:** propose 3 concrete interaction + sticker/UI iterations of the chosen mechanic, using the sticker style chosen in [Sticker style pilot](../03-sticker-style-pilot.md) and generating/approving this game's stickers (shared art keys first); the user chooses 1.
3. Ask the user whether to iterate again on the selected option; repeat if yes.

Then fold the chosen design into the real SvelteKit `shadow-match` game (page, logic, content, four locales/voice, content generation) and test it. Capture prototypes on `prototype/shadow-match/<round>` branches (never merged) and link them here. Before closing, record the verdict, the chosen mechanic, sticker keys generated/kept, prototype branch pointer(s), and a short iOS impact note (new payload/kind/scene/art/voice needs). Preserve the title and learning goal; keep the four locales, voice, offline/calm constraints.

## Round log

- **Round 1 — mechanics (built — awaiting user pick):** `prototype/shadow-match/round-1` (`9eabd68`, pushed; dev port in 5269–5288 range; base `2520d34`). Three mechanics: Shadow puppet theater / Sunny wall shadows / Shadow-bot matcher. localized `shadow_prompt`; dark silhouette of the answer picture + colored option pictures via existing art; tap the matching picture. Verified by main-session Playwright smoke (140 checks across same-pair + shadow-match: A/B/C full 4-board runs, wrong lock probes, win card, Play again, locales, mobile 390×844 fit, zero errors; screenshots not captured).
- **Pick (user, 2026-12-20):** chose **A Shadow puppet theater** from the Round-1 mechanics.
- **Fold decision (user, 2026-12-20):** fold the picked mechanic into the real game now (no more iterations); fold in progress on `feat/fold-<game>` from main line `6275841` (ports 5290–5307).
